import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { COUNTDOWN_SECONDS } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Player } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { Action, ConfirmationSheet, Eyebrow, layout, Sheet } from '../ui/components';
import { Starlight } from '../ui/GameBackdrop';
import { CloseIcon } from '../ui/icons/UiIcons';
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
 * Displays the available players in a two-column selector.
 * @param props The candidates and selection state.
 * @param props.players The players available for selection.
 * @param props.selected The selected player ID, if any.
 * @param props.onSelect Receives the selected candidate's ID.
 * @param props.tall Whether to use taller voting cards.
 * @param props.square Whether to use square voting cards.
 * @param props.expelled The previously expelled players, shown as unavailable.
 * @returns The native radio group.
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
   selected: string | null;
   onSelect: (id: string) => void;
   tall?: boolean;
   square?: boolean;
   expelled?: readonly string[];
}): ReactElement {
   const cards = tall || square;
   return (
      <View style={[styles.grid, cards && styles.cardGrid]} accessibilityRole="radiogroup">
         {players.map(({ id, name }) => {
            const checked = id === selected;
            const disabled = expelled?.includes(id) ?? false;
            const initial = Array.from(name.trim())[0]?.toLocaleUpperCase('es');
            return (
               <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityLabel={disabled ? name + ', expulsado' : name}
                  accessibilityState={{ checked, disabled }}
                  disabled={disabled}
                  aria-checked={checked}
                  onPress={() => onSelect(id)}
                  style={[
                     styles.choice,
                     cards && styles.card,
                     tall && styles.tall,
                     square && styles.square,
                     checked && styles.checked,
                     disabled && styles.unavailable,
                  ]}
               >
                  {cards ? (
                     <View aria-hidden style={[styles.avatar, checked && styles.avatarChecked]}>
                        <Text
                           face="sans800"
                           style={[styles.initial, checked && styles.initialChecked]}
                        >
                           {initial}
                        </Text>
                     </View>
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

type GuessProps = {
   players: Player[];
   impostorIds: string[];
   description?: string;
   onConfirm: (id: string) => void;
   onClose: () => void;
};

/**
 * Confirms that a remaining impostor guessed the secret word.
 * @param props The eligible players and confirmation actions.
 * @param props.players The players still in the round.
 * @param props.impostorIds The hidden impostors still in play.
 * @param props.description The outcome if the guess is confirmed.
 * @param props.onConfirm Receives the impostor who guessed correctly.
 * @param props.onClose Dismisses the confirmation.
 * @returns The guess confirmation sheet.
 */
export function GuessSheet({
   players,
   impostorIds,
   description = 'La ronda termina ahora y ganan los impostores.',
   onConfirm,
   onClose,
}: GuessProps): ReactElement {
   const [selected, setSelected] = useState<string | null>(null);
   const single = impostorIds.length === 1;
   const guesser = single ? impostorIds[0] : selected;
   const valid = guesser !== null && impostorIds.includes(guesser);
   const chosen = players.find(({ id }) => id === selected);
   return (
      <Sheet title="El impostor adivinó la palabra" onClose={onClose}>
         <Text style={layout.muted}>{description}</Text>
         {!single ? (
            <View style={layout.stack}>
               <Eyebrow>¿Quién la ha adivinado?</Eyebrow>
               <PlayerChoice players={players} selected={selected} onSelect={setSelected} />
            </View>
         ) : null}
         {chosen && !valid ? (
            <Text accessibilityLiveRegion="polite" style={layout.error}>
               {chosen.name} no es impostor. Solo un impostor puede adivinar la palabra.
            </Text>
         ) : null}
         <View style={layout.row}>
            <Action label="Cancelar" style={layout.fill} onPress={onClose} />
            <Action
               label="Confirmar"
               variant="primary"
               style={layout.fill}
               disabled={!valid}
               onPress={() => {
                  if (valid && guesser) onConfirm(guesser);
               }}
            />
         </View>
      </Sheet>
   );
}

/**
 * Delays the role reveal until the suspense countdown finishes.
 * @param props The expelled player and content to show afterward.
 * @param props.name The expelled player’s name.
 * @param props.children The result shown after three seconds.
 * @returns The countdown modal or the revealed result.
 */
export function ExpulsionCountdown({
   name,
   children,
}: {
   name: string;
   children: ReactNode;
}): ReactElement {
   const [until] = useState(() => Date.now() + COUNTDOWN_SECONDS * 1000);
   const seconds = useCountdown(until);
   if (seconds === 0) return <>{children}</>;
   return (
      <Modal animationType="fade" onRequestClose={() => {}}>
         <CountdownFace label="Revelando el rol de" name={name} seconds={seconds} />
      </Modal>
   );
}

/**
 * Tracks whole seconds until a countdown deadline.
 * @param until The end time in milliseconds.
 * @returns Seconds remaining, rounded up.
 */
function useCountdown(until: number): number {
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
 * @returns The preparation countdown.
 */
export function DebateCountdown({
   name,
   until,
   dispatch,
}: {
   name: string;
   until: number;
   dispatch: (action: GameAction) => void;
}): ReactElement {
   const seconds = useCountdown(until);
   useEffect(() => {
      if (seconds === 0) dispatch({ type: 'begin-debate', now: Date.now() });
   }, [dispatch, seconds]);
   return <CountdownFace label="Empieza" name={name} seconds={seconds} />;
}

/**
 * Shows the countdown and the player it concerns.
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
   const circumference = 2 * Math.PI * 49;
   return (
      <View style={styles.countdown} accessibilityViewIsModal>
         <Starlight />
         <Text style={styles.timerMuted}>{label}</Text>
         <Text accessibilityRole="header" face="sans800" style={styles.countName}>
            {name}
         </Text>
         <View style={styles.countRing}>
            <Svg
               width="100%"
               height="100%"
               viewBox="0 0 110 110"
               style={StyleSheet.absoluteFill}
               aria-hidden
            >
               <Circle
                  cx={55}
                  cy={55}
                  r={49}
                  fill={color.surface}
                  stroke={color.raised}
                  strokeWidth={5}
               />
               <Circle
                  cx={55}
                  cy={55}
                  r={49}
                  fill="none"
                  stroke={color.accent}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - seconds / COUNTDOWN_SECONDS)}
                  rotation={-90}
                  origin="55, 55"
               />
            </Svg>
            <Text
               accessibilityRole="timer"
               accessibilityLiveRegion="polite"
               face="mono700"
               style={styles.count}
            >
               {seconds}
            </Text>
         </View>
      </View>
   );
}

const styles = StyleSheet.create({
   countdown: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.sm,
      backgroundColor: color.background,
      padding: space.lg,
   },
   count: { fontSize: 58, color: color.text },
   countName: { fontSize: 38, color: color.text, textAlign: 'center' },
   timerMuted: { color: color.muted },
   countRing: {
      width: 128,
      height: 128,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: space.md,
   },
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
   avatar: {
      width: 44,
      height: 44,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.raised,
   },
   avatarChecked: { backgroundColor: color.accent },
   initial: { fontSize: 21 },
   initialChecked: { color: color.background },
   unavailable: { opacity: 0.45 },
   checked: { borderColor: color.accent, backgroundColor: color.accentSurface },
   name: { fontSize: 19, textAlign: 'center' },
});
