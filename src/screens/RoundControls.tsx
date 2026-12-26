import { memo, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { POINTS } from '../game/rules';
import { pauseLabel } from '../game/session';
import type { GameAction } from '../game/state';
import type { Match, Player, WordReport } from '../game/types';
import { revealedPlayers } from '../game/voting';
import { RemoteViewButton, useDisplayDetail } from '../remote/RemoteView';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import {
   Action,
   ConfirmationSheet,
   IconAction,
   layout,
   Page,
   Sheet,
   ToggleRow,
} from '../ui/components';
import { ScreenSurface } from '../ui/GameBackdrop';
import {
   ArrowLeftIcon,
   ArrowRightIcon,
   BulbIcon,
   CheckIcon,
   CloseIcon,
   SlidersIcon,
} from '../ui/icons/UiIcons';
import { usePresentation } from '../ui/Presentation';
import { Entrance, ScreenTransition } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';

/**
 * Prompts the player to confirm leaving the active round.
 * @param props The confirmation actions.
 * @param props.onClose Cancels leaving the round.
 * @param props.onConfirm Leaves the round.
 * @param props.bottom Whether the sheet always opens from the bottom.
 * @returns The shared departure confirmation.
 */
export function QuitConfirmation({
   onClose,
   onConfirm,
   bottom,
}: {
   onClose: () => void;
   onConfirm: () => void;
   bottom?: boolean;
}): ReactElement {
   return (
      <ConfirmationSheet
         title="¿Salir de la ronda?"
         description="Se perderá el progreso de esta ronda."
         confirmLabel="Salir de la ronda"
         bottom={bottom}
         onClose={onClose}
         onConfirm={onConfirm}
      />
   );
}

/**
 * Confirms departure in a sheet before leaving the round.
 * @param props The round controls.
 * @param props.dispatch Receives the quit action after confirmation.
 * @param props.bottom Whether to always open from the bottom.
 * @returns The quit button.
 */
export function QuitButton({
   dispatch,
   bottom = false,
}: {
   dispatch: (action: GameAction) => void;
   bottom?: boolean;
}): ReactElement {
   const [open, setOpen] = useState(false);
   return (
      <>
         <Action label="Salir" variant="quiet" icon={CloseIcon} onPress={() => setOpen(true)} />
         {open ? (
            <QuitConfirmation
               bottom={bottom}
               onClose={() => setOpen(false)}
               onConfirm={() => dispatch({ type: 'quit' })}
            />
         ) : null}
      </>
   );
}

/**
 * Holds the recovered round behind an explicit resume action.
 * @param props The frozen game and its controls.
 * @param props.match The saved round.
 * @param props.at The instant at which play stopped.
 * @param props.resume Restarts all clocks.
 * @param props.dispatch Receives a confirmed exit.
 * @returns A privacy-safe pause screen.
 */
export function PausedRound({
   match,
   at,
   resume,
   dispatch,
}: {
   match: Match;
   at: number;
   resume: () => void;
   dispatch: (action: GameAction) => void;
}): ReactElement {
   return (
      <Page
         footer={
            <Action
               label="Reanudar partida"
               icon={ArrowRightIcon}
               variant="primary"
               onPress={resume}
            />
         }
      >
         <View style={layout.spread}>
            <QuitButton dispatch={dispatch} />
            <RemoteViewButton />
         </View>
         <View style={styles.pause}>
            <Text style={styles.timerMuted}>Ronda {match.round.number}</Text>
            <Text accessibilityRole="header" face="sans800" style={styles.countName}>
               Partida en pausa
            </Text>
            <Text face="sans600" style={styles.pauseDetail}>
               {pauseLabel(match, at)}
            </Text>
         </View>
      </Page>
   );
}

/**
 * Pauses play to manage a player's absence.
 * @param props The host controls.
 * @param props.dispatch Receives the request to pause the active phase.
 * @returns The withdrawal entry point.
 */
export function AbsenceButton({
   dispatch,
}: {
   dispatch: (action: GameAction) => void;
}): ReactElement {
   return (
      <Action
         label="Retirar jugador"
         variant="quiet"
         style={styles.withdraw}
         onPress={() => dispatch({ type: 'open-absence', now: Date.now() })}
      />
   );
}

/**
 * Groups secondary actions without obscuring the current ballot or clock.
 * @param props The available round controls.
 * @param props.dispatch Receives the selected round action.
 * @param props.onReturn Returns to the debate from a cancellable ballot.
 * @returns The overflow button and its active sheet.
 */
export function RoundOptions({
   dispatch,
   onReturn,
}: {
   dispatch: (action: GameAction) => void;
   onReturn?: () => void;
}): ReactElement {
   const [sheet, setSheet] = useState<'options' | 'quit' | null>(null);
   return (
      <>
         <IconAction
            label="Opciones de la ronda"
            icon={SlidersIcon}
            onPress={() => setSheet('options')}
         />
         {sheet === 'options' ? (
            <Sheet title="Opciones de la ronda" onClose={() => setSheet(null)}>
               {onReturn ? (
                  <Action
                     label="Volver al debate"
                     icon={ArrowLeftIcon}
                     onPress={() => {
                        setSheet(null);
                        onReturn();
                     }}
                  />
               ) : null}
               <AbsenceButton dispatch={dispatch} />
               {!onReturn ? (
                  <Action
                     label="Salir de la ronda"
                     variant="quiet"
                     onPress={() => setSheet('quit')}
                  />
               ) : null}
            </Sheet>
         ) : sheet === 'quit' ? (
            <QuitConfirmation
               onClose={() => setSheet(null)}
               onConfirm={() => dispatch({ type: 'quit' })}
            />
         ) : null}
      </>
   );
}

/**
 * Lists the public roles of players who left the round.
 * @param props The roles to disclose.
 * @param props.match The round and public totals.
 * @param props.ids The publicly revealed participants.
 * @returns The player names and roles.
 */
export function RevealedRoles({ match, ids }: { match: Match; ids: string[] }): ReactElement {
   return (
      <View style={layout.stack}>
         {revealedPlayers(match, ids).map(({ id, name, impostor, votes }) => {
            return (
               <View key={id} style={layout.spread}>
                  <View style={layout.fill}>
                     <Text face="sans700">{name}</Text>
                     {votes ? <Text style={layout.muted}>{votes}</Text> : null}
                  </View>
                  <Text face="sans700" style={impostor ? styles.impostor : styles.civil}>
                     {impostor ? 'Impostor' : 'Civil'}
                  </Text>
               </View>
            );
         })}
      </View>
   );
}

/**
 * Displays a roster with radio buttons or checkboxes.
 * @param props The candidates and selection state.
 * @param props.players The players available for selection.
 * @param props.selected A selected player ID, or an array for multiple selection.
 * @param props.onSelect Receives the selected candidate's ID.
 * @param props.limit The maximum number of simultaneous selections.
 * @returns The native player selection group.
 */
export function PlayerChoice({
   players,
   selected,
   onSelect,
   limit,
}: {
   players: Player[];
   selected: string | readonly string[] | null;
   onSelect: (id: string) => void;
   limit?: number;
}): ReactElement {
   const { rotated, wideLandscape } = usePresentation();
   const multiple = typeof selected === 'object' && selected !== null;
   const largeGroup = players.length > 6;
   const columns = wideLandscape && largeGroup ? 4 : rotated || largeGroup ? 2 : 1;
   return (
      <View
         style={styles.grid}
         accessibilityRole={multiple ? undefined : 'radiogroup'}
         role={multiple && Platform.OS === 'web' ? 'group' : undefined}
      >
         {players.map(({ id, name }) => {
            const checked = multiple ? selected.includes(id) : id === selected;
            const disabled =
               multiple && !checked && limit !== undefined && selected.length >= limit;
            return (
               <Candidate
                  key={id}
                  id={id}
                  name={name}
                  checked={checked}
                  disabled={disabled}
                  multiple={multiple}
                  columns={columns}
                  onSelect={onSelect}
               />
            );
         })}
      </View>
   );
}

/**
 * Renders one candidate in a voting or player selection grid.
 * @param props The candidate and selection controls.
 * @param props.id The candidate's identifier.
 * @param props.name The displayed name.
 * @param props.checked Whether the candidate is selected.
 * @param props.disabled Whether the selection limit blocks this choice.
 * @param props.multiple Whether the group accepts more than one choice.
 * @param props.columns The number of cells per row.
 * @param props.onSelect Receives the candidate's ID when pressed.
 * @returns An accessible checkbox or radio button.
 */
const Candidate = memo(function Candidate({
   id,
   name,
   checked,
   disabled,
   multiple,
   columns,
   onSelect,
}: Player & {
   checked: boolean;
   disabled: boolean;
   multiple: boolean;
   columns: number;
   onSelect: (id: string) => void;
}): ReactElement {
   return (
      <View style={[styles.cell, columns > 1 && styles.column, columns === 4 && styles.wideColumn]}>
         <Pressable
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityLabel={name}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            aria-checked={checked}
            onPress={() => onSelect(id)}
            style={({ pressed }) => [
               styles.choice,
               columns > 1 && styles.compactChoice,
               checked && styles.checked,
               disabled && styles.unavailable,
               pressed && !disabled && layout.pressed,
            ]}
         >
            <View style={[styles.mark, !multiple && styles.radio, checked && styles.markChecked]}>
               {checked ? <CheckIcon color={color.onPrimaryAction} size={size.iconSmall} /> : null}
            </View>
            <Text face="sans600" numberOfLines={2} style={styles.name}>
               {name}
            </Text>
         </Pressable>
      </View>
   );
});

/**
 * Confirms who said the word without exposing any private roles.
 * @param props The report and active roster.
 * @param props.players The participants still playing.
 * @param props.canGuess Whether the rules allow announced guesses.
 * @param props.phase The saved speaker and announcement selection.
 * @param props.dispatch Receives the confirmed speaker or a request to resume.
 * @returns The private speaker selection and confirmation.
 */
export function WordScreen({
   players,
   canGuess,
   phase,
   dispatch,
}: {
   players: Player[];
   canGuess: boolean;
   phase: WordReport;
   dispatch: (action: GameAction) => void;
}): ReactElement {
   const { rotated } = usePresentation();
   const { selected, announced } = phase;
   const speaker = players.find(({ id }) => id === selected);
   return (
      <Page
         maxWidth={rotated ? size.content : size.sheet}
         footer={
            <Action
               label={speaker ? 'Confirmar y terminar' : 'Elige a un jugador'}
               variant="primary"
               disabled={!speaker}
               onPress={() => {
                  if (speaker)
                     dispatch({ type: 'confirm-word', id: speaker.id, announced, now: Date.now() });
               }}
            />
         }
      >
         <View style={[layout.row, styles.wordHeader]}>
            <IconAction
               label="Volver al debate"
               icon={ArrowLeftIcon}
               onPress={() => dispatch({ type: 'resume-debate', now: Date.now() })}
            />
            <Text accessibilityRole="header" face="sans800" style={styles.wordTitle}>
               ¿Quién dijo la palabra?
            </Text>
         </View>
         {canGuess ? (
            <ToggleRow
               title="Anunció que la adivinó"
               icon={BulbIcon}
               description="Solo cuenta si el impostor lo anunció antes de decir la palabra."
               checked={announced}
               onChange={(value) => dispatch({ type: 'announce-guess', announced: value })}
            />
         ) : null}
         <Text style={layout.muted}>
            {announced
               ? `Si un impostor lo anunció antes de decirla, gana ${POINTS.impostorGuess} puntos. Si la dijo un civil, cada impostor gana ${POINTS.impostorEscape} puntos.`
               : `Si la dijo un impostor, cada civil gana ${POINTS.civilWin} punto. Si la dijo un civil, cada impostor gana ${POINTS.impostorEscape} puntos.`}
         </Text>
         <PlayerChoice
            players={players}
            selected={selected}
            onSelect={(id) => dispatch({ type: 'select-player', id })}
         />
      </Page>
   );
}

/**
 * Delays a result reveal with a three-second countdown.
 * @param props The result content and optional suspense text.
 * @param props.children The result shown when the countdown ends.
 * @param props.until The saved reveal deadline.
 * @param props.label The optional result context.
 * @param props.name The optional suspense heading.
 * @returns The countdown or the result over the shared background.
 */
export function ResultCountdown({
   children,
   until,
   label = 'Resultado de la ronda',
   name = 'Revelando…',
}: {
   children: ReactNode;
   until: number;
   label?: string;
   name?: string;
}): ReactElement {
   const seconds = useCountdown(until);
   useDisplayDetail({ kind: 'countdown', value: seconds > 0 ? until : 0 });
   return seconds > 0 ? (
      <CountdownFace label={label} name={name} seconds={seconds} />
   ) : (
      <>{children}</>
   );
}

/**
 * Tracks whole seconds until a countdown deadline.
 * @param until The end time in milliseconds.
 * @returns Seconds remaining, rounded up.
 */
export function useCountdown(until: number): number {
   const [now, setNow] = useState(Date.now);
   const seconds = Math.max(0, Math.ceil((until - now) / 1000));
   useEffect(() => {
      if (seconds === 0) return;
      const timer = setTimeout(
         () => setNow(Date.now()),
         Math.max(0, until - (seconds - 1) * 1000 - Date.now())
      );
      return () => clearTimeout(timer);
   }, [now, seconds, until]);
   return seconds;
}

/**
 * Announces who starts the discussion and opens it when the countdown ends.
 * @param props The starting player, deadline and game dispatcher.
 * @param props.name The player who starts.
 * @param props.until The end time in milliseconds.
 * @param props.dispatch Receives the transition into the debate.
 * @param props.wordRound Whether voting ended without an expulsion.
 * @returns The preparation countdown.
 */
export function DebateCountdown({
   name,
   until,
   dispatch,
   wordRound = false,
}: {
   name: string;
   until: number;
   dispatch: (action: GameAction) => void;
   wordRound?: boolean;
}): ReactElement {
   const seconds = useCountdown(until);
   useEffect(() => {
      if (seconds === 0) dispatch({ type: 'begin-debate', now: Date.now() });
   }, [dispatch, seconds]);
   return (
      <CountdownFace
         label={wordRound ? 'Den una pista más por persona' : 'Empieza'}
         name={wordRound ? 'Otra ronda de palabras' : name}
         seconds={seconds}
      />
   );
}

/**
 * Shows the countdown and its player on the shared game surface.
 * @param props The visible countdown text and value.
 * @param props.label The action or context of the countdown.
 * @param props.name The player concerned.
 * @param props.seconds Whole seconds remaining.
 * @returns The countdown layout.
 */
function CountdownFace({
   label,
   name,
   seconds,
}: {
   label: string;
   name: string;
   seconds: number;
}): ReactElement {
   const { height, width } = useWindowDimensions();
   const countSize = Math.min(240, width * 0.6, Math.max(96, height * 0.3));
   return (
      <ScreenSurface>
         <ScreenTransition>
            <View style={styles.countdown}>
               <Text style={styles.timerMuted}>{label}</Text>
               <Text accessibilityRole="header" face="sans800" style={styles.countName}>
                  {name}
               </Text>
               <Entrance key={seconds} variant="pop">
                  <Text
                     accessibilityRole="timer"
                     accessibilityLiveRegion="polite"
                     face="sans800"
                     style={[styles.count, { fontSize: countSize, lineHeight: countSize * 1.1 }]}
                  >
                     {seconds}
                  </Text>
               </Entrance>
            </View>
         </ScreenTransition>
      </ScreenSurface>
   );
}

const styles = StyleSheet.create({
   withdraw: { flexShrink: 1, paddingHorizontal: space.xs },
   impostor: { color: color.danger },
   civil: { color: color.success },
   wordHeader: { paddingTop: space.inset },
   wordTitle: { flex: 1, fontSize: typeSize.section },
   pause: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.md,
      paddingVertical: space.xl,
   },
   pauseDetail: { color: color.accent, fontSize: typeSize.action, textAlign: 'center' },
   countdown: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.sm,
      padding: space.lg,
   },
   count: {
      color: color.accent,
      textAlign: 'center',
      marginTop: space.md,
      fontVariant: ['tabular-nums'],
   },
   countName: { fontSize: 38, color: color.text, textAlign: 'center' },
   timerMuted: { color: color.muted },
   grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -space.xxs,
      rowGap: space.sm,
   },
   cell: { width: '100%', paddingHorizontal: space.xxs },
   choice: {
      flexGrow: 1,
      backgroundColor: color.glass,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: color.border,
      minHeight: size.primaryButton,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
   },
   column: { width: '50%' },
   wideColumn: { width: '25%' },
   compactChoice: {
      minHeight: size.button,
      paddingHorizontal: space.inset,
      paddingVertical: space.xs,
   },
   mark: {
      width: size.icon,
      height: size.icon,
      borderWidth: 1,
      borderColor: color.subtle,
      borderRadius: space.xs,
      alignItems: 'center',
      justifyContent: 'center',
   },
   radio: { borderRadius: radius.pill },
   markChecked: { backgroundColor: color.accent, borderColor: color.accent },
   unavailable: { opacity: 0.45 },
   checked: { backgroundColor: color.accentSurface },
   name: { flex: 1, fontSize: typeSize.action },
});
