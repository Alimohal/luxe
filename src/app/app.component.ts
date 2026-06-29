import { Component, OnInit } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { App } from '@capacitor/app';
import { NotificationService } from './services/notification.service';
import { AuthService } from './services/auth.service';
import { CallService } from './services/call.service';
import { CallOverlayComponent } from './call/call-overlay/call-overlay.component';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet, CallOverlayComponent],
})
export class AppComponent implements OnInit {
  constructor(
    private notificationService: NotificationService,
    private authService: AuthService,
    private callService: CallService,
  ) {}

  ngOnInit() {
    this.authService.initialize().catch(() => {});
    this.notificationService.initialize().catch(() => {});
    this.initCallDeepLinks();
  }

  // Handles the `luxe://call?callId=...` deep link launched by the native
  // full-screen incoming-call notification (CallNotificationServiceExtension),
  // for both cold-start (getLaunchUrl) and already-running (appUrlOpen) cases.
  private initCallDeepLinks(): void {
    App.addListener('appUrlOpen', event => this.handleCallUrl(event.url));

    App.getLaunchUrl().then(launch => {
      if (launch?.url) this.handleCallUrl(launch.url);
    }).catch(() => {});
  }

  private handleCallUrl(url: string): void {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return;
    }
    if (parsed.protocol !== 'luxe:' || parsed.hostname !== 'call') return;

    const callId = parsed.searchParams.get('callId');
    if (callId) this.callService.loadIncomingCall(callId).catch(() => {});
  }
}
