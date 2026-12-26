package expo.modules.remoteview

import android.content.Context
import java.io.InputStream

internal class ViewerAssets(private val context: Context) {
   private val files = mapOf(
      "index.html" to "text/html; charset=utf-8",
      "display.css" to "text/css; charset=utf-8",
      "remote/web/display.js" to "text/javascript; charset=utf-8",
      "remote/web/feed.js" to "text/javascript; charset=utf-8",
      "remote/web/connection.js" to "text/javascript; charset=utf-8",
      "remote/web/projection.js" to "text/javascript; charset=utf-8",
      "theme/tokens.js" to "text/javascript; charset=utf-8",
      "display.ttf" to "font/ttf",
      "body.ttf" to "font/ttf",
      "timer.ttf" to "font/ttf",
      "ciudad.webp" to "image/webp",
      "impostor.webp" to "image/webp",
      "portada.webp" to "image/webp",
      "turno.webp" to "image/webp",
      "civiles_ganan.webp" to "image/webp",
      "impostores_ganan.webp" to "image/webp"
   )

   /**
    * Opens only the viewer files and artwork bundled with the game.
    * @param name The exact relative resource name.
    * @return The MIME type and resource stream, or null for unknown paths.
    */
   fun open(name: String): Pair<String, InputStream>? {
      val file = name.ifEmpty { "index.html" }
      val type = files[file] ?: return null
      return type to context.assets.open("remote/$file")
   }
}
