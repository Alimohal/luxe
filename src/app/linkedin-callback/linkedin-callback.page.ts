import { Component, OnInit } from '@angular/core';
import { IonContent } from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { AuthService } from '../services/auth.service';
import { Data } from '../data';
import { NavController } from '@ionic/angular';
import { Alert } from '../alert';

@Component({
  selector: 'app-linkedin-callback',
  template: `<ion-content><div style="display:flex;align-items:center;justify-content:center;height:100%;font-family:sans-serif;color:#666">Signing in with LinkedIn...</div></ion-content>`,
  standalone: true,
  imports: [IonContent]
})
export class LinkedInCallbackPage implements OnInit {
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private data: Data,
    private navCtrl: NavController,
    private alert: Alert
  ) {}

  async ngOnInit() {
    const code  = this.route.snapshot.queryParamMap.get('code');
    const error = this.route.snapshot.queryParamMap.get('error');

    if (error || !code) {
      // If in popup, notify parent of error
      if (window.opener) {
        window.opener.postMessage({ type: 'LINKEDIN_ERROR', error: error ?? 'No code' }, '*');
        window.close();
      } else {
        this.navCtrl.navigateRoot('/sign-in');
      }
      return;
    }

    // If opened as popup, send code to parent window and close
    if (window.opener) {
      window.opener.postMessage({ type: 'LINKEDIN_CODE', code }, '*');
      window.close();
      return;
    }

    // Redirect flow (mobile browser / native) — exchange code directly
    const mode = (localStorage.getItem('luxe-linkedin-mode') as 'signin' | 'signup') || 'signin';
    localStorage.removeItem('luxe-linkedin-mode');
    try {
      const redirectUri = Capacitor.isNativePlatform()
        ? 'http://localhost/linkedin-callback'
        : window.location.origin.includes('localhost')
          ? 'http://localhost:8100/linkedin-callback'
          : `${window.location.origin}/linkedin-callback`;
      const result = await this.authService.signInWithLinkedInCode(code, redirectUri, mode);
      if (result) {
        const { name, email, photo } = result;
        if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
        if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
        if (photo) { this.data.userPhoto = photo; localStorage.setItem('luxe-user-photo', photo); }
        localStorage.setItem('luxe-login-type', 'linkedin');
        this.navCtrl.navigateRoot('/home1');
      }
    } catch (error: any) {
      if (error?.message === 'NO_ACCOUNT') {
        this.alert.showConfirm(
          'Account Not Found',
          `We couldn't find an account linked to this LinkedIn profile. Please sign up first.`,
          'Sign Up',
          () => this.navCtrl.navigateRoot('/sign-up'),
          () => this.navCtrl.navigateRoot('/sign-in')
        );
      } else if (error?.message === 'ACCOUNT_EXISTS') {
        this.alert.showError('A LUXE account already exists with this LinkedIn profile. Please sign in instead.');
        setTimeout(() => this.navCtrl.navigateRoot('/sign-in'), 2000);
      } else {
        this.alert.showError('LinkedIn sign-in failed. Please try again.');
        setTimeout(() => this.navCtrl.navigateRoot(mode === 'signup' ? '/sign-up' : '/sign-in'), 2000);
      }
    }
  }
}
