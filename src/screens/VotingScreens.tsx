import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Match } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, layout, Page } from '../ui/components';
import { color, space } from '../ui/theme';
import { PresentationControls, usePresentation } from '../ui/Presentation';
import { PlayerChoice, QuitButton } from './RoundControls';
import { VoteTimer } from './VoteTimer';

type VoteProps = { match: Match; dispatch: (action: GameAction) => void };

/**
 * Collects all final suspects before revealing any roles.
 * @param props The active round and controls.
 * @param props.match The players still waiting for the final vote.
 * @param props.dispatch Receives the final vote.
 * @returns The voting screen.
 */
export function VoteScreen({ match, dispatch }: VoteProps): ReactElement {
   const { rotated } = usePresentation();
   const [selected, setSelected] = useState<string[]>([]);
   const { players, impostorIds } = matchStatus(match);
   const required = impostorIds.length;
   const chosen = players.filter(({ id }) => selected.includes(id));
   const complete = chosen.length === required;
   const until = match.phase.kind === 'vote' ? match.phase.until : null;
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            <Action
               label={
                  complete
                     ? required === 1
                        ? `Expulsar a ${chosen[0].name}`
                        : `Expulsar a los ${required} seleccionados`
                     : `Seleccionados ${chosen.length} de ${required}`
               }
               variant="primary"
               disabled={!complete}
               onPress={() => {
                  if (complete)
                     dispatch({
                        type: 'confirm-vote',
                        ids: chosen.map(({ id }) => id),
                        now: Date.now(),
                     });
               }}
            />
         }
      >
         <View style={[layout.spread, styles.header, rotated && styles.compactHeader]}>
            <QuitButton dispatch={dispatch} />
            <PresentationControls />
         </View>
         <View style={[styles.intro, rotated && styles.horizontalIntro]}>
            <Text
               accessibilityRole="header"
               face="sans800"
               style={[styles.voteTitle, rotated && styles.compactTitle]}
            >
               {until !== null ? 'Votación' : 'Votación final'}
            </Text>
            <Text face="sans600" style={styles.question}>
               {required === 1 ? '¿Quién es el impostor?' : `Elijan a los ${required} sospechosos`}
            </Text>
            {required > 1 ? (
               <Text accessibilityLiveRegion="polite" style={styles.count}>
                  Selecciona {chosen.length} de {required}
               </Text>
            ) : null}
         </View>
         <VoteTimer
            until={until}
            onTimeout={() => dispatch({ type: 'vote-timeout', now: Date.now() })}
         />
         <PlayerChoice
            players={players}
            selected={required === 1 ? (selected[0] ?? null) : selected}
            onSelect={(id) =>
               setSelected((current) =>
                  required === 1
                     ? [id]
                     : current.includes(id)
                       ? current.filter((candidate) => candidate !== id)
                       : current.length < required
                         ? [...current, id]
                         : current
               )
            }
            square
         />
      </Page>
   );
}

const styles = StyleSheet.create({
   compactHeader: { height: size.button },
   compactTitle: { fontSize: typeSize.section, lineHeight: size.chip, letterSpacing: 0 },
   horizontalIntro: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.sm,
      paddingVertical: 0,
   },
   header: { height: 64 },
   intro: { gap: space.xs, paddingVertical: space.sm },
   question: { fontSize: 20 },
   voteTitle: { fontSize: 40, lineHeight: 40, letterSpacing: -1.4 },
   count: { fontSize: 14, color: color.muted, marginTop: space.xs },
});
