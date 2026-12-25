import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { COUNTDOWN_SECONDS, POINTS } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Match, Player } from '../game/types';
import { revealedPlayers } from '../game/voting';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import {
   Action,
   ConfirmationSheet,
   Eyebrow,
   IconAction,
   layout,
   Page,
   ToggleRow,
} from '../ui/components';
import { ScreenSurface } from '../ui/GameBackdrop';
import { GamePiece } from '../ui/GamePiece';
import { ArrowLeftIcon, BulbIcon, CheckIcon, CloseIcon } from '../ui/icons/UiIcons';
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
 * Displays the available players in a two-column selector.
 * @param props The candidates and selection state.
 * @param props.players The players available for selection.
 * @param props.selected A selected player ID, or an array for multiple selection.
 * @param props.onSelect Receives the selected candidate's ID.
 * @param props.tall Whether to use taller voting cards.
 * @param props.square Whether to use square voting cards.
 * @param props.expelled The previously expelled players, shown as unavailable.
 * @returns The native player selection group.
 */
export function PlayerChoice({
   players,
   selected,
   onSelect,
   tall,
   square,
   expelled,
}: {
   players: Player[];
   selected: string | readonly string[] | null;
   onSelect: (id: string) => void;
   tall?: boolean;
   square?: boolean;
   expelled?: readonly string[];
}): ReactElement {
   const cards = tall || square;
   const { rotated } = usePresentation();
   return (
      <View
         style={[styles.grid, cards && styles.cardGrid]}
         accessibilityRole={
            typeof selected === 'object' && selected !== null ? 'group' : 'radiogroup'
         }
      >
         {players.map(({ id, name }) => {
            const multiple = typeof selected === 'object' && selected !== null;
            const checked = multiple ? selected.includes(id) : id === selected;
            const disabled = expelled?.includes(id) ?? false;
            return (
               <Pressable
                  key={id}
                  accessibilityRole={multiple ? 'checkbox' : 'radio'}
                  accessibilityLabel={disabled ? name + ', expulsado' : name}
                  accessibilityState={{ checked, disabled }}
                  disabled={disabled}
                  aria-checked={checked}
                  onPress={() => onSelect(id)}
                  style={({ pressed }) => [
                     styles.choice,
                     cards && styles.card,
                     tall && !rotated && styles.tall,
                     square && !rotated && styles.square,
                     cards && rotated && styles.horizontalCard,
                     checked && styles.checked,
                     disabled && styles.unavailable,
                     pressed && !disabled && layout.pressed,
                  ]}
               >
                  {cards ? (
                     <Entrance
                        key={String(checked)}
                        variant="pop"
                        style={[styles.avatar, checked && styles.avatarChecked]}
                     >
                        {checked ? (
                           <CheckIcon color={color.background} size={size.iconLarge} />
                        ) : (
                           <GamePiece name="player" side={size.button} />
                        )}
                     </Entrance>
                  ) : null}
                  <Text
                     face={cards ? 'sans700' : 'sans600'}
                     numberOfLines={cards ? 2 : 1}
                     style={cards && styles.name}
                  >
                     {name}
                  </Text>
                  {tall && disabled ? <Eyebrow>Expulsado</Eyebrow> : null}
               </Pressable>
            );
         })}
      </View>
   );
}

/**
 * Confirms who said the word without exposing any private roles.
 * @param props The report and active roster.
 * @param props.players The participants still playing.
 * @param props.canGuess Whether the rules allow announced guesses.
 * @param props.dispatch Receives the confirmed speaker or a request to resume.
 * @returns The private speaker selection and confirmation.
 */
export function WordScreen({
   players,
   canGuess,
   dispatch,
}: {
   players: Player[];
   canGuess: boolean;
   dispatch: (action: GameAction) => void;
}): ReactElement {
   const { rotated } = usePresentation();
   const [selected, setSelected] = useState<string | null>(null);
   const [announced, setAnnounced] = useState(false);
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
                  if (speaker) dispatch({ type: 'confirm-word', id: speaker.id, announced });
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
               onChange={setAnnounced}
            />
         ) : null}
         <Text style={layout.muted}>
            {announced
               ? `Si un impostor lo anunció antes de decirla, gana ${POINTS.impostorGuess} puntos. Si la dijo un civil, cada impostor gana ${POINTS.impostorEscape} puntos.`
               : `Si la dijo un impostor, cada civil gana ${POINTS.civilWin} punto. Si la dijo un civil, cada impostor gana ${POINTS.impostorEscape} puntos.`}
         </Text>
         <PlayerChoice players={players} selected={selected} onSelect={setSelected} />
      </Page>
   );
}

/**
 * Delays a result reveal with a three-second countdown.
 * @param props The result content and optional suspense text.
 * @param props.children The result shown when the countdown ends.
 * @param props.label The optional result context.
 * @param props.name The optional suspense heading.
 * @returns The countdown or the result over the shared background.
 */
export function ResultCountdown({
   children,
   label = 'Resultado de la ronda',
   name = 'Revelando…',
}: {
   children: ReactNode;
   label?: string;
   name?: string;
}): ReactElement {
   const [until] = useState(() => Date.now() + COUNTDOWN_SECONDS * 1000);
   const seconds = useCountdown(until);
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
   impostor: { color: color.danger },
   civil: { color: color.success },
   wordHeader: { paddingTop: space.inset },
   wordTitle: { flex: 1, fontSize: typeSize.section },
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
   grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
   choice: {
      flexGrow: 1,
      flexBasis: '46%',
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.card,
   },
   cardGrid: { columnGap: 0, rowGap: space.md, justifyContent: 'space-between' },
   card: {
      flexGrow: 0,
      flexBasis: 'auto',
      width: '47.8%',
      alignItems: 'center',
      paddingHorizontal: space.sm,
      gap: space.sm,
   },
   square: { aspectRatio: 1 },
   tall: { minHeight: 112, paddingVertical: space.sm },
   horizontalCard: {
      width: '23.5%',
      minHeight: 96,
      aspectRatio: undefined,
      paddingVertical: space.sm,
   },
   avatar: {
      width: size.button,
      height: size.button,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
   },
   avatarChecked: { backgroundColor: color.accent },
   unavailable: { opacity: 0.45 },
   checked: { borderColor: color.accent, backgroundColor: color.accentSurface },
   name: { fontSize: 19, textAlign: 'center' },
});
