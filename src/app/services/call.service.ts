import { Injectable, NgZone } from '@angular/core';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, doc, addDoc, getDoc, onSnapshot, query, where,
  serverTimestamp, updateDoc, Unsubscribe,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { ChatService, SUPPORT_NAME } from './chat.service';
import { NotificationService } from './notification.service';

export type CallType = 'voice' | 'video';
export type CallPhase = 'outgoing' | 'incoming' | 'connected';

export interface CallSession {
  callId: string;
  type: CallType;
  phase: CallPhase;
  otherUid: string;
  otherName: string;
  isMine: boolean; // true if I placed the call (caller)
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  videoEnabled: boolean;
  startedAt: number | null;
}

const NO_ANSWER_TIMEOUT_MS = 45000;

// WebRTC signaling for 1-on-1 voice/video calls via a `calls/{callId}`
// Firestore collection (offer/answer + callerCandidates/calleeCandidates
// subcollections for ICE trickle). Mirrors ChatService's conventions:
// per-call private `firestore`/`myUid` getters, callback-based subscriptions
// instead of RxJS.
@Injectable({ providedIn: 'root' })
export class CallService {

  currentCall: CallSession | null = null;

  private listeners: ((session: CallSession | null) => void)[] = [];
  private incomingListenerStarted = false;
  private incomingUnsub: Unsubscribe | null = null;

