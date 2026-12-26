package expo.modules.remoteview

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.net.BindException
import java.net.Inet4Address

class RemoteViewModule : Module() {
   @Volatile private var server: AudienceServer? = null

   /**
    * Registers the read-only display service. Takes no input.
    * @return The native interface available to the game.
    */
   override fun definition() = ModuleDefinition {
      Name("RemoteView")
      Constant("port") { VIEWER_PORT }
      Events("onDisconnected")

      Function("setBackgroundPlay") { enabled: Boolean ->
         val context = appContext.reactContext?.applicationContext ?: return@Function false
         GameSessionService.setEnabled(context, enabled)
      }

      AsyncFunction("start") { initial: String ->
         val context = appContext.reactContext?.applicationContext ?: return@AsyncFunction null
         start(context, initial)
      }

      Function("publish") { frame: String ->
         server?.publish(frame)
         Unit
      }
      Function("stop") { stop() }
      OnDestroy { stop() }
   }

   /**
    * Finds the IPv4 address on the active private Wi-Fi network.
    * @param context The Android application context.
    * @return The local address or null if the network cannot host a display.
    */
   private fun address(context: Context): Inet4Address? {
      val manager = context.getSystemService(ConnectivityManager::class.java)
      val network = manager.activeNetwork ?: return null
      val capabilities = manager.getNetworkCapabilities(network) ?: return null
      if (!capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return null
      return manager.getLinkProperties(network)?.linkAddresses
         ?.map { it.address }?.filterIsInstance<Inet4Address>()?.firstOrNull { it.isSiteLocalAddress }
   }

   /**
    * Opens a Wi-Fi session with the current public screen.
    * @param context The Android application context.
    * @param initial The initial public frame.
    * @return A local display URL or null if Wi-Fi is unavailable.
    * @throws CodedException If the fixed display port cannot be bound.
    */
   @Synchronized
   private fun start(context: Context, initial: String): String? {
      stop()
      return try {
         val ip = address(context) ?: return null
         val session = AudienceServer(ViewerAssets(context)::open, ip, initial, { address(context) == ip }, ::disconnected)
         server = session
         session.listen()
         session.url
      } catch (error: BindException) {
         throw CodedException("ERR_REMOTE_PORT_UNAVAILABLE", "Display port unavailable", error)
      } catch (error: IOException) {
         stop()
         null
      } catch (error: SecurityException) {
         stop()
         null
      }
   }

   /**
    * Ends a session when its network disappears.
    * @param session The server reporting the loss.
    * @return Unit.
    */
   @Synchronized
   private fun disconnected(session: AudienceServer) {
      if (server !== session) return
      stop()
      sendEvent("onDisconnected", emptyMap<String, String>())
   }

   /**
    * Closes the listener and its viewers. Takes no input.
    * @return Unit.
    */
   @Synchronized
   private fun stop() {
      val session = server ?: return
      server = null
      session.close()
   }
}
