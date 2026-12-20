import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { formatTime, matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Debate, Match, Player } from '../game/types';
import { useDebateClock } from '../game/useDebateClock';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, Eyebrow, IconAction, layout, Page } from '../ui/components';
import { ExpulsionIllustration } from '../ui/GameIllustration';
import { ArrowLeftIcon, ArrowRightIcon, BulbIcon } from '../ui/icons/UiIcons';
import { PresentationControls, usePresentation } from '../ui/Presentation';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { GuessScreen, PlayerChoice, QuitButton, ResultCountdown } from './RoundControls';
import { VoteTimer } from './VoteTimer';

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

type Props = { match: Match; phase: Debate; dispatch: (action: GameAction) => void };

/**
 * Runs the wall-clock debate, expulsions and guess actions.
 * @param props The current match and phase.
 * @param props.match The active round and expelled players.
 * @param props.phase The timer and unresolved expulsion, if any.
 * @param props.dispatch Receives debate actions.
 * @returns The native discussion screen.
 */
export function DebateScreen({ match, phase, dispatch }: Props): ReactElement {
   const { rotated } = usePresentation();
   const { height } = useWindowDimensions();
   const compact = rotated && height < size.compactHeight;
   const [guessOpen, setGuessOpen] = useState(false);
   const { round, expelled } = match;
   const clock = useDebateClock(round, phase);
   const remaining = matchStatus(match);
   const starter =
      remaining.players.find(({ id }) => id === round.starterId) ?? remaining.players[0];
   const revealed = round.players.find(({ id }) => id === phase.pending);
   const voteOpen = clock.limited && clock.timeUp;
   const choosingExpulsion = phase.pausedAt !== null && !phase.pending;
   useEffect(() => {
      if (clock.timeUp && phase.pausedAt === null && !phase.overtime)
         dispatch({ type: 'vote', now: Date.now() });
   }, [clock.timeUp, dispatch, phase.pausedAt, phase.overtime]);
   useEffect(() => {
      if (Platform.OS !== 'android' || (phase.pausedAt === null && !guessOpen)) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
         if (guessOpen) setGuessOpen(false);
         else if (!phase.pending) dispatch({ type: 'resume-debate', now: Date.now() });
         return true;
      });
      return () => subscription.remove();
   }, [dispatch, guessOpen, phase.pausedAt, phase.pending]);
   if (choosingExpulsion) {
      return (
         <ExpulsionPicker
            players={remaining.players}
            expelled={expelled}
            until={
               round.voteSeconds > 0 && phase.pausedAt !== null
                  ? phase.pausedAt + round.voteSeconds * 1000
                  : null
            }
            onTimeout={() => dispatch({ type: 'vote-timeout', now: Date.now() })}
            onClose={() => dispatch({ type: 'resume-debate', now: Date.now() })}
            onConfirm={(id) => dispatch({ type: 'expel', id, now: Date.now() })}
         />
      );
   }
   if (revealed) {
      return (
         <ResultCountdown key={revealed.id} label="Resultado de la expulsión">
            <ExpulsionResult
               player={revealed}
               impostor={round.impostorIds.includes(revealed.id)}
               canGuess={round.impostorGuess}
               onResolve={(guessed) =>
                  dispatch({ type: 'resolve-expulsion', guessed, now: Date.now() })
               }
            />
         </ResultCountdown>
      );
   }
   if (round.impostorGuess && guessOpen && !clock.timeUp && phase.pausedAt === null) {
      return (
         <GuessScreen
            players={remaining.players}
            impostorIds={remaining.impostorIds}
            onClose={() => setGuessOpen(false)}
            onConfirm={(id) => {
               dispatch({ type: 'guess', id, now: Date.now() });
               setGuessOpen(false);
            }}
         />
      );
   }
   return (
      <Page maxWidth={rotated ? 960 : 440}>
         <View style={[layout.spread, styles.header, rotated && styles.shortHeader]}>
            <QuitButton dispatch={dispatch} />
            <PresentationControls />
         </View>
         <View style={[styles.debateBody, rotated && styles.horizontalBody]}>
            <View style={[styles.timing, rotated && styles.horizontalTiming]}>
               {phase.extraWordRound ? (
                  <View style={styles.starter}>
                     <Text face="sans700" style={styles.wordRoundTitle}>
                        Otra ronda de palabras
                     </Text>
                     <Text style={styles.timerMuted}>Den una pista más por persona.</Text>
                  </View>
               ) : starter && expelled.length === 0 ? (
                  <View style={styles.starter}>
                     <Text style={styles.timerMuted}>Empieza</Text>
                     <Text
                        face="sans800"
                        style={[styles.starterName, compact && styles.compactName]}
                     >
                        {starter.name}
                     </Text>
                  </View>
               ) : null}
               <Entrance variant="pop" style={[styles.ring, compact && styles.compactRing]}>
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
                              stroke={index / 60 < clock.progress ? color.subtle : color.raised}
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
                        <Circle
                           cx={140}
                           cy={140}
                           r={ring}
                           fill="none"
                           stroke={
                              clock.timeUp
                                 ? color.raised
                                 : clock.limited
                                   ? color.accent
                                   : color.subtle
                           }
                           strokeWidth={10}
                           strokeLinecap="round"
                           strokeDasharray={circumference}
                           strokeDashoffset={circumference * (1 - clock.progress)}
                        />
                     </G>
                  </Svg>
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
            </View>
            <View style={[styles.actions, rotated && styles.horizontalActions]}>
               {voteOpen ? (
                  <Action
                     label="Votación final"
                     icon={ArrowRightIcon}
                     trailing
                     variant="primary"
                     onPress={() => dispatch({ type: 'vote', now: Date.now() })}
                  />
               ) : null}
               {!clock.timeUp ? (
                  <Action
                     label="Votación"
                     variant="primary"
                     onPress={() => dispatch({ type: 'pause-debate', now: Date.now() })}
                  />
               ) : null}
               {round.impostorGuess && !clock.timeUp ? (
                  <Action
                     label="Los impostores adivinaron la palabra"
                     variant="secondary"
                     onPress={() => setGuessOpen(true)}
                  />
               ) : null}
            </View>
         </View>
      </Page>
   );
}