  private pc: RTCPeerConnection | null = null;
  private callDocUnsub: Unsubscribe | null = null;
  private candidatesUnsub: Unsubscribe | null = null;
  private noAnswerTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private chatService: ChatService,
    private notificationService: NotificationService,
    private ngZone: NgZone,
  ) {}

  private get firestore() {
    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    return getFirestore(app);
  }

  get myUid(): string | null {
    return getAuth().currentUser?.uid ?? null;
  }

  // ── SUBSCRIPTION ────────────────────────────────────────────────

  // Subscribes to call-state changes (called by the always-mounted
  // CallOverlayComponent). Lazily starts the global incoming-call listener
  // on first subscription. Returns an unsubscribe function.
  onStateChange(cb: (session: CallSession | null) => void): () => void {
    this.listeners.push(cb);
    this.startIncomingListener();
    cb(this.currentCall);
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb);
    };
  }

  private notify(): void {
    this.ngZone.run(() => {
      for (const l of this.listeners) l(this.currentCall);
    });
  }

  // Listens for ringing calls addressed to me, for the lifetime of the app -
  // this is how an incoming call surfaces regardless of which screen is open.
  private startIncomingListener(): void {
    if (this.incomingListenerStarted) return;
    this.incomingListenerStarted = true;

    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    onAuthStateChanged(getAuth(app), user => {
      this.incomingUnsub?.();
      this.incomingUnsub = null;
      if (!user) return;

      const callsRef = collection(this.firestore, 'calls');
      // Only filter by calleeUid (single-field auto-index). Adding a second
      // `where('status', '==', 'ringing')` requires a composite index that
      // doesn't exist in this project, causing the query to silently fail on
      // web (no error callback) and preventing the overlay from ever showing.
      this.incomingUnsub = onSnapshot(
        query(callsRef, where('calleeUid', '==', user.uid)),
        snap => {
          const incomingDoc = snap.docs.find(d => (d.data() as any).status === 'ringing');
          if (!incomingDoc) return;
          if (this.currentCall?.callId === incomingDoc.id) return;

          if (this.currentCall) {
            // Already on a call - let the caller know I'm busy.
            updateDoc(doc(this.firestore, 'calls', incomingDoc.id), { status: 'busy', updatedAt: serverTimestamp() }).catch(() => {});
            return;
          }

          this.handleIncomingCall(incomingDoc.id, incomingDoc.data() as any);
        },
      );
    });
  }

  private handleIncomingCall(callId: string, data: any): void {
    this.currentCall = {
      callId,
      type: data.type,
      phase: 'incoming',
      otherUid: data.callerUid,
      otherName: data.callerName ?? 'Unknown',
      isMine: false,
      localStream: null,
      remoteStream: null,
      muted: false,
      videoEnabled: data.type === 'video',
      startedAt: null,
    };
    this.notify();
    this.watchCallDoc(callId);
  }

  // Watches the call doc for terminal states (either side) and, for the
  // caller, for the callee's answer appearing.
  private watchCallDoc(callId: string): void {
    this.callDocUnsub?.();
    this.callDocUnsub = onSnapshot(doc(this.firestore, 'calls', callId), snap => {
      const data = snap.data() as any;
      if (!data || !this.currentCall || this.currentCall.callId !== callId) return;

      if (['declined', 'ended', 'missed', 'busy'].includes(data.status)) {
        this.teardown(data.status);
        return;
      }

      if (this.currentCall.isMine && data.status === 'accepted' && data.answer && this.pc && !this.pc.currentRemoteDescription) {
        this.pc.setRemoteDescription(data.answer).then(() => {
          this.clearNoAnswerTimeout();
          if (this.currentCall) {
            this.currentCall.phase = 'connected';
            this.currentCall.startedAt = Date.now();
            this.notify();
          }
        }).catch(() => {});
      }
    });
  }

  private watchRemoteCandidates(callId: string, isMine: boolean): void {
    const subName = isMine ? 'calleeCandidates' : 'callerCandidates';
    this.candidatesUnsub?.();
    this.candidatesUnsub = onSnapshot(collection(this.firestore, 'calls', callId, subName), snap => {
      snap.docChanges().forEach(change => {
        if (change.type === 'added' && this.pc) {
          this.pc.addIceCandidate(change.doc.data() as RTCIceCandidateInit).catch(() => {});
        }
      });
    });
  }

  private clearNoAnswerTimeout(): void {
    if (this.noAnswerTimeout) {
      clearTimeout(this.noAnswerTimeout);
      this.noAnswerTimeout = null;
    }
  }

  private get displayName(): string {
    return this.chatService.isAdmin
      ? SUPPORT_NAME
      : (getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'Unknown caller');
  }

  // ── OUTGOING ────────────────────────────────────────────────────

  async startCall(otherUid: string, type: CallType, otherName: string): Promise<void> {
    if (this.currentCall) throw new Error('Already in a call.');
    const myUid = this.myUid;
    if (!myUid) throw new Error('Not signed in.');

    let localStream: MediaStream;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' });
    } catch {
      throw new Error('Could not access microphone/camera - check permissions and try again.');
    }

    this.currentCall = {
      callId: '',
      type,
      phase: 'outgoing',
      otherUid,
      otherName,
      isMine: true,
      localStream,
      remoteStream: null,
      muted: false,
      videoEnabled: type === 'video',
      startedAt: null,
    };
    this.notify();

    const pc = new RTCPeerConnection(environment.rtcConfig);
    this.pc = pc;
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    pc.ontrack = e => {
      if (this.currentCall) {
        this.currentCall.remoteStream = e.streams[0];
        this.notify();
      }
    };

    // ICE candidates may start arriving before the call doc exists - buffer
    // them until we have a callId to write to.
    let callId: string | null = null;
    const pendingCandidates: RTCIceCandidateInit[] = [];
    pc.onicecandidate = e => {
      if (!e.candidate) return;
      const data = e.candidate.toJSON();
      if (callId) {
        addDoc(collection(this.firestore, 'calls', callId, 'callerCandidates'), data).catch(() => {});
      } else {
        pendingCandidates.push(data);
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const callerName = this.displayName;
    const callDoc = await addDoc(collection(this.firestore, 'calls'), {
      callerUid: myUid,
      calleeUid: otherUid,
      participants: [myUid, otherUid].sort(),
      type,
      status: 'ringing',
      callerName,
      offer: { type: offer.type, sdp: offer.sdp },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    callId = callDoc.id;
    pendingCandidates.forEach(c => addDoc(collection(this.firestore, 'calls', callId!, 'callerCandidates'), c).catch(() => {}));
    pendingCandidates.length = 0;

    if (this.currentCall) {
      this.currentCall.callId = callDoc.id;
      this.notify();
    }

    this.watchRemoteCandidates(callDoc.id, true);
    this.watchCallDoc(callDoc.id);

    this.noAnswerTimeout = setTimeout(() => {
      if (this.currentCall?.callId === callDoc.id && this.currentCall.phase === 'outgoing') {
        updateDoc(doc(this.firestore, 'calls', callDoc.id), { status: 'missed', updatedAt: serverTimestamp() }).catch(() => {});
        this.teardown('missed');
      }
    }, NO_ANSWER_TIMEOUT_MS);

    this.notificationService.sendCallToAccounts([otherUid], callerName, type, callDoc.id).catch(() => {});
  }

  // ── INCOMING ────────────────────────────────────────────────────

  async acceptCall(callId: string): Promise<void> {
    if (!this.currentCall || this.currentCall.callId !== callId) throw new Error('Call no longer available.');

    const callSnap = await getDoc(doc(this.firestore, 'calls', callId));
    const data = callSnap.data() as any;
    if (!data?.offer) throw new Error('Call no longer available.');

    let localStream: MediaStream;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: data.type === 'video' });
    } catch {
      throw new Error('Could not access microphone/camera - check permissions and try again.');
    }

    this.currentCall.localStream = localStream;
    this.notify();

    const pc = new RTCPeerConnection(environment.rtcConfig);
    this.pc = pc;
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
    pc.ontrack = e => {
      if (this.currentCall) {
        this.currentCall.remoteStream = e.streams[0];
        this.notify();
      }
    };
    pc.onicecandidate = e => {
      if (e.candidate) {
        addDoc(collection(this.firestore, 'calls', callId, 'calleeCandidates'), e.candidate.toJSON()).catch(() => {});
      }
    };

    await pc.setRemoteDescription(data.offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await updateDoc(doc(this.firestore, 'calls', callId), {
      answer: { type: answer.type, sdp: answer.sdp },
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });

    this.watchRemoteCandidates(callId, false);

    if (this.currentCall) {
      this.currentCall.phase = 'connected';
      this.currentCall.startedAt = Date.now();
      this.notify();
    }
  }

  // Used when a call-ring push notification is tapped after the in-app
  // listener may have missed it (app was fully backgrounded/killed).
  // Waits up to 6 s for Firebase Auth to restore its session (on web
  // cold-start the session is async and getDoc would fail otherwise).
  async loadIncomingCall(callId: string): Promise<void> {
    if (this.currentCall) return;
    await this.waitForAuth(6000);
    if (!this.myUid) return;
    const snap = await getDoc(doc(this.firestore, 'calls', callId));
    const data = snap.data() as any;
    if (!data || data.status !== 'ringing') return;
    this.handleIncomingCall(callId, data);
  }

  private waitForAuth(timeoutMs: number): Promise<void> {
    return new Promise(resolve => {
      if (this.myUid) { resolve(); return; }
      const unsub = onAuthStateChanged(getAuth(), user => {
        if (user) { unsub(); resolve(); }
      });
      setTimeout(() => { unsub(); resolve(); }, timeoutMs);
    });
  }

  async declineCall(callId: string): Promise<void> {
    await updateDoc(doc(this.firestore, 'calls', callId), { status: 'declined', updatedAt: serverTimestamp() }).catch(() => {});
    this.teardown('declined');
  }

  // ── ENDING ──────────────────────────────────────────────────────

  // Caller hangs up before the callee answers.
  async cancelCall(): Promise<void> {
    await this.hangUp();
  }

  // Either side ends an in-progress call.
  async endCall(): Promise<void> {
    await this.hangUp();
  }

  private async hangUp(): Promise<void> {
    const callId = this.currentCall?.callId;
    this.teardown('ended');
    if (callId) {
      await updateDoc(doc(this.firestore, 'calls', callId), { status: 'ended', updatedAt: serverTimestamp() }).catch(() => {});
    }
  }

  private teardown(remoteStatus?: 'declined' | 'ended' | 'missed' | 'busy'): void {
    const call = this.currentCall;

    this.clearNoAnswerTimeout();
    this.callDocUnsub?.();
    this.callDocUnsub = null;
    this.candidatesUnsub?.();
    this.candidatesUnsub = null;

    call?.localStream?.getTracks().forEach(t => t.stop());
    this.pc?.close();
    this.pc = null;

    this.currentCall = null;
    this.notify();

    if (call?.isMine && call.callId) {
      this.logCall(call, remoteStatus);
    }
  }

  // Writes a call-history entry to the chat once a call I placed ends.
  // Only the caller logs the call, so each call produces exactly one entry.
  private logCall(call: CallSession, remoteStatus?: 'declined' | 'ended' | 'missed' | 'busy'): void {
    let status: 'answered' | 'missed' | 'declined' | 'busy';
    let duration = 0;

    if (call.phase === 'connected' && call.startedAt) {
      status = 'answered';
      duration = Math.max(0, Math.round((Date.now() - call.startedAt) / 1000));
    } else if (remoteStatus === 'declined') {
      status = 'declined';
    } else if (remoteStatus === 'busy') {
      status = 'busy';
    } else {
      status = 'missed';
    }

    this.chatService.sendCallLog(call.otherUid, call.type, status, duration).catch(() => {});
  }

  // ── IN-CALL CONTROLS ────────────────────────────────────────────

  toggleMute(): void {
    const call = this.currentCall;
    if (!call?.localStream) return;
    call.muted = !call.muted;
    call.localStream.getAudioTracks().forEach(t => t.enabled = !call.muted);
    this.notify();
  }

  toggleVideo(): void {
    const call = this.currentCall;
    if (!call?.localStream) return;
    call.videoEnabled = !call.videoEnabled;
    call.localStream.getVideoTracks().forEach(t => t.enabled = call.videoEnabled);
    this.notify();
  }

  async switchCamera(): Promise<void> {
    const call = this.currentCall;
    if (!call?.localStream || !this.pc) return;

    const videoTrack = call.localStream.getVideoTracks()[0];
    if (!videoTrack) return;

    const currentFacing = videoTrack.getSettings().facingMode;
    const nextFacing = currentFacing === 'environment' ? 'user' : 'environment';

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextFacing }, audio: false });
      const newTrack = newStream.getVideoTracks()[0];
      const sender = this.pc.getSenders().find(s => s.track?.kind === 'video');
      await sender?.replaceTrack(newTrack);

      videoTrack.stop();
      call.localStream.removeTrack(videoTrack);
      call.localStream.addTrack(newTrack);
      this.notify();
    } catch { /* only one camera available - no-op */ }
  }
}
