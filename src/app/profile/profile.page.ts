import { Component, NO_ERRORS_SCHEMA, OnDestroy, OnInit, ViewChild, ElementRef, Inject } from '@angular/core';
import { CommonModule, DecimalPipe, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data } from '../data';
import { Unsubscribe } from 'firebase/firestore';
import { NotificationService, AccountRecord } from '../services/notification.service';
import { ChatService, ChatSummary, SUPPORT_NAME } from '../services/chat.service';
import { AuthService } from '../services/auth.service';
import { ChatThreadComponent } from '../chat/chat-thread/chat-thread.component';
import { NavbarComponent } from '../navbar/navbar.component';
import { avatarInitials, avatarGradient, gravatarUrl } from '../utils/avatar';
import { playMessageSound } from '../utils/sound';
import { addIcons } from 'ionicons';
import {
  personCircleOutline, bagOutline, heartOutline, locationOutline,
  cardOutline, helpCircleOutline, logOutOutline, chevronForwardOutline,
  home, compass, heart, cart, person, bagHandle, menuOutline,
  starOutline, diamondOutline, cameraOutline, createOutline,
  closeOutline, checkmarkOutline, notificationsOutline,
  mailOutline, moonOutline, copyOutline, trophyOutline,
  flashOutline, giftOutline, shieldCheckmarkOutline,
  sparklesOutline, ribbonOutline, checkmarkCircleOutline,
  notificationsOffOutline, sunnyOutline, imagesOutline,
  phonePortraitOutline, layersOutline, businessOutline,
  globeOutline, logoAndroid, hardwareChipOutline, cloudOutline,
  laptopOutline, desktopOutline, tabletPortraitOutline, refreshOutline,
  wifiOutline, cellularOutline,
  megaphoneOutline, arrowBackOutline, textOutline, chatbubbleOutline,
  chatbubblesOutline, headsetOutline,
  sendOutline, alertCircleOutline, lockClosedOutline, keyOutline, addOutline,
  trashOutline, searchOutline, closeCircleOutline
} from 'ionicons/icons';
import { Camera } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Network } from '@capacitor/network';
import { CallPermissions } from '../utils/call-permissions';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, DecimalPipe, ChatThreadComponent, NavbarComponent],
  schemas: [NO_ERRORS_SCHEMA]
})
export class ProfilePage implements OnInit, OnDestroy {

  @ViewChild('videoPrEl') videoPrEl!: ElementRef<HTMLVideoElement>;

  constructor(
    private router: Router,
    public data: Data,
    private notifService: NotificationService,
    private chatService: ChatService,
    private authService: AuthService,
    @Inject(DOCUMENT) private doc: Document
  ) {
    addIcons({
      personCircleOutline, bagOutline, heartOutline, locationOutline,
      cardOutline, helpCircleOutline, logOutOutline, chevronForwardOutline,
      home, compass, heart, cart, person, bagHandle, menuOutline,
      starOutline, diamondOutline, cameraOutline, createOutline,
      closeOutline, checkmarkOutline, notificationsOutline,
      mailOutline, moonOutline, copyOutline, trophyOutline,
      flashOutline, giftOutline, shieldCheckmarkOutline,
      sparklesOutline, ribbonOutline, checkmarkCircleOutline,
      notificationsOffOutline, sunnyOutline, imagesOutline,
      phonePortraitOutline, layersOutline, businessOutline,
      globeOutline, logoAndroid, hardwareChipOutline, cloudOutline,
      laptopOutline, desktopOutline, tabletPortraitOutline, refreshOutline,
      wifiOutline, cellularOutline,
      megaphoneOutline, arrowBackOutline, textOutline, chatbubbleOutline,
      chatbubblesOutline, headsetOutline,
      sendOutline, alertCircleOutline, lockClosedOutline, keyOutline, addOutline,
      trashOutline, searchOutline, closeCircleOutline
    });
  }

  ngOnInit() {
    const saved = localStorage.getItem('luxe-dark-mode');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.darkMode = saved !== null ? saved === '1' : prefersDark;
    if (this.data.userPhoto) this.profileImage = this.data.userPhoto;
    this.userName  = this.data.userName;
    this.userEmail = this.data.userEmail;

    // Email/password accounts have no Google photoURL - try their Gravatar
    // (keyed off their email) before falling back to the default avatar.
    if (!this.profileImage && this.userEmail) {
      gravatarUrl(this.userEmail).then(url => {
        if (!this.profileImage) this.profileImage = url;
      });
    }

    this.chatListUnsubscribe = this.chatService.listenChatList(chats => {
      const totalUnread = chats.reduce((sum, c) => sum + c.unread, 0);
      if (this.chatListLoaded && totalUnread > this.totalUnread) {
        playMessageSound();
      }
      this.chatList = chats;
      this.totalUnread = totalUnread;
      this.chatListLoaded = true;
    }, err => {
      this.chatListError = err?.code === 'permission-denied'
        ? "Can't load conversations — chat permissions aren't set up in Firestore."
        : (err?.message || 'Failed to load conversations.');
    });
  }

