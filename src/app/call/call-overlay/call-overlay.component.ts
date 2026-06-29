import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  call, closeOutline, micOutline, micOffOutline, videocamOutline,
  videocamOffOutline, cameraReverseOutline, volumeHighOutline, volumeMuteOutline,
} from 'ionicons/icons';
import { CallService, CallSession } from '../../services/call.service';
import { NotificationService } from '../../services/notification.service';
import { avatarInitials, avatarGradient } from '../../utils/avatar';
import { playRingtone, stopRingtone, playRingback, stopRingback } from '../../utils/sound';

// Always mounted at the app root (see app.component.html) - renders nothing
// until CallService reports an active call, then covers the whole screen for
// the outgoing/incoming/connected phases of a voice or video call.
@Component({
  selector: 'app-call-overlay',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './call-overlay.component.html',
  styleUrls: ['./call-overlay.component.scss'],
})
export class CallOverlayComponent implements OnDestroy {

  call: CallSession | null = null;
  speakerOn = true;
  durationLabel = '00:00';
  errorToast: string | null = null;

  private unsubscribe: () => void;
  private lastPhase: CallSession['phase'] | null = null;
  private durationTimer: ReturnType<typeof setInterval> | null = null;
  private errorToastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private callService: CallService, private notificationService: NotificationService) {
    addIcons({
      call, 'close-outline': closeOutline, 'mic-outline': micOutline, 'mic-off-outline': micOffOutline,
      'videocam-outline': videocamOutline, 'videocam-off-outline': videocamOffOutline,
      'camera-reverse-outline': cameraReverseOutline, 'volume-high-outline': volumeHighOutline,
      'volume-mute-outline': volumeMuteOutline,
    });

    this.unsubscribe = this.callService.onStateChange(session => this.onSession(session));

    // A call-ring push notification was tapped - if the in-app listener
    // hasn't already surfaced this call (app was fully backgrounded), fetch
    // it directly.
    this.notificationService.onCallClick(data => {
      if (data?.callId) this.callService.loadIncomingCall(data.callId);
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe();
    this.stopDurationTimer();
    stopRingtone();
    stopRingback();
    if (this.errorToastTimer) clearTimeout(this.errorToastTimer);
  }

  private onSession(session: CallSession | null): void {
    this.call = session;

    const phase = session?.phase ?? null;
    if (phase !== this.lastPhase) {
      if (phase === 'incoming') { stopRingback(); playRingtone(); }
      else if (phase === 'outgoing') { stopRingtone(); playRingback(); }
      else { stopRingtone(); stopRingback(); }

      if (phase === 'connected' && session?.startedAt) this.startDurationTimer(session.startedAt);
      else this.stopDurationTimer();

      this.lastPhase = phase;
    }
  }

  get initials(): string {
    return avatarInitials(this.call?.otherName ?? null, null);
  }

  get avatarStyle(): { background: string } {
    return { background: avatarGradient(this.call?.otherUid ?? '') };
  }

  private startDurationTimer(startedAt: number): void {
    this.stopDurationTimer();
    const tick = () => {
      const secs = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const m = Math.floor(secs / 60).toString().padStart(2, '0');
      const s = (secs % 60).toString().padStart(2, '0');
      this.durationLabel = `${m}:${s}`;
    };
    tick();
    this.durationTimer = setInterval(tick, 1000);
  }

  private stopDurationTimer(): void {
    if (this.durationTimer) {
      clearInterval(this.durationTimer);
      this.durationTimer = null;
    }
    this.durationLabel = '00:00';
  }

  private showError(message: string): void {
    this.errorToast = message;
    if (this.errorToastTimer) clearTimeout(this.errorToastTimer);
    this.errorToastTimer = setTimeout(() => { this.errorToast = null; }, 4000);
  }

  async accept(): Promise<void> {
    const callId = this.call?.callId;
    if (!callId) return;
    try {
      await this.callService.acceptCall(callId);
    } catch (e: any) {
      this.showError(e?.message || 'Could not join the call.');
      await this.callService.declineCall(callId);
    }
  }

  decline(): void {
    const callId = this.call?.callId;
    if (callId) this.callService.declineCall(callId);
  }

  hangUp(): void {
    if (this.call?.phase === 'outgoing') this.callService.cancelCall();
    else this.callService.endCall();
  }

  toggleMute(): void {
    this.callService.toggleMute();
  }

  toggleVideo(): void {
    this.callService.toggleVideo();
  }

  switchCamera(): void {
    this.callService.switchCamera();
  }

  // Cosmetic only - there's no web API for routing audio output to a
  // speaker vs. earpiece, this just reflects intent in the UI.
  toggleSpeaker(): void {
    this.speakerOn = !this.speakerOn;
  }
}
