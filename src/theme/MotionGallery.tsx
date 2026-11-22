import { useEffect, useState, type ReactElement } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { ThemeButton } from './components';
import { ThemeText } from './fonts';
import { color, easing, motion, radius, size, space, type MotionName } from './tokens';

const previews: readonly MotionName[] = ['rise', 'deal', 'pop', 'float', 'sheet', 'fade', 'flip'];
const entrance = Easing.bezier(...easing.entrance);
const pop = Easing.bezier(...easing.pop);

/**
 * Reads the platform's reduced-motion preference without inputs.
 * @returns Whether motion should be skipped.
 */
function useReducedMotion(): boolean {
   const [reduced, setReduced] = useState(
      () => Platform.OS !== 'web' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
   );
   useEffect(() => {
      if (Platform.OS === 'web') {
         const query = window.matchMedia('(prefers-reduced-motion: reduce)');
         const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
         query.addEventListener('change', onChange);
         return () => query.removeEventListener('change', onChange);
      }

      let active = true;
      const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
         active = false;
         setReduced(enabled);
      });
      void AccessibilityInfo.isReduceMotionEnabled().then(
         (enabled) => {
            if (active) setReduced(enabled);
         },
         () => {
            if (active) setReduced(true);
         }
      );
      return () => {
         active = false;
         subscription.remove();
      };
   }, []);
   return reduced;
}

/**
 * Shows a user-triggered preview of each motion token without inputs.
 * @returns The animation stage and its playback controls.
 */
export function MotionGallery(): ReactElement {
   const [playback, setPlayback] = useState<{ name: MotionName }>();
   const [progress] = useState(() => new Animated.Value(1));
   const reduced = useReducedMotion();
   const active = playback?.name ?? 'rise';

   useEffect(() => {
      if (!playback || reduced) {
         progress.setValue(1);
         return;
      }
      const { name } = playback;
      progress.setValue(0);
      const animation = Animated.timing(progress, {
         toValue: 1,
         duration: motion[name].duration,
         easing:
            name === 'pop'
               ? pop
               : name === 'float'
                 ? Easing.inOut(Easing.ease)
                 : name === 'fade'
                   ? Easing.out(Easing.ease)
                   : entrance,
         useNativeDriver: Platform.OS !== 'web',
      });
      animation.start();
      return () => animation.stop();
   }, [playback, progress, reduced]);

   const transforms = {
      rise: [
         {
            translateY: progress.interpolate({
               inputRange: [0, 1],
               outputRange: [motion.rise.offset, 0],
            }),
         },
      ],
      deal: [
         {
            translateX: progress.interpolate({
               inputRange: [0, 1],
               outputRange: [motion.deal.offset, 0],
            }),
         },
         {
            rotate: progress.interpolate({
               inputRange: [0, 1],
               outputRange: [motion.deal.angle, '0deg'],
            }),
         },
      ],
      pop: [
         {
            scale: progress.interpolate({ inputRange: [0, 1], outputRange: [motion.pop.scale, 1] }),
         },
      ],
      float: [
         {
            translateY: progress.interpolate({
               inputRange: [0, 0.5, 1],
               outputRange: [0, motion.float.offset, 0],
            }),
         },
      ],
      sheet: [
         {
            translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [size.swatch, 0] }),
         },
      ],
      fade: [],
      flip: [
         { perspective: motion.flip.perspective },
         { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] }) },
      ],
   };
   const opacity = active === 'float' || active === 'sheet' || active === 'flip' ? 1 : progress;
   return (
      <View style={styles.group}>
         <View style={styles.stage}>
            <Animated.View style={[styles.sample, { opacity, transform: transforms[active] }]}>
               <ThemeText face="sans700">{motion[active].label}</ThemeText>
            </Animated.View>
         </View>
         <View style={styles.controls}>
            {previews.map((name) => (
               <ThemeButton
                  key={name}
                  label={motion[name].label}
                  variant={name === active ? 'light' : 'secondary'}
                  onPress={() => setPlayback({ name })}
               />
            ))}
         </View>
      </View>
   );
}

const styles = StyleSheet.create({
   group: { gap: space.md },
   stage: {
      minHeight: size.primaryButton * 2,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderRadius: radius.panel,
      borderColor: color.border,
      borderWidth: 1,
      backgroundColor: color.surface,
   },
   sample: {
      minHeight: size.swatch,
      minWidth: size.swatch * 2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.md,
      borderColor: color.border,
      borderWidth: 1,
      borderRadius: radius.button,
      backgroundColor: color.elevated,
   },
   controls: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
