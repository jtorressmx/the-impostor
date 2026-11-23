import { useLayoutEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';

import { easing, screenMotion } from '../theme/tokens';
import { useReducedMotion } from './useReducedMotion';

/**
 * Reveals a newly mounted screen without delaying its content or timers.
 * @param props The screen content.
 * @param props.children The complete screen, including its fixed actions.
 * @returns A short fade and vertical entrance, or static content when motion is reduced.
 */
export function ScreenTransition({ children }: { children: ReactNode }): ReactElement {
   const reduced = useReducedMotion();
   const [progress] = useState(() => new Animated.Value(0));
   useLayoutEffect(() => {
      if (reduced) {
         progress.setValue(1);
         return;
      }
      const animation = Animated.timing(progress, {
         toValue: 1,
         duration: screenMotion.duration,
         easing: Easing.bezier(...easing.entrance),
         useNativeDriver: Platform.OS !== 'web',
      });
      animation.start();
      return () => animation.stop();
   }, [progress, reduced]);

   return (
      <Animated.View
         style={[
            styles.fill,
            {
               opacity: progress,
               transform: [
                  {
                     translateY: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [screenMotion.offset, 0],
                     }),
                  },
               ],
            },
         ]}
      >
         {children}
      </Animated.View>
   );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
