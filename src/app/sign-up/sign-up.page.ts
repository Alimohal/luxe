import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Alert } from '../alert';
import { AuthService } from '../services/auth.service';
import { OtpService } from '../services/otp.service';
import { Data } from '../data';
import { EvasiveButtonDirective } from '../utils/evasive-button.directive';

import {
  IonContent,
  IonIcon,
  NavController
} from '@ionic/angular/standalone';

import { Camera } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

import { LottieDirective, AnimationOptions } from 'ngx-lottie';

import { addIcons } from 'ionicons';
import {
  personOutline,
  mailOutline,
  lockClosedOutline,
  eyeOutline,
  eyeOffOutline,
  cameraOutline,
  imagesOutline,
  pencil,
  logoGoogle,
  logoApple,
  logoFacebook,
  logoLinkedin,
  diamondOutline,
  bagOutline,
  bagHandle,
  personCircleOutline,
  personAddOutline,
  checkmarkCircleOutline,
  keyOutline,
  reloadOutline,
  closeOutline,
  closeCircleOutline,
  informationCircleOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-sign-up',
  templateUrl: './sign-up.page.html',
  styleUrls: ['./sign-up.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    CommonModule,
    FormsModule,
    LottieDirective,
    EvasiveButtonDirective
  ]
})
export class SignUpPage implements OnInit, OnDestroy {

  @ViewChild('videoEl') videoEl!: ElementRef<HTMLVideoElement>;

  // ===== FORM FIELDS =====
  private _fullName = '';
  private _email = '';
  private _password = '';
  private _confirmPassword = '';

  get fullName(): string { return this._fullName; }
  set fullName(v: string) {
    this._fullName = v;
    console.log('[Sign-Up] name:', v, '| email:', this._email, '| password:', this._password, '| confirm:', this._confirmPassword);
  }

  get email(): string { return this._email; }
  set email(v: string) {
    this._email = v;
    console.log('[Sign-Up] name:', this._fullName, '| email:', v, '| password:', this._password, '| confirm:', this._confirmPassword);
  }

  get password(): string { return this._password; }
  set password(v: string) {
    this._password = v;
    console.log('[Sign-Up] name:', this._fullName, '| email:', this._email, '| password:', v, '| confirm:', this._confirmPassword);
  }

  get confirmPassword(): string { return this._confirmPassword; }
  set confirmPassword(v: string) {
    this._confirmPassword = v;
    console.log('[Sign-Up] name:', this._fullName, '| email:', this._email, '| password:', this._password, '| confirm:', v);
  }

  // ===== TOGGLES =====
  showPassword = false;
  showConfirmPassword = false;

  // ===== PASSWORD STRENGTH =====
  passwordStrength = '';
  passwordStrengthValue = 0;

  get condMinLength(): boolean { return this.password.length >= 8; }
  get condUppercase(): boolean { return /[A-Z]/.test(this.password); }
  get condNumber(): boolean    { return /[0-9]/.test(this.password); }
  get condSpecial(): boolean   { return /[^A-Za-z0-9]/.test(this.password); }
  get allConditionsMet(): boolean { return this.condMinLength && this.condUppercase && this.condNumber && this.condSpecial; }

  // ===== CHECKBOX =====
  agree = false;

  // ===== PROFILE IMAGE =====
  profileImage: string | null = null;
  showPickerOptions = false;
  showCameraPreview = false;
  private mediaStream: MediaStream | null = null;

  // ===== ERROR FLAGS =====
  nameError = false;
  emailError = false;
  emailFormatError = false;
  passwordError = false;
  confirmPasswordError = false;
  agreeError = false;

  private readonly emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  get isValidEmail(): boolean {
    return this.emailRegex.test(this.email.trim());
  }

  // ===== LOADING STATE =====
  isLoading = false;

  errorAnimOptions: AnimationOptions = { path: 'assets/lottie/error404.json', loop: true, autoplay: true };

  googleName  = '';
  googleEmail = '';
  googlePhoto = '';

  facebookName  = '';
  facebookEmail = '';
  facebookPhoto = '';

  // OTP flow
  showOtpScreen = false;
  otpDigits     = ['', '', '', '', '', ''];
  otpSending    = false;
  otpVerifying  = false;
  otpError      = false;
  otpCooldown   = 0;
  private otpCooldownTimer: any;

