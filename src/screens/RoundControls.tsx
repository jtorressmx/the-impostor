import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import impostorWin from '../assets/impostores_ganan.png';
import { COUNTDOWN_SECONDS } from '../game/rules';
import type { GameAction } from '../game/state';
import type { Player } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import {
   Action,
   ConfirmationSheet,
   Eyebrow,
   IconAction,
   layout,
   Page,
   Panel,
} from '../ui/components';
import { GameIllustration } from '../ui/GameIllustration';
import { GamePiece } from '../ui/GamePiece';
import { ArrowLeftIcon, CheckIcon, CloseIcon } from '../ui/icons/UiIcons';
import { PresentationControls, usePresentation } from '../ui/Presentation';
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
 * @returns The guess confirmation screen over the shared game background.
 */
export function GuessScreen({
   players,
   impostorIds,
   description = 'La ronda termina ahora y ganan los impostores.',
   onConfirm,
   onClose,
}: GuessProps): ReactElement {
   const { rotated } = usePresentation();
   const [selected, setSelected] = useState<string | null>(null);
   const single = impostorIds.length === 1;
   const guesser = single ? impostorIds[0] : selected;
   const valid = guesser !== null && impostorIds.includes(guesser);
   const chosen = players.find(({ id }) => id === selected);
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
         footer={
            <View style={[layout.stack, rotated && styles.guessFooter]}>
               <Action
                  label="Confirmar acierto"
                  style={rotated && layout.fill}
                  variant="primary"
                  disabled={!valid}
                  onPress={() => {
                     if (valid && guesser) onConfirm(guesser);
                  }}
               />
               <Action
                  label="Volver a la discusión"
                  variant="quiet"
                  style={rotated && layout.fill}
                  onPress={onClose}
               />
            </View>
         }
      >
         <View style={[styles.guessHeader, rotated && styles.horizontalGuessHeader]}>
            <IconAction icon={ArrowLeftIcon} label="Volver al debate" onPress={onClose} />
            <PresentationControls />
         </View>
         <View style={[styles.guessBody, rotated && styles.horizontalGuessBody]}>
            <View style={[styles.guessIntro, rotated && styles.guessColumn]}>
               <GameIllustration
                  fadeBottom
                  source={impostorWin}
                  style={rotated ? styles.horizontalGuessArt : styles.guessArt}
               />
               <Text
                  accessibilityRole="header"
                  face="sans800"
                  style={[styles.guessTitle, rotated && styles.compactGuessTitle]}
               >
                  ¿Adivinaron la palabra?
               </Text>
            </View>
            <View style={[layout.stack, rotated && styles.guessColumn]}>
               <Panel>
                  <Eyebrow>Al confirmar</Eyebrow>
                  <Text style={layout.muted}>{description}</Text>
               </Panel>
               {!single ? (
                  <View style={layout.stack}>
                     <Text face="sans700" style={styles.guessQuestion}>
                        ¿Quién la adivinó?
                     </Text>
                     <PlayerChoice
                        players={players}
                        selected={selected}
                        onSelect={setSelected}
                        square
                     />
                  </View>
               ) : null}
               {chosen && !valid ? (
                  <Text accessibilityLiveRegion="polite" style={layout.error}>
                     {chosen.name} no es impostor. Solo un impostor puede adivinar la palabra.
                  </Text>
               ) : null}
            </View>
         </View>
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
   const { height, width } = useWindowDimensions();
   const countSize = Math.min(240, width * 0.6, Math.max(96, height * 0.3));
   return (
      <SafeAreaView style={styles.countdownSurface}>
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
      </SafeAreaView>
   );
}

const styles = StyleSheet.create({
   guessBody: { flexGrow: 1, justifyContent: 'center', gap: space.lg, paddingBottom: space.md },
   horizontalGuessBody: { flexDirection: 'row', alignItems: 'center' },
   guessIntro: { alignItems: 'center', gap: space.md },
   guessColumn: { flex: 1, minWidth: 0 },
   guessArt: { height: size.swatch * 3 },
   horizontalGuessArt: { height: size.swatch * 2 },
   guessFooter: { flexDirection: 'row' },
   horizontalGuessHeader: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
   },
   compactGuessTitle: { fontSize: typeSize.section },
   guessHeader: {
      height: size.primaryButton,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
   },
   guessTitle: { fontSize: typeSize.display, textAlign: 'center' },
   guessQuestion: { fontSize: typeSize.section },
   countdownSurface: { flex: 1, backgroundColor: color.shade },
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
