import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import cover from '../assets/portada.png';
import group from '../assets/todos_felices.png';
import {
   availableName,
   MAX_NAME,
   MAX_PLAYERS,
   MAX_ROUNDS,
   maxImpostors,
   MIN_PLAYERS,
   nameKey,
   newId,
   recommendedSeconds,
   seriesComplete,
   setupProblem,
   TIME_OPTIONS,
} from '../game/rules';
import { startRoundAction, type GameAction } from '../game/state';
import type { GameData } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { Action, Field, IconAction, layout, Page, Sheet } from '../ui/components';
import { GameIllustration } from '../ui/GameIllustration';
import type { IconComponent } from '../ui/icons/base';
import {
   ArrowLeftIcon,
   ArrowRightIcon,
   CheckIcon,
   ClockIcon,
   BulbIcon,
   ReplayIcon,
   TrophyIcon,
   UsersIcon,
   HelpIcon,
   MinusIcon,
   PlusIcon,
   TrashIcon,
} from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';

type Props = { data: GameData; dispatch: (action: GameAction) => void };
type SubpageProps = Props & { onBack: () => void };
type Step = 'setup' | 'players' | 'time';
const instructions = [
   [
      'Reparte',
      'Pasad el móvil. Cada jugador mira su carta en secreto: todos ven la misma palabra, menos el impostor.',
   ],
   [
      'Describe',
      'Por turnos, cada uno dice una palabra relacionada. Ni tan obvia que la regale, ni tan rara que levante sospechas.',
   ],
   [
      'Debate y expulsa',
      'Mientras corre el tiempo podéis expulsar a quien os parezca sospechoso y se revela si era impostor. Si los impostores llegan a ser tantos como los civiles en juego, ganan ellos.',
   ],
   [
      'Votación final',
      'Se abre al acabar el tiempo. Si después queda algún impostor sin descubrir, ganan los impostores. Durante el debate, un impostor también puede ganar si adivina la palabra.',
   ],
];

/**
 * Renders a switch row with an explanation and the original symbol.
 * @param props The switch content and value.
 * @param props.icon The original glyph for the setting.
 * @param props.title The visible and accessible label.
 * @param props.description Explains what the setting changes.
 * @param props.checked Whether the setting is enabled.
 * @param props.onChange Receives the next value.
 * @returns The pressable switch row.
 */
function SetupToggle({
   icon: Icon,
   title,
   description,
   checked,
   onChange,
}: {
   icon: IconComponent;
   title: string;
   description: string;
   checked: boolean;
   onChange: (value: boolean) => void;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="switch"
         accessibilityLabel={title}
         accessibilityHint={description}
         accessibilityState={{ checked }}
         aria-checked={checked}
         onPress={() => onChange(!checked)}
         style={styles.toggle}
      >
         <View style={[styles.optionIcon, checked && styles.activeIcon]}>
            <Icon size={20} color={checked ? color.accent : color.muted} />
         </View>
         <View style={layout.fill}>
            <Text face="sans600">{title}</Text>
         </View>
         <View style={[styles.track, checked && styles.trackActive]}>
            <View style={styles.thumb} />
         </View>
      </Pressable>
   );
}

/**
 * Configures the game before dealing roles.
 * @param props The persistent settings and actions.
 * @param props.data The settings and standings.
 * @param props.dispatch Receives settings or round actions.
 * @param props.save Persists player settings immediately.
 * @returns The active setup screen.
 */