  // Gravatar returned a 404 (no avatar registered for this email) - fall
  // back to the default placeholder image.
  onAvatarError() {
    this.profileImage = null;
  }

  ngOnDestroy() {
    this.stopWebcam();
    clearInterval(this.batteryCountTimer);
    this.networkListener?.remove();
    this.chatListUnsubscribe?.();
  }

  // ── SCROLL ──
  isScrolled = false;
  onScroll(event: any) { this.isScrolled = event.detail.scrollTop > 50; }

  // ── USER INFO ──
  userName  = this.data.userName;
  userEmail = this.data.userEmail;

  // Long full names (e.g. "Ali Hussnain Mohal") would overlap the edit icon,
  // so only the first two words are shown next to it.
  get displayName(): string {
    return this.userName.trim().split(/\s+/).slice(0, 2).join(' ');
  }

  // ── INLINE EDIT ──
  editingName  = false;
  editingEmail = false;
  nameSaved    = false;
  tierTooltip  = false;

  startInline(field: 'name' | 'email') {
    if (field === 'name') {
      this.draftName   = this.userName;
      this.editingName = true;
      setTimeout(() => (document.querySelector('.name-input') as HTMLInputElement)?.focus(), 50);
    } else {
      this.draftEmail   = this.userEmail;
      this.editingEmail = true;
      setTimeout(() => (document.querySelector('.email-input') as HTMLInputElement)?.focus(), 50);
    }
  }

  commitInline(field: 'name' | 'email') {
    if (field === 'name') {
      if (this.draftName.trim()) {
        this.userName  = this.draftName.trim();
        this.nameSaved = true;
        setTimeout(() => { this.nameSaved = false; }, 1200);
      }
      this.editingName = false;
    } else {
      if (this.draftEmail.trim()) this.userEmail = this.draftEmail.trim();
      this.editingEmail = false;
    }
  }

  // ── STATS (count-up) ──
  displayOrders  = 0;
  displayFavs    = 0;
  displayReviews = 0;

  private countUp(prop: 'displayOrders' | 'displayFavs' | 'displayReviews', target: number, duration = 1000) {
    const steps    = 40;
    const interval = duration / steps;
    let current    = 0;
    const t = setInterval(() => {
      current = Math.min(current + target / steps, target);
      this[prop] = Math.round(current);
      if (current >= target) clearInterval(t);
    }, interval);
  }

  // ── LOYALTY ──
  loyaltyReady = false;
  get points()          { return this.data.points; }
  get pointsTarget()    { return this.data.nextTierPoints; }
  get pointsPct()       { return Math.min((this.data.tierProgress / this.data.tierRange) * 100, 100); }
  get membershipTier()  { return this.data.membershipTier; }
  get membershipCode()  { return this.data.membershipPromoCode; }

  get nextTier(): string {
    switch (this.data.membershipTier) {
      case 'Bronze':   return 'Silver';
      case 'Silver':   return 'Gold';
      case 'Gold':     return 'Platinum';
      default:         return 'Platinum';
    }
  }

  get ptsToNextTier(): number {
    return Math.max(0, this.data.nextTierPoints - this.data.points);
  }

  // ── ACHIEVEMENTS ──
  get achievements() { return this.data.achievements; }
  isUnlocked(i: number): boolean { return this.data.isAchievementUnlocked(i); }

  // ── PROMO ──
  promoCopied = false;
  copyPromo() {
    if (!this.membershipCode) return;
    this.promoCopied = true;
    setTimeout(() => { this.promoCopied = false; }, 2200);
  }

  // ── TOGGLES ──
  notifPush  = true;
  notifEmail = false;

  private _darkMode = false;
  get darkMode() { return this._darkMode; }
  set darkMode(val: boolean) {
    this._darkMode = val;
    this.doc.body.classList.toggle('ion-palette-dark', val);
    localStorage.setItem('luxe-dark-mode', val ? '1' : '0');
  }

  // ── NOTIFICATION SHEET ──
  notifSheetOpen   = false;
  notifPushLoading = false;
  notifError       = '';
  // Android 14+: incoming-call notifications can't open the call screen
  // on their own until the user grants "Full screen intent" in Settings.
  callPermissionNeeded = false;
  // Android 6+: startActivity() from background is blocked unless
  // "Display over other apps" (SYSTEM_ALERT_WINDOW) is granted. This is
  // what WhatsApp/Telegram use to show the call popup on unlocked screens.
  overlayPermissionNeeded = false;
  composeMode: 'device' | 'all' | 'specific' | null = null;
  composeTitle    = '';
  composeBody     = '';
  composeSending  = false;
  composeSent     = false;
  composeError    = '';
  titleFocused    = false;
  bodyFocused     = false;

  async openNotifSheet() {
    this.composeMode  = null;
    this.composeSent  = false;
    this.composeError = '';
    this.notifError   = '';
    this.notifSheetOpen = true;
    this.notifPush = await this.notifService.isOptedIn();

    // Auto opt-in (and request the browser permission) as soon as the sheet
    // is opened, so the toggle is already on and sending works right away.
    if (!this.notifPush) {
      this.notifPushLoading = true;
      try {
        await this.notifService.enablePush();
        this.notifPush = await this.notifService.isOptedIn();
      } catch (e: any) {
        this.notifError = e?.message || 'Could not enable push notifications.';
      }
      this.notifPushLoading = false;
    }

    this.checkCallPermission();
  }

