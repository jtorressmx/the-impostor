package expo.modules.remoteview

import java.io.Closeable
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

internal const val VIEWER_PORT = 8080

internal class AudienceServer(
   private val openAsset: (String) -> Pair<String, InputStream>?,
   address: Inet4Address,
   initial: String,
   private val connected: () -> Boolean,
   private val onFailure: (AudienceServer) -> Unit
) : Closeable {
   private val viewerLimit = 24
   private val requestSlots = 8
   private val listener = ServerSocket().apply {
      try {
         reuseAddress = true
         soTimeout = 2000
         bind(InetSocketAddress(address, VIEWER_PORT), 64)
      } finally {
         if (!isBound) close()
      }
   }
   private val host = "${address.hostAddress}:${listener.localPort}"
   val url = "http://$host"
   private val workers = Executors.newFixedThreadPool(viewerLimit + requestSlots)
   private val clients = ConcurrentHashMap.newKeySet<Socket>()
   private val subscribers = mutableSetOf<ArrayBlockingQueue<String>>()
   private var current = initial

   /**
    * Accepts local viewers until the connection changes or the host stops. Takes no input.
    * @return Unit.
    */
   fun listen() {
      thread(name = "Impostor display", isDaemon = true) {
         try {
            var nextCheck = System.nanoTime()
            while (!listener.isClosed) {
               if (System.nanoTime() - nextCheck >= 0) {
                  if (!connected()) {
                     onFailure(this)
                     return@thread
                  }
                  nextCheck = System.nanoTime() + TimeUnit.SECONDS.toNanos(2)
               }
               val client = try {
                  listener.accept()
               } catch (timeout: SocketTimeoutException) {
                  continue
               }
               accept(client)
            }
         } catch (error: IOException) {
            if (!listener.isClosed) onFailure(this)
         } catch (error: SecurityException) {
            onFailure(this)
         }
      }
   }

   /**
    * Reserves a worker for a bounded read-only request.
    * @param client The incoming Wi-Fi socket.
    * @return Unit.
    */
   @Synchronized
   private fun accept(client: Socket) {
      if (listener.isClosed || clients.size >= viewerLimit + 6 * requestSlots || !client.inetAddress.isSiteLocalAddress) {
         client.close()
         return
      }
      clients.add(client)
      workers.execute {
         try {
            client.use { serve(it) }
         } catch (disconnected: IOException) {
            return@execute
         } finally {
            clients.remove(client)
         }
      }
   }

   /**
    * Sends the latest public frame to each viewer without blocking the game.
    * @param frame The public screen serialized as JSON.
    * @return Unit.
    */
   @Synchronized
   fun publish(frame: String) {
      if (current == frame) return
      current = frame
      for (queue in subscribers) {
         if (!queue.offer(frame)) {
            queue.clear()
            queue.offer(frame)
         }
      }
   }

   /**
    * Reads a single bounded HTTP request for this session.
    * @param client The socket with the browser's request.
    * @return A relative resource name or null for an invalid request.
    */
   private fun resource(client: Socket): String? {
      val input = client.getInputStream().buffered()
      val request = StringBuilder()
      val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5)
      while (request.length < 8192 && System.nanoTime() - deadline < 0) {
         val byte = input.read()
         if (byte == -1) return null
         request.append(byte.toChar())
         if (byte != 10 || !request.endsWith("\r\n\r\n")) continue
         val lines = request.toString().split("\r\n")
         val parts = lines.first().split(" ")
         if (parts.size != 3 || parts[0] != "GET") return null
         if (lines.singleOrNull { it.startsWith("Host:", true) }?.substringAfter(':')?.trim() != host) return null
         if (lines.any { it.startsWith("Origin:", true) && it.substringAfter(':').trim() != "http://$host" }) return null
         return parts[1].takeIf { it.startsWith("/") }?.drop(1)
      }
      return null
   }

   /**
    * Sends one allowlisted file or a server-sent event stream.
    * @param client The browser connection.
    * @return Unit.
    */
   private fun serve(client: Socket) {
      client.soTimeout = 5000
      client.tcpNoDelay = true
      val output = client.getOutputStream().buffered()
      val name = resource(client)
      val cache = if (name?.endsWith(".webp") == true || name?.endsWith(".ttf") == true)
         "private, max-age=3600, immutable" else "no-store"
      val headers = "Connection: close\r\nCache-Control: $cache\r\n" +
         "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n" +
         "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\n"
      if (name == "events") {
         stream(output, headers)
         return
      }
      val file = name?.let(openAsset)
      if (file == null) {
         output.write("HTTP/1.1 404 Not Found\r\n${headers}Content-Length: 0\r\n\r\n".toByteArray())
      } else {
         file.second.use {
            output.write("HTTP/1.1 200 OK\r\n${headers}Content-Type: ${file.first}\r\n\r\n".toByteArray())
            it.copyTo(output)
         }
      }
      output.flush()
   }

   /**
    * Streams the current screen and subsequent changes using the host clock.
    * @param output The browser's response stream.
    * @param headers The common headers for this response.
    * @return Unit.
    */
   private fun stream(output: OutputStream, headers: String) {
      val queue = ArrayBlockingQueue<String>(16)
      val admitted = synchronized(this) {
         if (listener.isClosed) return
         if (subscribers.size >= viewerLimit) false else {
            queue.offer(current)
            subscribers.add(queue)
         }
      }
      if (!admitted) {
         output.write("HTTP/1.1 503 Service Unavailable\r\n${headers}Retry-After: 4\r\nContent-Length: 0\r\n\r\n".toByteArray())
         output.flush()
         return
      }
      try {
         output.write("HTTP/1.1 200 OK\r\n${headers}Content-Type: text/event-stream\r\n\r\n".toByteArray())
         while (!listener.isClosed) {
            val frame = queue.poll(4, TimeUnit.SECONDS) ?: synchronized(this) { current }
            val event = "data: {\"now\":${System.currentTimeMillis()},\"view\":$frame}\n\n"
            output.write(event.toByteArray())
            output.flush()
         }
      } catch (interrupted: InterruptedException) {
         Thread.currentThread().interrupt()
      } finally {
         synchronized(this) { subscribers.remove(queue) }
      }
   }

   /**
    * Ends all active requests and releases the Wi-Fi port. Takes no input.
    * @return Unit.
    */
   @Synchronized
   override fun close() {
      listener.close()
      for (client in clients) client.close()
      workers.shutdownNow()
      subscribers.clear()
   }
}