export function SetupScreen({
   data,
   dispatch,
   save,
}: Props & { save: () => Promise<boolean> }): ReactElement {
   const [step, setStep] = useState<Step>('setup');
   const [helpOpen, setHelpOpen] = useState(false);
   const { setup } = data;
   const players = data.setup.players;
   const limit = maxImpostors(players.length);
   const impostors = Math.min(setup.impostors, limit);
   const problem = setupProblem(data);
   const complete = seriesComplete(data);
   const duration =
      setup.seconds === null
         ? 'Recomendado · ' + debateTimeLabel(recommendedSeconds(players.length))
         : debateTimeLabel(setup.seconds);
   useEffect(() => {
      if (step === 'setup') return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
         setStep('setup');
         return true;
      });
      return () => back.remove();
   }, [step]);
   if (step === 'players')
      return (
         <PlayersPage data={data} dispatch={dispatch} save={save} onBack={() => setStep('setup')} />
      );
   if (step === 'time')
      return <DebateTimePage data={data} dispatch={dispatch} onBack={() => setStep('setup')} />;
   return (
      <Page
         footer={
            <>
               {problem ? (
                  <Text accessibilityLiveRegion="polite" style={[layout.error, styles.center]}>
                     {problem}
                  </Text>
               ) : null}
               <Action
                  label={complete ? 'Preparar nueva serie' : 'Iniciar juego'}
                  style={styles.start}
                  icon={ArrowRightIcon}
                  trailing
                  variant="primary"
                  disabled={!complete && !!problem}
                  onPress={() => dispatch(complete ? { type: 'new-series' } : startRoundAction())}
               />
            </>
         }
      >
         <View style={styles.header}>
            <GameIllustration source={cover} style={styles.coverArt} />
            <Svg pointerEvents="none" style={styles.coverFade} width="100%" height={95} aria-hidden>
               <Defs>
                  <LinearGradient id="setup-cover-fade" x2="0%" y2="100%">
                     <Stop offset="0%" stopColor={color.background} stopOpacity={0} />
                     <Stop offset="100%" stopColor={color.background} />
                  </LinearGradient>
               </Defs>
               <Rect width="100%" height="100%" fill="url(#setup-cover-fade)" />
            </Svg>
            <Text accessibilityRole="header" face="sans800" style={styles.brand}>
               <Text face="sans800" style={styles.brandAccent}>
                  IM
               </Text>
               POSTOR
            </Text>
            <View style={styles.headerActions}>
               <IconAction
                  label="Cómo se juega"
                  icon={HelpIcon}
                  framed
                  onPress={() => setHelpOpen(true)}
               />
               <IconAction
                  label="Clasificación"
                  icon={TrophyIcon}
                  ink={color.gold}
                  framed
                  onPress={() => dispatch({ type: 'ranking', open: true })}
               />
            </View>
         </View>
         <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jugadores"
            onPress={() => setStep('players')}
            style={[styles.surface, styles.option]}
         >
            <View style={styles.optionIcon}>
               <UsersIcon size={20} color={color.muted} />
            </View>
            <Text face="sans600" style={[layout.fill, styles.optionTitle]}>
               Jugadores
            </Text>
            <Text face="mono400" style={styles.caption}>
               {players.length}
            </Text>
            <ArrowRightIcon size={17} color={color.muted} />
         </Pressable>
         <View style={[styles.surface, styles.togglePanel]}>
            <View style={styles.toggle}>
               <Text
                  accessibilityRole="header"
                  aria-level={2}
                  face="sans700"
                  style={[layout.fill, styles.optionTitle]}
               >
                  Impostores
               </Text>
               <View style={styles.stepper}>
                  <IconAction
                     label="Quitar uno"
                     icon={MinusIcon}
                     framed
                     disabled={impostors <= 1}
                     onPress={() =>
                        dispatch({ type: 'setup', patch: { impostors: impostors - 1 } })
                     }
                  />
                  <Text
                     face="mono600"
                     accessibilityLabel={impostors === 1 ? '1 impostor' : impostors + ' impostores'}
                     style={styles.count}
                  >
                     {impostors}
                  </Text>
                  <IconAction
                     label="Añadir uno"
                     icon={PlusIcon}
                     framed
                     disabled={impostors >= limit}
                     onPress={() =>
                        dispatch({ type: 'setup', patch: { impostors: impostors + 1 } })
                     }
                  />
               </View>
            </View>
            <View style={styles.divider} />
            <SetupToggle
               icon={BulbIcon}
               title="Pista para el impostor"
               description="Recibe una palabra relacionada para disimular."
               checked={setup.impostorHint}
               onChange={(impostorHint) => dispatch({ type: 'setup', patch: { impostorHint } })}
            />
         </View>
         <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tiempo de debate"
            accessibilityHint={duration}
            onPress={() => setStep('time')}
            style={[styles.surface, styles.option]}
         >
            <View style={styles.optionIcon}>
               <ClockIcon size={20} color={color.muted} />
            </View>
            <Text face="sans600" style={[layout.fill, styles.optionTitle]}>
               Tiempo de debate
            </Text>
            <Text style={styles.change}>{duration}</Text>
            <ArrowRightIcon size={17} color={color.muted} />
         </Pressable>
         <View style={[styles.surface, styles.option]}>
            <View style={styles.optionIcon}>
               <ReplayIcon size={20} color={color.muted} />
            </View>
            <Text face="sans600" style={[layout.fill, styles.optionTitle]}>
               Rondas
            </Text>
            <View style={styles.stepper}>
               <IconAction
                  label="Quitar una ronda"
                  icon={MinusIcon}
                  framed
                  disabled={!setup.roundLimit}
                  onPress={() =>
                     dispatch({ type: 'setup', patch: { roundLimit: setup.roundLimit - 1 } })
                  }
               />
               <Text style={styles.change}>{setup.roundLimit || 'Sin límite'}</Text>
               <IconAction
                  label="Añadir una ronda"
                  icon={PlusIcon}
                  framed
                  disabled={setup.roundLimit >= MAX_ROUNDS}
                  onPress={() =>
                     dispatch({ type: 'setup', patch: { roundLimit: setup.roundLimit + 1 } })
                  }
               />
            </View>
         </View>
         {helpOpen ? (
            <Sheet title="Cómo se juega" bordered={false} onClose={() => setHelpOpen(false)}>
               <GameIllustration source={group} style={styles.helpArt} />
               {instructions.map(([title, body]) => (
                  <View key={title} style={styles.helpRow}>
                     <Text face="sans600">{title}</Text>
                     <Text style={layout.muted}>{body}</Text>
                  </View>
               ))}
            </Sheet>
         ) : null}
      </Page>
   );
}

