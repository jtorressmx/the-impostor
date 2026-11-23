import { type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import civilWin from '../assets/civiles_ganan.png';
import impostorWin from '../assets/impostores_ganan.png';
import { matchStatus, seriesComplete, standings } from '../game/rules';
import { startRoundAction, type GameAction } from '../game/state';
import type { GameData, Match, Player, RoundEnd, Standing } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, Eyebrow, layout, Page, Panel } from '../ui/components';
import { GameIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon, MaskIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { PresentationControls, usePresentation } from '../ui/Presentation';

type Props = {
   data: GameData;
   match: Match;
   end: RoundEnd;
   dispatch: (action: GameAction) => void;
};

/**
 * Formats the names of one or more round participants.
 * @param people The ordered list of participants.
 * @returns The names separated by commas and a final conjunction.
 */
function names(people: Player[]): string {
   const labels = people.map(({ name }) => name);
   return labels.length < 2
      ? (labels[0] ?? '')
      : labels.slice(0, -1).join(', ') + ' y ' + labels.at(-1);
}

/**
 * Explains the completed round's outcome.
 * @param match The round and its expulsions.
 * @param end The outcome and credited guess.
 * @returns A short explanation of the outcome.
 */
function reasonText(match: Match, end: RoundEnd): string {
   const impostors = match.round.players.filter(({ id }) => match.round.impostorIds.includes(id));
   const hidden = impostors.filter(({ id }) => !match.expelled.includes(id));
   switch (end.reason) {
      case 'atrapados':
         return 'Habéis descubierto a todos los impostores.';
      case 'superados':
         return hidden.length === 1 && matchStatus(match).civilians === 1
            ? 'Solo quedaron un impostor y un civil.'
            : 'Los impostores superaron en número a los civiles.';
      case 'tiempo':
         return `${names(hidden)} ${hidden.length > 1 ? 'quedaron' : 'quedó'} sin descubrir.`;
      case 'adivinada':
         return 'Los impostores adivinaron la palabra secreta.';
   }
}

/**
 * Displays the winner, secret word and overall standings.
 * @param props The completed match and its next actions.
 * @param props.data The current saved rankings.
 * @param props.match The completed round and its expulsions.
 * @param props.end The winner and per-player scores.
 * @param props.dispatch Receives navigation or round actions.
 * @returns The result screen.
 */
export function ResultScreen({ data, match, end, dispatch }: Props): ReactElement {
   const { rotated } = usePresentation();
   const { round } = match;
   const leaders = standings(data).filter(({ id }) =>
      round.players.some((player) => player.id === id)
   );
   const complete = seriesComplete(data);
   const impostors = round.players.filter(({ id }) => round.impostorIds.includes(id));
   const civiliansWin = end.winner === 'civiles';
   const title = civiliansWin
      ? 'Ganan los civiles'
      : impostors.length === 1
        ? 'Gana el impostor'
        : 'Ganan los impostores';
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            <Action
               label={complete ? 'Ver resultados finales' : 'Siguiente ronda'}
               icon={ArrowRightIcon}
               trailing
               variant="primary"
               onPress={() =>
                  dispatch(complete ? { type: 'ranking', open: true } : startRoundAction())
               }
            />
         }
      >
         <View style={layout.spread}>
            <PresentationControls />
         </View>
         <View style={rotated && styles.columns}>
            <View style={rotated && styles.column}>
               <View style={[styles.outcome, rotated && styles.compactOutcome]}>
                  <GameIllustration
                     source={civiliansWin ? civilWin : impostorWin}
                     style={rotated && styles.compactArt}
                  />
                  <Text accessibilityRole="header" face="sans800" style={styles.title}>
                     {title}
                  </Text>
                  <Text style={[layout.muted, styles.reason]}>{reasonText(match, end)}</Text>
               </View>
               <View style={[styles.secret, rotated && styles.compactSecret]}>
                  <Eyebrow>La palabra secreta es</Eyebrow>
                  <Text face="sans800" style={styles.word}>
                     {round.word}
                  </Text>
               </View>
            </View>
            <View style={[styles.resultDetails, rotated && styles.column]}>
               {!civiliansWin ? (
                  <Panel>
                     <Eyebrow>{impostors.length === 1 ? 'Impostor' : 'Impostores'}</Eyebrow>
                     <View style={layout.wrap}>
                        {impostors.map(({ id, name }) => (
                           <View key={id} style={[styles.pill, styles.impostorPill]}>
                              <MaskIcon size={16} color={color.danger} />
                              <Text face="sans600" style={styles.impostor}>
                                 {name}
                              </Text>
                           </View>
                        ))}
                     </View>
                  </Panel>
               ) : null}
               {leaders.length ? (
                  <Panel>
                     <Text
                        accessibilityRole="header"
                        aria-level={2}
                        face="sans800"
                        style={styles.rankingTitle}
                     >
                        {complete ? 'Clasificación final' : 'Clasificación'}
                     </Text>
                     {data.setup.roundLimit ? (
                        <Text style={layout.muted}>
                           Rondas completadas {data.completedRounds}/{data.setup.roundLimit}
                        </Text>
                     ) : null}
                     <RankingSummary leaders={leaders} />
                  </Panel>
               ) : null}
            </View>
         </View>
      </Page>
   );
}

