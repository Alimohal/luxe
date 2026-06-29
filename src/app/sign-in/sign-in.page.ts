import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IonContent, IonIcon, NavController } from '@ionic/angular/standalone';
import { LottieDirective, AnimationOptions } from 'ngx-lottie';
import { Alert } from '../alert';
import { AuthService } from '../services/auth.service';
import { OtpService } from '../services/otp.service';
import { Data } from '../data';
import { EvasiveButtonDirective } from '../utils/evasive-button.directive';

import { addIcons } from 'ionicons';
import {
  eyeOutline,
  eyeOffOutline,
  mailOutline,
  lockClosedOutline,
  logoGoogle,
  logoFacebook,
  logoLinkedin,
  bagHandle,
  mail,
  personCircleOutline,
  personAddOutline,
  keyOutline,
  reloadOutline,
  checkmarkCircleOutline,
  closeOutline,
  closeCircleOutline,
  informationCircleOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-sign-in',
  templateUrl: './sign-in.page.html',
  styleUrls: ['./sign-in.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    CommonModule,
    ReactiveFormsModule,
    LottieDirective,
    EvasiveButtonDirective
  ]
})
export class SignInPage implements OnInit {

  form: FormGroup;

  get email(): string { return this.form.get('email')!.value ?? ''; }
  get password(): string { return this.form.get('password')!.value ?? ''; }

  showPassword: boolean = false;
  focusedField: string = '';

  passwordStrength = '';
  passwordStrengthValue = 0;

  get condMinLength(): boolean { return this.password.length >= 8; }
  get condUppercase(): boolean { return /[A-Z]/.test(this.password); }
  get condNumber(): boolean    { return /[0-9]/.test(this.password); }
  get condSpecial(): boolean   { return /[^A-Za-z0-9]/.test(this.password); }

  emailError: boolean = false;
  emailFormatError: boolean = false;
  passwordError: boolean = false;
  emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  errorAnimOptions: AnimationOptions = { path: 'assets/lottie/error404.json', loop: true, autoplay: true };
  successAnimOptions: AnimationOptions = { path: 'assets/lottie/success.json', loop: false, autoplay: true };

  googleName  = '';
  googleEmail = '';
  googlePhoto = '';

  facebookName  = '';
  facebookEmail = '';
  facebookPhoto = '';

  forgotSending = false;

  // OTP flow
  showOtpScreen  = false;
  otpEmail       = '';
  otpDigits      = ['', '', '', '', '', ''];
  otpSending     = false;
  otpVerifying   = false;
  otpError       = false;
  otpCooldown    = 0;
  private otpCooldownTimer: any;

  // Email link flow
  linkSending    = false;
  linkSent       = false;


  get isValidEmail(): boolean {
    return this.emailRegex.test(this.email.trim());
  }

  constructor(private navCtrl: NavController, private fb: FormBuilder, public alert: Alert, private authService: AuthService, private data: Data, private otpService: OtpService) {
    this.form = this.fb.group({
      email:    ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });

    addIcons({
      'eye-outline': eyeOutline,
      'eye-off-outline': eyeOffOutline,
      'mail-outline': mailOutline,
      'lock-closed-outline': lockClosedOutline,
      'logo-google': logoGoogle,
      'logo-facebook': logoFacebook,
      'logo-linkedin': logoLinkedin,
      'bag-handle': bagHandle,
      'mail': mail,
      'person-circle-outline': personCircleOutline,
      'person-add-outline': personAddOutline,
      'key-outline': keyOutline,
      'reload-outline': reloadOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'close-outline': closeOutline,
      'close-circle-outline': closeCircleOutline,
      'information-circle-outline': informationCircleOutline
    });
  }

