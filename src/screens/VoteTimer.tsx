import { useEffect, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatTime } from '../game/rules';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { layout, Panel } from '../ui/components';
import { color } from '../ui/theme';
import { useCountdown } from './RoundControls';

/**
 * Shows the shared voting deadline and announces the next word round.
 * @param props The voting clock and expiration action.
 * @param props.until The deadline in milliseconds, or null for an untimed vote.
 * @param props.onTimeout Handles an expired vote without a confirmed expulsion.
 * @returns The voting timer panel, or no content for an untimed vote.
 */
export function VoteTimer({
   until,
   onTimeout,
}: {
   until: number | null;
   onTimeout: () => void;
}): ReactElement | null {
   const seconds = useCountdown(until ?? 0);
   useEffect(() => {
      if (until !== null && seconds === 0) onTimeout();
   }, [onTimeout, seconds, until]);
   if (until === null) return null;
   return (
      <Panel>
         <View style={layout.spread}>
            <Text face="sans600" style={[layout.muted, layout.fill]}>
               Tiempo para votar
            </Text>
            <Text accessibilityRole="timer" face="mono600" style={styles.time}>
               {formatTime(seconds)}
            </Text>
         </View>
         <Text style={layout.muted}>Sin acuerdo, seguimos con otra ronda de palabras.</Text>
      </Panel>
   );
}

const styles = StyleSheet.create({
   time: { fontSize: typeSize.display, lineHeight: size.primaryButton, color: color.text },
});
