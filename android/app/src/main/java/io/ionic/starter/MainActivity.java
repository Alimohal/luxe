package io.ionic.starter;

import android.app.KeyguardManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.BridgeActivity;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    registerPlugin(SocialLoginPlugin.class);
    registerPlugin(CallPermissionsPlugin.class);
    registerPlugin(SecureScreenPlugin.class);
    handleIntentIfCall(getIntent());
  }

  @Override
  public void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    handleIntentIfCall(intent);
  }

  // Surfaces the app over the lock screen and wakes the device when launched
  // from the full-screen incoming-call notification (CallNotificationServiceExtension).
  private void handleIntentIfCall(Intent intent) {
    Uri data = intent != null ? intent.getData() : null;
    if (data == null || !"luxe".equals(data.getScheme()) || !"call".equals(data.getHost())) {
      return;
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true);
      setTurnScreenOn(true);
      KeyguardManager keyguardManager = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
      if (keyguardManager != null) {
        keyguardManager.requestDismissKeyguard(this, null);
      }
    } else {
      getWindow().addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON |
        WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD |
        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      );
    }

    // Stop the ringing foreground service (also removes its notification).
    stopService(new Intent(this, CallForegroundService.class));
    NotificationManagerCompat.from(this).cancel(CallForegroundService.NOTIFICATION_ID);
  }
}
