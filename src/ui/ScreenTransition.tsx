import { useLayoutEffect, useState, type ReactElement, type ReactNode } from 'react';
import {
   Animated,
   Easing,
   Platform,
   StyleSheet,
   type StyleProp,
   type ViewStyle,
} from 'react-native';

import { easing, motion, screenMotion } from '../theme/tokens';
import { useReducedMotion } from './useReducedMotion';

/**
 * Reveals a newly mounted screen without delaying its content or timers.
 * @param props The screen content.
 * @param props.children The complete screen, including its fixed actions.
 * @returns A short fade and vertical entrance, or static content when motion is reduced.
 */
export function ScreenTransition({ children }: { children: ReactNode }): ReactElement {
   return <Entrance style={styles.fill}>{children}</Entrance>;
}

/**
 * Animates a new game element once without blocking interaction.
 * @param props The entrance options.
 * @param props.children The newly displayed content.
 * @param props.variant The motion for this event.
 * @param props.order The position in the entrance sequence, starting at zero.
 * @param props.style Optional layout for the animated wrapper.
 * @returns The content at its final position when motion is reduced.
 */
export function Entrance({
   children,
   variant = 'rise',
   order = 0,
   style,
}: {
   children: ReactNode;
   variant?: 'rise' | 'pop' | 'fade';
   order?: number;
   style?: StyleProp<ViewStyle>;
}): ReactElement {
   const reduced = useReducedMotion();
   const [progress] = useState(() => new Animated.Value(0));
   useLayoutEffect(() => {
      if (reduced) {
         progress.setValue(1);
         return;
      }
      const animation = Animated.timing(progress, {
         toValue: 1,
         duration: variant === 'pop' ? motion.pop.duration : screenMotion.duration,
         delay: order * screenMotion.stagger,
         easing:
            variant === 'pop' ? Easing.bezier(...easing.pop) : Easing.bezier(...easing.entrance),
         useNativeDriver: Platform.OS !== 'web',
      });
      animation.start();
      return () => animation.stop();
   }, [order, progress, reduced, variant]);

   return (
      <Animated.View
         style={[
            style,
            {
               opacity: progress.interpolate({
                  inputRange: [0, 0.7],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
               }),
               transform:
                  variant === 'pop'
                     ? [
                          {
                             scale: progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [motion.pop.scale, 1],
                             }),
                          },
                       ]
                     : variant === 'fade'
                       ? undefined
                       : [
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

const styles = StyleSheet.create({ fill: { flex: 1, justifyContent: 'center' } });