/**
 * Displays the roster over the shared game background.
 * @param props The roster and available actions.
 * @param props.players All players who started the round.
 * @param props.expelled The players who are already out.
 * @param props.until The optional voting deadline.
 * @param props.onTimeout Starts a new word round when the vote expires.
 * @param props.onClose Returns to the debate.
 * @param props.onConfirm Receives the player to expel.
 * @returns The full-screen expulsion picker.
 */
function ExpulsionPicker({
   players,
   expelled,
   until,
   onTimeout,
   onClose,
   onConfirm,
}: {
   players: Player[];
   expelled: readonly string[];
   until: number | null;
   onTimeout: () => void;
   onClose: () => void;
   onConfirm: (id: string) => void;
}): ReactElement {
   const [selected, setSelected] = useState<string | null>(null);
   const { rotated } = usePresentation();
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            <View style={[layout.stack, rotated && styles.pickerFooter]}>
               <Action
                  label="Confirmar expulsión"
                  style={rotated && layout.fill}
                  variant="primary"
                  disabled={!selected}
                  onPress={() => {
                     if (selected && !expelled.includes(selected)) onConfirm(selected);
                  }}
               />
               <Action
                  label="Volver a la discusión"
                  variant="quiet"
                  style={rotated && layout.fill}
                  onPress={onClose}
               />
            </View>
         }
      >
         <View style={styles.pickerHeader}>
            <IconAction icon={ArrowLeftIcon} label="Volver al debate" onPress={onClose} />
            <Text accessibilityRole="header" face="sans800" style={styles.pickerTitle}>
               Votación
            </Text>
            <PresentationControls />
         </View>
         <VoteTimer until={until} onTimeout={onTimeout} />
         <PlayerChoice
            players={players}
            selected={selected}
            onSelect={setSelected}
            expelled={expelled}
            tall
         />
      </Page>
   );
}

