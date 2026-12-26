import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';

import handoff from '../assets/turno.png';
import { matchStatus } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Absence, Match, Vote, VoteMode } from '../game/types';
import { voteStatus } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, ConfirmationSheet, IconAction, layout, Page, Panel } from '../ui/components';
import { GameIllustration } from '../ui/GameIllustration';
import { ArrowLeftIcon, ArrowRightIcon } from '../ui/icons/UiIcons';
import { usePresentation } from '../ui/Presentation';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { PlayerChoice, RevealedRoles, RoundOptions } from './RoundControls';
import { VoteTimer } from './VoteTimer';

type Props = { match: Match; dispatch: (action: GameAction) => void };

/**
 * Offers the enabled voting methods before starting a ballot clock.
 * @param props The round and available actions.
 * @param props.dispatch Receives the selected method or a return to debate.
 * @param props.limit The number of choices per voter.
 * @param props.required The number of players leaving by direct expulsion.
 * @returns A choice between an individual vote and a group decision.
 */
function VoteModeSelector({
   dispatch,
   limit,
   required,
}: Pick<Props, 'dispatch'> & { limit: number; required: number }): ReactElement {
   const choices: { mode: VoteMode; title: string; detail: string }[] = [
      {
         mode: 'turns',
         title: 'Por turnos',
         detail:
            limit === 1
               ? 'Pasen el celular. Cada persona vota por un sospechoso.'
               : `Pasen el celular. Cada persona elige hasta ${limit} sospechosos.`,
      },
      {
         mode: 'direct',
         title: 'Expulsión directa',
         detail:
            required === 1
               ? 'Decidan en grupo a quién expulsar.'
               : `Decidan en grupo a qué ${required} personas expulsar.`,
      },
   ];
   return (
      <Page>
         <View style={layout.row}>
            <IconAction
               icon={ArrowLeftIcon}
               label="Volver al debate"
               onPress={() => dispatch({ type: 'resume-debate', now: Date.now() })}
            />
         </View>
         <View style={styles.center}>
            <Text accessibilityRole="header" face="sans800" style={styles.voteTitle}>
               ¿Cómo van a votar?
            </Text>
            {choices.map(({ mode, title, detail }) => (
               <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityLabel={title}
                  accessibilityHint={detail}
                  onPress={() => dispatch({ type: 'set-vote-mode', mode, now: Date.now() })}
                  style={({ pressed }) => [layout.row, styles.mode, pressed && layout.pressed]}
               >
                  <View style={[layout.fill, styles.description]}>
                     <Text face="sans700" style={styles.modeLabel}>
                        {title}
                     </Text>
                     <Text style={layout.muted}>{detail}</Text>
                  </View>
                  <ArrowRightIcon size={size.icon} color={color.accent} />
               </Pressable>
            ))}
         </View>
      </Page>
   );
}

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
   const [pending, setPending] = useState<Vote | null>(null);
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
    * Protects submitted votes and the current choice when returning to debate.
    * @returns True to consume the Android back action.
    */
   const returnToDebate = useCallback(() => {
      if (phase.ballots?.length || phase.selected.length) setPending(phase);
      else dispatch({ type: 'resume-debate', now: Date.now() });
      return true;
   }, [dispatch, phase, setPending]);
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
   const confirmation =
      pending === phase ? (
         <ConfirmationSheet
            title="¿Volver al debate?"
            description={
               ballots?.length
                  ? 'Se perderán los votos de esta votación.'
                  : 'Se borrará la selección actual.'
            }
            confirmLabel="Descartar votos"
            onClose={() => setPending(null)}
            onConfirm={() => dispatch({ type: 'resume-debate', now: Date.now() })}
         />
      ) : null;
   if (phase.step === 'choose')
      return (
         <VoteModeSelector
            dispatch={dispatch}
            required={required}
            limit={Math.min(match.round.votesPerPlayer, players.length - 1)}
         />
      );
   if (phase.step === 'pass' && voter && ballots) {
      return (
         <Page
            key={'pass-' + voter.id}
            maxWidth={rotated ? size.content : size.sheet}
            footer={
               <Action
                  label="Ya tengo el celular"
                  variant="primary"
                  icon={ArrowRightIcon}
                  trailing
                  onPress={() => dispatch({ type: 'accept-turn', id: voter.id, now: Date.now() })}
               />
            }
         >
            <View style={layout.spread}>
               <Text face="sans600" style={layout.muted}>
                  Turno {ballots.length + 1} de {players.length}
               </Text>
               <RoundOptions dispatch={dispatch} onReturn={returnToDebate} />
            </View>
            <View style={[styles.center, rotated && layout.row]}>
               <GameIllustration
                  source={handoff}
                  style={rotated ? styles.landscapeArt : styles.art}
               />
               <View style={[styles.handoff, rotated && layout.fill]}>
                  <Text face="sans600" style={styles.instruction}>
                     Pasa el celular a
                  </Text>
                  <Entrance variant="pop">
                     <Text
                        accessibilityRole="header"
                        accessibilityLiveRegion="polite"
                        face="sans800"
                        style={styles.voter}
                     >
                        {voter.name}
                     </Text>
                  </Entrance>
                  <Text style={[layout.muted, styles.hint]}>
                     {match.round.voteSeconds
                        ? 'El tiempo empieza cuando confirmes.'
                        : 'Confirma cuando estés listo para votar.'}
                  </Text>
               </View>
            </View>
            {confirmation}
         </Page>
      );
   }
   const prompt = (
      <View style={[layout.spread, wideLandscape && layout.fill]}>
         <Text face="sans600" style={layout.fill}>
            {ballots
               ? voter
                  ? limit === 1
                     ? 'Elige a una persona'
                     : `Elige hasta ${limit} personas`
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
         key={ballots?.length ?? 0}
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
                       : 'Votación'}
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
         {confirmation}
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
   const { selected } = phase;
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
               <PlayerChoice
                  players={players}
                  selected={selected}
                  onSelect={(id) => dispatch({ type: 'select-player', id })}
               />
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
   center: { flexGrow: 1, justifyContent: 'center', gap: space.md, paddingBottom: space.xl },
   mode: {
      backgroundColor: color.glass,
      borderColor: color.border,
      borderWidth: 1,
      borderRadius: radius.control,
      padding: space.lg,
   },
   modeLabel: { fontSize: typeSize.section },
   description: { gap: space.xs },
   handoff: { alignItems: 'center', gap: space.sm },
   voter: { fontSize: typeSize.display, color: color.accent, textAlign: 'center' },
   instruction: { fontSize: typeSize.section, textAlign: 'center' },
   hint: { textAlign: 'center' },
   art: { width: '100%', height: size.swatch * 4 },
   landscapeArt: { width: '42%', height: size.swatch * 3 },
   voteHeader: { paddingTop: space.md },
   compactHeader: { paddingTop: space.xs },
   compactTitle: { fontSize: typeSize.section },
   voteTitle: { fontSize: typeSize.title },
});
