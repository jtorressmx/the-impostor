import { useEffect, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Match, VotePodium } from '../game/types';
import { podiumRows } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, layout, Page, Panel } from '../ui/components';
import { GamePiece } from '../ui/GamePiece';
import { ArrowRightIcon } from '../ui/icons/UiIcons';
import { usePresentation } from '../ui/Presentation';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { LastGuess } from './DebateScreen';
import { RevealedRoles } from './RoundControls';

type Row = ReturnType<typeof podiumRows>[number];

/**
 * Reveals a saved player on a side step or the latest expulsion in the center.
 * @param props The public result and podium position.
 * @param props.row The revealed vote count, if available.
 * @param props.center Whether to show the expelled player's role.
 * @returns A podium step without any unrevealed player information.
 */
function Step({ row, center = false }: { row?: Row; center?: boolean }): ReactElement {
   return (
      <View style={[styles.step, center && styles.center, !row && styles.waiting]}>
         {row ? (
            <Entrance key={row.id} variant="pop" style={styles.details}>
               {center ? (
                  <GamePiece name={row.impostor ? 'impostor' : 'player'} side={size.swatch} />
               ) : null}
               <Text face="sans700" style={[styles.caption, center ? styles.out : styles.safe]}>
                  {center ? 'Expulsión' : 'A salvo'}
               </Text>
               <Text face="sans800" style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
                  {row.name}
               </Text>
               <Text face="sans600" style={styles.caption}>
                  {row.votes}
               </Text>
               {center ? (
                  <Text face="sans800" style={styles.role}>
                     {row.impostor ? 'Impostor' : 'Civil'}
                  </Text>
               ) : null}
            </Entrance>
         ) : (
            <Text face="sans800" style={styles.unknown}>
               ?
            </Text>
         )}
      </View>
   );
}

/**
 * Presents the closest survivors before revealing each expulsion and role.
 * @param props The current reveal and game controls.
 * @param props.match The completed ballot and its participants.
 * @param props.phase The saved reveal order and deadline.
 * @param props.dispatch Receives reveal, continuation and guess actions.
 * @returns The host's staged voting results.
 */
export function VotePodiumScreen({
   match,
   phase,
   dispatch,
}: {
   match: Match;
   phase: VotePodium;
   dispatch: (action: GameAction) => void;
}): ReactElement {
   const { rotated } = usePresentation();
   const { visible, until, ids, safe } = phase;
   const rows = podiumRows(match, phase);
   const current = rows[rows.length - 1];
   const expelled = rows.slice(safe.length);
   const complete = until === null;
   const { outcome } = matchStatus(match);
   useEffect(() => {
      if (until === null) return;
      const timer = setTimeout(
         () => dispatch({ type: 'advance-podium', visible, now: Date.now() }),
         Math.max(0, until - Date.now())
      );
      return () => clearTimeout(timer);
   }, [dispatch, until, visible]);

   /**
    * Completes the ballot with the chosen outcome.
    * @param guesserId The successful guesser, or null to continue normally.
    * @returns Nothing.
    */
   function resolve(guesserId: string | null): void {
      dispatch({ type: 'resolve-expulsion', guesserId, now: Date.now() });
   }
   return (
      <Page
         maxWidth={rotated ? size.splitMenu : size.menu}
         footer={
            <Action
               label={complete ? (outcome ? 'Ver resultado' : 'Volver al debate') : 'Siguiente'}
               icon={ArrowRightIcon}
               trailing
               variant={complete ? 'primary' : 'secondary'}
               onPress={() =>
                  complete
                     ? resolve(null)
                     : dispatch({ type: 'advance-podium', visible, now: Date.now() })
               }
            />
         }
      >
         <View style={styles.body}>
            <Text style={[layout.muted, styles.caption]}>
               Recuento de votos · {visible} de {safe.length + ids.length}
            </Text>
            <Entrance key={current.id} variant="pop">
               <Text
                  accessibilityRole="header"
                  accessibilityLiveRegion="polite"
                  face="sans800"
                  style={styles.headline}
               >
                  {current.name}
                  {current.impostor === null ? ' se salva' : ' queda fuera'}
               </Text>
            </Entrance>
            <View style={styles.stage}>
               <Step row={rows[0]} />
               <Step center row={expelled[expelled.length - 1]} />
               <Step row={rows[1]} />
            </View>
            {expelled.length > 1 ? (
               <Panel>
                  <RevealedRoles match={match} ids={expelled.slice(0, -1).map((row) => row.id)} />
               </Panel>
            ) : null}
            {complete && !outcome ? (
               <LastGuess match={match} ids={ids} onResolve={resolve} />
            ) : null}
         </View>
      </Page>
   );
}

const styles = StyleSheet.create({
   body: { flexGrow: 1, justifyContent: 'center', gap: space.md, paddingVertical: space.sm },
   headline: { fontSize: typeSize.title, textAlign: 'center' },
   stage: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, paddingTop: space.sm },
   step: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: size.menuRow * 2,
      paddingHorizontal: space.xxs,
      paddingVertical: space.inset,
      backgroundColor: color.card,
      borderRadius: radius.control,
   },
   center: { flex: 1.3, minHeight: size.menuRow * 3 + space.lg, backgroundColor: color.raised },
   waiting: { backgroundColor: color.surface },
   details: { alignItems: 'center', gap: space.sm, width: '100%' },
   name: { fontSize: typeSize.action, textAlign: 'center' },
   caption: { fontSize: typeSize.caption, textAlign: 'center' },
   safe: { color: color.success },
   out: { color: color.danger },
   unknown: { fontSize: typeSize.title, color: color.subtle },
   role: { fontSize: typeSize.action, color: color.accent },
});
