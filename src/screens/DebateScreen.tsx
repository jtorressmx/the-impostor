import { useEffect, type ReactElement } from 'react';
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Debate, Match } from '../game/types';
import { revealedPlayers } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, Eyebrow, layout, Page, Panel } from '../ui/components';
import { ExpulsionIllustration } from '../ui/GameIllustration';
import { ArrowLeftIcon, ArrowRightIcon, BulbIcon } from '../ui/icons/UiIcons';
import { PresentationControls, usePresentation } from '../ui/Presentation';
import { color, radius, space } from '../ui/theme';
import { DebateClock } from './DebateClock';
import { ResultCountdown, RevealedRoles, RoundOptions } from './RoundControls';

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
   const remaining = matchStatus(match);
   const starter =
      remaining.players.find(({ id }) => id === round.starterId) ?? remaining.players[0];
   const voteOpen = phase.overtime === true;
   useEffect(() => {
      if (Platform.OS !== 'android' || !phase.pending) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
   }, [phase.pending]);
   if (phase.pending) {
      return (
         <ResultCountdown label="Resultado de la votación" until={phase.revealUntil ?? 0}>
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
            <RoundOptions dispatch={dispatch} />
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
               <DebateClock round={round} phase={phase} dispatch={dispatch} compact={compact} />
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
               ) : (
                  <Action
                     label="Votar"
                     variant="primary"
                     onPress={() => dispatch({ type: 'open-vote', now: Date.now() })}
                  />
               )}
               <Action
                  label="Alguien dijo la palabra"
                  variant="secondary"
                  onPress={() => dispatch({ type: 'open-word', now: Date.now() })}
               />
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
         <LastGuess match={match} ids={ids} onResolve={onResolve} />
      </Page>
   );
}

/**
 * Offers the expelled impostors their last chance to guess the word.
 * @param props The revealed ballot and resolution callback.
 * @param props.match The active round and its rules.
 * @param props.ids The publicly expelled players.
 * @param props.onResolve Receives the player who guessed correctly.
 * @returns The eligible guess actions or nothing when unavailable.
 */
export function LastGuess({
   match,
   ids,
   onResolve,
}: {
   match: Match;
   ids: string[];
   onResolve: (id: string) => void;
}): ReactElement | null {
   if (!match.round.impostorGuess) return null;
   const guessers = revealedPlayers(match, ids).filter((player) => player.impostor);
   return guessers.length > 0 ? (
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
   ) : null;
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