/**
 * Manages the saved player roster.
 * @param props The saved setup and navigation controls.
 * @param props.data The saved settings.
 * @param props.dispatch Receives roster updates.
 * @param props.onBack Returns to setup.
 * @param props.save Returns whether persistence succeeded.
 * @returns The roster management screen.
 */
function PlayersPage({
   data,
   dispatch,
   onBack,
   save,
}: SubpageProps & { save: () => Promise<boolean> }): ReactElement {
   const [draft, setDraft] = useState('');
   const [saving, setSaving] = useState(false);
   const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
   const players = data.setup.players;
   const names = players.map(({ name }) => nameKey(name));
   const duplicates = new Set(names.filter((name, index) => name && names.indexOf(name) !== index));
   /**
    * Adds the draft name or a numbered fallback without inputs.
    * @returns Nothing.
    */
   function addPlayer(): void {
      if (players.length >= MAX_PLAYERS) return;
      dispatch({
         type: 'add-player',
         player: { id: newId(), name: draft.trim() || availableName(players) },
      });
      setDraft('');
   }
   return (
      <Page
         footer={
            <Action
               label={saving ? 'Guardando…' : 'Guardar'}
               variant="primary"
               disabled={saving}
               onPress={() => {
                  setSaving(true);
                  void save().then((saved) => {
                     if (saved) onBack();
                     else setSaving(false);
                  });
               }}
            />
         }
      >
         <View style={styles.subheader}>
            <Action label="Volver" variant="quiet" icon={ArrowLeftIcon} onPress={onBack} />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.pageTitle}>
            Jugadores
         </Text>
         <View style={layout.stack}>
            {players.map((player, index) => (
               <View
                  key={player.id}
                  style={[
                     styles.surface,
                     styles.player,
                     (!nameKey(player.name) || duplicates.has(nameKey(player.name))) &&
                        styles.invalid,
                  ]}
               >
                  <Field
                     label={`Nombre del jugador ${index + 1}`}
                     value={editing?.id === player.id ? editing.name : player.name}
                     placeholder={`Jugador ${index + 1}`}
                     maxLength={MAX_NAME}
                     style={styles.playerField}
                     onChange={(name) => {
                        setEditing({ id: player.id, name });
                        dispatch({ type: 'rename-player', id: player.id, name });
                     }}
                     onBlur={() => setEditing(null)}
                  />
                  <IconAction
                     label={`Eliminar a ${player.name || `jugador ${index + 1}`}`}
                     icon={TrashIcon}
                     disabled={players.length <= MIN_PLAYERS}
                     onPress={() => dispatch({ type: 'remove-player', id: player.id })}
                  />
               </View>
            ))}
         </View>
         {players.length < MAX_PLAYERS ? (
            <View style={layout.row}>
               <Field
                  label="Nombre del nuevo jugador"
                  value={draft}
                  onChange={setDraft}
                  onSubmit={addPlayer}
                  maxLength={MAX_NAME}
                  style={styles.draft}
                  placeholder="Nombre del nuevo jugador"
               />
               <Action
                  label="Añadir"
                  icon={PlusIcon}
                  variant="light"
                  style={styles.add}
                  onPress={addPlayer}
               />
            </View>
         ) : null}
      </Page>
   );
}

