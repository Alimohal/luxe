import { Injectable, NgZone } from '@angular/core';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore, collection, doc, addDoc, setDoc, getDocs,
  onSnapshot, query, orderBy, where, serverTimestamp, increment,
  writeBatch, updateDoc, arrayUnion, arrayRemove, deleteField, Unsubscribe,
  QueryDocumentSnapshot, Timestamp,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { NotificationService } from './notification.service';

export interface CallLog {
  type: 'voice' | 'video';
  status: 'answered' | 'missed' | 'declined' | 'busy';
  duration: number; // seconds, only meaningful when status === 'answered'
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  text: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'audio' | 'document' | 'location' | null;
  mediaName?: string | null;
  mediaSize?: number | null;
  callLog?: CallLog | null;
  location?: { lat: number; lng: number } | null;
  createdAt: number | null;
  read: boolean;
  deletedForEveryone?: boolean;
  deletedFor?: string[];
  starredBy?: string[];
  reactions?: Record<string, string>;
  // Limited-view message/media (user-selectable 1/2/3 opens, not just one) -
  // applies to text messages as well as media. viewCount increments each
  // time the recipient opens it; once it reaches viewLimit the content is
  // cleared for good. Absent viewLimit = a normal, always-visible message.
  viewLimit?: number;
  viewCount?: number;
}

export interface ChatSummary {
  uid: string;
  lastMessage: string;
  lastMessageAt: number | null;
  unread: number;
}

// The store-owner account - the only account every other user can chat with,
// and the only one whose chats appear in the Chat Support inbox.
export const SUPPORT_EMAIL = 'alimohal8282@gmail.com';
export const SUPPORT_NAME = 'LUXE Support';

