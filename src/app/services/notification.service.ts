import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import OneSignalNative, { LogLevel } from '@onesignal/capacitor-plugin';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDocs, query, orderBy, writeBatch } from 'firebase/firestore';
import { environment } from '../../environments/environment';

const APP_ID      = '9598fc2f-53bf-47d7-8157-f1daeb24cf63';
const REST_API_KEY = 'os_v2_app_swmpyl2tx5d5pakx6hnowjgpmnajmfdrojguzf4vvztrsoq2yfkeasi2ddyojwj7y75sntlzab4g4p6txanursylve2qnjdkc2dcjfi';

export interface DeviceRecord {
  playerId: string;
  deviceName: string;
  model: string | null;
  manufacturer: string | null;
  platform: string | null;
  operatingSystem: string | null;
  osVersion: string | null;
  uid: string | null;
  userEmail: string | null;
  displayName: string | null;
  lastSeen?: any;
}

export interface AccountRecord {
  uid: string;
  email: string | null;
  displayName: string | null;
  deviceCount: number;
  lastSeen: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {

  private cachedId: string | null = null;

  // Resolves once the platform SDK (native or web) has finished initializing.
  // Every other method awaits this first, so a call made right after app
  // launch can never race ahead of OneSignalNative.initialize().
  private readyPromise: Promise<void> | null = null;

  // The OneSignal account (external id) currently logged in - mirrors Firebase
  // Auth's uid so a notification can target every device a person is signed
  // into, not just the one they're using right now.
  private currentUid: string | null = null;

  // Background-refreshed cache of listAccounts(), so the "send to specific
  // account" picker can show results instantly instead of fetching on open.
  private accountsCache: AccountRecord[] = [];
  private accountsPollStarted = false;
  private static readonly ACCOUNTS_POLL_INTERVAL_MS = 2 * 60 * 1000;

  // Notified when the user taps a push notification whose payload has
  // `data.type === 'call'` - lets CallOverlayComponent surface the incoming
  // call screen even if the in-app Firestore listener missed it (app was
  // fully backgrounded/killed).
  private callClickHandlers: ((data: any) => void)[] = [];

  private get firestore() {
    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    return getFirestore(app);
  }

  get isNative(): boolean { return Capacitor.isNativePlatform(); }

  // Returns window.OneSignal once the CDN script has initialized it
  private get webSDK(): any { return (window as any).OneSignal ?? null; }

  // ── INIT ────────────────────────────────────────────────────────

  initialize(): Promise<void> {
    if (!this.readyPromise) {
      this.readyPromise = this.isNative ? this.initNative() : this.initWeb();
      this.readyPromise.then(() => {
        onAuthStateChanged(getAuth(), user => this.syncAccount(user?.uid ?? null, user?.email ?? null, user?.displayName ?? null));
      });
    }
    this.startAccountsPolling();
    return this.readyPromise.then(async () => {
      if (await this.isOptedIn()) {
        this.registerDevice();
      }
    });
  }

  // ── ACCOUNT LIST CACHE ──────────────────────────────────────────

  // Refreshes the accounts cache immediately and every 2 minutes after, so
  // the "send to specific account" picker always has data ready to show.
  private startAccountsPolling(): void {
    if (this.accountsPollStarted) return;
    this.accountsPollStarted = true;

    this.refreshAccounts();
    setInterval(() => this.refreshAccounts(), NotificationService.ACCOUNTS_POLL_INTERVAL_MS);
  }

  async refreshAccounts(): Promise<void> {
    try {
      this.accountsCache = await this.listAccounts();
    } catch { /* ignored */ }
  }

  // Cached accounts, ready to display without waiting on a fetch.
  getAccounts(): AccountRecord[] {
    return this.accountsCache;
  }

  private async ready(): Promise<void> {
    await this.initialize();
  }

  // Links/unlinks this device's OneSignal subscription to the signed-in
  // account (external id), so notifications can target every device a
  // person is logged into via sendToAccount().
  private async syncAccount(uid: string | null, email: string | null, displayName: string | null): Promise<void> {
    if (uid === this.currentUid) return;
    this.currentUid = uid;

    try {
      if (uid) {
        if (this.isNative) await OneSignalNative.login(uid);
        else await this.webSDK?.login?.(uid);
        await this.upsertAccount(uid, email, displayName);
      } else {
        if (this.isNative) await OneSignalNative.logout();
        else await this.webSDK?.logout?.();
      }
    } catch { /* ignored */ }

    if (await this.isOptedIn()) {
      this.registerDevice(uid, email, displayName);
    }

    // The initial poll on app start can race ahead of this sync (which is
    // what just wrote the current account into Firestore), so refresh the
    // cache now to make sure the signed-in account shows up immediately.
    this.refreshAccounts();
  }

  // Records that this account has signed in, independent of any device's
  // current link state - so it keeps showing up in listAccounts() even
  // after the person logs out everywhere.
  private async upsertAccount(uid: string, email: string | null, displayName: string | null): Promise<void> {
    try {
      await setDoc(doc(this.firestore, 'accounts', uid), {
        uid, email, displayName, lastSeen: Date.now(),
      }, { merge: true });
    } catch { /* ignored */ }
  }

  private async initNative(): Promise<void> {
    if (!environment.production) {
      OneSignalNative.Debug.setLogLevel(LogLevel.Verbose);
    }

    // Every other native call fails silently if issued before this resolves.
    await OneSignalNative.initialize(APP_ID);

    OneSignalNative.User.pushSubscription.addEventListener('change', (sub) => {
      const id = sub?.current?.id ?? null;
      if (id) {
        this.cachedId = id;
        this.registerDevice();
      }
    });

    OneSignalNative.Notifications.addEventListener('foregroundWillDisplay', (event) => {
      const data = (event as any).getNotification?.()?.additionalData as any;
      if (data?.type === 'call') {
        this.handleCallClick(data);
        // suppress the system banner - the in-app call overlay handles it
      } else {
        event.getNotification().display();
      }
    });
    OneSignalNative.Notifications.addEventListener('click', (event) => {
      const data = event.notification.additionalData as any;
      if (data?.type === 'call') this.handleCallClick(data);
    });
  }

  private async initWeb(): Promise<void> {
    await this.waitForWebSDK();

    this.webSDK?.User?.PushSubscription?.addEventListener('change', (sub: any) => {
      const id = sub?.current?.id ?? null;
      if (id) {
        this.cachedId = id;
        this.registerDevice();
      }
    });

    this.webSDK?.Notifications?.addEventListener('foregroundWillDisplay', (event: any) => {
      const data = event?.notification?.additionalData;
      if (data?.type === 'call') {
        this.handleCallClick(data);
        // suppress browser banner - in-app overlay handles it
      } else {
        event?.notification?.display?.();
      }
    });
    this.webSDK?.Notifications?.addEventListener('click', (event: any) => {
      const data = event?.notification?.additionalData;
      if (data?.type === 'call') this.handleCallClick(data);
    });
  }

  // ── CALL NOTIFICATIONS ──────────────────────────────────────────

  private handleCallClick(data: any): void {
    this.callClickHandlers.forEach(h => h(data));
  }

  // Registers a callback invoked when a call-ring push notification is
  // tapped - the call overlay uses this to surface the incoming-call screen.
  onCallClick(handler: (data: any) => void): void {
    this.callClickHandlers.push(handler);
  }

  // Polls until window.OneSignal is available (CDN script loaded)
  private async waitForWebSDK(retries = 20, delayMs = 300): Promise<void> {
    for (let i = 0; i < retries; i++) {
      if (this.webSDK) return;
      await new Promise(r => setTimeout(r, delayMs));
    }
  }

  // ── OPT IN / OUT ────────────────────────────────────────────────

  async enablePush(): Promise<void> {
    await this.ready();

    if (this.isNative) {
      await OneSignalNative.Notifications.requestPermission(true);
      await OneSignalNative.User.pushSubscription.optIn();
    } else {
      // Once a user denies the browser's notification prompt, the browser
      // never shows it again - calling requestPermission() at that point
      // throws/hangs inside the OneSignal SDK ("Permission blocked"). Detect
      // this up front and surface a clear, actionable message instead.
      const permission = (window as any).Notification?.permission;
      if (permission === 'denied') {
        throw new Error("Notifications are blocked for this site. Enable them in your browser's site settings, then reload the page.");
      }

      // optIn() alone won't create a subscription - requestPermission() is what
      // actually registers the service worker + push subscription with OneSignal.
      // It's safe to call even when permission is already 'granted': the browser
      // won't re-prompt, it just resolves immediately with true.
      await this.webSDK?.Notifications?.requestPermission?.();
      await this.webSDK?.User?.PushSubscription?.optIn?.();
    }

    await this.waitForId();
    await this.registerDevice();
  }

  async disablePush(): Promise<void> {
    await this.ready();

    if (this.isNative) {
      await OneSignalNative.User.pushSubscription.optOut();
    } else {
      await this.webSDK?.User?.PushSubscription?.optOut?.();
    }
  }

  async isOptedIn(): Promise<boolean> {
    if (this.isNative) {
      return await OneSignalNative.User.pushSubscription.getOptedInAsync();
    }
    return this.webSDK?.User?.PushSubscription?.optedIn ?? false;
  }

  // ── DEVICE ID ───────────────────────────────────────────────────

  // Reads the subscription id without trying to (re-)enable push. Used by
  // registerDevice() so it never loops back into enablePush().
  private async currentId(): Promise<string | null> {
    const id = this.isNative
      ? await OneSignalNative.User.pushSubscription.getIdAsync()
      : (this.webSDK?.User?.PushSubscription?.id ?? null);

    if (id) this.cachedId = id;
    return id ?? this.cachedId;
  }

  async getDeviceId(): Promise<string | null> {
    await this.ready();

    const id = await this.currentId();
    if (id) return id;

    await this.enablePush();
    return this.waitForId();
  }

  private async waitForId(retries = 8, delayMs = 1000): Promise<string | null> {
    for (let i = 0; i < retries; i++) {
      const id = await this.currentId();
      if (id) return id;
      await new Promise(r => setTimeout(r, delayMs));
    }
    return null;
  }

  // ── DEVICE REGISTRY ─────────────────────────────────────────────

  // Saves this device's name + OneSignal player ID to Firestore so it can
  // be picked from a list when sending a notification to a specific device.
  async registerDevice(uid?: string | null, email?: string | null, displayName?: string | null): Promise<void> {
    try {
      const playerId = await this.currentId();
      if (!playerId) return;

      const info = await Device.getInfo().catch(() => null);
      const user = getAuth().currentUser;

      const deviceName = info?.name?.trim() || info?.model || (info?.platform ? `${info.platform} device` : 'Unknown device');

      const record: DeviceRecord = {
        playerId,
        deviceName,
        model: info?.model ?? null,
        manufacturer: info?.manufacturer ?? null,
        platform: info?.platform ?? null,
        operatingSystem: info?.operatingSystem ?? null,
        osVersion: info?.osVersion ?? null,
        uid: uid !== undefined ? uid : (user?.uid ?? null),
        userEmail: email !== undefined ? email : (user?.email ?? null),
        displayName: displayName !== undefined ? displayName : (user?.displayName ?? null),
      };

      await setDoc(doc(this.firestore, 'devices', playerId), {
        ...record,
        lastSeen: Date.now(),
      }, { merge: true });
    } catch { /* ignored */ }
  }

  async listDevices(): Promise<DeviceRecord[]> {
    const snap = await getDocs(query(collection(this.firestore, 'devices'), orderBy('lastSeen', 'desc')));
    return snap.docs.map(d => d.data() as DeviceRecord);
  }

  // Every account that has ever signed in, so it keeps showing up here even
  // after that person logs out everywhere - paired with how many devices
  // are currently linked to it.
  async listAccounts(): Promise<AccountRecord[]> {
    const [accountsSnap, devices] = await Promise.all([
      getDocs(query(collection(this.firestore, 'accounts'), orderBy('lastSeen', 'desc'))),
      this.listDevices(),
    ]);

    const byUid = new Map<string, AccountRecord>();
    for (const d of accountsSnap.docs) {
      const a = d.data() as Omit<AccountRecord, 'deviceCount'>;
      byUid.set(a.uid, { ...a, deviceCount: 0 });
    }

    const deviceCounts = new Map<string, number>();
    for (const d of devices) {
      if (!d.uid) continue;
      deviceCounts.set(d.uid, (deviceCounts.get(d.uid) ?? 0) + 1);

      // Backfill accounts that signed in before the `accounts` collection
      // existed - `devices` already has their identity from registerDevice().
      // `devices` is sorted by lastSeen desc, so the first entry seen for a
      // uid is that account's most recent activity.
      if (!byUid.has(d.uid)) {
        byUid.set(d.uid, {
          uid: d.uid,
          email: d.userEmail,
          displayName: d.displayName,
          lastSeen: typeof d.lastSeen === 'number' ? d.lastSeen : Date.now(),
          deviceCount: 0,
        });
      }
    }

    for (const [uid, count] of deviceCounts) {
      const acc = byUid.get(uid);
      if (acc) acc.deviceCount = count;
    }

    return Array.from(byUid.values()).sort((a, b) => b.lastSeen - a.lastSeen);
  }

  // Admin-only cleanup: removes an account (and its registered devices) from
  // the "send to specific device" list. Does not touch their Firebase Auth
  // account or chat history - they simply stop appearing here until they
  // sign in again.
  async removeAccount(uid: string): Promise<void> {
    const devices = await this.listDevices();
    const batch = writeBatch(this.firestore);
    batch.delete(doc(this.firestore, 'accounts', uid));
    for (const d of devices) {
      if (d.uid === uid) batch.delete(doc(this.firestore, 'devices', d.playerId));
    }
    await batch.commit();
    this.accountsCache = this.accountsCache.filter(a => a.uid !== uid);
  }

  // ── SEND ────────────────────────────────────────────────────────

  private async sendNotification(payload: Record<string, unknown>): Promise<void> {
    const res = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Key ${REST_API_KEY}`,
      },
      body: JSON.stringify({ app_id: APP_ID, ...payload }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err.errors ?? [])[0] ?? 'Failed to send notification');
    }
  }

  async sendToDevice(title: string, body: string): Promise<void> {
    const id = await this.getDeviceId();
    if (!id) throw new Error('No subscription ID. Toggle Push Notifications ON first.');

    await this.sendNotification({
      include_player_ids: [id],
      headings: { en: title },
      contents: { en: body },
    });
  }

  // Sends to every device any of the given accounts (uids) are logged into.
  async sendToAccounts(uids: string[], title: string, body: string): Promise<void> {
    await this.sendNotification({
      include_aliases: { external_id: uids },
      target_channel: 'push',
      headings: { en: title },
      contents: { en: body },
    });
  }

  // Rings the callee's devices for an incoming voice/video call - the custom
  // `data` payload lets the app detect this is a call (vs. a chat message)
  // and surface the incoming-call overlay when the notification is tapped.
  async sendCallToAccounts(uids: string[], callerName: string, callType: 'voice' | 'video', callId: string): Promise<void> {
    await this.sendNotification({
      include_aliases: { external_id: uids },
      target_channel: 'push',
      headings: { en: `Incoming ${callType} call` },
      contents: { en: callerName },
      data: { type: 'call', callId, callType, callerName },
      priority: 10,
    });
  }

  async sendToAll(title: string, body: string): Promise<void> {
    await this.sendNotification({
      included_segments: ['All'],
      headings: { en: title },
      contents: { en: body },
    });
  }
}
