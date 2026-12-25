import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';

import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Absence, Match, Vote } from '../game/types';
import { voteStatus } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, ConfirmationSheet, layout, Page, Panel } from '../ui/components';
import { ArrowLeftIcon } from '../ui/icons/UiIcons';
import { usePresentation } from '../ui/Presentation';
import { space } from '../ui/theme';
import { PlayerChoice, RevealedRoles, RoundOptions } from './RoundControls';
import { VoteTimer } from './VoteTimer';

type Props = { match: Match; dispatch: (action: GameAction) => void };

/**
 * Collects individual or shared votes during the debate and final vote.
 * @param props The active round and controls.
 * @param props.match The active roster and rules.
 * @param props.phase The current ballot and deadline.
 * @param props.dispatch Receives selections and voting decisions.
 * @returns The voting screen.
 */
export function VoteScreen({ match, phase, dispatch }: Props & { phase: Vote }): ReactElement {
   const { rotated, wideLandscape } = usePresentation();
   const { players, required, candidates, voter, limit } = voteStatus(match, phase);
   const { selected, final, until, ballots } = phase;
   const [cancelOpen, setCancelOpen] = useState(false);
   /**
    * Toggles a suspect on the current ballot.
    * @param id The selected player's identifier.
    * @returns Nothing.
    */
   const selectSuspect = useCallback(
      (id: string) => dispatch({ type: 'select-suspect', id, now: Date.now() }),
      [dispatch]
   );
   const complete = ballots ? !voter || selected.length > 0 : selected.length === required;
   const chosen = candidates.find(({ id }) => selected.includes(id));
   let actionLabel =
      required === 1
         ? 'Confirmar expulsión'
         : `Confirmar expulsión (${selected.length}/${required})`;
   if (ballots) {
      actionLabel = selected.length ? `Confirmar voto (${selected.length})` : 'Confirmar voto';
      if (!voter) actionLabel = 'Ver recuento';
   } else if (complete && chosen) {
      actionLabel =
         required === 1 ? `Expulsar a ${chosen.name}` : `Expulsar a los ${required} seleccionados`;
   }
   /**
    * Resumes the debate or prompts before discarding votes. Takes no input.
    * @returns True to consume the Android back action.
    */
   const returnToDebate = useCallback(() => {
      if (ballots?.length) setCancelOpen(true);
      else dispatch({ type: 'resume-debate', now: Date.now() });
      return true;
   }, [ballots, dispatch, setCancelOpen]);
   useEffect(() => {
      if (Platform.OS !== 'android' || final) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', returnToDebate);
      return () => subscription.remove();
   }, [final, returnToDebate]);
   /**
    * Sends the ballot event and a fresh seed for a possible draw.
    * @param type The confirmation or timeout event.
    * @returns Nothing.
    */
   function submit(type: 'confirm-vote' | 'vote-timeout'): void {
      dispatch({ type, now: Date.now(), seed: Math.floor(Math.random() * 2 ** 32) });
   }
   const prompt = (
      <View style={[layout.spread, wideLandscape && layout.fill]}>
         <Text face="sans600" style={layout.fill}>
            {ballots
               ? voter
                  ? 'Elige a una o dos personas'
                  : 'Todos han votado'
               : required === 1
                 ? 'Elijan a un sospechoso'
                 : `Elijan a ${required} sospechosos`}
         </Text>
         <VoteTimer
            until={until}
            individual={Boolean(ballots)}
            onTimeout={() => submit('vote-timeout')}
         />
      </View>
   );
   return (
      <Page
         key={voter?.id}
         maxWidth={rotated ? size.content : size.sheet}
         footer={
            <Action
               label={actionLabel}
               variant="primary"
               disabled={!complete}
               onPress={() => submit('confirm-vote')}
            />
         }
      >
         <View style={[layout.spread, rotated ? styles.compactHeader : styles.voteHeader]}>
            <View style={layout.fill}>
               {voter && ballots ? (
                  <Text style={layout.muted}>
                     Turno {ballots.length + 1} de {players.length} ·{' '}
                     {required === 1 ? '1 expulsión' : `Hasta ${required} expulsiones`}
                  </Text>
               ) : null}
               <Text
                  accessibilityRole="header"
                  accessibilityLiveRegion="polite"
                  face="sans800"
                  style={rotated ? styles.compactTitle : styles.voteTitle}
               >
                  {ballots
                     ? (voter?.name ?? 'Votación completa')
                     : final
                       ? 'Votación final'
                       : 'Expulsión directa'}
               </Text>
            </View>
            {wideLandscape && prompt}
            <RoundOptions dispatch={dispatch} onReturn={final ? undefined : returnToDebate} />
         </View>
         {!wideLandscape && prompt}
         {!ballots || voter ? (
            <PlayerChoice
               players={candidates}
               limit={limit}
               selected={limit === 1 ? (selected[0] ?? null) : selected}
               onSelect={selectSuspect}
            />
         ) : null}
         {cancelOpen ? (
            <ConfirmationSheet
               title="¿Volver al debate?"
               description="Se perderán los votos de esta votación."
               confirmLabel="Descartar votos"
               onClose={() => setCancelOpen(false)}
               onConfirm={() => dispatch({ type: 'resume-debate', now: Date.now() })}
            />
         ) : null}
      </Page>
   );
}

