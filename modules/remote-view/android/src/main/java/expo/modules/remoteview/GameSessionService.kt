package expo.modules.remoteview

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

class GameSessionService : Service() {
   companion object {
      private const val CHANNEL = "game_session"
      private const val NOTIFICATION = 701
      private const val STOP = "expo.modules.remoteview.STOP_GAME_SERVICE"

      /**
       * Starts the optional session while the game is visible or ends it on exit.
       * @param context The game application context.
       * @param enabled Whether the host wants to keep the current round available.
       * @return Whether Android accepted the requested change.
       */
      fun setEnabled(context: Context, enabled: Boolean): Boolean {
         val intent = Intent(context, GameSessionService::class.java)
         return try {
            if (enabled) {
               val manager = context.getSystemService(NotificationManager::class.java)
               if (!manager.areNotificationsEnabled()) return false
               manager.createNotificationChannel(
                  NotificationChannel(CHANNEL, "Partida en curso", NotificationManager.IMPORTANCE_LOW)
               )
               if (manager.getNotificationChannel(CHANNEL).importance == NotificationManager.IMPORTANCE_NONE) return false
               context.startForegroundService(intent)
            } else {
               context.stopService(intent)
            }
            true
         } catch (_: IllegalStateException) {
            false
         } catch (_: SecurityException) {
            false
         }
      }
   }

   /**
    * Keeps the service private to the host app.
    * @param intent The incoming binding request.
    * @return No binder.
    */
   override fun onBind(intent: Intent?): IBinder? = null

   /**
    * Offers a private shortcut back to the game without restarting after process death.
    * @param intent The command to show or stop the session.
    * @param flags The Android delivery flags.
    * @param startId The current service request.
    * @return A non-sticky restart policy because the saved game survives independently.
    */
   override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
      val launch = packageManager.getLaunchIntentForPackage(packageName)
      if (intent?.action == STOP || launch == null) {
         stopSelf(startId)
         return START_NOT_STICKY
      }
      launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      val open = PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE)
      val stop = PendingIntent.getService(
         this, 1, Intent(this, GameSessionService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE
      )
      val notification = Notification.Builder(this, CHANNEL)
         .setSmallIcon(android.R.drawable.ic_media_play)
         .setContentTitle("Partida en curso")
         .setContentText("Toca para volver a la partida.")
         .setContentIntent(open)
         .setOngoing(true)
         .setOnlyAlertOnce(true)
         .setShowWhen(false)
         .addAction(Notification.Action.Builder(null, "Detener segundo plano", stop).build())
         .build()
      try {
         if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
         } else {
            startForeground(NOTIFICATION, notification)
         }
      } catch (_: SecurityException) {
         stopSelf(startId)
      } catch (_: IllegalStateException) {
         stopSelf(startId)
      }
      return START_NOT_STICKY
   }
}