  private async checkCallPermission(): Promise<void> {
    this.callPermissionNeeded = false;
    this.overlayPermissionNeeded = false;
    if (Capacitor.getPlatform() !== 'android') return;
    try {
      const { granted: fsi } = await CallPermissions.canUseFullScreenIntent();
      this.callPermissionNeeded = !fsi;
    } catch { /* plugin unavailable - ignore */ }
    try {
      const { granted: overlay } = await CallPermissions.canDrawOverlays();
      this.overlayPermissionNeeded = !overlay;
    } catch { /* plugin unavailable - ignore */ }
  }

  async openCallPermissionSettings(): Promise<void> {
    try {
      await CallPermissions.openFullScreenIntentSettings();
    } catch { /* ignored */ }
  }

  async openOverlaySettings(): Promise<void> {
    try {
      await CallPermissions.openOverlaySettings();
    } catch { /* ignored */ }
  }

  closeNotifSheet() {
    this.notifSheetOpen = false;
    this.composeMode = null;
  }

  async togglePush(event: Event) {
    event.stopPropagation();
    if (this.notifPushLoading) return;
    this.notifPushLoading = true;
    this.notifError = '';
    try {
      if (this.notifPush) {
        await this.notifService.disablePush();
        this.notifPush = false;
      } else {
        await this.notifService.enablePush();
        this.notifPush = await this.notifService.isOptedIn();
        if (!this.notifPush) {
          this.notifError = 'Permission was not granted.';
        }
      }
    } catch (e: any) {
      this.notifError = e?.message || 'Could not update push notifications.';
    }
    this.notifPushLoading = false;
  }

  openCompose(mode: 'device' | 'all' | 'specific') {
    this.composeMode      = mode;
    this.composeTitle     = '';
    this.composeBody      = '';
    this.composeSent      = false;
    this.composeError     = '';
    this.selectedAccounts = [];
    this.accountsConfirmed = false;

    if (mode === 'specific') {
      this.accounts = this.notifService.getAccounts();

      // Show the cached list instantly, then silently refresh in case
      // another account/device has signed in since the last poll.
      this.notifService.refreshAccounts().then(() => {
        if (this.composeMode === 'specific') {
          this.accounts = this.notifService.getAccounts();
        }
      });
    }
  }

  // ── ACCOUNT PICKER (specific notification, multi-select) ──
  accounts: AccountRecord[] = [];
  selectedAccounts: AccountRecord[] = [];
  accountsConfirmed = false;
  accountsRefreshing = false;

  // Re-fetches the accounts list on demand - picks up accounts that signed
  // in (or were removed) since the last poll, without waiting up to 2 minutes.
  async refreshAccountsList() {
    if (this.accountsRefreshing) return;
    this.accountsRefreshing = true;
    try {
      await this.notifService.refreshAccounts();
      this.accounts = this.notifService.getAccounts();
    } finally {
      this.accountsRefreshing = false;
    }
  }

  // ── CHAT / SUPPORT ──
  // True for the store-owner account - shows the broadcast notification
  // tools plus the Chat Support inbox instead of "Live Chat Support".
  get isAdmin(): boolean {
    return this.chatService.isAdmin;
  }

  chatList: ChatSummary[] = [];
  totalUnread = 0;
  chatListError = '';
  private chatListLoaded = false;
  private chatListUnsubscribe: Unsubscribe | null = null;

  isAccountSelected(account: AccountRecord): boolean {
    return this.selectedAccounts.some(a => a.uid === account.uid);
  }

  toggleAccount(account: AccountRecord) {
    const idx = this.selectedAccounts.findIndex(a => a.uid === account.uid);
    if (idx >= 0) this.selectedAccounts.splice(idx, 1);
    else this.selectedAccounts.push(account);
  }

  removeAccount(account: AccountRecord) {
    this.selectedAccounts = this.selectedAccounts.filter(a => a.uid !== account.uid);
    if (!this.selectedAccounts.length) this.accountsConfirmed = false;
  }

  confirmAccounts() {
    if (this.selectedAccounts.length) this.accountsConfirmed = true;
  }

  changeAccounts() {
    this.accountsConfirmed = false;
  }

  accountLabelFor(a: AccountRecord): string {
    return a.displayName || a.email || 'Unknown user';
  }

  accountSubLabelFor(a: AccountRecord): string {
    const parts: string[] = [];
    if (a.displayName && a.email) parts.push(a.email);
    parts.push(
      a.deviceCount === 0 ? 'Currently signed out'
        : a.deviceCount === 1 ? '1 device active'
        : `${a.deviceCount} devices active`
    );
    return parts.join(' · ');
  }