/**
 * Confirms a temporary departure and then shows only that player's role.
 * @param props The paused round and host controls.
 * @param props.match The current participants and roles.
 * @param props.phase The interrupted activity and confirmed departure.
 * @param props.dispatch Receives withdrawal or continuation actions.
 * @returns The absence picker or its public result.
 */
export function AbsenceScreen({
   match,
   phase,
   dispatch,
}: Props & { phase: Absence }): ReactElement {
   const { rotated } = usePresentation();
   const { players, outcome } = matchStatus(match);
   const [selected, setSelected] = useState<string | null>(null);
   const chosen = players.find(({ id }) => id === selected);
   const removed = phase.removed;
   /**
    * Closes the absence screen. Takes no input.
    * @returns Nothing.
    */
   function close(): void {
      dispatch({ type: 'close-absence', now: Date.now() });
   }
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            removed ? (
               <Action
                  label={outcome ? 'Ver resultado' : 'Continuar'}
                  variant="primary"
                  onPress={close}
               />
            ) : (
               <Action
                  label={chosen ? `Retirar a ${chosen.name}` : 'Elige a un jugador'}
                  variant="primary"
                  disabled={!chosen}
                  onPress={() => {
                     if (chosen) dispatch({ type: 'withdraw', id: chosen.id });
                  }}
               />
            )
         }
      >
         {removed ? (
            <View style={styles.absenceResult}>
               <Text accessibilityRole="header" face="sans800" style={styles.absenceTitle}>
                  Fuera de esta ronda
               </Text>
               <Panel>
                  <RevealedRoles match={match} ids={[removed]} />
                  <Text style={layout.muted}>
                     Conserva sus puntos anteriores y vuelve en la siguiente ronda.
                  </Text>
               </Panel>
            </View>
         ) : (
            <>
               <View style={layout.row}>
                  <Action label="Cancelar" variant="quiet" icon={ArrowLeftIcon} onPress={close} />
               </View>
               <Text accessibilityRole="header" face="sans800" style={styles.absenceTitle}>
                  ¿Quién se ausentó?
               </Text>
               <Text style={layout.muted}>
                  Al confirmar se mostrará su rol. No sumará puntos en esta ronda y volverá en la
                  siguiente.
               </Text>
               <PlayerChoice players={players} selected={selected} onSelect={setSelected} />
            </>
         )}
      </Page>
   );
}

const styles = StyleSheet.create({
   absenceResult: {
      flexGrow: 1,
      justifyContent: 'center',
      gap: space.lg,
      paddingVertical: space.lg,
   },
   absenceTitle: { fontSize: typeSize.title },
   voteHeader: { paddingTop: space.md },
   compactHeader: { paddingTop: space.xs },
   compactTitle: { fontSize: typeSize.section },
   voteTitle: { fontSize: typeSize.title },
});
