import { registerPlugin } from '@capacitor/core';

interface CallPermissionsPlugin {
  // On Android < 14 this always resolves `granted: true` - the permission is
  // a no-op there. On Android 14+ it reflects whether the user has enabled
  // "Full screen intent" for this app in system Settings, which is required
  // for the incoming-call notification to launch the call UI on its own.
  canUseFullScreenIntent(): Promise<{ granted: boolean }>;
  // Opens the system settings page where the user can grant it. No-op on
  // platforms/versions that don't need it.
  openFullScreenIntentSettings(): Promise<void>;
  // Checks whether "Display over other apps" (SYSTEM_ALERT_WINDOW) is granted.
  // Required on Android 6+ for startActivity() from a background service to
  // show the call screen when the phone is unlocked. Always true on < API 23.
  canDrawOverlays(): Promise<{ granted: boolean }>;
  // Opens the system "Display over other apps" settings page for this app.
  openOverlaySettings(): Promise<void>;
}

export const CallPermissions = registerPlugin<CallPermissionsPlugin>('CallPermissions');