  lastSeenLabel(d: { lastSeen?: any }): string {
    if (!d.lastSeen) return '';
    const mins = Math.floor((Date.now() - d.lastSeen) / 60000);
    if (mins < 1) return 'Active now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  // A distinct gradient + initials per account, derived from the uid so
  // each account always gets the same look across sessions (and matches
  // the chat page's header for the same account).
  accountInitials(a: AccountRecord): string {
    return avatarInitials(a.displayName, a.email);
  }

  accountAvatarStyle(a: AccountRecord): { background: string } {
    return { background: avatarGradient(a.uid) };
  }

  // Admin-only: removes an account from the "send to specific device" list
  // entirely. Doesn't touch their Firebase Auth account or chat history -
  // they just stop appearing here until they sign in again.
  async removeAccountFromList(a: AccountRecord, event: Event) {
    event.stopPropagation();
    if (!confirm(`Remove ${this.accountLabelFor(a)} from this list?`)) return;

    try {
      await this.notifService.removeAccount(a.uid);
      this.accounts = this.accounts.filter(x => x.uid !== a.uid);
      this.selectedAccounts = this.selectedAccounts.filter(x => x.uid !== a.uid);
    } catch (e: any) {
      this.notifError = e?.code === 'permission-denied'
        ? "Couldn't remove this account - Firestore rules block deleting other users' records. The security rules need to allow the admin to delete any accounts/devices document."
        : (e?.message || 'Could not remove this account.');
    }
  }

  // Non-admin entry point - everyone can only ever chat with the store
  // owner, so this skips the account picker entirely.
  async openSupportChat() {
    const adminUid = await this.chatService.getAdminUid();
    if (!adminUid) return;
    this.router.navigate(['/chat'], {
      state: { uid: adminUid, displayName: SUPPORT_NAME, email: null },
    });
  }

  // ── CHAT SUPPORT INBOX (admin only) ──
  chatSupportSheetOpen = false;
  chatSearchQuery = '';
  chatFilter: 'all' | 'unread' = 'all';

  // The conversation currently open in the right-hand pane (desktop split
  // view) or full-screen (mobile single-pane view).
  selectedChat: ChatSummary | null = null;

  openChatSupportSheet() {
    this.chatSupportSheetOpen = true;
  }

  closeChatSupportSheet() {
    this.chatSupportSheetOpen = false;
    this.chatSearchQuery = '';
    this.chatFilter = 'all';
    this.selectedChat = null;
  }

  // WhatsApp-style search + Unread filter over the chat list, applied
  // together so typing a name while on the Unread tab narrows both.
  get filteredChatList(): ChatSummary[] {
    let list = this.chatList;
    if (this.chatFilter === 'unread') list = list.filter(c => c.unread > 0);

    const q = this.chatSearchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(c =>
        this.chatSupportName(c).toLowerCase().includes(q) ||
        (this.chatSupportEmail(c) ?? '').toLowerCase().includes(q) ||
        (c.lastMessage ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  // Cross-references the chat list (uids + unread counts) against the
  // cached accounts list to show each customer's real name/email.
  private chatSupportAccount(uid: string): AccountRecord | undefined {
    return this.notifService.getAccounts().find(a => a.uid === uid);
  }

  chatSupportName(c: ChatSummary): string {
    const a = this.chatSupportAccount(c.uid);
    return a?.displayName || a?.email || 'Unknown user';
  }

  chatSupportEmail(c: ChatSummary): string | null {
    return this.chatSupportAccount(c.uid)?.email ?? null;
  }

  chatSupportInitials(c: ChatSummary): string {
    const a = this.chatSupportAccount(c.uid);
    return avatarInitials(a?.displayName ?? null, a?.email ?? null);
  }

  chatSupportAvatarStyle(c: ChatSummary): { background: string } {
    return { background: avatarGradient(c.uid) };
  }

  chatSupportOnline(c: ChatSummary): boolean {
    return (this.chatSupportAccount(c.uid)?.deviceCount ?? 0) > 0;
  }

  chatSupportTimeLabel(c: ChatSummary): string {
    return this.lastSeenLabel({ lastSeen: c.lastMessageAt });
  }

  // Selects a Chat Support inbox conversation - opens it in the right-hand
  // pane on desktop (WhatsApp-Web split view), or slides full-screen over
  // the list on mobile. The admin always sees the customer's real identity.
  openChatFromSummary(c: ChatSummary) {
    this.selectedChat = c;
  }

  // Closes the active conversation - returns to the conversation list on
  // mobile, or just clears the right-hand pane on desktop.
  closeChatThread() {
    this.selectedChat = null;
  }

  isChatSelected(c: ChatSummary): boolean {
    return this.selectedChat?.uid === c.uid;
  }

  async sendNotification() {
    if (!this.composeTitle.trim() || !this.composeBody.trim() || this.composeSending) return;
    if (this.composeMode === 'specific' && !this.selectedAccounts.length) return;
    this.composeSending = true;
    this.composeError   = '';
    try {
      if (this.composeMode === 'device') {
        await this.notifService.sendToDevice(this.composeTitle.trim(), this.composeBody.trim());
      } else if (this.composeMode === 'specific') {
        const onlineUids = this.selectedAccounts.filter(a => a.deviceCount > 0).map(a => a.uid);
        if (!onlineUids.length) {
          throw new Error('Selected account(s) are currently signed out and cannot receive notifications.');
        }
        await this.notifService.sendToAccounts(
          onlineUids,
          this.composeTitle.trim(),
          this.composeBody.trim()
        );
      } else {
        await this.notifService.sendToAll(this.composeTitle.trim(), this.composeBody.trim());
      }
      this.composeSent  = true;
      this.composeTitle = '';
      this.composeBody  = '';
      setTimeout(() => {
        this.composeSent       = false;
        this.composeMode       = null;
        this.selectedAccounts  = [];
        this.accountsConfirmed = false;
      }, 2500);
    } catch (e: any) {
      const msg = e.message ?? '';
      this.composeError = msg.includes('subscription')
        ? 'Toggle Push Notifications ON first, then try again.'
        : msg || 'Something went wrong';
    }
    this.composeSending = false;
  }

  // ── EDIT SHEET ──
  editOpen   = false;
  draftName  = '';
  draftEmail = '';
  savePending = false;

  openEdit() {
    this.draftName  = this.userName;
    this.draftEmail = this.userEmail;
    this.editOpen   = true;
  }
  closeEdit() { this.editOpen = false; }
  saveEdit() {
    if (!this.draftName.trim()) return;
    this.savePending = true;
    setTimeout(() => {
      this.userName    = this.draftName.trim();
      this.userEmail   = this.draftEmail.trim() || this.userEmail;
      this.savePending = false;
      this.editOpen    = false;
    }, 700);
  }

  // ── AVATAR / CAMERA ──
  avatarPressed    = false;
  profileImage: string | null = null;
  showPickerOptions = false;
  showCameraPreview = false;
  private mediaStream: MediaStream | null = null;

  openPickerOptions() { this.showPickerOptions = true; }
  closePickerOptions() { this.showPickerOptions = false; }

  // Persists the user's chosen profile photo so it's restored on future
  // visits/reloads instead of reverting to the provider/default avatar.
  private setProfileImage(value: string | null) {
    this.profileImage = value;
    if (value) {
      this.data.userPhoto = value;
      localStorage.setItem('luxe-user-photo', value);
      localStorage.setItem('luxe-user-photo-custom', '1');
    }
  }

  async takePhoto() {
    this.showPickerOptions = false;
    if (Capacitor.getPlatform() !== 'web') {
      try {
        const result = await Camera.takePhoto({ quality: 90 });
        this.setProfileImage(result.webPath
          ?? (result.thumbnail ? `data:image/jpeg;base64,${result.thumbnail}` : null));
      } catch { /* cancelled */ }
      return;
    }
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      input.setAttribute('capture', 'environment');
      input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => { this.setProfileImage(reader.result as string); };
        reader.readAsDataURL(file);
      };
      input.click();
      return;
    }
    await this.startWebcam();
  }

  async chooseFromGallery() {
    this.showPickerOptions = false;
    try {
      const result = await Camera.chooseFromGallery({ quality: 90 });
      if (result.results.length > 0) {
        const photo = result.results[0];
        this.setProfileImage(photo.webPath
          ?? (photo.thumbnail ? `data:image/jpeg;base64,${photo.thumbnail}` : null));
      }
    } catch { /* cancelled */ }
  }

  async startWebcam() {
    this.showCameraPreview = true;
    setTimeout(async () => {
      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
        this.videoPrEl.nativeElement.srcObject = this.mediaStream;
      } catch { this.showCameraPreview = false; }
    }, 50);
  }

  captureFrame() {
    const video = this.videoPrEl.nativeElement;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    this.setProfileImage(canvas.toDataURL('image/jpeg', 0.9));
    this.stopWebcam();
  }

  stopWebcam() {
    this.mediaStream?.getTracks().forEach(t => t.stop());
    this.mediaStream = null;
    this.showCameraPreview = false;
  }

  // ── HERO CARD 3D TILT ──
  cardTilt = { rx: 0, ry: 0, gx: 50, gy: 50, active: false };

  onHeroMouseMove(e: MouseEvent) {
    const el = e.currentTarget as HTMLElement;
    const r  = el.getBoundingClientRect();
    this.cardTilt = {
      rx: -((e.clientY - r.top  - r.height / 2) / r.height) * 8,
      ry:  ((e.clientX - r.left - r.width  / 2) / r.width)  * 8,
      gx:  ((e.clientX - r.left) / r.width)  * 100,
      gy:  ((e.clientY - r.top)  / r.height) * 100,
      active: true,
    };
  }

  onHeroMouseLeave() {
    this.cardTilt = { rx: 0, ry: 0, gx: 50, gy: 50, active: false };
  }

  onHeroTouchMove(e: TouchEvent) {
    const t  = e.touches[0];
    const el = e.currentTarget as HTMLElement;
    const r  = el.getBoundingClientRect();
    this.cardTilt = {
      rx: -((t.clientY - r.top  - r.height / 2) / r.height) * 5,
      ry:  ((t.clientX - r.left - r.width  / 2) / r.width)  * 5,
      gx:  ((t.clientX - r.left) / r.width)  * 100,
      gy:  ((t.clientY - r.top)  / r.height) * 100,
      active: true,
    };
  }

  onHeroTouchEnd() {
    this.cardTilt = { rx: 0, ry: 0, gx: 50, gy: 50, active: false };
  }

  get heroCardStyle(): any {
    if (!this.cardTilt.active) {
      return { transition: 'transform 0.6s cubic-bezier(0.23,1,0.32,1), box-shadow 0.6s ease' };
    }
    return {
      transform: `perspective(900px) rotateX(${this.cardTilt.rx}deg) rotateY(${this.cardTilt.ry}deg) scale3d(1.018,1.018,1.018)`,
      transition: 'transform 0.08s linear, box-shadow 0.08s linear',
      boxShadow: `${-this.cardTilt.ry * 2.5}px ${this.cardTilt.rx * 2}px 36px rgba(3,54,61,0.2), 0 22px 54px rgba(0,0,0,0.11)`,
    };
  }

  get heroGlareStyle(): any {
    return {
      background: `radial-gradient(circle at ${this.cardTilt.gx}% ${this.cardTilt.gy}%, rgba(255,255,255,0.28) 0%, transparent 60%)`,
      opacity: this.cardTilt.active ? '1' : '0',
      transition: this.cardTilt.active ? 'opacity 0.1s' : 'opacity 0.45s',
    };
  }

  // ── DEVICE INFO ──
  showDeviceSheet  = false;
  deviceInfo: any  = null;
  batteryInfo: any = null;
  deviceLoading    = false;
  deviceRefreshing = false;
  batteryDisplayPct = 0;
  copiedCard: string | null = null;
  copiedAll = false;
  networkStatus: { connected: boolean, connectionType: string } | null = null;
  ipAddress: string | null = null;
  private batteryCountTimer: any;
  private networkListener: any = null;

  async openDeviceInfo() {
    this.showDeviceSheet = true;
    if (this.deviceInfo) {
      setTimeout(() => this.runBatteryAnim(), 450);
      if (!this.networkStatus) {
        try { this.networkStatus = await Network.getStatus(); } catch { /* ignored */ }
      }
      if (!this.ipAddress) this.fetchIPAddress();
      return;
    }
    this.deviceLoading = true;
    try { this.deviceInfo    = await Device.getInfo(); }       catch { /* ignored */ }
    try { this.batteryInfo   = await Device.getBatteryInfo(); } catch { /* ignored */ }
    try { this.networkStatus = await Network.getStatus(); }    catch { /* ignored */ }
    this.deviceLoading = false;
    this.fetchIPAddress();
    setTimeout(() => this.runBatteryAnim(), 500);
    try {
      const handle = await Network.addListener('networkStatusChange', status => {
        this.networkStatus = status;
      });
      this.networkListener = handle;
    } catch { /* ignored */ }
  }

  closeDeviceSheet() { this.showDeviceSheet = false; }

  async refreshDevice() {
    if (this.deviceRefreshing) return;
    this.deviceRefreshing = true;
    this.batteryDisplayPct = 0;
    this.ipAddress = null;
    clearInterval(this.batteryCountTimer);
    try { this.deviceInfo    = await Device.getInfo(); }       catch { /* ignored */ }
    try { this.batteryInfo   = await Device.getBatteryInfo(); } catch { /* ignored */ }
    try { this.networkStatus = await Network.getStatus(); }    catch { /* ignored */ }
    this.deviceRefreshing = false;
    this.fetchIPAddress();
    setTimeout(() => this.runBatteryAnim(), 300);
  }

  async fetchIPAddress(): Promise<void> {
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise<void>((resolve) => {
        const t = setTimeout(() => { pc.close(); resolve(); }, 1800);
        pc.onicecandidate = (e) => {
          if (!e.candidate) { clearTimeout(t); pc.close(); resolve(); return; }
          const m = /(\d{1,3}(?:\.\d{1,3}){3})/.exec(e.candidate.candidate);
          if (m && m[1] !== '0.0.0.0' && !m[1].startsWith('127.') && !this.ipAddress) {
            this.ipAddress = m[1];
          }
        };
      });
    } catch { this.ipAddress = null; }
  }