  async ngOnInit(): Promise<void> {
    // A Google sign-up/sign-in attempt elsewhere found this email already has
    // a password account - prompt for the password here to link them.
    if (this.authService.pendingGoogleEmail) {
      this.form.get('email')!.setValue(this.authService.pendingGoogleEmail);
      this.alert.showError('This email is already registered. Enter your password below to sign in and link your Google account automatically.');
    }

    if (this.authService.isEmailLink()) {
      try {
        const success = await this.authService.completeEmailLinkSignIn();
        if (success) {
          const user = this.authService.getCurrentUser();
          if (user?.email) { this.data.userEmail = user.email; localStorage.setItem('luxe-user-email', user.email); }
          if (user?.displayName) { this.data.userName = user.displayName; localStorage.setItem('luxe-user-name', user.displayName); }
          localStorage.setItem('luxe-login-type', 'email');
          this.alert.showSuccess('Signed in successfully!');
          setTimeout(() => this.navCtrl.navigateRoot('/home1'), 1500);
        }
      } catch { /* ignored */ }
      return;
    }

    // Handle Google / Facebook redirect result (mobile browser returns here after auth)
    try {
      const redirectResult = await this.authService.getSocialRedirectResult();
      if (!redirectResult) return;

      if (redirectResult.isNewUser) {
        await this.rejectUnregisteredSocialAccount();
        return;
      }

      if (redirectResult.provider === 'facebook') {
        const { user, accessToken } = redirectResult;
        const name  = (user.displayName ?? user.email ?? '').replace(/\s*\(web\)\s*/gi, '').trim() || 'Facebook User';
        const email = user.email ?? '';
        const fbProvider = user.providerData.find(p => p.providerId === 'facebook.com');
        const fbUid = fbProvider?.uid ?? user.uid;
        const photo = accessToken && fbUid
          ? `https://graph.facebook.com/${fbUid}/picture?height=200&width=200&access_token=${accessToken}`
          : (user.photoURL ?? '');

        this.facebookName  = name;
        this.facebookEmail = email;
        this.facebookPhoto = photo;

        this.alert.showConfirm(
          'Continue as Facebook',
          `${name}\n${email}`,
          'Continue',
          () => {
            if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
            if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
            if (photo) { this.data.userPhoto = photo; localStorage.setItem('luxe-user-photo', photo); }
            localStorage.setItem('luxe-login-type', 'facebook');
            this.navCtrl.navigateRoot('/home1');
          },
          () => {}
        );
      } else if (redirectResult.provider === 'google') {
        const { user } = redirectResult;
        const name  = user.displayName ?? user.email ?? 'Google User';
        const email = user.email ?? '';
        const photo = user.photoURL ?? '';

        this.googleName  = name;
        this.googleEmail = email;
        this.googlePhoto = photo;

        this.alert.showConfirm(
          'Continue as',
          `${name}\n${email}`,
          'Continue',
          () => {
            if (user.displayName) { this.data.userName  = user.displayName; localStorage.setItem('luxe-user-name',  user.displayName); }
            if (email)            { this.data.userEmail = email;             localStorage.setItem('luxe-user-email', email); }
            if (photo)            { this.data.userPhoto  = photo;            localStorage.setItem('luxe-user-photo', photo); }
            localStorage.setItem('luxe-login-type', 'google');
            this.navCtrl.navigateRoot('/home1');
          },
          () => {}
        );
      }
    } catch (error: any) {
      if (error?.message === 'LINK_WITH_PASSWORD') {
        this.form.get('email')!.setValue(error?.email ?? '');
        const providerName = error?.provider === 'google' ? 'Google' : 'Facebook';
        this.alert.showError(`This email is already registered. Enter your password below to sign in and link your ${providerName} account automatically.`);
      }
    }
  }

