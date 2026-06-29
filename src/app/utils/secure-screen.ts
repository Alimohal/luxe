import { registerPlugin } from '@capacitor/core';

interface SecureScreenPlugin {
  // Android-only - sets FLAG_SECURE on the app window, blocking screenshots
  // and screen recording app-wide while active. No-op (unimplemented) on
  // iOS/web - callers should guard with Capacitor.getPlatform() === 'android'.
  enable(): Promise<void>;
  // Clears FLAG_SECURE, restoring normal screenshot behaviour.
  disable(): Promise<void>;
}

export const SecureScreen = registerPlugin<SecureScreenPlugin>('SecureScreen');