  private isPrivateIP(ip: string): boolean {
    if (ip.startsWith('10.')) return true;
    if (ip.startsWith('192.168.')) return true;
    const p = ip.split('.').map(Number);
    return p[0] === 172 && p[1] >= 16 && p[1] <= 31;
  }

  copyValue(label: string, value: string) {
    if (!value) return;
    navigator.clipboard?.writeText(value).then(() => {
      this.copiedCard = label;
      setTimeout(() => { this.copiedCard = null; }, 1600);
    }).catch(() => {});
  }

  private runBatteryAnim() {
    if (!this.batteryInfo) return;
    const target = Math.round(this.batteryInfo.batteryLevel * 100);
    this.batteryDisplayPct = 0;
    clearInterval(this.batteryCountTimer);
    let current = 0;
    this.batteryCountTimer = setInterval(() => {
      current = Math.min(current + target / 60, target);
      this.batteryDisplayPct = Math.round(current);
      if (current >= target) clearInterval(this.batteryCountTimer);
    }, 16);
  }

  get batteryStrokeColor(): string {
    const lvl = this.batteryInfo ? Math.round(this.batteryInfo.batteryLevel * 100) : 0;
    if (this.batteryInfo?.isCharging) return '#f7b733';
    if (lvl > 50) return '#10b981';
    if (lvl > 20) return '#f59e0b';
    return '#ef4444';
  }

