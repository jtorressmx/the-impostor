import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Match } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { Action, layout, Page } from '../ui/components';
import { ExpulsionIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon } from '../ui/icons/UiIcons';
import { color, space } from '../ui/theme';
import { ExpulsionCountdown, PlayerChoice, QuitButton } from './RoundControls';

type VoteProps = { match: Match; dispatch: (action: GameAction) => void };

/**
 * Collects the group's last expulsion vote.
 * @param props The active round and controls.
 * @param props.match The players still waiting for the final vote.
 * @param props.dispatch Receives the final vote.
 * @returns The voting screen.
 */
export function VoteScreen({ match, dispatch }: VoteProps): ReactElement {
   const [selected, setSelected] = useState<string | null>(null);
   const { players, impostorIds } = matchStatus(match);
   const chosen = players.find(({ id }) => id === selected);
   return (
      <Page
         footer={
            <Action
               label={chosen ? `Expulsar a ${chosen.name}` : 'Elige a un jugador'}
               variant="primary"
               disabled={!chosen}
               onPress={() => {
                  if (chosen) dispatch({ type: 'confirm-vote', id: chosen.id });
               }}
            />
         }
      >
         <View style={[layout.spread, styles.header]}>
            <QuitButton dispatch={dispatch} />
         </View>
         <View style={styles.intro}>
            <Text accessibilityRole="header" face="sans800" style={styles.voteTitle}>
               Votación final
            </Text>
            <Text face="sans600" style={styles.question}>
               ¿Quién es el impostor?
            </Text>
            <Text style={styles.count}>
               {impostorIds.length}{' '}
               {impostorIds.length === 1 ? 'impostor oculto' : 'impostores ocultos'} ·{' '}
               {players.length} en juego
            </Text>
         </View>
         <PlayerChoice players={players} selected={selected} onSelect={setSelected} square />
      </Page>
   );
}

type VerdictProps = VoteProps & { votedId: string };

/**
 * Announces the expelled role and outcome.
 * @param props The final vote and controls.
 * @param props.match The active round after the expulsion.
 * @param props.votedId The ID of the expelled player.
 * @param props.dispatch Receives the verdict resolution.
 * @returns The final verdict screen.
 */
export function VerdictScreen({ match, votedId, dispatch }: VerdictProps): ReactElement {
   const voted = match.round.players.find(({ id }) => id === votedId);
   const impostor = match.round.impostorIds.includes(votedId);
   const hidden = matchStatus(match).impostorIds.length;
   const name = voted?.name ?? 'Jugador expulsado';
   const winner =
      match.round.impostorIds.length === 1 ? 'Ganó el impostor' : 'Ganaron los impostores';
   return (
      <ExpulsionCountdown name={name}>
         <Page
            footer={
               <Action
                  label="Ver resultado"
                  icon={ArrowRightIcon}
                  trailing
                  variant="primary"
                  onPress={() => dispatch({ type: 'verdict' })}
               />
            }
         >
            <View style={styles.verdict}>
               <ExpulsionIllustration impostor={impostor} />
               <Text
                  accessibilityRole="header"
                  face="sans800"
                  style={[styles.name, !impostor && styles.strike]}
               >
                  {name}
               </Text>
               <Text face="sans700" style={styles.role}>
                  era{' '}
                  <Text
                     face="sans700"
                     style={[styles.role, impostor ? styles.impostor : styles.success]}
                  >
                     {impostor ? 'impostor' : 'inocente'}
                  </Text>
               </Text>
               {hidden ? (
                  <Text face="sans700" style={styles.winner}>
                     {winner}
                  </Text>
               ) : null}
            </View>
         </Page>
      </ExpulsionCountdown>
   );
}

const styles = StyleSheet.create({
   header: { height: 64 },
   intro: { gap: space.xs, paddingVertical: space.sm },
   question: { fontSize: 20 },
   voteTitle: { fontSize: 40, lineHeight: 40, letterSpacing: -1.4 },
   impostor: { color: color.danger },
   success: { color: color.success },
   count: { fontSize: 14, color: color.muted, marginTop: space.xs },
   winner: { fontSize: 24, color: color.danger },
   verdict: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xl, gap: space.md },
   name: { fontSize: 56, lineHeight: 55, letterSpacing: -2.2 },
   strike: { color: color.muted, textDecorationLine: 'line-through' },
   role: { fontSize: 30, letterSpacing: -0.6 },
});