const medals = [color.gold, color.silver, color.bronze];

/**
 * Displays the round participants ordered by accumulated points.
 * @param props The current standings.
 * @param props.leaders The round participants in ranking order.
 * @returns The position, player and total points table.
 */
function RankingSummary({ leaders }: { leaders: Standing[] }): ReactElement {
   return (
      <View>
         <View style={[layout.row, styles.tableHeader]}>
            <Text style={[styles.columnLabel, styles.place]}>#</Text>
            <Text style={[styles.columnLabel, layout.fill]}>Jugador</Text>
            <Text style={[styles.columnLabel, styles.points]}>Puntos</Text>
         </View>
         {leaders.map(({ id, name, points }, index) => (
            <View
               key={id}
               style={[layout.row, styles.rankingRow, index > 0 && styles.rowDivider]}
               accessible
               accessibilityLabel={`Puesto ${index + 1}, ${name}, ${points} puntos`}
            >
               <Text face="mono600" style={[styles.place, { color: medals[index] ?? color.muted }]}>
                  {index + 1}
               </Text>
               <Text face="sans600" style={styles.playerName}>
                  {name}
               </Text>
               <Text face="mono600" style={styles.points}>
                  {points}
               </Text>
            </View>
         ))}
      </View>
   );
}

const styles = StyleSheet.create({
   columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
   column: { flex: 1, minWidth: 0 },
   resultDetails: { gap: space.md },
   compactOutcome: { paddingVertical: 0, marginTop: 0 },
   compactArt: { height: size.swatch * 2 },
   compactSecret: { paddingVertical: space.sm },
   rankingTitle: { fontSize: typeSize.section },
   tableHeader: {
      paddingVertical: space.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: color.border,
   },
   columnLabel: { color: color.muted, fontSize: typeSize.caption },
   rankingRow: { minHeight: size.button, paddingVertical: space.sm },
   rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
   place: { width: size.chip, textAlign: 'center' },
   playerName: { flex: 1, minWidth: 0, fontSize: typeSize.action },
   points: { minWidth: size.swatch, textAlign: 'right' },
   outcome: { gap: space.sm, alignItems: 'center', paddingVertical: space.lg, marginTop: space.md },
   title: { fontSize: 32, lineHeight: 36, letterSpacing: -0.8, textAlign: 'center' },
   reason: { maxWidth: 310, textAlign: 'center' },
   secret: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
   word: { fontSize: typeSize.display, textAlign: 'center', width: '100%' },
   pill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: color.border,
   },
   impostorPill: {
      backgroundColor: color.dangerBadge,
      borderColor: 'transparent',
      color: color.danger,
   },
   impostor: { color: color.danger },
});