  get displayModel(): string {
    return this.deviceInfo?.model ?? this.deviceInfo?.name ?? 'Unknown';
  }

  get displayMaker(): string {
    return this.deviceInfo?.manufacturer ?? 'Unknown';
  }

  get displayOS(): string {
    if (!this.deviceInfo) return '';
    const os  = (this.deviceInfo.operatingSystem ?? '') as string;
    const ver = this.deviceInfo.osVersion ?? '';
    const osName = os === 'ios' ? 'iOS' : os.charAt(0).toUpperCase() + os.slice(1);
    return ver ? `${osName} ${ver}` : osName;
  }


  async refreshNetwork() {
    this.ipAddress = null;
    try { this.networkStatus = await Network.getStatus(); } catch { /* ignored */ }
    this.fetchIPAddress();
  }

  copyAll() {
    if (!this.deviceInfo) return;
    const lines = [
      `Model: ${this.displayModel}`,
      `WebView: ${this.deviceInfo.webViewVersion ?? 'N/A'}`,
      `Maker: ${this.displayMaker}`,
      `Device: ${this.deviceInfo.isVirtual ? 'Emulator' : 'Real Device'}`,
      `OS: ${this.displayOS}`,
    ];
    if (this.batteryInfo) {
      lines.push(`Battery: ${Math.round(this.batteryInfo.batteryLevel * 100)}% (${this.batteryInfo.isCharging ? 'Charging' : 'Not Charging'})`);
    }
    if (this.networkStatus) {
      lines.push(`Network: ${this.networkLabel} · ${this.networkStatus.connected ? 'Online' : 'Offline'}`);
    }
    if (this.ipAddress) {
      lines.push(`IP: ${this.ipAddress}`);
    }
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      this.copiedAll = true;
      setTimeout(() => { this.copiedAll = false; }, 2000);
    }).catch(() => {});
  }

  private get navConn(): any {
    return (navigator as any).connection
        ?? (navigator as any).mozConnection
        ?? (navigator as any).webkitConnection
        ?? null;
  }

  private get resolvedConnType(): 'wifi' | 'cellular' | 'unknown' {
    // Native platforms: Capacitor Network uses system APIs — fully accurate
    if (Capacitor.getPlatform() !== 'web') {
      const cap = this.networkStatus?.connectionType ?? 'unknown';
      if (cap === 'wifi') return 'wifi';
      if (cap === 'cellular') return 'cellular';
      return 'unknown';
    }
    // Web: private IP from WebRTC is the most reliable WiFi signal
    if (this.ipAddress && this.isPrivateIP(this.ipAddress)) return 'wifi';
    // Then check navigator.connection directly
    const c = this.navConn;
    if (c?.type === 'wifi' || c?.type === 'ethernet') return 'wifi';
    if (c?.type === 'cellular') return 'cellular';
    // Last-resort: Capacitor web reading
    const cap = this.networkStatus?.connectionType ?? 'unknown';
    if (cap === 'wifi') return 'wifi';
    if (cap === 'cellular') return 'cellular';
    return 'unknown';
  }

  get networkIcon(): string {
    if (!this.networkStatus?.connected) return 'cloud-outline';
    const t = this.resolvedConnType;
    if (t === 'wifi')     return 'wifi-outline';
    if (t === 'cellular') return 'cellular-outline';
    return 'globe-outline';
  }

  get networkColor(): string {
    return this.networkStatus?.connected ? '#10b981' : '#ef4444';
  }

  get networkLabel(): string {
    if (!this.networkStatus) return 'Checking…';
    if (!this.networkStatus.connected) return 'Offline';
    const t = this.resolvedConnType;
    if (t === 'wifi')     return 'Wi-Fi';
    if (t === 'cellular') return 'Cellular';
    return 'Online';
  }

  get networkSubLabel(): string {
    if (!this.networkStatus) return '';
    if (!this.networkStatus.connected) return 'No connection detected';
    const t = this.resolvedConnType;
    if (t === 'wifi')     return 'Wireless network';
    if (t === 'cellular') return 'Mobile data';
    const et = this.navConn?.effectiveType as string | undefined;
    if (et) return `${et.toUpperCase()} connection`;
    return 'Internet access';
  }

  private get isMobileUA(): boolean {
    return /Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }

  private get isTabletUA(): boolean {
    return /iPad/i.test(navigator.userAgent) ||
      (this.isMobileUA && Math.min(window.screen.width, window.screen.height) >= 768);
  }

  get platformIcon(): string {
    const p = this.deviceInfo?.platform;
    if (p === 'web') {
      if (this.isTabletUA)  return 'tablet-portrait-outline';
      if (this.isMobileUA)  return 'phone-portrait-outline';
      return 'laptop-outline';
    }
    if (p === 'android' || p === 'ios') {
      const short = Math.min(window.screen.width, window.screen.height);
      if (short >= 768) return 'tablet-portrait-outline';
      return p === 'android' ? 'logo-android' : 'phone-portrait-outline';
    }
    return 'desktop-outline';
  }

  get platformGradient(): string {
    const p = this.deviceInfo?.platform;
    if (p === 'android') {
      const short = Math.min(window.screen.width, window.screen.height);
      return short >= 768
        ? 'linear-gradient(145deg,#7c3aed 0%,#a78bfa 100%)'
        : 'linear-gradient(145deg,#15803d 0%,#22c55e 100%)';
    }
    if (p === 'ios') {
      const short = Math.min(window.screen.width, window.screen.height);
      return short >= 768
        ? 'linear-gradient(145deg,#7c3aed 0%,#a78bfa 100%)'
        : 'linear-gradient(145deg,#1c1c1e 0%,#3a3a3c 100%)';
    }
    if (p === 'web') {
      if (this.isTabletUA) return 'linear-gradient(145deg,#7c3aed 0%,#a78bfa 100%)';
      if (this.isMobileUA) return 'linear-gradient(145deg,#0f172a 0%,#334155 100%)';
      return 'linear-gradient(145deg,#0f172a 0%,#1e3a8a 55%,#3b82f6 100%)';
    }
    return 'linear-gradient(145deg,#0f172a 0%,#1e3a8a 55%,#3b82f6 100%)';
  }

  get deviceTypeLabel(): string {
    const p = this.deviceInfo?.platform;
    if (p === 'web') {
      if (this.isTabletUA) return 'Tablet';
      if (this.isMobileUA) return 'Mobile';
      return 'Desktop';
    }
    if (p === 'android' || p === 'ios') {
      const short = Math.min(window.screen.width, window.screen.height);
      return short >= 768 ? 'Tablet' : 'Smartphone';
    }
    return 'Device';
  }

  get deviceSubLabel(): string {
    const p   = this.deviceInfo?.platform ?? '';
    const os  = (this.deviceInfo?.operatingSystem ?? '') as string;
    const ver = this.deviceInfo?.osVersion ?? '';
    if (p === 'web') {
      const ua = navigator.userAgent;
      const osLabel = ua.includes('Windows') ? 'Windows'
        : ua.includes('Mac')     ? 'macOS'
        : ua.includes('Linux')   ? 'Linux'
        : ua.includes('Android') ? 'Android'
        : (ua.includes('iPhone') || ua.includes('iPad')) ? 'iOS'
        : 'Web';
      const browser = ua.includes('Edg')     ? 'Edge'
        : ua.includes('Chrome')   ? 'Chrome'
        : ua.includes('Firefox')  ? 'Firefox'
        : ua.includes('Safari')   ? 'Safari'
        : 'Browser';
      return `${osLabel} · ${browser}`;
    }
    const osName = os === 'ios' ? 'iOS' : os.charAt(0).toUpperCase() + os.slice(1);
    return ver ? `${osName} ${ver}` : osName;
  }

  // ── SIDE MENU ──
  menuOpen = false;
  openMenu()  { this.menuOpen = true; }
  closeMenu() { this.menuOpen = false; }

  // ── NAVIGATE ──
  navigate(route: string | null) {
    if (route === '/sign-in') {
      localStorage.removeItem('luxe-user-name');
      localStorage.removeItem('luxe-user-email');
      localStorage.removeItem('luxe-user-photo');
      localStorage.removeItem('luxe-login-type');
      this.data.userName  = 'Sarah Jenkins';
      this.data.userEmail = 'sarah.jenkins@luxe.com';
      this.data.userPhoto = '';
      // Clear the persisted Firebase session too, so the splash screen
      // doesn't auto-sign the user back in next launch.
      this.authService.signOut().catch(() => { /* ignored */ });
    }
    if (route) this.router.navigate([route]);
  }

  ionViewWillEnter() {
    // Re-sync from DataService - it may have been updated by sign-in/out
    // since this page was first constructed (Ionic caches page instances).
    if (this.data.userPhoto) this.profileImage = this.data.userPhoto;
    this.userName  = this.data.userName;
    this.userEmail = this.data.userEmail;

    // Check call permissions for ALL users every time they visit the profile
    // page so both admin and customers are prompted to grant the permissions
    // needed for incoming calls to pop up on Android.
    this.checkCallPermission();
  }

  ionViewDidEnter() {
    setTimeout(() => {
      this.countUp('displayOrders',  this.data.orders.length,      1100);
      this.countUp('displayFavs',    this.data.favourites().length,   800);
      this.countUp('displayReviews', 0,                             950);
    }, 300);
    setTimeout(() => { this.loyaltyReady = true; }, 500);
  }
}
