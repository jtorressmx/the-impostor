import { useAudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';
import { AppState, Platform, Vibration } from 'react-native';

import alarm from '../assets/debate-alarm.wav';
import { deadline } from './rules';
import type { Debate, Round } from './types';

/**
 * Tracks debate time against the wall clock and alerts at the time limit.
 * @param round The round that defines the initial debate duration.
 * @param debate The current start time and optional voting pause.
 * @returns The seconds to display, the progress and expiration state, and any audio alert failure.
 */
export function useDebateClock(round: Round, debate: Debate) {
   const [now, setNow] = useState(Date.now);
   const [soundUnavailable, setSoundUnavailable] = useState(false);
   const player = useAudioPlayer(alarm);
   const duration = round.seconds * 1000;
   const endsAt = deadline(round, debate);
   const { pausedAt, startedAt } = debate;
   const clockTime = pausedAt ?? now;
   const remaining = Math.min(duration, Math.max(0, endsAt - clockTime));
   const limited = round.seconds > 0;
   const timeUp = limited && remaining === 0;

   useEffect(() => {
      if (timeUp || pausedAt !== null) return;
      const elapsed = Math.max(0, now - startedAt);
      const next = startedAt + (Math.floor(elapsed / 1000) + 1) * 1000;
      const timer = setTimeout(() => setNow(Date.now()), Math.max(1, next - Date.now()));
      return () => clearTimeout(timer);
   }, [now, pausedAt, startedAt, timeUp]);

   useEffect(() => {
      if (timeUp || pausedAt !== null) return;
      const subscription = AppState.addEventListener('change', (state) => {
         if (state === 'active') setNow(Date.now());
      });
      return () => subscription.remove();
   }, [pausedAt, timeUp]);

   useEffect(() => {
      if (!timeUp || debate.overtime) return;
      let active = true;

      /**
       * Alerts players that the debate timer ended.
       * @returns A promise that resolves after requesting playback.
       */
      async function signalEnd(): Promise<void> {
         Vibration.vibrate(Platform.OS === 'android' ? [0, 220, 120, 220, 120, 400] : undefined);
         try {
            await player.seekTo(0);
            if (active) player.play();
         } catch {
            if (active) setSoundUnavailable(true);
         }
      }

      void signalEnd();
      return () => {
         active = false;
      };
   }, [debate.overtime, endsAt, player, timeUp]);

   return {
      seconds: limited
         ? remaining / 1000
         : Math.max(0, Math.floor((clockTime - debate.startedAt) / 1000)),
      progress: limited ? remaining / duration : 1,
      limited,
      timeUp,
      urgent: limited && !timeUp && remaining <= 10_000,
      soundUnavailable,
   };
}
