package io.ionic.starter;

import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// On Android 14+ (API 34), the USE_FULL_SCREEN_INTENT permission declared in
// AndroidManifest.xml is no longer granted automatically - without the user
// enabling it via system Settings, CallNotificationServiceExtension's
// full-screen incoming-call notification silently degrades to a normal
// notification and never launches MainActivity over the lock screen. This
// plugin lets the app check that and send the user to the right settings page.
@CapacitorPlugin(name = "CallPermissions")
public class CallPermissionsPlugin extends Plugin {

  @PluginMethod
  public void canUseFullScreenIntent(PluginCall call) {
    boolean granted = true;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      NotificationManager manager = getContext().getSystemService(NotificationManager.class);
      granted = manager != null && manager.canUseFullScreenIntent();
    }

    JSObject ret = new JSObject();
    ret.put("granted", granted);
    call.resolve(ret);
  }

  @PluginMethod
  public void openFullScreenIntentSettings(PluginCall call) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      // Use the literal action string - the Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT_PERMISSION
      // constant isn't present in all SDK stub jars even though the action is supported on-device.
      Intent intent = new Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT_PERMISSION");
      intent.setData(Uri.parse("package:" + getContext().getPackageName()));
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(intent);
    }
    call.resolve();
  }

  @PluginMethod
  public void canDrawOverlays(PluginCall call) {
    boolean granted = true;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      granted = android.provider.Settings.canDrawOverlays(getContext());
    }
    JSObject ret = new JSObject();
    ret.put("granted", granted);
    call.resolve(ret);
  }

  @PluginMethod
  public void openOverlaySettings(PluginCall call) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Intent intent = new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
      intent.setData(Uri.parse("package:" + getContext().getPackageName()));
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(intent);
    }
    call.resolve();
  }
}
