import { useState, type ReactElement } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { formatTime, matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Debate, Match, Player } from '../game/types';
import { useDebateClock } from '../game/useDebateClock';
import { ThemeText as Text } from '../theme/fonts';
import { Action, Eyebrow, IconAction, layout, Page } from '../ui/components';
import { Starlight } from '../ui/GameBackdrop';
import { ExpulsionIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon, ArrowLeftIcon, BulbIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { ExpulsionCountdown, GuessSheet, PlayerChoice, QuitButton } from './RoundControls';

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
   const [guessOpen, setGuessOpen] = useState(false);
   const { round, expelled } = match;
   const clock = useDebateClock(round, phase);
   const remaining = matchStatus(match);
   const starter =
      remaining.players.find(({ id }) => id === round.starterId) ?? remaining.players[0];
   const revealed = round.players.find(({ id }) => id === phase.pending);
   const voteOpen = !clock.limited || clock.timeUp;
   const choosingExpulsion = phase.pausedAt !== null && !phase.pending;
   return (
      <Page>
         <View style={[layout.spread, styles.header]}>
            <QuitButton dispatch={dispatch} />
         </View>
         <View style={styles.timing}>
            {starter ? (
               <View style={styles.starter}>
                  <Text style={styles.timerMuted}>Empieza</Text>
                  <Text face="sans800" style={styles.starterName}>
                     {starter.name}
                  </Text>
               </View>
            ) : null}
            <View style={styles.ring}>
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
                           clock.timeUp ? color.raised : clock.limited ? color.accent : color.subtle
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
                     style={[styles.clock, (clock.timeUp || clock.urgent) && styles.danger]}
                  >
                     {formatTime(clock.seconds)}
                  </Text>
               </View>
            </View>
            {clock.soundUnavailable ? (
               <Text style={[layout.muted, styles.timerMuted]}>
                  La alerta sonora no está disponible.
               </Text>
            ) : null}
         </View>
         <View style={styles.actions}>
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
                  label="Expulsar a alguien"
                  variant="primary"
                  onPress={() => dispatch({ type: 'pause-debate', now: Date.now() })}
               />
            ) : null}
            {!clock.timeUp ? (
               <Action
                  label="El impostor adivinó la palabra"
                  variant="quiet"
                  onPress={() => setGuessOpen(true)}
               />
            ) : null}
         </View>
         {choosingExpulsion ? (
            <ExpulsionPicker
               players={round.players}
               expelled={expelled}
               onClose={() => dispatch({ type: 'resume-debate', now: Date.now() })}
               onConfirm={(id) => dispatch({ type: 'expel', id })}
            />
         ) : null}
         {guessOpen && !clock.timeUp && phase.pausedAt === null ? (
            <GuessSheet
               players={remaining.players}
               impostorIds={remaining.impostorIds}
               onClose={() => setGuessOpen(false)}
               onConfirm={(id) => {
                  dispatch({ type: 'guess', id, now: Date.now() });
                  setGuessOpen(false);
               }}
            />
         ) : null}
         {revealed ? (
            <ExpulsionCountdown key={revealed.id} name={revealed.name}>
               <ExpulsionResult
                  player={revealed}
                  impostor={round.impostorIds.includes(revealed.id)}
                  decided={remaining.outcome !== null}
                  onResolve={(guessed) =>
                     dispatch({ type: 'resolve-expulsion', guessed, now: Date.now() })
                  }
               />
            </ExpulsionCountdown>
         ) : null}
      </Page>
   );
}

/**
 * Opens a full-screen roster to choose the player to expel.
 * @param props The roster and available actions.
 * @param props.players All players who started the round.
 * @param props.expelled The players who are already out.
 * @param props.onClose Returns to the debate.
 * @param props.onConfirm Receives the player to expel.
 * @returns The full-screen expulsion picker.
 */