  // ===== POST-SOCIAL-AUTH PASSWORD SUGGESTION =====
  showPasswordOffer      = false;
  offerProviderLabel     = '';
  offerUserName          = '';
  offerUserEmail         = '';
  offerUserPhoto         = '';
  offerPassword          = '';
  offerConfirmPassword   = '';
  offerShowPassword      = false;
  offerShowConfirmPassword = false;
  offerPasswordError     = '';
  offerSaving            = false;
  private offerNavigateAfter: (() => void) | null = null;

  constructor(public navCtrl: NavController, public alert: Alert, private authService: AuthService, private otpService: OtpService, private data: Data) {
    addIcons({
      bagHandle, cameraOutline, imagesOutline, pencil, personOutline,
      mailOutline, lockClosedOutline, logoGoogle, logoApple,
      logoFacebook, logoLinkedin, bagOutline, eyeOutline, eyeOffOutline,
      diamondOutline, personCircleOutline, personAddOutline,
      checkmarkCircleOutline, keyOutline, reloadOutline,
      closeOutline, closeCircleOutline, informationCircleOutline
    });
  }

  async ngOnInit(): Promise<void> {
    // Handle Google / Facebook redirect result (mobile browser returns here after auth)
    try {
      const redirectResult = await this.authService.getSocialRedirectResult();
      if (!redirectResult) return;

      if (!redirectResult.isNewUser) {
        const providerLabel = redirectResult.provider === 'facebook' ? 'Facebook' : 'Google';
        await this.rejectExistingSocialAccount(providerLabel);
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

        this.startSocialSignupFlow({ providerLabel: 'Facebook', confirmTitle: 'Continue as Facebook', name, email, photo, loginType: 'facebook' });
      } else if (redirectResult.provider === 'google') {
        const { user } = redirectResult;
        const name  = user.displayName ?? user.email ?? 'Google User';
        const email = user.email ?? '';
        const photo = user.photoURL ?? '';

        this.googleName  = name;
        this.googleEmail = email;
        this.googlePhoto = photo;

        this.startSocialSignupFlow({ providerLabel: 'Google', confirmTitle: 'Continue as', name, email, photo, loginType: 'google' });
      }
    } catch (error: any) {
      if (error?.message === 'LINK_WITH_PASSWORD') {
        this.navCtrl.navigateBack('/sign-in');
      }
    }
  }

  // ===== TOGGLES =====
  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  // ===== FOCUS TRACKING (mirrors sign-in pattern) =====
  focusedField = '';

  setFocus(field: string): void {
    this.focusedField = field;
    this.clearError(field);
  }

  clearFocus(): void {
    this.focusedField = '';
  }

  hasValue(value: string): boolean {
    return !!value && value.trim().length > 0;
  }

  // ===== CLEAR ERROR ON FOCUS =====
  clearError(field: string) {
    if (field === 'name')            this.nameError = false;
    if (field === 'email')           { this.emailError = false; this.emailFormatError = false; }
    if (field === 'password')        this.passwordError = false;
    if (field === 'confirmPassword') this.confirmPasswordError = false;
  }

  // ===== PASSWORD STRENGTH =====
  checkStrength() {
    const pass = this.password;
    let strength = 0;

    if (pass.length >= 6)            strength++;
    if (/[A-Z]/.test(pass))          strength++;
    if (/[0-9]/.test(pass))          strength++;
    if (/[^A-Za-z0-9]/.test(pass))   strength++;

    this.passwordStrengthValue = strength;

    if (strength <= 1)      this.passwordStrength = 'Weak';
    else if (strength === 2) this.passwordStrength = 'Medium';
    else if (strength === 3) this.passwordStrength = 'Strong';
    else                     this.passwordStrength = 'Very Strong';
  }

  // ===== PASSWORDS MATCH =====
  passwordsMatch() {
    return this.password === this.confirmPassword;
  }

  // ===== CAMERA / GALLERY =====
  openPickerOptions() {
    this.showPickerOptions = !this.showPickerOptions;
  }

