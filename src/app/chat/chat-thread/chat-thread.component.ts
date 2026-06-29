import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { Unsubscribe } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { ChatService, ChatMessage, SUPPORT_NAME } from '../../services/chat.service';
import { NotificationService } from '../../services/notification.service';
import { CallService } from '../../services/call.service';
import { avatarInitials, avatarGradient } from '../../utils/avatar';
import { playMessageSound } from '../../utils/sound';
import { SecureScreen } from '../../utils/secure-screen';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, sendOutline, chatbubbleOutline, alertCircleOutline,
  checkmarkOutline, checkmarkDoneOutline, chevronDownOutline, headsetOutline,
  searchOutline, closeOutline, chevronUpOutline, attachOutline,
  cameraOutline, videocamOutline, imagesOutline, chevronForwardOutline,
  micOutline, trashOutline, documentTextOutline, downloadOutline,
  ellipsisVerticalOutline, starOutline, star, copyOutline, banOutline,
  informationCircleOutline, ellipseOutline, checkmarkCircle, callOutline,
  addOutline, locationOutline, openOutline, location, navigateOutline,
  eyeOutline, eyeOffOutline, timerOutline,
  sunnyOutline, calendarOutline, hourglassOutline,
} from 'ionicons/icons';

// The actual 1-on-1 conversation UI - shared by the full-screen /chat route
// (regular users, mobile) and the embedded right-hand pane of the admin's
// WhatsApp-Web-style Chat Support split view (desktop).
@Component({
  selector: 'app-chat-thread',
  templateUrl: './chat-thread.component.html',
  styleUrls: ['./chat-thread.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
})
export class ChatThreadComponent implements OnChanges, OnDestroy, AfterViewInit {

  @ViewChild('scrollEl') scrollEl!: ElementRef<HTMLDivElement>;
  @ViewChild('searchInputEl') searchInputEl?: ElementRef<HTMLInputElement>;
  @ViewChild('fileInputEl') fileInputEl?: ElementRef<HTMLInputElement>;

  @Input() otherUid: string | null = null;
  @Input() otherName = 'Unknown user';
  @Input() otherEmail: string | null = null;

  // True when rendered inside the admin's split-view right pane instead of
  // as a full-screen route - swaps fixed/overlay positioning for a layout
  // that fits neatly inside the pane.
  @Input() embedded = false;

  // Emitted when the back/close icon is tapped - the host decides what that
  // means (navigate away on the /chat route, or just clear the selection in
  // the split view).
  @Output() back = new EventEmitter<void>();

  messages: ChatMessage[] = [];
  draft = '';
  sending = false;
  error = '';

  // A photo/video/voice clip/document picked but not yet sent - shown as a
  // small preview above the input bar, with the draft text doubling as its
  // caption.
  pendingMedia: { file: File; previewUrl: string; kind: 'image' | 'video' | 'audio' | 'document' } | null = null;

  // How many times the next message/attachment may be opened before it's
  // gone for good - 0 means off (a normal message). Cycled by a button
  // beside the send button, so it applies to plain text as well as media.
  pendingViewLimit = 0;

  // The limited-view message currently shown full-screen, if any. Holds a
  // *copy* of the message, not a live reference - opening it immediately
  // updates viewCount (and clears the content once exhausted) in Firestore,
  // and reading from `this.messages` directly would change under the viewer
  // mid-view once that update comes back through the live listener.
  viewOnceViewer: { message: ChatMessage } | null = null;

  // "Take Photo / Record Video / Choose from Gallery" action sheet, opened
  // by the attachment button.
  attachSheetOpen = false;

  // Voice message recording state.
  recording = false;
  recordingSeconds = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private recordingStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private recordingTimer: ReturnType<typeof setInterval> | null = null;
  private discardRecording = false;

  private unsubscribe: Unsubscribe | null = null;
  private loadedUid: string | null = null;

  // Plays a subtle "just opened this conversation" entrance animation.
  justLoaded = false;

  // Scroll-to-bottom FAB + "new message" badge for when the user has
  // scrolled up to read older messages.
  showScrollFab = false;
  newMessagesCount = 0;
  private lastMessageCount = 0;

  // True once the messages list has scrolled past the top - docks the
  // floating navbar edge-to-edge and makes it glassier on small screens.
  isScrolled = false;

  // True when the other party is the store owner and I'm not them - shows
  // a "Support" badge instead of the owner's real identity.
  isSupportChat = false;

  // Live "typing…" indicator - true while the other person has an active
  // draft in this chat.
  otherTyping = false;
  private typingUnsubscribe: Unsubscribe | null = null;
  private typingTimeout: ReturnType<typeof setTimeout> | null = null;
  private isTyping = false;

  // WhatsApp-style in-chat search - morphs the navbar into a search row.
  searchOpen = false;
  searchQuery = '';
  searchMatches: number[] = [];
  currentMatchIndex = -1;

  // "⋮" overflow menu - Search / Select Messages / Starred / Clear / Delete / Contact info.
  overflowMenuOpen = false;
  starredSheetOpen = false;
  starredSheetClosing = false;
  contactInfoOpen = false;
  contactInfoClosing = false;

  // Long-press (mobile) / right-click (desktop) opens a per-message action
  // sheet (Star, Copy, Select, Delete for me / for everyone).
  contextMenu: { message: ChatMessage } | null = null;
  contextMenuClosing = false;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private longPressMoved = false;

  // Background parallax animation — two layers drift independently and
  // respond to pointer position and scroll position.
  private bgAnimId: number | null = null;
  private bgT0 = 0;
  private bgPx = 0.5;
  private bgPy = 0.5;
  private readonly onBgPointerMove = (e: MouseEvent | TouchEvent) => {
    const cx = e instanceof MouseEvent ? e.clientX : (e as TouchEvent).touches[0]?.clientX ?? 0;
    const cy = e instanceof MouseEvent ? e.clientY : (e as TouchEvent).touches[0]?.clientY ?? 0;
    this.bgPx = cx / (window.innerWidth || 1);
    this.bgPy = cy / (window.innerHeight || 1);
  };

  // Multi-select mode - tapping bubbles toggles selection instead of the
  // timestamp reveal, and the navbar shows bulk star/delete actions.
  selectionMode = false;
  selectedIds = new Set<string>();

  // Generic confirm sheet used for every destructive action below.
  confirmDialog: { title: string; message: string; actions: { label: string; danger?: boolean; handler: () => void }[] } | null = null;
  confirmDialogClosing = false;

  // Dedicated animated picker for the two "pick a number" settings
  // (disappearing-messages duration, view-limit count) - richer than the
  // plain confirmDialog list above: icon header, icon per row, staggered
  // entrance, and an animated checkmark on the current selection.
  optionSheet: {
    title: string;
    message: string;
    icon: string;
    current: number;
    options: { label: string; value: number; icon: string }[];
    onSelect: (value: number) => void;
  } | null = null;
  optionSheetClosing = false;
  // Briefly highlighted right after a tap, before the sheet closes itself -
  // gives a clear "this is what you picked" beat instead of vanishing instantly.
  justPickedValue: number | null = null;

  // Bottom/center sheets play a reverse animation before being removed from
  // the DOM, rather than vanishing instantly - `then` runs once the sheet
  // has fully faded out (e.g. to run the chosen action after the dialog closes).
  private readonly SHEET_EXIT_MS = 220;
  private dismissWithAnimation(setClosing: (v: boolean) => void, clear: () => void, then?: () => void) {
    setClosing(true);
    setTimeout(() => {
      clear();
      setClosing(false);
      then?.();
    }, this.SHEET_EXIT_MS);
  }

  constructor(
    private chatService: ChatService,
    private notifService: NotificationService,
    private callService: CallService,
  ) {
    addIcons({
      arrowBackOutline, sendOutline, chatbubbleOutline, alertCircleOutline,
      checkmarkOutline, checkmarkDoneOutline, chevronDownOutline, headsetOutline,
      searchOutline, closeOutline, chevronUpOutline, attachOutline,
      cameraOutline, videocamOutline, imagesOutline, chevronForwardOutline,
      micOutline, trashOutline, documentTextOutline, downloadOutline,
      ellipsisVerticalOutline, starOutline, star, copyOutline, banOutline,
      informationCircleOutline, ellipseOutline, checkmarkCircle, callOutline,
      addOutline, locationOutline, openOutline, location, navigateOutline,
      eyeOutline, eyeOffOutline, timerOutline,
      sunnyOutline, calendarOutline, hourglassOutline,
    });
  }

  ngAfterViewInit(): void {
    this.startBgAnim();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['otherUid'] && this.otherUid !== this.loadedUid) {
      this.loadConversation();
    }
  }

  private async loadConversation() {
    // Tear down listeners + typing state from the previous conversation
    // (the admin may switch between customers without this component being
    // destroyed).
    this.unsubscribe?.();
    this.typingUnsubscribe?.();
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    if (this.isTyping && this.loadedUid) this.chatService.setTyping(this.loadedUid, false);

    this.messages = [];
    this.draft = '';
    this.sending = false;
    this.error = '';
    this.attachSheetOpen = false;
    this.cancelPendingMedia();
    this.cancelRecording();
    this.lastMessageCount = 0;
    this.showScrollFab = false;
    this.newMessagesCount = 0;
    this.isSupportChat = false;
    this.otherTyping = false;
    this.isTyping = false;
    this.closeSearch();
    this.overflowMenuOpen = false;
    this.starredSheetOpen = false;
    this.starredSheetClosing = false;
    this.contactInfoOpen = false;
    this.contactInfoClosing = false;
    this.contextMenu = null;
    this.contextMenuClosing = false;
    this.confirmDialog = null;
    this.confirmDialogClosing = false;
    this.optionSheet = null;
    this.optionSheetClosing = false;
    this.justPickedValue = null;
    this.reactionsSheetMessage = null;
    this.reactionsSheetClosing = false;
    this.heartPopId = null;
    this.viewOnceViewer = null;
    this.pendingViewLimit = 0;
    this.cancelSelection();

    this.loadedUid = this.otherUid;
    this.justLoaded = true;
    setTimeout(() => { this.justLoaded = false; }, 300);

    if (!this.otherUid) return;

    // Android-only hard screenshot block while any chat is open (true
    // FLAG_SECURE - blocks the whole app window, not just this screen; see
    // SecureScreenPlugin). No-op on iOS/web - no plugin is registered there.
    if (Capacitor.getPlatform() === 'android') {
      SecureScreen.enable().catch(e => console.warn('SecureScreen.enable failed', e));
    }

    // Regular users never see the store owner's real identity - they only
    // ever talk to "LUXE Support".
    if (!this.chatService.isAdmin) {
      const adminUid = await this.chatService.getAdminUid();
      if (this.otherUid === adminUid) {
        this.otherName  = SUPPORT_NAME;
        this.otherEmail = null;
        this.isSupportChat = true;
      }
    }

    this.unsubscribe = this.chatService.listenMessages(this.otherUid, messages => {
      const isFirstLoad = this.lastMessageCount === 0;
      const wasAtBottom = this.isNearBottom();
      const newCount = messages.length - this.lastMessageCount;
      const incomingMessage = newCount > 0 && messages[messages.length - 1]?.senderUid !== this.myUid;

      this.messages = messages;
      this.lastMessageCount = messages.length;

      if (isFirstLoad || wasAtBottom) {
        this.scrollToBottomSettled();
        this.newMessagesCount = 0;
        this.showScrollFab = false;
        this.chatService.markRead(this.otherUid!);
      } else if (newCount > 0) {
        this.newMessagesCount += newCount;
        this.showScrollFab = true;
      }

      // A content-only change to an existing message (a reaction, a
      // view-limit open, etc. - newCount stays 0) can grow a bubble above
      // the fold for a frame and skew the `wasAtBottom` reading taken just
      // above, before that growth had painted. Re-check against the
      // settled DOM once it has, so the FAB can never get stuck visible
      // when the user hasn't actually scrolled away from the bottom.
      requestAnimationFrame(() => {
        if (this.showScrollFab && this.isNearBottom()) {
          this.showScrollFab = false;
          this.newMessagesCount = 0;
        }
      });

      if (!isFirstLoad && incomingMessage) {
        playMessageSound();
      }
    }, err => {
      this.error = err?.code === 'permission-denied'
        ? "Can't load this chat — chat permissions haven't been set up in Firestore."
        : (err?.message || 'Failed to load messages.');
    });

    this.typingUnsubscribe = this.chatService.listenTyping(this.otherUid, isTyping => {
      this.otherTyping = isTyping;
      if (isTyping && this.isNearBottom()) {
        this.scrollToBottomSettled();
      }
    });
  }

  ngOnDestroy() {
    this.unsubscribe?.();
    this.typingUnsubscribe?.();
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    if (this.isTyping && this.otherUid) this.chatService.setTyping(this.otherUid, false);
    if (this.longPressTimer) clearTimeout(this.longPressTimer);
    this.cancelPendingMedia();
    this.cancelRecording();
    if (Capacitor.getPlatform() === 'android') {
      SecureScreen.disable().catch(e => console.warn('SecureScreen.disable failed', e));
    }
    if (this.bgAnimId !== null) cancelAnimationFrame(this.bgAnimId);
    const bgEl = this.scrollEl?.nativeElement;
    if (bgEl) {
      bgEl.removeEventListener('mousemove', this.onBgPointerMove as EventListener);
      bgEl.removeEventListener('touchmove', this.onBgPointerMove as EventListener);
    }
  }

  private startBgAnim(): void {
    const el = this.scrollEl?.nativeElement;
    if (!el) return;
    el.addEventListener('mousemove', this.onBgPointerMove as EventListener);
    el.addEventListener('touchmove', this.onBgPointerMove as EventListener, { passive: true });
    const tick = (t: number) => {
      if (!this.bgT0) this.bgT0 = t;
      const s = (t - this.bgT0) / 1000;
      const sc = el.scrollTop;
      // 4 sine waves per axis at incommensurable frequencies (π, φ, √2, √3)
      // so the combined drift appears quasi-random and never visibly repeats.
      const PHI = 1.618033988, SQ2 = 1.414213562, SQ3 = 1.732050808;
      const x = Math.sin(s*0.071)*22 + Math.sin(s*0.043*Math.PI)*16 + Math.sin(s*0.029*PHI)*11 + Math.sin(s*0.019*SQ3)*7;
      const y = Math.cos(s*0.061)*18 + Math.cos(s*0.037*Math.PI)*13 + Math.cos(s*0.023*PHI)*9  + Math.cos(s*0.017*SQ2)*6  + sc*0.06;
      // Pointer parallax shifts the whole tile slightly toward the pointer.
      const px = (this.bgPx - 0.5) * 22;
      const py = (this.bgPy - 0.5) * 16;
      el.style.backgroundPosition = `${(x + px).toFixed(1)}px ${(y + py).toFixed(1)}px`;
      this.bgAnimId = requestAnimationFrame(tick);
    };
    this.bgAnimId = requestAnimationFrame(tick);
  }

  get myUid(): string | null {
    return this.chatService.myUid;
  }

  isMine(message: ChatMessage): boolean {
    return message.senderUid === this.myUid;
  }

  get isOtherOnline(): boolean {
    const account = this.notifService.getAccounts().find(a => a.uid === this.otherUid);
    return (account?.deviceCount ?? 0) > 0;
  }

  get otherInitials(): string {
    return avatarInitials(this.otherName, this.otherEmail);
  }

  get otherAvatarStyle(): { background: string } {
    return { background: avatarGradient(this.otherUid ?? '') };
  }

  timeLabel(message: ChatMessage): string {
    if (!message.createdAt) return '';
    const d = new Date(message.createdAt);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  // Whether a date divider should be shown above this message - true for the
  // first message and whenever the calendar day changes from the previous one.
  isNewDay(index: number): boolean {
    const current = this.messages[index]?.createdAt;
    if (!current) return false;
    const previous = this.messages[index - 1]?.createdAt;
    if (!previous) return true;
    return new Date(current).toDateString() !== new Date(previous).toDateString();
  }

  dateLabel(message: ChatMessage): string {
    if (!message.createdAt) return '';
    const d = new Date(message.createdAt);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
  }

  // Sent (single check) vs delivered (double grey) vs seen (double blue),
  // mirroring WhatsApp - "delivered" is approximated by the recipient
  // currently having a device online.
  tickIcon(message: ChatMessage): string {
    return message.read || this.isOtherOnline ? 'checkmark-done-outline' : 'checkmark-outline';
  }

  // --- Call log bubbles ---

  callLogIcon(m: ChatMessage): string {
    return m.callLog?.type === 'video' ? 'videocam-outline' : 'call-outline';
  }

  // True when this call went unanswered/declined/busy from the recipient's
  // point of view - drives the red "missed call" styling.
  isMissedCall(m: ChatMessage): boolean {
    return !!m.callLog && m.callLog.status !== 'answered' && !this.isMine(m);
  }

  callLogLabel(m: ChatMessage): string {
    const log = m.callLog;
    if (!log) return '';
    const kind = log.type === 'video' ? 'Video call' : 'Voice call';
    const placedByMe = this.isMine(m);

    switch (log.status) {
      case 'answered': return kind;
      case 'missed': return placedByMe ? 'No answer' : `Missed ${kind.toLowerCase()}`;
      case 'declined': return placedByMe ? `${kind} declined` : `${kind} declined`;
      case 'busy': return `${kind} · Busy`;
      default: return kind;
    }
  }

  // Formats a call's duration as m:ss, e.g. "5:32" - empty for calls that
  // were never answered.
  callLogDuration(m: ChatMessage): string {
    const secs = m.callLog?.duration ?? 0;
    if (!secs) return '';
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s.toString().padStart(2, '0')}`;
  }

  // Broadcasts a live "typing…" status to the other person while I have a
  // draft, clearing it automatically after a short pause.
  onDraftChange() {
    if (!this.otherUid) return;

    if (this.draft.trim()) {
      if (!this.isTyping) {
        this.isTyping = true;
        this.chatService.setTyping(this.otherUid, true);
      }
      if (this.typingTimeout) clearTimeout(this.typingTimeout);
      this.typingTimeout = setTimeout(() => {
        this.isTyping = false;
        this.chatService.setTyping(this.otherUid!, false);
      }, 2000);
    } else if (this.isTyping) {
      if (this.typingTimeout) clearTimeout(this.typingTimeout);
      this.isTyping = false;
      this.chatService.setTyping(this.otherUid, false);
    }
  }

  async send() {
    const text = this.draft.trim();
    if (this.sending || !this.otherUid) return;
    if (!text && !this.pendingMedia) return;
    this.sending = true;
    this.error = '';

    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    if (this.isTyping) {
      this.isTyping = false;
      this.chatService.setTyping(this.otherUid, false);
    }

    try {
      if (this.pendingMedia) {
        const { file, kind, previewUrl } = this.pendingMedia;
        await this.chatService.sendMedia(this.otherUid, file, kind, text, this.pendingViewLimit);
        URL.revokeObjectURL(previewUrl);
        this.pendingMedia = null;
      } else {
        await this.chatService.sendMessage(this.otherUid, text, this.pendingViewLimit);
      }
      this.draft = '';
      this.pendingViewLimit = 0;
    } catch (e: any) {
      this.error = e?.code === 'permission-denied'
        ? "Can't send yet — chat permissions haven't been set up in Firestore."
        : (e?.message || 'Failed to send message.');
    }
    this.sending = false;
  }

  // Asks how many times the next message/attachment may be opened, via the
  // animated option sheet. Lives beside the send button (and the recording
  // bar) so it applies to plain text and voice messages just as much as
  // photos/videos/documents.
  openViewLimitSheet() {
    this.optionSheet = {
      title: 'Limit Views',
      message: 'The recipient can open this message this many times before it disappears for good.',
      icon: 'dial',
      current: this.pendingViewLimit,
      options: [
        { label: 'Off',     value: 0, icon: 'ban-outline' },
        { label: '1 time',  value: 1, icon: 'dial' },
        { label: '2 times', value: 2, icon: 'dial' },
        { label: '3 times', value: 3, icon: 'dial' },
      ],
      onSelect: (n) => { this.pendingViewLimit = n; },
    };
  }

  // --- Voice/video calling ---

  async startVoiceCall() {
    if (!this.otherUid) return;
    try {
      await this.callService.startCall(this.otherUid, 'voice', this.otherName);
    } catch (e: any) {
      this.error = e?.message || 'Could not start the call.';
    }
  }

  async startVideoCall() {
    if (!this.otherUid) return;
    try {
      await this.callService.startCall(this.otherUid, 'video', this.otherName);
    } catch (e: any) {
      this.error = e?.message || 'Could not start the call.';
    }
  }

  // --- Photo/video/document attachments ---

  openAttachSheet() {
    this.attachSheetOpen = true;
  }

  closeAttachSheet() {
    this.attachSheetOpen = false;
  }

  takePhoto() {
    this.attachSheetOpen = false;
    this.triggerFileInput('image/*', true);
  }

  recordVideo() {
    this.attachSheetOpen = false;
    this.triggerFileInput('video/*', true);
  }

  chooseFromGallery() {
    this.attachSheetOpen = false;
    this.triggerFileInput('image/*,video/*', false);
  }

  chooseDocument() {
    this.attachSheetOpen = false;
    this.triggerFileInput('.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar,application/*,text/*', false);
  }

  shareLocation() {
    this.attachSheetOpen = false;
    if (!this.otherUid) return;
    if (!('geolocation' in navigator)) {
      this.error = 'Location is not available on this device.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await this.chatService.sendLocation(this.otherUid!, pos.coords.latitude, pos.coords.longitude);
        } catch (e: any) {
          this.error = e?.message || 'Failed to send location.';
        }
      },
      () => { this.error = 'Location access was denied.'; },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  openLocation(m: { location?: { lat: number; lng: number } | null }) {
    if (!m.location) return;
    const { lat, lng } = m.location;
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_system');
  }

  // --- Limited-view messages/media ---

  // Whether this message still has views left to give (works for text-only
  // messages as well as media - viewLimit/viewCount apply to either).
  isLimitedViewRemaining(m: ChatMessage): boolean {
    return !!m.viewLimit && (m.viewCount ?? 0) < m.viewLimit;
  }

  // "2 views left" / "1 view left" - shown on both sides, so the sender can
  // see how many opens remain too, and updated live as the recipient opens it.
  viewsLeftLabel(m: ChatMessage): string {
    const left = Math.max(0, (m.viewLimit ?? 0) - (m.viewCount ?? 0));
    return `${left} view${left === 1 ? '' : 's'} left`;
  }

  // Opens the full-screen viewer and registers one view - the sender can
  // never open their own outgoing limited-view message, and once the view
  // budget is exhausted nobody can reopen it.
  async openViewOnce(m: ChatMessage) {
    if (this.isMine(m) || !this.isLimitedViewRemaining(m) || !this.otherUid) return;
    // Defensive re-assert right as the secret content is shown, in case
    // anything else touched the window's flags since loadConversation()
    // first turned this on (e.g. the camera/file picker for attachments).
    if (Capacitor.getPlatform() === 'android') {
      SecureScreen.enable().catch(e => console.warn('SecureScreen.enable failed', e));
    }
    this.viewOnceViewer = { message: { ...m } };
    try {
      await this.chatService.openLimitedMessage(this.otherUid, m);
    } catch (e: any) {
      this.error = e?.message || 'Failed to open message.';
    }
  }

  closeViewOnceViewer() {
    this.viewOnceViewer = null;
  }

  // Icon shown on an "Opened" limited-view bubble, matching the media kind
  // it used to hold (mediaType is preserved even after the media is
  // cleared) - falls back to a generic icon for text-only messages.
  viewOnceOpenedIcon(m: ChatMessage): string {
    switch (m.mediaType) {
      case 'image': return 'camera-outline';
      case 'video': return 'videocam-outline';
      case 'audio': return 'mic-outline';
      case 'document': return 'document-text-outline';
      default: return 'eye-off-outline';
    }
  }

  // Reconfigures the hidden file input before opening it - `capture`
  // launches the device camera directly (photo or video) on mobile,
  // while omitting it opens the regular gallery/file picker.
  private triggerFileInput(accept: string, capture: boolean) {
    const input = this.fileInputEl?.nativeElement;
    if (!input) return;
    input.accept = accept;
    if (capture) {
      input.setAttribute('capture', 'environment');
    } else {
      input.removeAttribute('capture');
    }
    input.click();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;

    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      this.error = 'That file is too large (max 25MB).';
      return;
    }

    let kind: 'image' | 'video' | 'audio' | 'document';
    if (file.type.startsWith('image/')) kind = 'image';
    else if (file.type.startsWith('video/')) kind = 'video';
    else if (file.type.startsWith('audio/')) kind = 'audio';
    else kind = 'document';

    this.cancelPendingMedia();
    this.error = '';
    this.pendingMedia = {
      file,
      previewUrl: URL.createObjectURL(file),
      kind,
    };
  }

  cancelPendingMedia() {
    if (this.pendingMedia) URL.revokeObjectURL(this.pendingMedia.previewUrl);
    this.pendingMedia = null;
  }

  // Formats a byte count as a short human-readable size, e.g. "1.4 MB".
  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  // --- Voice messages ---

  get formattedRecordingTime(): string {
    const m = Math.floor(this.recordingSeconds / 60);
    const s = this.recordingSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  async startRecording() {
    if (this.recording || this.pendingMedia || this.sending) return;
    this.error = '';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordingStream = stream;
      this.recordedChunks = [];
      this.discardRecording = false;
      this.mediaRecorder = new MediaRecorder(stream);
      this.mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) this.recordedChunks.push(e.data);
      };
      this.mediaRecorder.onstop = () => this.finishRecording();
      this.mediaRecorder.start();
      this.recording = true;
      this.recordingSeconds = 0;
      this.recordingTimer = setInterval(() => { this.recordingSeconds++; }, 1000);
    } catch {
      this.error = "Can't record audio — microphone access was denied.";
    }
  }

  // Stops recording and turns the clip into a pending attachment, just like
  // a picked photo/video - reviewable, with an optional caption, before send.
  stopRecording() {
    if (!this.recording) return;
    this.discardRecording = false;
    this.mediaRecorder?.stop();
  }

  // Stops recording and throws the clip away.
  cancelRecording() {
    if (!this.recording) return;
    this.discardRecording = true;
    this.mediaRecorder?.stop();
  }

  private finishRecording() {
    if (this.recordingTimer) clearInterval(this.recordingTimer);
    this.recordingTimer = null;
    this.recordingStream?.getTracks().forEach(t => t.stop());
    this.recordingStream = null;
    this.recording = false;

    const chunks = this.recordedChunks;
    this.recordedChunks = [];

    if (this.discardRecording || this.recordingSeconds < 1 || !chunks.length) return;

    const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: mimeType });
    const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';

    this.cancelPendingMedia();
    this.pendingMedia = {
      file: new File([blob], `voice-${Date.now()}.${ext}`, { type: mimeType }),
      previewUrl: URL.createObjectURL(blob),
      kind: 'audio',
    };
  }

  // --- In-chat search (WhatsApp-style navbar morph) ---

  openSearch() {
    this.searchOpen = true;
    setTimeout(() => this.searchInputEl?.nativeElement?.focus(), 50);
  }

  closeSearch() {
    this.searchOpen = false;
    this.searchQuery = '';
    this.searchMatches = [];
    this.currentMatchIndex = -1;
  }

  onSearchInput() {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) {
      this.searchMatches = [];
      this.currentMatchIndex = -1;
      return;
    }
    this.searchMatches = this.messages
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => (m.text ?? '').toLowerCase().includes(q))
      .map(({ i }) => i);
    this.currentMatchIndex = this.searchMatches.length ? this.searchMatches.length - 1 : -1;
    this.scrollToCurrentMatch();
  }

  prevMatch() {
    this.goToMatch(-1);
  }

  nextMatch() {
    this.goToMatch(1);
  }

  private goToMatch(delta: number) {
    if (!this.searchMatches.length) return;
    this.currentMatchIndex = (this.currentMatchIndex + delta + this.searchMatches.length) % this.searchMatches.length;
    this.scrollToCurrentMatch();
  }

  private scrollToCurrentMatch() {
    if (this.currentMatchIndex < 0) return;
    const msgIndex = this.searchMatches[this.currentMatchIndex];
    setTimeout(() => {
      this.scrollEl?.nativeElement
        ?.querySelector<HTMLElement>(`[data-msg-index="${msgIndex}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  isCurrentMatch(index: number): boolean {
    return this.currentMatchIndex >= 0 && this.searchMatches[this.currentMatchIndex] === index;
  }

  // Renders message text with the current search term wrapped in <mark>,
  // escaping the raw text first so user input can't inject markup.
  highlightedText(message: ChatMessage): string {
    const text = this.escapeHtml(message.text ?? '');
    const q = this.searchQuery.trim();
    if (!q) return text;
    const re = new RegExp(this.escapeRegExp(this.escapeHtml(q)), 'gi');
    return text.replace(re, hit => `<mark class="chat-search-hit">${hit}</mark>`);
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
  }

  private escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // --- Message actions: long-press / right-click → action sheet ---

  // Tapping a bubble toggles its selection in selection mode; otherwise
  // tapping does nothing.
  onBubbleClick(m: ChatMessage) {
    if (this.selectionMode) {
      this.toggleSelect(m);
    }
  }

  onBubbleContextMenu(event: MouseEvent, m: ChatMessage) {
    event.preventDefault();
    if (this.selectionMode || m.deletedForEveryone) return;
    this.emojiPickerOpen = false;
    this.contextMenu = { message: m };
  }

  onBubbleTouchStart(m: ChatMessage) {
    if (this.selectionMode || m.deletedForEveryone) return;
    this.longPressMoved = false;
    this.longPressTimer = setTimeout(() => {
      if (!this.longPressMoved) {
        this.emojiPickerOpen = false;
        this.contextMenu = { message: m };
      }
    }, 500);
  }

  onBubbleTouchMove() {
    this.longPressMoved = true;
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  onBubbleTouchEnd() {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  closeMessageActions() {
    if (!this.contextMenu || this.contextMenuClosing) return;
    this.dismissWithAnimation(
      (v) => this.contextMenuClosing = v,
      () => this.contextMenu = null,
    );
  }

  isStarred(m: ChatMessage): boolean {
    return !!m.starredBy?.includes(this.myUid ?? '');
  }

  // --- Emoji reactions (long-press → quick reaction row) ---

  quickReactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

  // Extra emoji shown in a grid when the "+" button is tapped.
  moreEmojis = [
    '😀', '😁', '😊', '😍', '😘', '😜', '🤩', '🥳', '😎', '🤔',
    '😴', '😭', '😡', '🤯', '🥺', '😇', '🤗', '👏', '🙌', '🔥',
    '💯', '🎉', '✅', '❌', '💔', '👀', '🤝', '💪', '🎂', '🌹',
  ];

  // Whether the "+" emoji grid is expanded in the action sheet.
  emojiPickerOpen = false;

  myReaction(m: ChatMessage): string | null {
    return m.reactions?.[this.myUid ?? ''] ?? null;
  }

  // Groups all reactions on a message by emoji for display as badges on the
  // bubble, e.g. two 👍 + one ❤️ → [{emoji:'👍',count:2}, {emoji:'❤️',count:1}].
  reactionGroups(m: ChatMessage): { emoji: string; count: number }[] {
    const reactions = m.reactions;
    if (!reactions) return [];
    const counts = new Map<string, number>();
    for (const emoji of Object.values(reactions)) {
      counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([emoji, count]) => ({ emoji, count }));
  }

  // Tapping the same emoji again removes my reaction; tapping a different
  // one replaces it (only one reaction per person, like WhatsApp).
  async toggleReaction(m: ChatMessage, emoji: string) {
    if (!this.otherUid) return;
    this.closeMessageActions();
    const next = this.myReaction(m) === emoji ? null : emoji;
    try {
      await this.chatService.setReaction(this.otherUid, m.id, next);
    } catch (e: any) {
      this.error = e?.message || 'Failed to react to message.';
    }
  }

  // The "+" button - expands a grid of extra emoji so the user can react
  // with more than just the quick-reaction shortlist.
  openEmojiPicker() {
    this.emojiPickerOpen = !this.emojiPickerOpen;
  }

  // Plays a big heart "pop" overlay on a bubble briefly after a double-tap
  // adds a ❤️ reaction - Instagram/WhatsApp-style.
  heartPopId: string | null = null;

  // Double-tap/double-click anywhere on a message bubble reacts with ❤️,
  // like Instagram/WhatsApp's "double-tap to like" - double-tapping again
  // (already ❤️) removes it via the same toggle.
  onBubbleDoubleClick(m: ChatMessage, event: Event) {
    event.preventDefault();
    if (this.selectionMode || m.deletedForEveryone) return;
    const addingHeart = this.myReaction(m) !== '❤️';
    this.toggleReaction(m, '❤️');
    if (addingHeart) {
      this.heartPopId = m.id;
      setTimeout(() => {
        if (this.heartPopId === m.id) this.heartPopId = null;
      }, 800);
    }
  }

  // --- Reactions sheet: "who reacted" popup ---

  reactionsSheetMessage: ChatMessage | null = null;
  reactionsSheetClosing = false;

  openReactionsSheet(m: ChatMessage, event: Event) {
    event.stopPropagation();
    this.reactionsSheetMessage = m;
  }

  closeReactionsSheet() {
    if (!this.reactionsSheetMessage || this.reactionsSheetClosing) return;
    this.dismissWithAnimation(
      (v) => this.reactionsSheetClosing = v,
      () => this.reactionsSheetMessage = null,
    );
  }

  // Expands a message's reactions map into rows for the "who reacted" sheet.
  reactionDetails(m: ChatMessage): { uid: string; name: string; emoji: string }[] {
    const reactions = m.reactions;
    if (!reactions) return [];
    return Object.entries(reactions).map(([uid, emoji]) => ({
      uid,
      emoji,
      name: uid === this.myUid ? 'You' : this.otherName,
    }));
  }

  // Tapping my own row in the "who reacted" sheet removes my reaction.
  removeReactionFromSheet(m: ChatMessage, emoji: string) {
    this.toggleReaction(m, emoji);
    this.closeReactionsSheet();
  }

  get canDeleteForEveryone(): boolean {
    const m = this.contextMenu?.message;
    return !!m && this.isMine(m) && !m.deletedForEveryone;
  }

  async toggleStar(m: ChatMessage) {
    if (!this.otherUid) return;
    const star = !this.isStarred(m);
    this.closeMessageActions();
    try {
      await this.chatService.toggleStarMessage(this.otherUid, m.id, star);
    } catch (e: any) {
      this.error = e?.message || 'Failed to update starred message.';
    }
  }

  async copyText(m: ChatMessage) {
    this.closeMessageActions();
    if (!m.text) return;
    try {
      await navigator.clipboard.writeText(m.text);
    } catch {
      // Clipboard access unavailable - nothing more we can do.
    }
  }

  // Opens the "Delete for me" / "Delete for everyone" choice for a single
  // message - mirrors WhatsApp's long-press → delete flow.
  deleteMessage(m: ChatMessage) {
    this.closeMessageActions();
    const actions: { label: string; danger?: boolean; handler: () => void }[] = [];
    if (this.isMine(m) && !m.deletedForEveryone) {
      actions.push({
        label: 'Delete for everyone', danger: true,
        handler: () => this.runMessageAction(() => this.chatService.deleteMessageForEveryone(this.otherUid!, m.id)),
      });
    }
    actions.push({
      label: 'Delete for me', danger: true,
      handler: () => this.runMessageAction(() => this.chatService.deleteMessageForMe(this.otherUid!, m.id)),
    });
    this.showConfirm('Delete message?', undefined, actions);
  }

  private async runMessageAction(action: () => Promise<void>) {
    try {
      await action();
    } catch (e: any) {
      this.error = e?.message || 'Failed to delete message.';
    }
  }

  // --- Selection mode: multi-select for bulk star/delete ---

  enterSelectionMode(m?: ChatMessage) {
    this.closeMessageActions();
    this.closeOverflowMenu();
    this.selectionMode = true;
    this.selectedIds = new Set(m ? [m.id] : []);
  }

  toggleSelect(m: ChatMessage) {
    if (m.deletedForEveryone) return;
    if (this.selectedIds.has(m.id)) this.selectedIds.delete(m.id);
    else this.selectedIds.add(m.id);
  }

  isSelected(m: ChatMessage): boolean {
    return this.selectedIds.has(m.id);
  }

  cancelSelection() {
    this.selectionMode = false;
    this.selectedIds = new Set();
  }

  get selectedCount(): number {
    return this.selectedIds.size;
  }

  private get selectedMessages(): ChatMessage[] {
    return this.messages.filter(m => this.selectedIds.has(m.id));
  }

  async bulkStar() {
    if (!this.otherUid || !this.selectedCount) return;
    const selected = this.selectedMessages;
    const star = !selected.every(m => this.isStarred(m));
    try {
      await Promise.all(selected.map(m => this.chatService.toggleStarMessage(this.otherUid!, m.id, star)));
    } catch (e: any) {
      this.error = e?.message || 'Failed to update starred messages.';
    }
    this.cancelSelection();
  }

  bulkDelete() {
    const selected = this.selectedMessages;
    if (!selected.length || !this.otherUid) return;
    const allMine = selected.every(m => this.isMine(m) && !m.deletedForEveryone);
    const label = selected.length === 1 ? 'this message' : `these ${selected.length} messages`;

    const actions: { label: string; danger?: boolean; handler: () => void }[] = [];
    if (allMine) {
      actions.push({ label: 'Delete for everyone', danger: true, handler: () => this.runBulkDelete(selected, true) });
    }
    actions.push({ label: 'Delete for me', danger: true, handler: () => this.runBulkDelete(selected, false) });
    this.showConfirm(`Delete ${label}?`, undefined, actions);
  }

  private async runBulkDelete(selected: ChatMessage[], forEveryone: boolean) {
    if (!this.otherUid) return;
    try {
      await Promise.all(selected.map(m =>
        forEveryone
          ? this.chatService.deleteMessageForEveryone(this.otherUid!, m.id)
          : this.chatService.deleteMessageForMe(this.otherUid!, m.id)
      ));
    } catch (e: any) {
      this.error = e?.message || 'Failed to delete messages.';
    }
    this.cancelSelection();
  }

  // --- Overflow ("⋮") menu: search / select / starred / clear / delete / contact ---

  openOverflowMenu() {
    this.overflowMenuOpen = true;
  }

  closeOverflowMenu() {
    this.overflowMenuOpen = false;
  }

  overflowSearch() {
    this.closeOverflowMenu();
    this.openSearch();
  }

  overflowSelect() {
    this.closeOverflowMenu();
    this.enterSelectionMode();
  }

  get starredMessages(): ChatMessage[] {
    return this.messages.filter(m => this.isStarred(m));
  }

  openStarredSheet() {
    this.closeOverflowMenu();
    this.starredSheetOpen = true;
  }

  closeStarredSheet() {
    if (!this.starredSheetOpen || this.starredSheetClosing) return;
    this.starredSheetOpen = false;
    this.dismissWithAnimation(
      (v) => this.starredSheetClosing = v,
      () => {},
    );
  }

  // A short text/media summary for a starred message, mirroring the chat
  // list's "last message" preview format.
  messagePreview(m: ChatMessage): string {
    if (m.deletedForEveryone) return 'This message was deleted';
    if (m.callLog) return `📞 ${this.callLogLabel(m)}`;
    if (m.text) return m.text;
    switch (m.mediaType) {
      case 'image': return '📷 Photo';
      case 'video': return '🎥 Video';
      case 'audio': return '🎤 Voice message';
      case 'document': return `📄 ${m.mediaName || 'Document'}`;
      case 'location': return '📍 Location';
      default: return '';
    }
  }

  // Closes the starred sheet and scrolls the main view to this message.
  jumpToMessage(m: ChatMessage) {
    this.closeStarredSheet();
    const index = this.messages.findIndex(x => x.id === m.id);
    if (index < 0) return;
    setTimeout(() => {
      this.scrollEl?.nativeElement
        ?.querySelector<HTMLElement>(`[data-msg-index="${index}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }

  openContactInfo() {
    this.closeOverflowMenu();
    this.contactInfoOpen = true;
  }

  closeContactInfo() {
    if (!this.contactInfoOpen || this.contactInfoClosing) return;
    this.contactInfoOpen = false;
    this.dismissWithAnimation(
      (v) => this.contactInfoClosing = v,
      () => {},
    );
  }

  // Hides all current messages from my view - the conversation stays.
  clearChat() {
    this.closeOverflowMenu();
    this.showConfirm('Clear this chat?', 'All messages will be removed from your view. This cannot be undone.', [
      {
        label: 'Clear chat', danger: true,
        handler: () => this.runMessageAction(() => this.chatService.clearChat(this.otherUid!)),
      },
    ]);
  }

  // Clears my view and removes this conversation from my chat list - it
  // reappears automatically if the other person sends a new message.
  deleteChat() {
    this.closeOverflowMenu();
    this.showConfirm('Delete this chat?', 'This conversation will be removed from your list. It will reappear if a new message arrives.', [
      {
        label: 'Delete chat', danger: true,
        handler: () => this.runMessageAction(async () => {
          await this.chatService.deleteChat(this.otherUid!);
          if (!this.embedded) this.back.emit();
        }),
      },
    ]);
  }

  // Whole-chat disappearing-messages timer, via the animated option sheet.
  openDisappearingSheet() {
    this.closeOverflowMenu();
    if (!this.otherUid) return;
    const otherUid = this.otherUid;

    this.optionSheet = {
      title: 'Disappearing Messages',
      message: 'New messages in this chat will disappear after the selected time, for both of you.',
      icon: 'timer-outline',
      current: this.chatService.getDisappearingDuration(otherUid),
      options: [
        { label: 'Off',      value: 0,          icon: 'ban-outline' },
        { label: '24 hours', value: 86400000,   icon: 'sunny-outline' },
        { label: '7 days',   value: 604800000,  icon: 'calendar-outline' },
        { label: '90 days',  value: 7776000000, icon: 'hourglass-outline' },
      ],
      onSelect: (ms) => {
        this.chatService.setDisappearingDuration(otherUid, ms).catch((e: any) => {
          this.error = e?.message || 'Failed to update disappearing messages.';
        });
      },
    };
  }

  // Tapping an option highlights it briefly (so the pick clearly registers),
  // then applies it and closes the sheet with the usual exit animation.
  selectOption(value: number) {
    if (!this.optionSheet || this.justPickedValue !== null) return;
    this.justPickedValue = value;
    setTimeout(() => {
      this.optionSheet?.onSelect(value);
      this.justPickedValue = null;
      this.closeOptionSheet();
    }, 180);
  }

  closeOptionSheet() {
    if (!this.optionSheet || this.optionSheetClosing) return;
    this.dismissWithAnimation(
      (v) => this.optionSheetClosing = v,
      () => this.optionSheet = null,
    );
  }

  // --- Generic confirm sheet ---

  private showConfirm(title: string, message: string | undefined, actions: { label: string; danger?: boolean; handler: () => void }[]) {
    this.confirmDialog = { title, message: message ?? '', actions: [...actions, { label: 'Cancel', handler: () => {} }] };
  }

  private dismissConfirm(then?: () => void) {
    if (!this.confirmDialog || this.confirmDialogClosing) return;
    this.dismissWithAnimation(
      (v) => this.confirmDialogClosing = v,
      () => this.confirmDialog = null,
      then,
    );
  }

  runConfirmAction(action: { handler: () => void }) {
    this.dismissConfirm(() => action.handler());
  }

  closeConfirm() {
    this.dismissConfirm();
  }

  // Tracks scroll position so the "jump to latest" FAB only appears once the
  // user has scrolled away from the bottom of the conversation.
  onScroll() {
    this.isScrolled = (this.scrollEl?.nativeElement.scrollTop ?? 0) > 10;
    if (this.isNearBottom()) {
      if (this.showScrollFab && this.otherUid) this.chatService.markRead(this.otherUid);
      this.showScrollFab = false;
      this.newMessagesCount = 0;
    } else {
      this.showScrollFab = true;
    }
  }

  scrollToBottomFab() {
    this.scrollToBottom();
    this.showScrollFab = false;
    this.newMessagesCount = 0;
    if (this.otherUid) this.chatService.markRead(this.otherUid);
  }

  private isNearBottom(): boolean {
    const el = this.scrollEl?.nativeElement;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private scrollToBottom() {
    const el = this.scrollEl?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }

  // Scrolls to the latest message and keeps re-applying it for a moment so
  // the view lands at the end even once images/media finish loading and
  // change the content height - opening a chat should land on the newest
  // message, not the oldest.
  private scrollToBottomSettled() {
    this.scrollToBottom();
    requestAnimationFrame(() => this.scrollToBottom());
    setTimeout(() => this.scrollToBottom(), 100);
    setTimeout(() => this.scrollToBottom(), 350);
  }
}
