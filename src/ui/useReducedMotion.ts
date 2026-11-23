import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

const mediaQuery = '(prefers-reduced-motion: reduce)';
let nativeReducedMotion = true;

/**
 * Observes the device's motion preference without inputs.
 * @returns Whether screen transitions should be skipped.
 */
export function useReducedMotion(): boolean {
   const [reduced, setReduced] = useState(() =>
      Platform.OS === 'web' ? window.matchMedia(mediaQuery).matches : nativeReducedMotion
   );
   useEffect(() => {
      if (Platform.OS === 'web') {
         const media = window.matchMedia(mediaQuery);
         const onChange = ({ matches }: MediaQueryListEvent) => setReduced(matches);
         media.addEventListener('change', onChange);
         return () => media.removeEventListener('change', onChange);
      }
      let pending = true;
      const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
         pending = false;
         nativeReducedMotion = enabled;
         setReduced(enabled);
      });
      void AccessibilityInfo.isReduceMotionEnabled().then(
         (enabled) => {
            if (pending) {
               nativeReducedMotion = enabled;
               setReduced(enabled);
            }
         },
         () => {
            if (pending) setReduced(true);
         }
      );
      return () => {
         pending = false;
         subscription.remove();
      };
   }, []);
   return reduced;
}
