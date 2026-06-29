package io.ionic.starter;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.onesignal.notifications.INotificationReceivedEvent;
import com.onesignal.notifications.INotificationServiceExtension;
import org.json.JSONObject;

// Intercepts `type:"call"` OneSignal pushes (even while the app/WebView is
// not running), suppresses OneSignal's default notification, posts a
// full-screen-intent call notification, and immediately calls startActivity()
// while still inside the FCM high-priority delivery window.
//
// Calling startActivity() HERE (rather than from a separately-started
// foreground service) is critical: the OS grants a ~10-second
// background-activity-launch exemption to the app's UID when a high-priority
// FCM message arrives. Starting a foreground service first and calling
// startActivity() from its onStartCommand introduces a scheduling delay that
// lets that window expire, so the launch is silently blocked.
public class CallNotificationServiceExtension implements INotificationServiceExtension {

  private static final String TAG = "LuxeCall";

  @Override
  public void onNotificationReceived(INotificationReceivedEvent event) {
    Log.d(TAG, "onNotificationReceived");
    JSONObject data = event.getNotification().getAdditionalData();
    if (data == null) {
      Log.d(TAG, "no additionalData - ignoring");
      return;
    }
    Log.d(TAG, "additionalData=" + data);
    if (!"call".equals(data.optString("type"))) {
      Log.d(TAG, "not a call notification - ignoring");
      return;
    }

    event.preventDefault();
    Log.d(TAG, "preventDefault called");

    Context context = event.getContext();
    String callId = data.optString("callId");
    if (callId.isEmpty()) {
      Log.d(TAG, "missing callId - ignoring");
      return;
    }
    String callType = data.optString("callType", "voice");
    String fallbackName = event.getNotification().getTitle();
    String callerName = data.optString("callerName", fallbackName != null ? fallbackName : "Incoming call");

    CallForegroundService.createCallChannel(context);

    Uri deepLinkUri = Uri.parse("luxe://call?callId=" + callId + "&type=" + callType + "&name=" + Uri.encode(callerName));
    Intent contentIntent = new Intent(context, MainActivity.class);
    contentIntent.setAction(Intent.ACTION_VIEW);
    contentIntent.setData(deepLinkUri);
    contentIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

    PendingIntent pendingIntent = PendingIntent.getActivity(
      context,
      CallForegroundService.NOTIFICATION_ID,
      contentIntent,
      PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
    );

    String title = "video".equals(callType) ? "Incoming video call" : "Incoming voice call";
    Notification notification = new NotificationCompat.Builder(context, CallForegroundService.CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(callerName)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setOngoing(true)
      .setFullScreenIntent(pendingIntent, true)
      .setContentIntent(pendingIntent)
      .build();

    NotificationManagerCompat.from(context).notify(CallForegroundService.NOTIFICATION_ID, notification);
    Log.d(TAG, "notification posted");

    // Launch MainActivity DIRECTLY, now, while the FCM exemption window is open.
    try {
      context.startActivity(contentIntent);
      Log.d(TAG, "startActivity ok");
    } catch (Exception e) {
      Log.e(TAG, "startActivity failed - falling back to notification tap", e);
    }

    // Also start the foreground service so Android keeps the process alive
    // while the call is ringing and the notification stays "ongoing".
    Intent serviceIntent = new Intent(context, CallForegroundService.class);
    serviceIntent.putExtra(CallForegroundService.EXTRA_CALL_ID, callId);
    serviceIntent.putExtra(CallForegroundService.EXTRA_CALL_TYPE, callType);
    serviceIntent.putExtra(CallForegroundService.EXTRA_CALLER_NAME, callerName);
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent);
      } else {
        context.startService(serviceIntent);
      }
      Log.d(TAG, "foreground service started");
    } catch (Exception e) {
      Log.e(TAG, "failed to start foreground service", e);
    }
  }
}
