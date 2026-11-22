import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import civilWin from '../assets/civiles_ganan.png';
import impostorWin from '../assets/impostores_ganan.png';
import { matchStatus, seriesComplete, standings } from '../game/rules';
import { startRoundAction, type GameAction } from '../game/state';
import type { GameData, Match, Player, RoundEnd, Standing } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { Action, Eyebrow, layout, Page, Panel, Sheet } from '../ui/components';
import { GameIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon, MaskIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';

type Props = {
   data: GameData;
   match: Match;
   end: RoundEnd;
   previousLeaders: string[];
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
   const guesser = match.round.players.find(({ id }) => id === end.guesserId);
   switch (end.reason) {
      case 'atrapados':
         return impostors.length === 1
            ? `Habéis desenmascarado a ${impostors[0].name}.`
            : `Habéis expulsado a todos los impostores: ${names(impostors)}.`;
      case 'superados':
         return hidden.length === 1 && matchStatus(match).civilians === 1
            ? 'Solo quedaron un impostor y un civil.'
            : 'Los impostores superaron en número a los civiles.';
      case 'tiempo':
         return `${names(hidden)} ${hidden.length > 1 ? 'quedaron' : 'quedó'} sin descubrir.`;
      case 'adivinada':
         return guesser
            ? match.expelled.includes(guesser.id)
               ? `${guesser.name} fue descubierto, pero adivinó la palabra.`
               : `${guesser.name} adivinó la palabra secreta.`
            : 'Se adivinó la palabra secreta.';
   }
}

/**
 * Displays the winner, revealed roles, expulsions and score totals.
 * @param props The completed match and its next actions.
 * @param props.data The current saved rankings.
 * @param props.match The completed round and its expulsions.
 * @param props.end The winner and per-player scores.
 * @param props.previousLeaders The earlier order of the top three players.
 * @param props.dispatch Receives navigation or round actions.
 * @returns The result screen.
 */
export function ResultScreen({ data, match, end, previousLeaders, dispatch }: Props): ReactElement {
   const [scoresOpen, setScoresOpen] = useState(false);
   const rankingTop = useRef(Number.POSITIVE_INFINITY);
   const [rankingVisible, setRankingVisible] = useState(false);
   const { height } = useWindowDimensions();
   const { round } = match;
   const leaders = standings(data).slice(0, 3);
   const complete = seriesComplete(data);
   const sorted = [...round.players].sort((a, b) => end.deltas[b.id] - end.deltas[a.id]);
   const impostors = round.players.filter(({ id }) => round.impostorIds.includes(id));
   const civiliansWin = end.winner === 'civiles';
   const title = civiliansWin
      ? 'Ganan los civiles'
      : impostors.length === 1
        ? 'Gana el impostor'
        : 'Ganan los impostores';
   return (
      <Page
         onScroll={
            rankingVisible
               ? undefined
               : ({ nativeEvent }) => {
                    if (
                       rankingTop.current + 52 <=
                       nativeEvent.contentOffset.y + nativeEvent.layoutMeasurement.height
                    )
                       setRankingVisible(true);
                 }
         }
      >
         <View style={styles.outcome}>
            <GameIllustration source={civiliansWin ? civilWin : impostorWin} />
            <Text accessibilityRole="header" face="sans800" style={styles.title}>
               {title}
            </Text>
            <Text style={[layout.muted, styles.reason]}>{reasonText(match, end)}</Text>
         </View>
         <Panel>
            <Eyebrow>La palabra secreta es</Eyebrow>
            <Text face="sans800" style={styles.word}>
               {round.word}
            </Text>
            <View style={styles.divider} />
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
         {leaders.length ? (
            <View
               onLayout={({ nativeEvent }) => {
                  rankingTop.current = nativeEvent.layout.y;
                  if (rankingTop.current + 52 <= height) setRankingVisible(true);
               }}
            >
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
                  <RankingSummary
                     leaders={leaders}
                     previousLeaders={previousLeaders}
                     deltas={end.deltas}
                     visible={rankingVisible}
                  />
               </Panel>
            </View>
         ) : null}
         <Action
            label="Ver puntos de la ronda"
            icon={ArrowRightIcon}
            trailing
            variant="quiet"
            onPress={() => setScoresOpen(true)}
         />
         {scoresOpen ? (
            <Sheet title="Puntos de la ronda" onClose={() => setScoresOpen(false)}>
               <View style={styles.scoreHeader}>
                  <Eyebrow style={layout.fill}>Jugador</Eyebrow>
                  <Eyebrow>Ronda</Eyebrow>
                  <Eyebrow style={styles.total}>Total</Eyebrow>
               </View>
               <View style={styles.scores}>
                  {sorted.map((player, index) => {
                     const total = Object.hasOwn(data.ranking, player.id)
                        ? data.ranking[player.id].points
                        : 0;
                     const impostor = round.impostorIds.includes(player.id);
                     const points = end.deltas[player.id];
                     return (
                        <View
                           key={player.id}
                           style={[layout.row, styles.score, index > 0 && styles.scoreBorder]}
                        >
                           <View style={layout.fill}>
                              <Text face="sans600" numberOfLines={1}>
                                 {player.name}
                              </Text>
                              <Eyebrow style={[styles.role, impostor && styles.impostor]}>
                                 {impostor ? 'Impostor' : 'Civil'}
                              </Eyebrow>
                           </View>
                           <Text
                              face="mono600"
                              style={[
                                 styles.delta,
                                 points
                                    ? impostor
                                       ? styles.impostorPill
                                       : styles.successPill
                                    : styles.zero,
                              ]}
                           >
                              {points ? `+${points}` : '0'}
                           </Text>
                           <Text face="mono400" style={styles.total}>
                              {total}
                           </Text>
                        </View>
                     );
                  })}
               </View>
            </Sheet>
         ) : null}
         <Action
            label={complete ? 'Volver al inicio' : 'Jugar otra vez'}
            icon={ArrowRightIcon}
            trailing
            variant="primary"
            onPress={() => dispatch(complete ? { type: 'quit' } : startRoundAction())}
         />
      </Page>
   );
}

const medals = [color.gold, color.silver, color.bronze];
const leaderHeight = 36;

/**
 * Animates points and changes in the top three after a round.
 * @param props The updated leaders and the points earned this round.
 * @param props.leaders The top three in their final order.
 * @param props.previousLeaders The top three IDs before the round.
 * @param props.deltas The points to add by player ID.
 * @param props.visible Whether the standings have entered the viewport.
 * @returns The medal standings.
 */
function RankingSummary({
   leaders,
   previousLeaders,
   deltas,
   visible,
}: {
   leaders: Standing[];
   previousLeaders: string[];
   deltas: RoundEnd['deltas'];
   visible: boolean;
}): ReactElement {
   const reduced = useReducedMotion();
   const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
   const [fraction, setFraction] = useState(reduced ? 1 : 0);
   useEffect(() => {
      if (reduced || !visible) return;
      const listener = progress.addListener(({ value }) => setFraction(value));
      const animation = Animated.timing(progress, {
         toValue: 1,
         delay: 350,
         duration: 1100,
         easing: Easing.inOut(Easing.cubic),
         useNativeDriver: false,
      });
      animation.start();
      return () => {
         animation.stop();
         progress.removeListener(listener);
      };
   }, [progress, reduced, visible]);
   return (
      <View style={styles.leaders}>
         {leaders.map(({ id, name, points }, index) => {
            const previous = previousLeaders.indexOf(id);
            const from = previous < 0 ? leaders.length : previous;
            const delta = Object.hasOwn(deltas, id) ? deltas[id] : 0;
            const displayed = reduced ? points : points - delta + Math.round(delta * fraction);
            return (
               <Animated.View
                  key={id}
                  style={[
                     layout.row,
                     styles.leader,
                     !reduced && {
                        opacity: previous < 0 ? progress : 1,
                        transform: [
                           {
                              translateY: progress.interpolate({
                                 inputRange: [0, 1],
                                 outputRange: [(from - index) * leaderHeight, 0],
                              }),
                           },
                        ],
                     },
                  ]}
               >
                  <View style={[styles.medal, { backgroundColor: medals[index] }]} aria-hidden>
                     <Text face="mono700" style={styles.medalPlace}>
                        {index + 1}
                     </Text>
                  </View>
                  <Text
                     accessibilityLabel={`Puesto ${index + 1}, ${name}`}
                     face="sans600"
                     numberOfLines={1}
                     style={layout.fill}
                  >
                     {name}
                  </Text>
                  {delta > 0 ? (
                     <Text face="mono600" style={styles.added}>
                        +{delta}
                     </Text>
                  ) : null}
                  <Text face="mono600" style={styles.leaderPoints}>
                     {displayed} pts
                  </Text>
               </Animated.View>
            );
         })}
      </View>
   );
}

const styles = StyleSheet.create({
   rankingTitle: { fontSize: 22 },
   leaders: { overflow: 'hidden' },
   leader: { height: leaderHeight },
   medal: {
      width: 25,
      height: 25,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
   },
   medalPlace: { color: color.background, fontSize: 13 },
   added: { color: color.success },
   leaderPoints: { minWidth: 60, textAlign: 'right' },
   outcome: { gap: space.sm, alignItems: 'center', paddingVertical: space.lg, marginTop: space.md },
   title: { fontSize: 32, lineHeight: 36, letterSpacing: -0.8, textAlign: 'center' },
   reason: { maxWidth: 310, textAlign: 'center' },
   word: { fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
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
   successPill: { backgroundColor: color.successBadge, color: color.success },
   impostor: { color: color.danger },
   success: { color: color.success },
   divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border, marginVertical: 6 },
   scoreHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
   scores: {
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: 24,
      backgroundColor: color.surface,
   },
   score: { paddingVertical: 10, paddingHorizontal: 16 },
   scoreBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
   role: { fontSize: 10 },
   total: { width: 40, textAlign: 'right', color: color.muted },
   delta: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
   zero: { backgroundColor: color.raised, color: color.muted },
});
