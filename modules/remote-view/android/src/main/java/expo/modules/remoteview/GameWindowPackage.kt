package expo.modules.remoteview

import android.app.Activity
import android.content.Context
import android.os.Bundle
import android.view.ViewTreeObserver
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import expo.modules.core.BasePackage
import expo.modules.core.interfaces.ReactActivityLifecycleListener

class GameWindowPackage : BasePackage() {
   /**
    * Attaches the game's display policy to each activity.
    * @param activityContext The activity owned by Expo.
    * @return A listener scoped to the game window.
    */
   override fun createReactActivityLifecycleListeners(activityContext: Context) =
      listOf<ReactActivityLifecycleListener>(GameWindow())
}

private class GameWindow : ReactActivityLifecycleListener {
   private var focusListener: ViewTreeObserver.OnWindowFocusChangeListener? = null

   /**
    * Keeps the game visible while it is in the foreground.
    * @param activity The current game activity.
    * @param savedInstanceState The optional previous instance state.
    * @return Unit.
    */
   override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
      val window = activity.window
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      val listener = ViewTreeObserver.OnWindowFocusChangeListener { focused ->
         if (focused) hideNavigation(activity)
      }
      focusListener = listener
      window.decorView.viewTreeObserver.addOnWindowFocusChangeListener(listener)
   }

   /**
    * Restores immersive navigation after leaving the app.
    * @param activity The resumed game activity.
    * @return Unit.
    */
   override fun onResume(activity: Activity) = hideNavigation(activity)

   /**
    * Detaches the window observer.
    * @param activity The outgoing game activity.
    * @return Unit.
    */
   override fun onDestroy(activity: Activity) {
      val observer = activity.window.decorView.viewTreeObserver
      if (observer.isAlive) focusListener?.let(observer::removeOnWindowFocusChangeListener)
      focusListener = null
   }

   /**
    * Allows temporary system controls with an edge swipe.
    * @param activity The visible game activity.
    * @return Unit.
    */
   private fun hideNavigation(activity: Activity) {
      activity.window.insetsController?.apply {
         systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
         hide(WindowInsets.Type.navigationBars())
      }
   }
}
