import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  updateProfile,
  signOut,
  linkWithCredential,
  signInWithCustomToken,
  getAdditionalUserInfo,
  EmailAuthProvider,
  UserCredential,
  User
} from 'firebase/auth';
import { environment } from '../../environments/environment';

const app = initializeApp(environment.firebaseConfig);
const auth = getAuth(app);

const LINKEDIN_CLIENT_ID  = '77dmornrlbbut2';
const VERCEL_FUNCTION_URL = 'https://linkedin-api-xi.vercel.app/api/linkedin-auth';

// Decodes the payload of a Google ID token (JWT) to read the account's
// name/photo without an extra network call - used to copy that profile
// data onto a manually-created account when the two get linked.
function decodeIdToken(idToken: string): { name?: string; picture?: string; email?: string } {
  try {
    const payload = idToken.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
    );
    return JSON.parse(json);
  } catch {
    return {};
  }
}

function getLinkedInRedirectUri(): string {
  if (Capacitor.isNativePlatform()) {
    // Native Capacitor WebView intercepts http://localhost (no port) on both Android and iOS
    return 'http://localhost/linkedin-callback';
  }
  const origin = window.location.origin;
  if (origin.includes('localhost')) return 'http://localhost:8100/linkedin-callback';
  return `${origin}/linkedin-callback`;
}

@Injectable({ providedIn: 'root' })
export class AuthService {

  pendingFacebookCredential: any = null;
  pendingFacebookEmail: string = '';

  // Set when signing in with Google hits an email that already has a
  // password account - signInWithEmail() links this credential (and copies
  // the Google name/photo) once the user signs in with their password.
  pendingGoogleCredential: any = null;
  pendingGoogleEmail: string = '';
  pendingGoogleName: string = '';
  pendingGooglePhoto: string = '';

  private setPendingGoogleCredential(credential: any, fallbackEmail: string): void {
    const profile = credential?.idToken ? decodeIdToken(credential.idToken) : {};
    this.pendingGoogleCredential = credential;
    this.pendingGoogleEmail = fallbackEmail || profile.email || '';
    this.pendingGoogleName  = profile.name ?? '';
    this.pendingGooglePhoto = profile.picture ?? '';
  }

  constructor(private http: HttpClient) {}

  private isMobileBrowser(): boolean {
    return !Capacitor.isNativePlatform() &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }

  async initialize() {
    if (Capacitor.isNativePlatform()) {
      await SocialLogin.initialize({
        google: {
          webClientId: '480887657768-5kkout8l2ktcr7vgi9knimcoebk3feam.apps.googleusercontent.com',
        },
        facebook: {
          appId: environment.facebookAppId,
          clientToken: environment.facebookClientToken,
        },
      });
    }
  }

