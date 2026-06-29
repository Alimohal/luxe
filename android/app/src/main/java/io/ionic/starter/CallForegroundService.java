package io.ionic.starter;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;
import androidx.core.app.NotificationCompat;

// A bare-fingertip foreground service whose only job is to take advantage of
// the background-activity-launch exemption a foreground service gets, so the
// incoming-call screen (MainActivity via the `luxe://call` deep link) opens
// immediately on top of whatever the user is doing - not just on the lock
// screen, which is the only place a plain full-screen-intent notification
// auto-launches. Started by CallNotificationServiceExtension.
public class CallForegroundService extends Service {

  static final String CHANNEL_ID = "luxe_calls";
  static final int NOTIFICATION_ID = 9001;

  public static final String EXTRA_CALL_ID = "callId";
  public static final String EXTRA_CALL_TYPE = "callType";
  public static final String EXTRA_CALLER_NAME = "callerName";

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  private static final String TAG = "LuxeCall";

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    Log.d(TAG, "CallForegroundService.onStartCommand");
    String callId = intent != null ? intent.getStringExtra(EXTRA_CALL_ID) : null;
    if (callId == null) {
      Log.d(TAG, "no callId - stopping");
      stopSelf();
      return START_NOT_STICKY;
    }
    String callType = intent.getStringExtra(EXTRA_CALL_TYPE);
    if (callType == null) callType = "voice";
    String callerName = intent.getStringExtra(EXTRA_CALLER_NAME);
    if (callerName == null) callerName = "Incoming call";

    createCallChannel(this);

    Uri deepLinkUri = Uri.parse("luxe://call?callId=" + callId + "&type=" + callType + "&name=" + Uri.encode(callerName));
    Intent contentIntent = new Intent(this, MainActivity.class);
    contentIntent.setAction(Intent.ACTION_VIEW);
    contentIntent.setData(deepLinkUri);
    contentIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

    PendingIntent pendingIntent = PendingIntent.getActivity(
      this,
      NOTIFICATION_ID,
      contentIntent,
      PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
    );

    String title = "video".equals(callType) ? "Incoming video call" : "Incoming voice call";
    Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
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

    // startActivity() was already called from CallNotificationServiceExtension
    // while the FCM exemption window was open. This service's only remaining
    // job is to keep the process alive while the call rings (prevents the OS
    // from killing the app) and to hold the ongoing notification so it doesn't
    // disappear. MainActivity cancels the notification (NOTIFICATION_ID) once
    // the user lands on the call screen.
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL);
      } else {
        startForeground(NOTIFICATION_ID, notification);
      }
      Log.d(TAG, "startForeground ok - keeping process alive");
    } catch (Exception e) {
      Log.e(TAG, "startForeground failed", e);
      stopSelf();
    }
    return START_NOT_STICKY;
  }

  static void createCallChannel(Context context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return;
    }
    NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    if (manager.getNotificationChannel(CHANNEL_ID) != null) {
      return;
    }
    NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Incoming Calls", NotificationManager.IMPORTANCE_HIGH);
    channel.setDescription("Incoming voice and video call alerts");
    channel.setBypassDnd(true);
    channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    manager.createNotificationChannel(channel);
  }
}
