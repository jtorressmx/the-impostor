import { useEffect, useState, type ReactElement } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemeText as Text } from '../theme/fonts';
import { loadingMotion, size, space as themeSpace } from '../theme/tokens';
import { ScreenSurface } from '../ui/GameBackdrop';
import { GameCover } from '../ui/GameIllustration';
import { color, radius, space } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';

const trackWidth = themeSpace.xxxl * 3;
const segmentWidth = themeSpace.xxxl;

/**
 * Shows the cover while the game restores its initial data. Takes no input.
 * @returns The startup cover and indeterminate loading indicator.
 */
export function LoadingScreen(): ReactElement {
   const { height } = useWindowDimensions();
   const reduced = useReducedMotion();
   const [progress] = useState(() => new Animated.Value(0));

   useEffect(() => {
      if (reduced) return;
      const animation = Animated.loop(
         Animated.timing(progress, {
            toValue: 1,
            duration: loadingMotion.duration,
            easing: Easing.linear,
            useNativeDriver: Platform.OS !== 'web',
            isInteraction: false,
         })
      );
      animation.start();
      return () => animation.stop();
   }, [progress, reduced]);

   return (
      <ScreenSurface variant="clear">
         <View style={styles.content}>
            <GameCover artHeight={Math.min(312, Math.max(112, height * 0.36))} />
            <View
               accessibilityRole="progressbar"
               accessibilityLabel="Cargando Impostor"
               accessibilityState={{ busy: true }}
               style={styles.status}
            >
               <View style={styles.track} aria-hidden>
                  <Animated.View
                     style={[
                        styles.segment,
                        {
                           transform: [
                              {
                                 translateX: reduced
                                    ? (trackWidth - segmentWidth) / 2
                                    : progress.interpolate({
                                         inputRange: [0, 1],
                                         outputRange: [-segmentWidth, trackWidth],
                                      }),
                              },
                           ],
                        },
                     ]}
                  />
               </View>
               <Text face="sans600" style={styles.label} aria-hidden>
                  Cargando…
               </Text>
            </View>
         </View>
      </ScreenSurface>
   );
}

const styles = StyleSheet.create({
   content: {
      flex: 1,
      justifyContent: 'center',
      width: '100%',
      maxWidth: size.sheet + space.lg * 2,
      alignSelf: 'center',
      paddingHorizontal: space.lg,
      gap: space.xl,
   },
   status: { alignItems: 'center', gap: space.sm },
   track: {
      width: trackWidth,
      height: themeSpace.xxs,
      overflow: 'hidden',
      borderRadius: radius.pill,
      backgroundColor: color.border,
   },
   segment: {
      width: segmentWidth,
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: color.accent,
   },
   label: { color: color.muted },
});
