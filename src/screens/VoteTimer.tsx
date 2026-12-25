import { useEffect, type ReactElement } from 'react';
import { StyleSheet } from 'react-native';

import { formatTime } from '../game/rules';
import { ThemeText as Text } from '../theme/fonts';
import { typeSize } from '../theme/tokens';
import { color } from '../ui/theme';
import { useCountdown } from './RoundControls';

/**
 * Shows the remaining time next to the voting instructions.
 * @param props The voting clock and expiration action.
 * @param props.until The deadline in milliseconds, or null for an untimed vote.
 * @param props.individual Whether this deadline belongs to one voter.
 * @param props.onTimeout Handles an expired vote without a confirmed expulsion.
 * @returns The voting clock, or no content for an untimed vote.
 */
export function VoteTimer({
   until,
   individual = false,
   onTimeout,
}: {
   until: number | null;
   individual?: boolean;
   onTimeout: () => void;
}): ReactElement | null {
   const seconds = useCountdown(until ?? 0);
   useEffect(() => {
      if (until !== null && seconds === 0) onTimeout();
   }, [onTimeout, seconds, until]);
   if (until === null) return null;
   return (
      <Text
         accessibilityRole="timer"
         accessibilityHint={
            individual
               ? 'Al terminar se omite tu voto.'
               : 'Sin acuerdo, comienza otra ronda de palabras.'
         }
         face="mono600"
         style={styles.time}
      >
         {formatTime(seconds)}
      </Text>
   );
}

const styles = StyleSheet.create({
   time: { fontSize: typeSize.section, color: color.accent },
});