/**
 * Formats a valid debate duration.
 * @param seconds The selected duration in seconds.
 * @returns A concise label for the duration.
 */
function debateTimeLabel(seconds: number): string {
   return seconds ? seconds / 60 + ' min' : 'Sin límite';
}

/**
 * Presents the available debate durations in a dedicated screen.
 * @param props The settings and navigation controls.
 * @param props.data The saved game settings.
 * @param props.dispatch Receives the duration selected by the player.
 * @param props.onBack Returns to setup.
 * @returns The duration selector.
 */
function DebateTimePage({ data, dispatch, onBack }: SubpageProps): ReactElement {
   return (
      <Page>
         <View style={styles.subheader}>
            <Action label="Volver" variant="quiet" icon={ArrowLeftIcon} onPress={onBack} />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.pageTitle}>
            Tiempo de debate
         </Text>
         <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Tiempo de debate"
            style={[styles.surface, styles.togglePanel]}
         >
            {[null, ...TIME_OPTIONS].map((seconds, index) => {
               const checked = seconds === data.setup.seconds;
               return (
                  <Pressable
                     key={seconds ?? 'recommended'}
                     accessibilityRole="radio"
                     accessibilityState={{ checked }}
                     aria-checked={checked}
                     onPress={() => {
                        dispatch({ type: 'setup', patch: { seconds } });
                        onBack();
                     }}
                     style={[styles.toggle, index > 0 && styles.timeDivider]}
                  >
                     <Text face="sans600" style={layout.fill}>
                        {seconds === null
                           ? 'Recomendado · ' +
                             debateTimeLabel(recommendedSeconds(data.setup.players.length))
                           : debateTimeLabel(seconds)}
                     </Text>
                     {checked ? (
                        <CheckIcon size={20} color={color.accent} strokeWidth={2.5} />
                     ) : null}
                  </Pressable>
               );
            })}
         </View>
      </Page>
   );
}

const styles = StyleSheet.create({
   center: { textAlign: 'center' },
   surface: {
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.surface,
   },
   option: {
      padding: 12,
      minHeight: 71,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
   },
   optionIcon: {
      width: 40,
      height: 40,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.raised,
      alignItems: 'center',
      justifyContent: 'center',
   },
   activeIcon: { backgroundColor: color.accentSurface, borderColor: color.accentBadge },
   caption: { color: color.subtle, fontSize: 12 },
   change: { color: color.muted, fontSize: 13 },
   player: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.xs,
      paddingLeft: space.md,
      paddingRight: 6,
   },
   invalid: { borderColor: color.danger },
   playerField: {
      flex: 1,
      minWidth: 0,
      paddingHorizontal: 4,
      minHeight: 60,
      borderWidth: 0,
      backgroundColor: 'transparent',
      fontSize: 25,
   },
   draft: { flex: 1, minWidth: 0, borderStyle: 'dashed', backgroundColor: 'transparent' },
   add: { minHeight: 48 },
   togglePanel: { borderRadius: 24, overflow: 'hidden' },
   toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
   track: {
      width: 48,
      height: 28,
      padding: 2,
      borderRadius: radius.pill,
      backgroundColor: color.border,
   },
   trackActive: { alignItems: 'flex-end', backgroundColor: color.accent },
   thumb: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: color.text },
   divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
   header: { paddingTop: 52, alignItems: 'center' },
   headerActions: { position: 'absolute', top: space.xs, right: 0, flexDirection: 'row', gap: 4 },
   brand: {
      position: 'absolute',
      bottom: space.sm,
      fontSize: 44,
      letterSpacing: -1.7,
      textAlign: 'center',
      textShadowColor: color.background,
      textShadowRadius: 8,
   },
   coverArt: { height: 240 },
   coverFade: { position: 'absolute', bottom: 0 },
   brandAccent: { color: color.accent, fontSize: 44 },
   start: { borderRadius: radius.pill },
   helpArt: { height: 128 },
   helpRow: { gap: 4, paddingVertical: 6 },
   stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
   count: {
      color: color.accent,
      fontSize: 22,
      minWidth: 22,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
   },
   subheader: {
      minHeight: 54,
      alignItems: 'center',
      justifyContent: 'space-between',
      flexDirection: 'row',
   },
   pageTitle: { fontSize: 32, letterSpacing: -0.9 },
   optionTitle: { fontSize: 17 },
   timeDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
});