// Gmail ignores dots and casing in the local part (e.g. "ali.mohal8282" and
// "AliMohal8282" both deliver to "alimohal8282"), but Firebase returns
// whatever exact string the Google account is configured with. Normalize
// before comparing so the admin's email always matches regardless of how
// their Google account formats it.
function normalizeEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const [local, domain] = trimmed.split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.replace(/\./g, '')}@gmail.com`;
  }
  return trimmed;
}

@Injectable({ providedIn: 'root' })
export class ChatService {

  constructor(private notificationService: NotificationService, private ngZone: NgZone) {
    // Firebase restores the signed-in session asynchronously after page load,
    // outside any change-detection-triggering event. Without this, `isAdmin`
    // (and anything else reading getAuth().currentUser) can stay stale until
    // the user interacts with the page.
    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    onAuthStateChanged(getAuth(app), () => this.ngZone.run(() => {}));
  }

  private get firestore() {
    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    return getFirestore(app);
  }

  get myUid(): string | null {
    return getAuth().currentUser?.uid ?? null;
  }

  // Whether the signed-in account is the store owner - gates the broadcast
  // notification tools and the Chat Support inbox.
  get isAdmin(): boolean {
    const email = getAuth().currentUser?.email;
    return !!email && normalizeEmail(email) === normalizeEmail(SUPPORT_EMAIL);
  }

  private adminUidCache: string | null = null;

  // Whole-chat disappearing-messages duration (ms; 0/absent = off), keyed by
  // chatId. Populated live from the same chat-doc snapshot listenMessages
  // already subscribes to, so sending a message never needs an extra read.
  private disappearingCache = new Map<string, number>();

  // Stamps a new message with its expiry time, if this chat currently has a
  // disappearing-messages duration set. Computed client-side at send time
  // since Firestore has no "serverTimestamp + N" expression - clock skew of
  // a few seconds against an hours/days window is immaterial here.
  private computeExpiresAt(chatId: string): Timestamp | null {
    const durationMs = this.disappearingCache.get(chatId) ?? 0;
    return durationMs > 0 ? Timestamp.fromMillis(Date.now() + durationMs) : null;
  }

  // Resolves the store owner's uid from the `accounts` collection so a
  // regular user's "Live Chat Support" button can open a chat with them
  // without needing to know their uid in advance. Matches by normalized
  // email since Google can return the admin's address with different
  // dots/casing than the literal SUPPORT_EMAIL constant.
  async getAdminUid(): Promise<string | null> {
    if (this.adminUidCache) return this.adminUidCache;
    const target = normalizeEmail(SUPPORT_EMAIL);
    const snap = await getDocs(collection(this.firestore, 'accounts'));
    const match = snap.docs.find(d => normalizeEmail((d.data() as any).email ?? '') === target);
    this.adminUidCache = match?.id ?? null;
    return this.adminUidCache;
  }

  // A 1-on-1 chat is identified by both participants' uids, sorted so both
  // sides compute the same id regardless of who started the conversation.
  chatIdFor(otherUid: string): string | null {
    const myUid = this.myUid;
    if (!myUid) return null;
    return [myUid, otherUid].sort().join('_');
  }

  // Streams messages for the chat with `otherUid`, oldest first. Returns an
  // unsubscribe function the caller must invoke when leaving the page.
  // Messages I deleted "for me", or sent before I last cleared this chat,
  // are filtered out entirely.
  listenMessages(otherUid: string, callback: (messages: ChatMessage[]) => void, onError?: (err: any) => void): Unsubscribe | null {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return null;

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    let clearedAt = 0;
    let latestDocs: QueryDocumentSnapshot[] | null = null;

    const emit = () => {
      if (!latestDocs) return;
      const now = Date.now();
      callback(latestDocs
        .filter(d => {
          // Message is past its disappearing-messages expiry but hasn't been
          // swept by the hourly cleanup function yet - hide it locally so it
          // doesn't briefly reappear in that gap.
          const expiresAtMs = (d.data() as any).expiresAt?.toMillis?.() ?? null;
          return expiresAtMs === null || expiresAtMs > now;
        })
        .map(d => {
        const data = d.data() as any;
        return {
          id: d.id,
          senderUid: data.senderUid,
          text: data.text,
          mediaUrl: data.mediaUrl ?? null,
          mediaType: data.mediaType ?? null,
          mediaName: data.mediaName ?? null,
          mediaSize: data.mediaSize ?? null,
          callLog: data.callLog ?? null,
          location: data.location ?? null,
          createdAt: data.createdAt?.toMillis?.() ?? null,
          read: data.read ?? false,
          deletedForEveryone: data.deletedForEveryone ?? false,
          deletedFor: data.deletedFor ?? [],
          starredBy: data.starredBy ?? [],
          reactions: data.reactions ?? {},
          viewLimit: data.viewLimit ?? undefined,
          viewCount: data.viewCount ?? 0,
        };
      }).filter(m =>
        !m.deletedFor?.includes(myUid) &&
        (m.createdAt === null || m.createdAt > clearedAt)
      ));
    };

    // Re-reads `clearedAt` (and the chat's disappearing-messages duration)
    // live, so clearing the chat removes messages from view immediately
    // without needing the messages listener to fire.
    const chatUnsub = onSnapshot(doc(this.firestore, 'chats', chatId), chatSnap => {
      const chatData = chatSnap.data() as any;
      clearedAt = chatData?.['clearedAt.' + myUid]?.toMillis?.() ?? 0;
      this.disappearingCache.set(chatId, chatData?.disappearingDurationMs ?? 0);
      emit();
    });

    const messagesUnsub = onSnapshot(query(messagesRef, orderBy('createdAt', 'asc')), snap => {
      latestDocs = snap.docs;
      emit();
    }, onError);

    return () => {
      chatUnsub();
      messagesUnsub();
    };
  }

  // Adds the message to the chat's messages subcollection, updates the
  // parent chat doc with a preview + unread counter for the recipient, and
  // pushes a notification so the recipient is alerted even if they're away.
  async sendMessage(otherUid: string, text: string, viewLimit = 0): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    const trimmed = text.trim();
    if (!myUid || !chatId || !trimmed) return;

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    await addDoc(messagesRef, {
      senderUid: myUid,
      text: trimmed,
      ...(viewLimit > 0 ? { viewLimit, viewCount: 0 } : {}),
      createdAt: serverTimestamp(),
      expiresAt: this.computeExpiresAt(chatId),
      read: false,
    });

    const preview = viewLimit > 0 ? `🔒 Limited view message (${viewLimit}x)` : trimmed;
    await setDoc(doc(this.firestore, 'chats', chatId), {
      participants: [myUid, otherUid].sort(),
      lastMessage: preview,
      lastMessageAt: serverTimestamp(),
      [`unread.${otherUid}`]: increment(1),
      [`hiddenFor.${otherUid}`]: false,
    }, { merge: true });

    // Regular users only ever see "LUXE Support" as the sender identity, in
    // push notifications too - never the admin's real name/email.
    const senderName = this.isAdmin
      ? SUPPORT_NAME
      : (getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'New message');
    this.notificationService.sendToAccounts([otherUid], senderName, preview).catch(() => { /* recipient may be offline */ });
  }

  // Uploads a photo/video/voice clip/document to Cloudinary via an unsigned
  // upload preset (no API secret needed client-side - see
  // environment.cloudinary) and returns its public URL. Cloudinary has no
  // separate "audio" resource type - audio files go through the "video"
  // endpoint, and arbitrary documents go through "raw".
  private async uploadToCloudinary(file: Blob, kind: 'image' | 'video' | 'audio' | 'document'): Promise<string> {
    const { cloudName, uploadPreset } = environment.cloudinary;
    if (!cloudName || cloudName === 'YOUR_CLOUD_NAME' || !uploadPreset || uploadPreset === 'YOUR_UPLOAD_PRESET') {
      throw new Error('Media uploads are not configured yet.');
    }

    const form = new FormData();
    form.append('file', file);
    form.append('upload_preset', uploadPreset);

    const resourceType = kind === 'audio' ? 'video' : kind === 'document' ? 'raw' : kind;
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error('Upload failed - please try again.');

    const data = await res.json();
    return data.secure_url as string;
  }

  // Uploads a photo/video/voice message/document and posts it as a chat
  // message (with an optional text caption) - same chat-doc bookkeeping
  // (preview, unread counter, push) as sendMessage.
  async sendMedia(otherUid: string, file: File, kind: 'image' | 'video' | 'audio' | 'document', caption = '', viewLimit = 0): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    const mediaUrl = await this.uploadToCloudinary(file, kind);
    const text = caption.trim();

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    await addDoc(messagesRef, {
      senderUid: myUid,
      text,
      mediaUrl,
      mediaType: kind,
      ...(kind === 'document' ? { mediaName: file.name, mediaSize: file.size } : {}),
      ...(viewLimit > 0 ? { viewLimit, viewCount: 0 } : {}),
      createdAt: serverTimestamp(),
      expiresAt: this.computeExpiresAt(chatId),
      read: false,
    });

    const preview = viewLimit > 0 ? (
      kind === 'image' ? `📷 Limited view photo (${viewLimit}x)`
      : kind === 'video' ? `🎥 Limited view video (${viewLimit}x)`
      : kind === 'audio' ? `🎤 Limited view voice message (${viewLimit}x)`
      : `📄 Limited view document (${viewLimit}x)`
    ) : text || (
      kind === 'image' ? '📷 Photo'
      : kind === 'video' ? '🎥 Video'
      : kind === 'audio' ? '🎤 Voice message'
      : `📄 ${file.name}`
    );
    await setDoc(doc(this.firestore, 'chats', chatId), {
      participants: [myUid, otherUid].sort(),
      lastMessage: preview,
      lastMessageAt: serverTimestamp(),
      [`unread.${otherUid}`]: increment(1),
      [`hiddenFor.${otherUid}`]: false,
    }, { merge: true });

    const senderName = this.isAdmin
      ? SUPPORT_NAME
      : (getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'New message');
    this.notificationService.sendToAccounts([otherUid], senderName, preview).catch(() => { /* recipient may be offline */ });
  }

  async sendLocation(otherUid: string, lat: number, lng: number): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    await addDoc(messagesRef, {
      senderUid: myUid,
      text: '',
      mediaType: 'location',
      location: { lat, lng },
      createdAt: serverTimestamp(),
      expiresAt: this.computeExpiresAt(chatId),
      read: false,
    });

    await setDoc(doc(this.firestore, 'chats', chatId), {
      participants: [myUid, otherUid].sort(),
      lastMessage: '📍 Location',
      lastMessageAt: serverTimestamp(),
      [`unread.${otherUid}`]: increment(1),
      [`hiddenFor.${otherUid}`]: false,
    }, { merge: true });

    const senderName = this.isAdmin
      ? SUPPORT_NAME
      : (getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'New message');
    this.notificationService.sendToAccounts([otherUid], senderName, '📍 Location').catch(() => {});
  }

  // Posts a call-history entry to the chat (voice/video, answered/missed/
  // declined/busy, plus duration if answered) - same chat-doc bookkeeping
  // (preview, unread counter, push) as sendMessage. Called by CallService
  // once a call ends, from the caller's side only.
  async sendCallLog(otherUid: string, type: 'voice' | 'video', status: 'answered' | 'missed' | 'declined' | 'busy', durationSec: number): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    await addDoc(messagesRef, {
      senderUid: myUid,
      text: '',
      callLog: { type, status, duration: durationSec },
      createdAt: serverTimestamp(),
      expiresAt: this.computeExpiresAt(chatId),
      read: false,
    });

    const callLabel = type === 'video' ? 'Video call' : 'Voice call';
    const preview = status === 'answered'
      ? `📞 ${callLabel}`
      : status === 'missed' ? `📞 Missed ${callLabel.toLowerCase()}`
      : status === 'declined' ? `📞 ${callLabel} declined`
      : `📞 ${callLabel} · Busy`;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      participants: [myUid, otherUid].sort(),
      lastMessage: preview,
      lastMessageAt: serverTimestamp(),
      [`unread.${otherUid}`]: increment(1),
      [`hiddenFor.${otherUid}`]: false,
    }, { merge: true });

    const senderName = this.isAdmin
      ? SUPPORT_NAME
      : (getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'New message');
    this.notificationService.sendToAccounts([otherUid], senderName, preview).catch(() => { /* recipient may be offline */ });
  }

  // Streams every chat the current user is part of - one entry per other
  // participant, with the last message preview and unread count. Powers
  // both the unread badges on the account picker and the Chat Support inbox.
  listenChatList(callback: (chats: ChatSummary[]) => void, onError?: (err: any) => void): Unsubscribe | null {
    const chatsRef = collection(this.firestore, 'chats');
    let unsubscribe: Unsubscribe | null = null;
    let authUnsubscribe: Unsubscribe | null = null;
    let cancelled = false;

    // Firestore permanently kills a listener after it errors (e.g. a
    // permission-denied from rules that have since been fixed). Retry so a
    // page left open across a rules deploy recovers without a manual reload.
    const subscribe = (myUid: string) => {
      unsubscribe = onSnapshot(query(chatsRef, where('participants', 'array-contains', myUid)), snap => {
        const list: ChatSummary[] = snap.docs
          .filter(d => (d.data() as any)['hiddenFor.' + myUid] !== true)
          .map(d => {
            const data = d.data() as any;
            const otherUid = (data.participants ?? []).find((p: string) => p !== myUid) ?? '';
            return {
              uid: otherUid,
              lastMessage: data.lastMessage ?? '',
              lastMessageAt: data.lastMessageAt?.toMillis?.() ?? null,
              // setDoc(..., {merge: true}) with a dotted key like `unread.${uid}`
              // writes a literal field named "unread.<uid>", not a nested
              // `unread: { <uid>: ... }` map - read it back the same way.
              unread: data['unread.' + myUid] ?? 0,
            };
          }).filter(c => c.uid);

        list.sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));
        callback(list);
      }, err => {
        onError?.(err);
        if (!cancelled) setTimeout(() => { if (!cancelled) subscribe(myUid); }, 5000);
      });
    };

    const myUid = this.myUid;
    if (myUid) {
      subscribe(myUid);
    } else {
      // Called before Firebase finishes restoring the saved session (e.g.
      // right after a page reload) - wait for the real auth state instead
      // of giving up, so the inbox isn't permanently stuck empty.
      authUnsubscribe = onAuthStateChanged(getAuth(), user => {
        if (user && !unsubscribe) {
          authUnsubscribe?.();
          subscribe(user.uid);
        }
      });
    }

    return () => {
      cancelled = true;
      authUnsubscribe?.();
      unsubscribe?.();
    };
  }

  // Records whether I'm currently typing, so the other person sees a live
  // "typing…" indicator. Cleared automatically by the page after a pause or
  // when the message is sent.
  async setTyping(otherUid: string, isTyping: boolean): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      [`typing.${myUid}`]: isTyping,
    }, { merge: true });
  }

  // Sets the whole-chat disappearing-messages duration (0 = off). Every new
  // message sent in this chat from now on expires that long after being
  // sent, for both people - same WhatsApp-style whole-chat setting either
  // side can change.
  async setDisappearingDuration(otherUid: string, durationMs: number): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      disappearingDurationMs: durationMs,
      disappearingSetBy: myUid,
      disappearingSetAt: serverTimestamp(),
    }, { merge: true });
  }

  // Synchronous read of the currently-known disappearing-messages duration
  // for this chat (0 = off) - backed by the same cache listenMessages keeps
  // live, so no extra Firestore read is needed just to render the menu.
  getDisappearingDuration(otherUid: string): number {
    const chatId = this.chatIdFor(otherUid);
    return chatId ? (this.disappearingCache.get(chatId) ?? 0) : 0;
  }

  // Streams whether `otherUid` is currently typing to me.
  listenTyping(otherUid: string, callback: (isTyping: boolean) => void): Unsubscribe | null {
    const chatId = this.chatIdFor(otherUid);
    if (!chatId) return null;

    return onSnapshot(doc(this.firestore, 'chats', chatId), snap => {
      // Same dotted-field-name quirk as `unread` above.
      callback(!!(snap.data() as any)?.['typing.' + otherUid]);
    });
  }

  // Clears the unread counter for this chat and marks the other person's
  // messages as read, so their bubbles show the "seen" double-check.
  async markRead(otherUid: string): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      [`unread.${myUid}`]: 0,
    }, { merge: true });

    const messagesRef = collection(this.firestore, 'chats', chatId, 'messages');
    const unreadSnap = await getDocs(query(messagesRef, where('senderUid', '==', otherUid), where('read', '==', false)));
    if (unreadSnap.empty) return;

    const batch = writeBatch(this.firestore);
    unreadSnap.docs.forEach(d => batch.update(d.ref, { read: true }));
    await batch.commit();
  }

  // Removes a message from my view only - the other person still sees it.
  async deleteMessageForMe(otherUid: string, messageId: string): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await updateDoc(doc(this.firestore, 'chats', chatId, 'messages', messageId), {
      deletedFor: arrayUnion(myUid),
    });
  }

  // Wipes a message's content for everyone and marks it as deleted - both
  // sides render a "This message was deleted" placeholder instead.
  async deleteMessageForEveryone(otherUid: string, messageId: string): Promise<void> {
    const chatId = this.chatIdFor(otherUid);
    if (!chatId) return;

    await updateDoc(doc(this.firestore, 'chats', chatId, 'messages', messageId), {
      deletedForEveryone: true,
      text: '',
      mediaUrl: null,
      mediaType: null,
      mediaName: null,
      mediaSize: null,
    });
  }

  // Called by the recipient each time they open a limited-view message
  // (text or media, viewLimit 1/2/3 - user-selectable, not just one).
  // Increments viewCount; once it reaches viewLimit the content is cleared
  // for good (mirrors deleteMessageForEveryone's clearing pattern), but
  // `mediaType` is kept so the resulting "Opened" bubble can still show the
  // right icon. Takes the live message object rather than just its id so it
  // can decide locally whether this view exhausts the budget, with no extra
  // read - safe for 1-on-1 chat, since only the recipient ever calls this.
  async openLimitedMessage(otherUid: string, message: ChatMessage): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId || !message.viewLimit) return;

    const newCount = (message.viewCount ?? 0) + 1;
    const exhausted = newCount >= message.viewLimit;

    await updateDoc(doc(this.firestore, 'chats', chatId, 'messages', message.id), {
      viewCount: newCount,
      ...(exhausted ? { text: '', mediaUrl: null, mediaName: null, mediaSize: null } : {}),
    });
  }

  // Toggles whether I've starred this message - only affects my own view.
  async toggleStarMessage(otherUid: string, messageId: string, star: boolean): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await updateDoc(doc(this.firestore, 'chats', chatId, 'messages', messageId), {
      starredBy: star ? arrayUnion(myUid) : arrayRemove(myUid),
    });
  }

  // Sets (or clears, if `emoji` is null) my emoji reaction on a message -
  // WhatsApp-style, one reaction per person per message.
  async setReaction(otherUid: string, messageId: string, emoji: string | null): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await updateDoc(doc(this.firestore, 'chats', chatId, 'messages', messageId), {
      [`reactions.${myUid}`]: emoji ?? deleteField(),
    });
  }

  // Hides all current messages from my view (the conversation itself stays,
  // and new messages still arrive normally).
  async clearChat(otherUid: string): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      [`clearedAt.${myUid}`]: serverTimestamp(),
    }, { merge: true });
  }

  // Clears my view of the messages and removes this conversation from my
  // chat list - it reappears automatically if the other person sends a new
  // message (see the `hiddenFor.<uid>: false` reset in sendMessage/sendMedia).
  async deleteChat(otherUid: string): Promise<void> {
    const myUid = this.myUid;
    const chatId = this.chatIdFor(otherUid);
    if (!myUid || !chatId) return;

    await setDoc(doc(this.firestore, 'chats', chatId), {
      [`clearedAt.${myUid}`]: serverTimestamp(),
      [`hiddenFor.${myUid}`]: true,
    }, { merge: true });
  }
}