  ionViewWillEnter(): void {
    const savedName  = localStorage.getItem('luxe-user-name');
    const savedEmail = localStorage.getItem('luxe-user-email');
    const savedPhoto = localStorage.getItem('luxe-user-photo');
    const savedType  = localStorage.getItem('luxe-login-type');

    if (savedType === 'google' && savedName && savedEmail) {
      this.googleName  = savedName;
      this.googleEmail = savedEmail;
      this.googlePhoto = savedPhoto ?? '';

      this.alert.showConfirm(
        'Continue as',
        `${savedName}\n${savedEmail}`,
        'Continue',
        () => {
          this.data.userName  = savedName;
          this.data.userEmail = savedEmail;
          if (savedPhoto) this.data.userPhoto = savedPhoto;
          this.navCtrl.navigateRoot('/home1');
        },
        () => {
          localStorage.removeItem('luxe-login-type');
          this.googleName  = '';
          this.googleEmail = '';
          this.googlePhoto = '';
        }
      );
    } else if (savedType === 'facebook' && savedName && savedEmail) {
      this.facebookName  = savedName;
      this.facebookEmail = savedEmail;
      this.facebookPhoto = savedPhoto ?? '';

      this.alert.showConfirm(
        'Continue as Facebook',
        `${savedName}\n${savedEmail}`,
        'Continue',
        () => {
          this.data.userName  = savedName;
          this.data.userEmail = savedEmail;
          if (savedPhoto) this.data.userPhoto = savedPhoto;
          this.navCtrl.navigateRoot('/home1');
        },
        () => {
          localStorage.removeItem('luxe-login-type');
          this.facebookName  = '';
          this.facebookEmail = '';
          this.facebookPhoto = '';
        }
      );
    }
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  checkStrength(): void {
    const pass = this.password;
    let strength = 0;
    if (pass.length >= 6)           strength++;
    if (/[A-Z]/.test(pass))         strength++;
    if (/[0-9]/.test(pass))         strength++;
    if (/[^A-Za-z0-9]/.test(pass))  strength++;
    this.passwordStrengthValue = strength;
    if (strength <= 1)       this.passwordStrength = 'Weak';
    else if (strength === 2) this.passwordStrength = 'Medium';
    else if (strength === 3) this.passwordStrength = 'Strong';
    else                     this.passwordStrength = 'Very Strong';
  }

  hasValue(value: string | null | undefined): boolean {
    return !!value && value.trim().length > 0;
  }

  setFocus(field: string): void {
    this.focusedField = field;

    // ✅ Clear error when user starts typing
    if (field === 'email') { this.emailError = false; this.emailFormatError = false; }
    if (field === 'password') this.passwordError = false;
  }

  clearFocus(): void {
    this.focusedField = '';
  }

  private clearErrorsAfterShake(): void {
    setTimeout(() => {
      this.emailError       = false;
      this.emailFormatError = false;
      this.passwordError    = false;
    }, 420);
  }

  async signIn(): Promise<void> {
    this.emailError = false;
    this.emailFormatError = false;
    this.passwordError = false;

    if (!this.hasValue(this.email) && !this.hasValue(this.password)) {
      this.emailError = true;
      this.passwordError = true;
      this.alert.showError('Please enter your email and password.');
      this.clearErrorsAfterShake();
      return;
    }

    if (!this.hasValue(this.email)) {
      this.emailError = true;
      this.alert.showError('Please enter your email address.');
      this.clearErrorsAfterShake();
      return;
    }

    if (!this.isValidEmail) {
      this.emailFormatError = true;
      this.alert.showError('Please enter a valid email (e.g. name@example.com).');
      this.clearErrorsAfterShake();
      return;
    }

    if (!this.hasValue(this.password)) {
      this.passwordError = true;
      this.alert.showError('Please enter your password.');
      this.clearErrorsAfterShake();
      return;
    }

    try {
      const result = await this.authService.signInWithEmail(this.email.trim(), this.password);
      const user = result.user;

      if (user.displayName) { this.data.userName  = user.displayName; localStorage.setItem('luxe-user-name',  user.displayName); }
      if (user.email)       { this.data.userEmail = user.email;        localStorage.setItem('luxe-user-email', user.email); }
      if (user.photoURL)    { this.data.userPhoto  = user.photoURL;    localStorage.setItem('luxe-user-photo', user.photoURL); }
      this.alert.showSuccess('Sign in successful! Welcome back.');
      setTimeout(() => this.navCtrl.navigateRoot('/home1'), 2000);
    } catch (error: any) {
      const code = error?.code ?? '';
      if (code === 'auth/user-not-found') {
        this.emailError = true;
        this.alert.showConfirm(
          'Account Not Found',
          `No account exists for ${this.email.trim()}. Would you like to create one?`,
          'Sign Up',
          () => this.navCtrl.navigateForward('/sign-up'),
        );
        this.clearErrorsAfterShake();
      } else if (code === 'auth/wrong-password') {
        this.passwordError = true;
        this.alert.showError('Incorrect password. Please try again.');
        this.clearErrorsAfterShake();
      } else if (code === 'auth/invalid-credential') {
        // Newer Firebase combines user-not-found + wrong-password into this
        this.emailError = true;
        this.passwordError = true;
        this.alert.showConfirm(
          'Account Not Found',
          `No account found for ${this.email.trim()}. Would you like to sign up?`,
          'Sign Up',
          () => this.navCtrl.navigateForward('/sign-up'),
        );
        this.clearErrorsAfterShake();
      } else if (code === 'auth/too-many-requests') {
        this.alert.showError('Too many failed attempts. Please try again later.');
      } else {
        this.alert.showError(error?.message ?? 'Sign in failed. Please try again.');
      }
    }
  }

  private async rejectUnregisteredSocialAccount(): Promise<void> {
    try { await this.authService.deleteCurrentUser(); } catch { try { await this.authService.signOut(); } catch { /* ignored */ } }
    localStorage.removeItem('luxe-login-type');
    this.alert.showConfirm(
      'Account Not Found',
      `We couldn't find an account linked to this profile. Please sign up first.`,
      'Sign Up',
      () => this.navCtrl.navigateForward('/sign-up'),
    );
  }

  async signInWithGoogle(): Promise<void> {
    this.alert.close();
    try {
      const result = await this.authService.signInWithGoogle();
      if (!result?.user) return; // mobile browser redirect — page is navigating away
      const user = result.user;

      if (this.authService.isNewUserFromResult(result)) {
        await this.rejectUnregisteredSocialAccount();
        return;
      }

      const name  = user.displayName ?? user.email ?? 'Google User';
      const email = user.email ?? '';
      const photo = user.photoURL ?? '';

      this.googleName  = name;
      this.googleEmail = email;
      this.googlePhoto = photo;

      this.alert.showConfirm(
        'Continue as',
        `${name}\n${email}`,
        'Continue',
        () => {
          if (user.displayName) { this.data.userName  = user.displayName; localStorage.setItem('luxe-user-name',  user.displayName); }
          if (email)            { this.data.userEmail = email;             localStorage.setItem('luxe-user-email', email); }
          if (photo)            { this.data.userPhoto  = photo;            localStorage.setItem('luxe-user-photo', photo); }
          localStorage.setItem('luxe-login-type', 'google');
          this.navCtrl.navigateRoot('/home1');
        },
        () => { /* user cancelled — stay on sign-in page */ }
      );
    } catch (error: any) {
      if (error?.message === 'LINK_WITH_PASSWORD') {
        this.form.get('email')!.setValue(error?.email ?? '');
        this.alert.showError('This email is already registered. Enter your password below to sign in and link your Google account automatically.');
      } else {
        this.alert.showError(error?.message ?? 'Google sign-in failed. Please try again.');
      }
    }
  }

  async signInWithLinkedIn(): Promise<void> {
    this.alert.close();
    this.authService.signInWithLinkedIn('signin');
    // For desktop popup flow — wait for the code to come back via postMessage
    if (!navigator.userAgent.match(/Android|iPhone|iPad|iPod/i) && !window.location.pathname.includes('linkedin-callback')) {
      const code = await this.authService.waitForLinkedInCode();
      if (!code) { this.alert.showError('LinkedIn sign-in cancelled or timed out.'); return; }
      try {
        const redirectUri = window.location.origin.includes('localhost') ? 'http://localhost:8100/linkedin-callback' : `${window.location.origin}/linkedin-callback`;
        const result = await this.authService.signInWithLinkedInCode(code, redirectUri, 'signin');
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
            () => this.navCtrl.navigateForward('/sign-up'),
          );
        } else {
          this.alert.showError('LinkedIn sign-in failed. Please try again.');
        }
      }
    }
  }

  async signInWithFacebook(): Promise<void> {
    this.alert.close();
    localStorage.removeItem('luxe-login-type');
    try {
      const { user, accessToken, isNewUser } = await this.authService.signInWithFacebook();
      if (!user) return; // mobile browser redirect — page is navigating away

      if (isNewUser) {
        await this.rejectUnregisteredSocialAccount();
        return;
      }

      const name  = (user.displayName ?? user.email ?? '').replace(/\s*\(web\)\s*/gi, '').trim() || 'Facebook User';
      const email = user.email ?? '';
      const fbProvider = user.providerData.find(p => p.providerId === 'facebook.com');
      const fbUid = fbProvider?.uid ?? user.uid;
      const photo = accessToken && fbUid
        ? `https://graph.facebook.com/${fbUid}/picture?height=200&width=200&access_token=${accessToken}`
        : (user.photoURL ?? '');

      this.facebookName  = name;
      this.facebookEmail = email;
      this.facebookPhoto = photo;

      this.alert.showConfirm(
        'Continue as Facebook',
        `${name}\n${email}`,
        'Continue',
        () => {
          if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
          if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
          if (photo) { this.data.userPhoto = photo; localStorage.setItem('luxe-user-photo', photo); }
          localStorage.setItem('luxe-login-type', 'facebook');
          this.navCtrl.navigateRoot('/home1');
        },
        () => {}
      );
    } catch (error: any) {
      if (error?.message === 'LINK_WITH_PASSWORD') {
        this.form.get('email')!.setValue(error?.email ?? '');
        this.alert.showError('This email is already registered. Enter your password below to sign in and link your Facebook account automatically.');
      } else {
        this.alert.showError(error?.message ?? 'Facebook sign-in failed. Please try again.');
      }
    }
  }

  async sendLoginLink(): Promise<void> {
    if (!this.isValidEmail || this.linkSending) return;
    this.linkSending = true;
    try {
      await this.authService.sendEmailLink(this.email.trim());
      this.linkSent    = true;
      this.linkSending = false;
    } catch (e: any) {
      this.linkSending = false;
      this.alert.showError(e?.message ?? 'Failed to send login link. Please try again.');
    }
  }

  async forgotPassword(): Promise<void> {
    if (this.forgotSending) return;

    if (!this.hasValue(this.email)) {
      this.emailError = true;
      this.alert.showError('Enter your email address above, then tap "Forgot Password?" to receive a reset link.');
      this.clearErrorsAfterShake();
      return;
    }
    if (!this.isValidEmail) {
      this.emailFormatError = true;
      this.alert.showError('Please enter a valid email (e.g. name@example.com).');
      this.clearErrorsAfterShake();
      return;
    }

    this.forgotSending = true;
    try {
      await this.authService.sendPasswordReset(this.email.trim());
      this.alert.showSuccess(`Password reset link sent to ${this.email.trim()}. Check your inbox to set a new password.`);
    } catch (error: any) {
      const code = error?.code ?? '';
      if (code === 'auth/user-not-found') {
        this.emailError = true;
        this.alert.showConfirm(
          'Account Not Found',
          `No account exists for ${this.email.trim()}. Would you like to create one?`,
          'Sign Up',
          () => this.navCtrl.navigateForward('/sign-up'),
        );
        this.clearErrorsAfterShake();
      } else {
        this.alert.showError(error?.message ?? 'Failed to send reset link. Please try again.');
      }
    }
    this.forgotSending = false;
  }

  async sendOtp(): Promise<void> {
    if (!this.isValidEmail || this.otpSending || this.otpCooldown > 0) return;
    this.otpSending = true;
    try {
      this.otpEmail  = this.email.trim();
      await this.otpService.send(this.otpEmail);
      this.otpDigits    = ['', '', '', '', '', ''];
      this.otpError     = false;
      this.showOtpScreen = true;
      this.startOtpCooldown();
    } catch (e: any) {
      this.alert.showError(e?.message ?? 'Failed to send OTP. Please try again.');
    }
    this.otpSending = false;
  }

  private startOtpCooldown() {
    this.otpCooldown = 60;
    clearInterval(this.otpCooldownTimer);
    this.otpCooldownTimer = setInterval(() => {
      this.otpCooldown--;
      if (this.otpCooldown <= 0) clearInterval(this.otpCooldownTimer);
    }, 1000);
  }

  isOtpActive(index: number): boolean {
    return !this.otpDigits[index] && this.otpDigits.slice(0, index).every(d => d !== '');
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const val   = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[index] = val;
    this.otpError = false;
    if (val && index < 5) {
      const boxes = document.querySelectorAll<HTMLInputElement>('.otp-box');
      boxes[index + 1]?.focus();
    }
    if (this.otpDigits.every(d => d !== '')) this.verifyOtp();
  }

  onOtpKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      const boxes = document.querySelectorAll<HTMLInputElement>('.otp-box');
      boxes[index - 1]?.focus();
    }
  }

  async verifyOtp(): Promise<void> {
    const code = this.otpDigits.join('');
    if (code.length < 6) return;
    this.otpVerifying = true;
    await new Promise(r => setTimeout(r, 600));
    if (this.otpService.verify(code)) {
      this.otpService.clear();
      this.showOtpScreen = false;
      localStorage.setItem('luxe-user-email', this.otpEmail);
      this.data.userEmail = this.otpEmail;
      localStorage.setItem('luxe-login-type', 'email');
      this.alert.showSuccess('Signed in successfully!');
      setTimeout(() => this.navCtrl.navigateRoot('/home1'), 1500);
    } else {
      this.otpError  = true;
      this.otpDigits = ['', '', '', '', '', ''];
      setTimeout(() => {
        document.querySelector<HTMLInputElement>('.otp-box')?.focus();
      }, 50);
    }
    this.otpVerifying = false;
  }

  closeOtpScreen(): void {
    this.showOtpScreen = false;
    this.otpService.clear();
    clearInterval(this.otpCooldownTimer);
  }

  goToSignUp(): void {
    this.navCtrl.navigateForward('/sign-up');
  }

}