  async signInWithGoogle() {
    if (Capacitor.isNativePlatform()) {
      try { await SocialLogin.logout({ provider: 'google' }); } catch { /* ignored */ }
      const result = await SocialLogin.login({ provider: 'google', options: {} });
      const idToken = (result.result as any).idToken;
      const credential = GoogleAuthProvider.credential(idToken);
      try {
        return await signInWithCredential(auth, credential);
      } catch (error: any) {
        throw this.toLinkWithPasswordError(error, idToken);
      }
    } else if (this.isMobileBrowser()) {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithRedirect(auth, provider);
      return {} as any; // page navigates away
    } else {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        return await signInWithPopup(auth, provider);
      } catch (error: any) {
        throw this.toLinkWithPasswordError(error);
      }
    }
  }

  // If this email already has a password account, Firebase rejects the
  // Google sign-in with `account-exists-with-different-credential`. Stash
  // the Google credential + profile so signInWithEmail() can link them once
  // the user signs in with their password, and surface a LINK_WITH_PASSWORD
  // error the sign-in page knows how to prompt for.
  private toLinkWithPasswordError(error: any, idToken?: string): any {
    if (error?.code !== 'auth/account-exists-with-different-credential') return error;

    const email = error.customData?.email ?? '';
    const credential = GoogleAuthProvider.credentialFromError(error)
      ?? (idToken ? GoogleAuthProvider.credential(idToken) : null);
    this.setPendingGoogleCredential(credential, email);

    const err = new Error('LINK_WITH_PASSWORD');
    (err as any).email = this.pendingGoogleEmail;
    (err as any).provider = 'google';
    return err;
  }

  async signInWithFacebook(): Promise<{ user: User; accessToken: string; isNewUser: boolean }> {
    if (Capacitor.isNativePlatform()) {
      const result = await SocialLogin.login({
        provider: 'facebook',
        options: { permissions: ['email', 'public_profile'] },
      });
      const accessToken = (result.result as any).accessToken?.token ?? '';
      const credential = FacebookAuthProvider.credential(accessToken);
      const fbResult = await signInWithCredential(auth, credential);
      return { user: fbResult.user, accessToken, isNewUser: getAdditionalUserInfo(fbResult)?.isNewUser ?? false };
    } else if (this.isMobileBrowser()) {
      const provider = new FacebookAuthProvider();
      provider.addScope('email');
      provider.addScope('public_profile');
      provider.setCustomParameters({ auth_type: 'reauthenticate', display: 'touch' });
      await signInWithRedirect(auth, provider);
      return {} as any; // page navigates away
    } else {
      const provider = new FacebookAuthProvider();
      try {
        try { await signOut(auth); } catch { /* ignored */ }
        provider.setCustomParameters({ auth_type: 'reauthenticate', display: 'popup' });
        const fbResult = await signInWithPopup(auth, provider);
        const credential = FacebookAuthProvider.credentialFromResult(fbResult);
        const accessToken = credential?.accessToken ?? '';
        return { user: fbResult.user, accessToken, isNewUser: getAdditionalUserInfo(fbResult)?.isNewUser ?? false };
      } catch (error: any) {
        if (error?.code === 'auth/account-exists-with-different-credential') {
          const email = error.customData?.email ?? '';
          const facebookCredential = FacebookAuthProvider.credentialFromError(error);
          this.pendingFacebookCredential = facebookCredential;
          this.pendingFacebookEmail = email;
          const err = new Error('LINK_WITH_PASSWORD');
          (err as any).email = email;
          throw err;
        }
        throw error;
      }
    }
  }

  async getSocialRedirectResult(): Promise<{ user: User; accessToken: string; provider: 'google' | 'facebook'; isNewUser: boolean } | null> {
    try {
      const result = await getRedirectResult(auth);
      if (!result) return null;

      const providerId = result.providerId ?? result.user.providerData[0]?.providerId ?? '';
      const isNewUser = getAdditionalUserInfo(result)?.isNewUser ?? false;

      if (providerId === 'facebook.com') {
        const credential = FacebookAuthProvider.credentialFromResult(result);
        return { user: result.user, accessToken: credential?.accessToken ?? '', provider: 'facebook', isNewUser };
      }
      if (providerId === 'google.com') {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        return { user: result.user, accessToken: credential?.accessToken ?? '', provider: 'google', isNewUser };
      }
      return null;
    } catch (error: any) {
      if (error?.code === 'auth/account-exists-with-different-credential') {
        const email = error.customData?.email ?? '';
        const facebookCredential = FacebookAuthProvider.credentialFromError(error);
        if (facebookCredential) {
          this.pendingFacebookCredential = facebookCredential;
          this.pendingFacebookEmail = email;
          const err = new Error('LINK_WITH_PASSWORD');
          (err as any).email = email;
          (err as any).provider = 'facebook';
          throw err;
        }
        const googleCredential = GoogleAuthProvider.credentialFromError(error);
        if (googleCredential) {
          this.setPendingGoogleCredential(googleCredential, email);
          const err = new Error('LINK_WITH_PASSWORD');
          (err as any).email = this.pendingGoogleEmail;
          (err as any).provider = 'google';
          throw err;
        }
      }
      throw error;
    }
  }

  async signUpWithEmail(email: string, password: string, displayName: string) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName });
    return result;
  }

  async sendPasswordReset(email: string): Promise<void> {
    const actionCodeSettings = {
      url: `${window.location.origin}/sign-in`,
      handleCodeInApp: false,
    };
    await sendPasswordResetEmail(auth, email, actionCodeSettings);
  }

  async signInWithEmail(email: string, password: string) {
    const result = await signInWithEmailAndPassword(auth, email, password);
    if (this.pendingFacebookCredential && this.pendingFacebookEmail === email) {
      await linkWithCredential(result.user, this.pendingFacebookCredential);
      this.pendingFacebookCredential = null;
      this.pendingFacebookEmail = '';
    }
    if (this.pendingGoogleCredential && this.pendingGoogleEmail.toLowerCase() === email.toLowerCase()) {
      await linkWithCredential(result.user, this.pendingGoogleCredential);

      // Adopt the Google account's name + profile photo, so both sign-in
      // methods lead to the same look everywhere in the app.
      const updates: { displayName?: string; photoURL?: string } = {};
      if (this.pendingGoogleName)  updates.displayName = this.pendingGoogleName;
      if (this.pendingGooglePhoto) updates.photoURL = this.pendingGooglePhoto;
      if (Object.keys(updates).length) await updateProfile(result.user, updates);

      this.pendingGoogleCredential = null;
      this.pendingGoogleEmail = '';
      this.pendingGoogleName = '';
      this.pendingGooglePhoto = '';
    }
    return result;
  }

  async sendEmailLink(email: string): Promise<void> {
    const actionCodeSettings = {
      url: `${window.location.origin}/sign-in`,
      handleCodeInApp: true,
    };
    await sendSignInLinkToEmail(auth, email, actionCodeSettings);
    localStorage.setItem('luxe-email-link', email);
  }

  async completeEmailLinkSignIn(): Promise<boolean> {
    if (!isSignInWithEmailLink(auth, window.location.href)) return false;
    let email = localStorage.getItem('luxe-email-link') ?? '';
    if (!email) {
      email = window.prompt('Please enter your email to confirm:') ?? '';
    }
    if (!email) return false;
    await signInWithEmailLink(auth, email, window.location.href);
    localStorage.removeItem('luxe-email-link');
    return true;
  }

  isEmailLink(): boolean {
    return isSignInWithEmailLink(auth, window.location.href);
  }

  async signOut() {
    if (Capacitor.isNativePlatform()) {
      try { await SocialLogin.logout({ provider: 'google' }); } catch { /* ignored */ }
      try { await SocialLogin.logout({ provider: 'facebook' }); } catch { /* ignored */ }
    }
    return signOut(auth);
  }

  signInWithLinkedIn(mode: 'signin' | 'signup' = 'signin'): void {
    localStorage.setItem('luxe-linkedin-mode', mode);
    const redirectUri = getLinkedInRedirectUri();
    const scope = 'openid profile email';
    const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${LINKEDIN_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}`;

    if (this.isMobileBrowser() || Capacitor.isNativePlatform()) {
      window.location.href = url;
      return;
    }

    // Desktop: popup
    const popup = window.open(url, 'linkedin-login', 'width=600,height=700,left=300,top=100');
    if (!popup) { window.location.href = url; return; } // fallback if popup blocked

    const handler = (event: MessageEvent) => {
      if (event.data?.type !== 'LINKEDIN_CODE') return;
      window.removeEventListener('message', handler);
      this._linkedInCodeSubject = event.data.code;
    };
    window.addEventListener('message', handler);
  }

  private _linkedInCodeSubject: string | null = null;

  async waitForLinkedInCode(timeoutMs = 120000): Promise<string | null> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (this._linkedInCodeSubject) {
        const code = this._linkedInCodeSubject;
        this._linkedInCodeSubject = null;
        return code;
      }
      await new Promise(r => setTimeout(r, 300));
    }
    return null;
  }

  async signInWithLinkedInCode(code: string, redirectUri: string, mode: 'signin' | 'signup'): Promise<{ name: string; email: string; photo: string; isNewUser: boolean }> {
    let res: any;
    try {
      res = await firstValueFrom(
        this.http.post(VERCEL_FUNCTION_URL, { code, redirectUri, mode })
      );
    } catch (err: any) {
      const apiError = err?.error?.error;
      if (apiError === 'NO_ACCOUNT') { const e = new Error('NO_ACCOUNT'); throw e; }
      if (apiError === 'ACCOUNT_EXISTS') { const e = new Error('ACCOUNT_EXISTS'); throw e; }
      throw err;
    }
    const { customToken, name, email, photo, isNewUser } = res;
    await signInWithCustomToken(auth, customToken);
    return { name, email, photo, isNewUser: !!isNewUser };
  }

  isNewUserFromResult(result: UserCredential | null | undefined): boolean {
    if (!result) return false;
    return getAdditionalUserInfo(result)?.isNewUser ?? false;
  }

  async setAccountPassword(password: string): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('No authenticated user with an email to link.');
    const credential = EmailAuthProvider.credential(user.email, password);
    await linkWithCredential(user, credential);
  }

  async deleteCurrentUser(): Promise<void> {
    const user = auth.currentUser;
    if (user) {
      await user.delete();
    }
  }

  getCurrentUser(): User | null {
    return auth.currentUser;
  }
}