function ExpulsionPicker({
   players,
   expelled,
   onClose,
   onConfirm,
}: {
   players: Player[];
   expelled: readonly string[];
   onClose: () => void;
   onConfirm: (id: string) => void;
}): ReactElement {
   const [selected, setSelected] = useState<string | null>(null);
   return (
      <Modal animationType="slide" onRequestClose={onClose}>
         <SafeAreaView style={styles.picker} accessibilityViewIsModal>
            <Starlight />
            <Page
               footer={
                  <Action
                     label="Confirmar expulsión"
                     variant="primary"
                     disabled={!selected}
                     onPress={() => {
                        if (selected && !expelled.includes(selected)) onConfirm(selected);
                     }}
                  />
               }
            >
               <View style={styles.pickerHeader}>
                  <IconAction icon={ArrowLeftIcon} label="Volver al debate" onPress={onClose} />
                  <Text accessibilityRole="header" face="sans800" style={styles.pickerTitle}>
                     Expulsar a alguien
                  </Text>
               </View>
               <PlayerChoice
                  players={players}
                  selected={selected}
                  onSelect={setSelected}
                  expelled={expelled}
                  tall
               />
            </Page>
         </SafeAreaView>
      </Modal>
   );
}

/**
 * Reveals the expelled player's role over the running debate.
 * @param props The public role and available decisions.
 * @param props.player The expelled participant.
 * @param props.impostor Whether the participant was an impostor.
 * @param props.decided Whether the expulsion immediately decides the winner.
 * @param props.onResolve Receives whether the last guess was correct.
 * @returns The modal reveal and its result choices.
 */
function ExpulsionResult({
   player,
   impostor,
   decided,
   onResolve,
}: {
   player: Player;
   impostor: boolean;
   decided: boolean;
   onResolve: (guessed: boolean) => void;
}): ReactElement {
   return (
      <Modal transparent animationType="fade" onRequestClose={() => {}}>
         <SafeAreaView style={styles.overlay} accessibilityViewIsModal>
            <Starlight />
            <ScrollView style={styles.expulsionScroll} contentContainerStyle={styles.expulsion}>
               <View style={styles.expulsionBody}>
                  <ExpulsionIllustration impostor={impostor} />
                  <Text accessibilityRole="header" face="sans800" style={styles.expulsionName}>
                     {player.name}
                  </Text>
                  <Text
                     face="sans700"
                     style={[styles.expulsionRole, impostor ? styles.danger : styles.success]}
                  >
                     era {impostor ? 'impostor' : 'inocente'}
                  </Text>
                  {impostor ? (
                     <View style={styles.lastChance}>
                        <Eyebrow>Última oportunidad</Eyebrow>
                        <Text face="sans600">
                           {player.name} puede intentar adivinar la palabra.
                        </Text>
                     </View>
                  ) : null}
               </View>
               {impostor ? (
                  <View style={layout.row}>
                     <Action
                        label="Adivinó"
                        icon={BulbIcon}
                        variant="dark"
                        style={layout.fill}
                        onPress={() => onResolve(true)}
                     />
                     <Action
                        label="Ha fallado"
                        variant="light"
                        style={layout.fill}
                        onPress={() => onResolve(false)}
                     />
                  </View>
               ) : (
                  <Action
                     label={decided ? 'Ver resultado' : 'Seguir debatiendo'}
                     icon={ArrowRightIcon}
                     trailing
                     variant="primary"
                     onPress={() => onResolve(false)}
                  />
               )}
            </ScrollView>
         </SafeAreaView>
      </Modal>
   );
}

const styles = StyleSheet.create({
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
   danger: { color: color.accent },
   success: { color: color.success },
   actions: { marginTop: 'auto', paddingTop: space.lg, gap: space.sm },
   picker: { flex: 1, backgroundColor: color.background },
   pickerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      marginVertical: space.md,
   },
   pickerTitle: { flex: 1, fontSize: 28, letterSpacing: -0.7 },
   overlay: { flex: 1, backgroundColor: color.raised },
   expulsionScroll: { flex: 1 },
   expulsion: {
      flexGrow: 1,
      width: '100%',
      maxWidth: 440,
      alignSelf: 'center',
      paddingHorizontal: space.lg,
      paddingTop: 48,
      paddingBottom: space.lg,
   },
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
