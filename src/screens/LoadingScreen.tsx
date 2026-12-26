import { useEffect, useState, type ComponentRef, type ReactElement, type RefObject } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import logo from '../assets/impostor.png';
import { easing, loadingMotion, screenMotion } from '../theme/tokens';
import { color } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';

/**
 * Carries the centered launch wordmark into its measured position on the home screen.
 * @param props The native splash handoff and menu layout.
 * @param props.target The home wordmark container, absent for a resumed game.
 * @param props.ready Whether the splash has exited and the game can be displayed.
 * @param props.onLoad Reports that the startup image has finished loading.
 * @param props.onFinish Releases the menu when the transition ends.
 * @returns A temporary full-window intro above the first game screen.
 */
export function LoadingScreen({
   target,
   ready,
   onLoad,
   onFinish,
}: {
   target: RefObject<ComponentRef<typeof View> | null>;
   ready: boolean;
   onLoad: () => void;
   onFinish: () => void;
}): ReactElement {
   const reduced = useReducedMotion();
   const { width, height } = useWindowDimensions();
   const [motion] = useState(() => ({
      scale: new Animated.Value(1),
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      backdrop: new Animated.Value(1),
      logo: new Animated.Value(1),
   }));
   useEffect(() => {
      if (!ready) return;
      if (reduced) {
         onFinish();
         return;
      }
      let active = true;
      const settings = {
         useNativeDriver: Platform.OS !== 'web',
         easing: Easing.bezier(...easing.entrance),
         duration: loadingMotion.duration,
      };
      const lift = Animated.timing(motion.scale, {
         ...settings,
         toValue: loadingMotion.lift,
         duration: screenMotion.duration,
      });
      let transition: Animated.CompositeAnimation | undefined;
      /**
       * Fits the logo into its destination or fades it over the recovery screen.
       * @param left The target's window offset from the left.
       * @param top The target's window offset from the top.
       * @param w The target width.
       * @param h The target height.
       * @returns Nothing.
       */
      function move(left: number, top: number, w: number, h: number): void {
         if (!active) return;
         const placed = w > 0 && h > 0;
         transition = Animated.parallel([
            Animated.timing(motion.backdrop, { ...settings, toValue: 0 }),
            Animated.timing(motion.logo, { ...settings, toValue: placed ? 1 : 0 }),
            Animated.timing(motion.x, {
               ...settings,
               toValue: placed ? left + (w - width) / 2 : 0,
            }),
            Animated.timing(motion.y, {
               ...settings,
               toValue: placed ? top + (h - height) / 2 : 0,
            }),
            Animated.timing(motion.scale, {
               ...settings,
               toValue: placed ? Math.min(w, h * 3) / loadingMotion.width : 1,
            }),
         ]);
         transition.start(({ finished }) => {
            if (active && finished) onFinish();
         });
      }
      lift.start(({ finished }) => {
         if (!active || !finished) return;
         if (target.current) target.current.measureInWindow(move);
         else move(0, 0, 0, 0);
      });
      const fallback = setTimeout(onFinish, screenMotion.duration + loadingMotion.duration * 2);
      return () => {
         active = false;
         clearTimeout(fallback);
         lift.stop();
         transition?.stop();
      };
   }, [height, motion, onFinish, ready, reduced, target, width]);

   return (
      <View
         style={styles.stage}
         accessibilityRole="progressbar"
         accessible
         accessibilityLabel="Cargando Impostor"
      >
         <Animated.View style={[styles.backdrop, { opacity: motion.backdrop }]} />
         <Animated.Image
            source={logo}
            resizeMode="contain"
            fadeDuration={0}
            onLoadEnd={onLoad}
            accessible={false}
            style={[
               styles.logo,
               {
                  opacity: motion.logo,
                  transform: [
                     { translateX: motion.x },
                     { translateY: motion.y },
                     { scale: motion.scale },
                  ],
               },
            ]}
         />
      </View>
   );
}

const styles = StyleSheet.create({
   stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
   backdrop: { ...StyleSheet.absoluteFill, backgroundColor: color.background },
   logo: { width: loadingMotion.width, height: loadingMotion.width / 3 },
});
