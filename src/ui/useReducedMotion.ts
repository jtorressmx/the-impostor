import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

const mediaQuery = '(prefers-reduced-motion: reduce)';
export const MotionPreference = createContext(true);

/**
 * Reads the app's shared motion setting. Takes no input.
 * @returns Whether to omit animated transitions.
 */
export function useReducedMotion(): boolean {
   return useContext(MotionPreference);
}

/**
 * Observes the device's motion preference without inputs.
 * @returns Whether screen transitions should be skipped.
 */
export function useMotionPreference(): boolean {
   const [reduced, setReduced] = useState(() =>
      Platform.OS === 'web' ? window.matchMedia(mediaQuery).matches : true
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
         setReduced(enabled);
      });
      void AccessibilityInfo.isReduceMotionEnabled().then(
         (enabled) => {
            if (pending) setReduced(enabled);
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
