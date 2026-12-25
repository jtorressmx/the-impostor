import { memo, useEffect, type ReactElement } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, {
   cancelAnimation,
   Easing,
   useAnimatedStyle,
   useSharedValue,
   withTiming,
   type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { deadline, formatTime } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Debate, Round } from '../game/types';
import { useDebateClock } from '../game/useDebateClock';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Eyebrow, layout } from '../ui/components';
import { Entrance } from '../ui/ScreenTransition';
import { color } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';

const ring = 124;
const circumference = 2 * Math.PI * ring;
const ticks = Array.from({ length: 60 }, (_, index) => {
   const angle = (index / 60) * 2 * Math.PI;
   const outer = index % 5 === 0 ? 139 : 137;
   return {
      index,
      x1: 140 + Math.cos(angle) * 134,
      y1: 140 + Math.sin(angle) * 134,
      x2: 140 + Math.cos(angle) * outer,
      y2: 140 + Math.sin(angle) * outer,
      width: index % 5 === 0 ? 2 : 1,
   };
});

/**
 * Draws the fixed clock face and its minute marks.
 * @param props The highlighted part of the dial.
 * @param props.active The number of marks remaining.
 * @returns The background of the timer.
 */
const ClockTrack = memo(function ClockTrack({ active }: { active: number }): ReactElement {
   return (
      <Svg width="100%" height="100%" viewBox="0 0 280 280" aria-hidden>
         <G rotation={-90} origin="140, 140">
            {ticks.map(({ index, x1, y1, x2, y2, width }) => (
               <Line
                  key={index}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={width}
                  stroke={index < active ? color.subtle : color.raised}
               />
            ))}
            <Circle
               cx={140}
               cy={140}
               r={ring}
               fill={color.surface}
               stroke={color.raised}
               strokeWidth={10}
            />
         </G>
      </Svg>
   );
});

/**
 * Rotates one semicircle inside its half of the dial.
 * @param props The sweep position and clipping side.
 * @param props.sweep The remaining fraction of the clock.
 * @param props.left Whether to draw the second half of the arc.
 * @returns A clipped half of the countdown ring.
 */
const HalfRing = memo(function HalfRing({
   sweep,
   left,
}: {
   sweep: SharedValue<number>;
   left: boolean;
}): ReactElement {
   const rotation = useAnimatedStyle(() => {
      const degrees = (sweep.get() - 0.5) * 360;
      return {
         opacity: left && degrees <= 0 ? 0 : 1,
         transform: [{ rotate: (left ? Math.max(0, degrees) : Math.min(0, degrees)) + 'deg' }],
      };
   });
   return (
      <View style={[styles.half, !left && styles.right]} aria-hidden>
         <Animated.View style={[styles.disc, !left && styles.shift, rotation]}>
            <Svg width="100%" height="100%" viewBox="0 0 280 280">
               <Circle
                  cx={140}
                  cy={140}
                  r={ring}
                  fill="none"
                  stroke={color.accent}
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeDasharray={[circumference / 2, circumference / 2]}
                  rotation={-90}
                  origin="140, 140"
               />
            </Svg>
         </Animated.View>
      </View>
   );
});

/**
 * Shows the debate timer and opens the final ballot at its deadline.
 * @param props The timer configuration.
 * @param props.round The active round with its time limit.
 * @param props.phase The current debate timing and overtime state.
 * @param props.dispatch Receives the final voting action.
 * @param props.compact Whether the viewport needs the smaller dial.
 * @returns The animated clock, time label and optional sound notice.
 */
export function DebateClock({
   round,
   phase,
   dispatch,
   compact,
}: {
   round: Round;
   phase: Debate;
   dispatch: (action: GameAction) => void;
   compact: boolean;
}): ReactElement {
   const clock = useDebateClock(round, phase);
   const reduced = useReducedMotion();
   const sweep = useSharedValue(clock.progress);
   const duration = round.seconds * 1000;
   const endsAt = deadline(round, phase);
   const running = clock.limited && !clock.timeUp && phase.pausedAt === null && !reduced;

   useEffect(() => {
      if (clock.timeUp && phase.pausedAt === null && !phase.overtime)
         dispatch({ type: 'vote', now: Date.now() });
   }, [clock.timeUp, dispatch, phase.pausedAt, phase.overtime]);

   useEffect(() => {
      if (!running) return;
      /**
       * Aligns the animated arc with the debate deadline. Takes no input.
       * @returns Nothing.
       */
      function synchronize(): void {
         const remaining = Math.max(0, Math.min(duration, endsAt - Date.now()));
         sweep.set(remaining / duration);
         sweep.set(withTiming(0, { duration: remaining, easing: Easing.linear }));
      }
      synchronize();
      const subscription = AppState.addEventListener('change', (state) => {
         if (state === 'active') synchronize();
         else cancelAnimation(sweep);
      });
      return () => {
         subscription.remove();
         cancelAnimation(sweep);
      };
   }, [duration, endsAt, running, sweep]);

   return (
      <>
         <Entrance variant="pop" style={[styles.ring, compact && styles.compactRing]}>
            <ClockTrack active={Math.ceil(ticks.length * clock.progress)} />
            {running ? (
               <>
                  <HalfRing sweep={sweep} left />
                  <HalfRing sweep={sweep} left={false} />
               </>
            ) : !clock.timeUp ? (
               <Svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 280 280"
                  aria-hidden
                  style={StyleSheet.absoluteFill}
               >
                  <Circle
                     cx={140}
                     cy={140}
                     r={ring}
                     fill="none"
                     stroke={clock.limited ? color.accent : color.subtle}
                     strokeWidth={10}
                     strokeLinecap="round"
                     strokeDasharray={circumference}
                     strokeDashoffset={circumference * (1 - clock.progress)}
                     rotation={-90}
                     origin="140, 140"
                  />
               </Svg>
            ) : null}
            <View style={styles.timeFace}>
               {clock.timeUp || !clock.limited ? (
                  <Eyebrow style={styles.timerMuted}>
                     {clock.timeUp ? 'Se acabó' : 'Transcurrido'}
                  </Eyebrow>
               ) : null}
               <Text
                  accessibilityRole="timer"
                  face="mono600"
                  style={[
                     styles.clock,
                     compact && styles.compactClock,
                     (clock.timeUp || clock.urgent) && styles.danger,
                  ]}
               >
                  {formatTime(clock.seconds)}
               </Text>
            </View>
         </Entrance>
         {clock.soundUnavailable ? (
            <Text style={[layout.muted, styles.timerMuted]}>
               La alerta sonora no está disponible.
            </Text>
         ) : null}
      </>
   );
}

const styles = StyleSheet.create({
   ring: { width: 236, height: 236 },
   compactRing: { width: size.swatch * 3, height: size.swatch * 3 },
   half: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '50%',
      height: '100%',
      overflow: 'hidden',
   },
   right: { left: '50%' },
   disc: { width: '200%', height: '100%' },
   shift: { left: '-100%' },
   timeFace: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6 },
   clock: { fontSize: 56, letterSpacing: -2, lineHeight: 64, color: color.text },
   compactClock: { fontSize: typeSize.display, lineHeight: size.primaryButton },
   timerMuted: { color: color.muted },
   danger: { color: color.danger },
});
