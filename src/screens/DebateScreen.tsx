import { useEffect, type ReactElement } from 'react';
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { formatTime, matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Debate, Match } from '../game/types';
import { useDebateClock } from '../game/useDebateClock';
import { revealedPlayers } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, Eyebrow, layout, Page, Panel } from '../ui/components';
import { ExpulsionIllustration } from '../ui/GameIllustration';
import { ArrowLeftIcon, ArrowRightIcon, BulbIcon } from '../ui/icons/UiIcons';
import { PresentationControls, usePresentation } from '../ui/Presentation';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { ResultCountdown, RevealedRoles, RoundOptions } from './RoundControls';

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
 * Runs the debate clock, voting and word reports.
 * @param props The current match and phase.
 * @param props.match The active round and expelled players.
 * @param props.phase The timer and unresolved expulsion, if any.
 * @param props.dispatch Receives debate actions.
 * @returns The native discussion screen.
 */
export function DebateScreen({ match, phase, dispatch }: Props): ReactElement {
   const { rotated } = usePresentation();
   const { height } = useWindowDimensions();
   const compact = height < (rotated ? size.compactHeight : size.compactHeight + size.swatch * 2);
   const { round, expelled } = match;
   const clock = useDebateClock(round, phase);
   const remaining = matchStatus(match);
   const starter =
      remaining.players.find(({ id }) => id === round.starterId) ?? remaining.players[0];
   const voteOpen = clock.limited && clock.timeUp;
   useEffect(() => {
      if (clock.timeUp && phase.pausedAt === null && !phase.overtime)
         dispatch({ type: 'vote', now: Date.now() });
   }, [clock.timeUp, dispatch, phase.pausedAt, phase.overtime]);
   useEffect(() => {
      if (Platform.OS !== 'android' || !phase.pending) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
   }, [phase.pending]);
   if (phase.pending) {
      return (
         <ResultCountdown label="Resultado de la votación">
            <ExpulsionResult
               match={match}
               ids={phase.pending}
               onResolve={(guesserId) =>
                  dispatch({ type: 'resolve-expulsion', guesserId, now: Date.now() })
               }
            />
         </ResultCountdown>
      );
   }
   return (
      <Page maxWidth={rotated ? size.content : size.sheet}>
         <View style={[layout.spread, styles.header, compact && styles.shortHeader]}>
            <View style={layout.fill}>
               <PresentationControls />
            </View>
            <RoundOptions dispatch={dispatch} allowDirect={!clock.timeUp} />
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
                     label="Votar por turnos"
                     variant="primary"
                     onPress={() => dispatch({ type: 'start-poll', now: Date.now() })}
                  />
               ) : null}
               {!clock.timeUp || phase.overtime ? (
                  <Action
                     label="Alguien dijo la palabra"
                     variant="secondary"
                     onPress={() => dispatch({ type: 'open-word', now: Date.now() })}
                  />
               ) : null}
            </View>
         </View>
      </Page>
   );
}

/**
 * Reveals the confirmed ballot and offers eligible impostors a last guess.
 * @param props The public result and next action.
 * @param props.match The current roles and confirmed votes.
 * @param props.ids The players expelled together.
 * @param props.onResolve Receives the successful guesser's ID or null to resume.
 * @returns The revealed roles and continuation controls.
 */
function ExpulsionResult({
   match,
   ids,
   onResolve,
}: {
   match: Match;
   ids: string[];
   onResolve: (guesserId: string | null) => void;
}): ReactElement {
   const { rotated } = usePresentation();
   const players = revealedPlayers(match, ids);
   const single = players.length === 1 ? players[0] : null;
   const impostor = single?.impostor ?? false;
   const guessers = match.round.impostorGuess ? players.filter((player) => player.impostor) : [];
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            <Action
               label="Volver a la discusión"
               icon={ArrowLeftIcon}
               variant="primary"
               onPress={() => onResolve(null)}
            />
         }
      >
         {single ? (
            <View style={[styles.expulsionBody, rotated && styles.horizontalExpulsion]}>
               <ExpulsionIllustration
                  impostor={impostor}
                  style={rotated && styles.compactExpulsionArt}
               />
               <View style={layout.stack}>
                  <Text accessibilityRole="header" face="sans800" style={styles.expulsionName}>
                     {single.name}
                  </Text>
                  <Text
                     face="sans700"
                     style={[styles.expulsionRole, impostor ? styles.danger : styles.success]}
                  >
                     era {impostor ? 'impostor' : 'inocente'}
                  </Text>
                  {single.votes ? <Text face="sans700">{single.votes}</Text> : null}
               </View>
            </View>
         ) : (
            <>
               <Text accessibilityRole="header" face="sans800" style={styles.groupTitle}>
                  Jugadores expulsados
               </Text>
               <Panel>
                  <RevealedRoles match={match} ids={ids} />
               </Panel>
            </>
         )}
         {guessers.length > 0 ? (
            <View style={styles.lastChance}>
               <Eyebrow>Última oportunidad</Eyebrow>
               <Text face="sans600">Si alguien acertó la palabra, indica quién fue.</Text>
               {guessers.map(({ id, name }) => (
                  <Action
                     key={id}
                     label={name + ' adivinó'}
                     icon={BulbIcon}
                     variant="dark"
                     onPress={() => onResolve(id)}
                  />
               ))}
            </View>
         ) : null}
      </Page>
   );
}

const styles = StyleSheet.create({
   wordRoundTitle: { fontSize: typeSize.section, textAlign: 'center' },
   groupTitle: { fontSize: typeSize.title },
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