/**
 * Reveals the expelled player's role over the shared game background.
 * @param props The public role and available decisions.
 * @param props.player The expelled participant.
 * @param props.impostor Whether the participant was an impostor.
 * @param props.canGuess Whether the round permits a final word guess.
 * @param props.onResolve Receives whether the last guess was correct.
 * @returns The role reveal and its result choices.
 */
function ExpulsionResult({
   player,
   impostor,
   canGuess,
   onResolve,
}: {
   player: Player;
   impostor: boolean;
   canGuess: boolean;
   onResolve: (guessed: boolean) => void;
}): ReactElement {
   const { rotated } = usePresentation();
   return (
      <Page maxWidth={rotated ? 960 : 440}>
         <View style={layout.spread}>
            <PresentationControls />
         </View>
         <View style={[styles.expulsionBody, rotated && styles.horizontalExpulsion]}>
            <ExpulsionIllustration
               impostor={impostor}
               style={rotated && styles.compactExpulsionArt}
            />
            <View style={layout.stack}>
               <Text accessibilityRole="header" face="sans800" style={styles.expulsionName}>
                  {player.name}
               </Text>
               <Text
                  face="sans700"
                  style={[styles.expulsionRole, impostor ? styles.danger : styles.success]}
               >
                  era {impostor ? 'impostor' : 'inocente'}
               </Text>
               {impostor && canGuess ? (
                  <View style={styles.lastChance}>
                     <Eyebrow>Última oportunidad</Eyebrow>
                     <Text face="sans600">{player.name} puede intentar adivinar la palabra.</Text>
                  </View>
               ) : null}
            </View>
         </View>
         {impostor && canGuess ? (
            <View style={layout.row}>
               <Action
                  label="Adivinó"
                  icon={BulbIcon}
                  variant="dark"
                  style={layout.fill}
                  onPress={() => onResolve(true)}
               />
               <Action
                  label="Volver a la discusión"
                  icon={ArrowLeftIcon}
                  variant="light"
                  style={layout.fill}
                  onPress={() => onResolve(false)}
               />
            </View>
         ) : (
            <Action
               label="Volver a la discusión"
               icon={ArrowLeftIcon}
               variant="primary"
               onPress={() => onResolve(false)}
            />
         )}
      </Page>
   );
}

const styles = StyleSheet.create({
   wordRoundTitle: { fontSize: typeSize.section, textAlign: 'center' },
   pickerFooter: { flexDirection: 'row' },
   horizontalExpulsion: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm },
   compactExpulsionArt: { width: '40%', height: size.swatch * 3 },
   debateBody: { flexGrow: 1 },
   horizontalBody: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
   horizontalTiming: { flex: 1, gap: space.xs, marginVertical: 0 },
   horizontalActions: { flex: 1, marginTop: 0, paddingTop: 0 },
   compactRing: { width: size.swatch * 3, height: size.swatch * 3 },
   compactClock: { fontSize: typeSize.display, lineHeight: size.primaryButton },
   compactName: { fontSize: typeSize.section, lineHeight: size.chip },
   shortHeader: { height: size.button },
   header: { height: 64 },
   starter: { alignItems: 'center', gap: space.xs, maxWidth: '100%' },
   timerMuted: { color: color.muted },
   starterName: { fontSize: 32, lineHeight: 36, textAlign: 'center', color: color.text },
   timing: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: space.lg,
      marginVertical: space.sm,
   },
   ring: { width: 236, height: 236 },
   timeFace: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6 },
   clock: { fontSize: 56, letterSpacing: -2, lineHeight: 64, color: color.text },
   danger: { color: color.danger },
   success: { color: color.success },
   actions: { marginTop: 'auto', paddingTop: space.lg, gap: space.sm },
   pickerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      marginVertical: space.md,
   },
   pickerTitle: { flex: 1, fontSize: 28, letterSpacing: -0.7 },
   expulsionBody: { flexGrow: 1, justifyContent: 'center', paddingVertical: 32, gap: space.md },
   lastChance: {
      marginTop: 10,
      padding: space.md,
      gap: space.xs,
      backgroundColor: color.scrim,
      borderRadius: radius.control,
   },
   expulsionName: { fontSize: 52, lineHeight: 53, letterSpacing: -2 },
   expulsionRole: { fontSize: 28 },
});