  async takePhoto() {
    this.showPickerOptions = false;
    if (Capacitor.getPlatform() !== 'web') {
      try {
        const result = await Camera.takePhoto({ quality: 90 });
        this.profileImage = result.webPath
          ?? (result.thumbnail ? `data:image/jpeg;base64,${result.thumbnail}` : null);
      } catch { /* user cancelled */ }
      return;
    }
    // Mobile browser: use capture attribute so native camera app opens
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('capture', 'environment');
      input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => { this.profileImage = reader.result as string; };
        reader.readAsDataURL(file);
      };
      input.click();
      return;
    }
    // Desktop web: open live webcam preview
    await this.startWebcam();
  }

  async startWebcam() {
    this.showCameraPreview = true;
    setTimeout(async () => {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
        this.videoEl.nativeElement.srcObject = this.mediaStream;
      } catch {
        this.showCameraPreview = false;
      }
    }, 50);
  }

  captureFrame() {
    const video = this.videoEl.nativeElement;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    this.profileImage = canvas.toDataURL('image/jpeg', 0.9);
    this.stopWebcam();
  }

  stopWebcam() {
    this.mediaStream?.getTracks().forEach(t => t.stop());
    this.mediaStream = null;
    this.showCameraPreview = false;
  }

  ngOnDestroy() {
    this.stopWebcam();
    clearInterval(this.otpCooldownTimer);
  }

  async chooseFromGallery() {
    this.showPickerOptions = false;
    try {
      const result = await Camera.chooseFromGallery({ quality: 90 });
      if (result.results.length > 0) {
        const photo = result.results[0];
        this.profileImage = photo.webPath
          ?? (photo.thumbnail ? `data:image/jpeg;base64,${photo.thumbnail}` : null);
      }
    } catch { /* user cancelled */ }
  }

  // ===== CREATE ACCOUNT =====
  private clearErrorsAfterShake(): void {
    setTimeout(() => {
      this.nameError            = false;
      this.emailError           = false;
      this.emailFormatError     = false;
      this.passwordError        = false;
      this.confirmPasswordError = false;
      this.agreeError           = false;
    }, 420);
  }

  async createAccount() {
    this.nameError = false;
    this.emailError = false;
    this.emailFormatError = false;
    this.passwordError = false;
    this.confirmPasswordError = false;
    this.agreeError = false;

    if (!this.fullName.trim()) {
      this.nameError = true;
      this.alert.showError('Please enter your full name.');
      this.clearErrorsAfterShake();
      return;
    }
    if (!this.email.trim()) {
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
    if (!this.password.trim()) {
      this.passwordError = true;
      this.alert.showError('Please enter a password.');
      this.clearErrorsAfterShake();
      return;
    }
    if (!this.confirmPassword.trim()) {
      this.confirmPasswordError = true;
      this.alert.showError('Please confirm your password.');
      this.clearErrorsAfterShake();
      return;
    }
    if (!this.passwordsMatch()) {
      this.confirmPasswordError = true;
      this.alert.showError('Passwords do not match.');
      this.clearErrorsAfterShake();
      return;
    }
    if (!this.agree) {
      this.agreeError = true;
      this.alert.showError('Please agree to the Terms & Conditions.');
      this.clearErrorsAfterShake();
      return;
    }

    // Send OTP first — create account only after verification
    this.isLoading = true;
    try {
      await this.otpService.send(this.email.trim());
      this.isLoading    = false;
      this.otpDigits    = ['', '', '', '', '', ''];
      this.otpError     = false;
      this.showOtpScreen = true;
      this.startOtpCooldown();
    } catch (e: any) {
      this.isLoading = false;
      this.alert.showError(e?.message ?? 'Failed to send OTP. Please try again.');
    }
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
      const boxes = document.querySelectorAll<HTMLInputElement>('.sup-otp-box');
      boxes[index + 1]?.focus();
    }
    if (this.otpDigits.every(d => d !== '')) this.verifyOtp();
  }

  onOtpKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      const boxes = document.querySelectorAll<HTMLInputElement>('.sup-otp-box');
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
      // OTP verified — now create the Firebase account
      this.isLoading = true;
      try {
        await this.authService.signUpWithEmail(this.email.trim(), this.password, this.fullName.trim());
        this.isLoading = false;

        const name  = this.fullName.trim();
        const email = this.email.trim();
        if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
        if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
        localStorage.setItem('luxe-login-type', 'email');

        this.alert.showSuccess('Account created successfully! Welcome to LUXE.');
        setTimeout(() => this.navCtrl.navigateRoot('/home1'), 1500);
      } catch (error: any) {
        this.isLoading = false;
        const code2 = error?.code ?? '';
        if (code2 === 'auth/email-already-in-use') {
          this.emailError = true;
          this.alert.showConfirm(
            'Already Registered',
            `${this.email.trim()} is already registered. Would you like to sign in instead?`,
            'Sign In',
            () => this.navCtrl.navigateBack('/sign-in')
          );
        } else {
          this.alert.showError(error?.message ?? 'Failed to create account. Please try again.');
        }
      }
    } else {
      this.otpError  = true;
      this.otpDigits = ['', '', '', '', '', ''];
      setTimeout(() => document.querySelector<HTMLInputElement>('.sup-otp-box')?.focus(), 50);
    }
    this.otpVerifying = false;
  }

  async resendOtp(): Promise<void> {
    if (this.otpCooldown > 0 || this.otpSending) return;
    this.otpSending = true;
    try {
      await this.otpService.send(this.email.trim());
      this.otpDigits = ['', '', '', '', '', ''];
      this.otpError  = false;
      this.startOtpCooldown();
    } catch {
      this.alert.showError('Failed to resend OTP. Please try again.');
    }
    this.otpSending = false;
  }

  closeOtpScreen(): void {
    this.showOtpScreen = false;
    this.otpService.clear();
    clearInterval(this.otpCooldownTimer);
  }

  private async rejectExistingSocialAccount(providerLabel: string): Promise<void> {
    try { await this.authService.signOut(); } catch { /* ignored */ }
    localStorage.removeItem('luxe-login-type');
    this.alert.showConfirm(
      'Already Registered',
      `An account already exists for this ${providerLabel} profile. Please sign in instead.`,
      'Sign In',
      () => this.navCtrl.navigateBack('/sign-in'),
    );
  }

  /**
   * New social sign-up flow: show the "create a password" screen (with a suggested
   * password) first, then the "Continue as [Name]" confirmation that finalizes sign-up.
   */
  private startSocialSignupFlow(opts: {
    providerLabel: string;
    confirmTitle: string;
    name: string;
    email: string;
    photo: string;
    loginType: string;
  }): void {
    const { providerLabel, confirmTitle, name, email, photo, loginType } = opts;

    this.promptSetPassword(providerLabel, name, email, photo, () => {
      this.alert.showConfirm(
        confirmTitle,
        `${name}\n${email}`,
        'Continue',
        () => {
          if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
          if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
          if (photo) { this.data.userPhoto = photo; localStorage.setItem('luxe-user-photo', photo); }
          localStorage.setItem('luxe-login-type', loginType);
          this.navCtrl.navigateRoot('/home1');
        },
        () => {}
      );
    });
  }

  async signUpWithGoogle() {
    this.alert.close();
    try {
      const result = await this.authService.signInWithGoogle();
      if (!result?.user) return; // mobile browser redirect — page is navigating away
      const user = result.user;

      if (!this.authService.isNewUserFromResult(result)) {
        await this.rejectExistingSocialAccount('Google');
        return;
      }

      const name  = user.displayName ?? user.email ?? 'Google User';
      const email = user.email ?? '';
      const photo = user.photoURL ?? '';

      this.googleName  = name;
      this.googleEmail = email;
      this.googlePhoto = photo;

      this.startSocialSignupFlow({ providerLabel: 'Google', confirmTitle: 'Continue as', name, email, photo, loginType: 'google' });
    } catch (error: any) {
      if (error?.message === 'LINK_WITH_PASSWORD') {
        this.navCtrl.navigateBack('/sign-in');
      } else {
        this.alert.showError(error?.message ?? 'Google sign-up failed. Please try again.');
      }
    }
  }

  async signUpWithLinkedIn() {
    this.alert.close();
    this.authService.signInWithLinkedIn('signup');
    if (!navigator.userAgent.match(/Android|iPhone|iPad|iPod/i)) {
      const code = await this.authService.waitForLinkedInCode();
      if (!code) { this.alert.showError('LinkedIn sign-in cancelled or timed out.'); return; }
      try {
        const redirectUri = window.location.origin.includes('localhost') ? 'http://localhost:8100/linkedin-callback' : `${window.location.origin}/linkedin-callback`;
        const result = await this.authService.signInWithLinkedInCode(code, redirectUri, 'signup');
        if (result) {
          const { name, email, photo } = result;
          const finalize = () => {
            if (name)  { this.data.userName  = name;  localStorage.setItem('luxe-user-name',  name); }
            if (email) { this.data.userEmail = email; localStorage.setItem('luxe-user-email', email); }
            if (photo) { this.data.userPhoto = photo; localStorage.setItem('luxe-user-photo', photo); }
            localStorage.setItem('luxe-login-type', 'linkedin');
            this.navCtrl.navigateRoot('/home1');
          };
          this.promptSetPassword('LinkedIn', name || 'LinkedIn User', email || '', photo || '', finalize);
        }
      } catch (error: any) {
        if (error?.message === 'ACCOUNT_EXISTS') {
          await this.rejectExistingSocialAccount('LinkedIn');
        } else {
          this.alert.showError('LinkedIn sign-in failed. Please try again.');
        }
      }
    }
  }

  async signUpWithFacebook() {
    this.alert.close();
    localStorage.removeItem('luxe-login-type');
    try {
      const { user, accessToken, isNewUser } = await this.authService.signInWithFacebook();
      if (!user) return; // mobile browser redirect — page is navigating away

      if (!isNewUser) {
        await this.rejectExistingSocialAccount('Facebook');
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

      this.startSocialSignupFlow({ providerLabel: 'Facebook', confirmTitle: 'Continue as Facebook', name, email, photo, loginType: 'facebook' });
    } catch (error: any) {
      this.alert.showError(error?.message ?? 'Facebook sign-up failed. Please try again.');
    }
  }

  // ===== POST-SOCIAL-AUTH PASSWORD SUGGESTION =====
  /** Generates a strong random password, e.g. for the "suggested password" field. */
  private generateStrongPassword(length = 14): string {
    const upper   = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower   = 'abcdefghijkmnpqrstuvwxyz';
    const digits  = '23456789';
    const symbols = '!@#$%*?-_';
    const all     = upper + lower + digits + symbols;
    const pick    = (set: string) => set[Math.floor(Math.random() * set.length)];

    let pwd = pick(upper) + pick(lower) + pick(digits) + pick(symbols);
    for (let i = pwd.length; i < length; i++) pwd += pick(all);
    return pwd.split('').sort(() => Math.random() - 0.5).join('');
  }

  regenerateOfferPassword(): void {
    const pwd = this.generateStrongPassword();
    this.offerPassword = pwd;
    this.offerConfirmPassword = pwd;
    this.offerPasswordError = '';
    this.offerShowPassword = true;
    this.offerShowConfirmPassword = true;
  }

  /** Shows the "create a password" screen (with a suggested password) before the final continue confirmation. */
  private promptSetPassword(providerLabel: string, name: string, email: string, photo: string, navigateAfter: () => void): void {
    if (!email) { navigateAfter(); return; } // linking an email/password requires the account to have an email

    this.offerProviderLabel  = providerLabel;
    this.offerUserName       = name;
    this.offerUserEmail      = email;
    this.offerUserPhoto      = photo;
    this.offerNavigateAfter  = navigateAfter;
    this.offerPasswordError  = '';
    this.showPasswordOffer   = true;
    this.regenerateOfferPassword();
  }

  private finishPasswordOffer(): void {
    this.showPasswordOffer = false;
    const after = this.offerNavigateAfter;
    this.offerNavigateAfter = null;
    if (after) after();
  }

  skipPasswordOffer(): void {
    this.finishPasswordOffer();
  }

  toggleOfferPassword(): void { this.offerShowPassword = !this.offerShowPassword; }
  toggleOfferConfirmPassword(): void { this.offerShowConfirmPassword = !this.offerShowConfirmPassword; }

  get offerCondMinLength(): boolean { return this.offerPassword.length >= 8; }
  get offerCondUppercase(): boolean { return /[A-Z]/.test(this.offerPassword); }
  get offerCondNumber(): boolean    { return /[0-9]/.test(this.offerPassword); }
  get offerCondSpecial(): boolean   { return /[^A-Za-z0-9]/.test(this.offerPassword); }
  get offerAllConditionsMet(): boolean {
    return this.offerCondMinLength && this.offerCondUppercase && this.offerCondNumber && this.offerCondSpecial;
  }
  get offerPasswordsMatch(): boolean {
    return !!this.offerConfirmPassword && this.offerPassword === this.offerConfirmPassword;
  }

  async submitOfferPassword(): Promise<void> {
    this.offerPasswordError = '';

    if (!this.offerAllConditionsMet) {
      this.offerPasswordError = 'Password must be at least 8 characters and include an uppercase letter, a number, and a symbol.';
      return;
    }
    if (!this.offerPasswordsMatch) {
      this.offerPasswordError = 'Passwords do not match.';
      return;
    }

    this.offerSaving = true;
    try {
      await this.authService.setAccountPassword(this.offerPassword);
      this.offerSaving = false;
      this.finishPasswordOffer();
    } catch (e: any) {
      this.offerSaving = false;
      this.offerPasswordError = e?.message ?? 'Could not set a password right now. Please try again.';
    }
  }

  get canCreate(): boolean {
    return !!(this.fullName.trim() && this.isValidEmail && this.allConditionsMet && this.confirmPassword.trim() && this.passwordsMatch() && this.agree);
  }

  // ===== GO TO SIGN IN =====
  goToSignIn() {
    this.navCtrl.navigateBack('/sign-in');
  }

}