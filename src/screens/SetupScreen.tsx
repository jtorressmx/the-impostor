import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { author, version } from '../../package.json';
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
   POINTS,
   recommendedSeconds,
   setupProblem,
} from '../game/rules';
import { startRoundAction, type GameAction } from '../game/state';
import type { GameData } from '../game/types';
import { Stepper } from '../theme/components';
import { ThemeText as Text } from '../theme/fonts';
import { depth, size, typeSize } from '../theme/tokens';
import { Action, Field, IconAction, layout, Page, Sheet } from '../ui/components';
import { GameCover, GameIllustration } from '../ui/GameIllustration';
import { GamePiece, type PieceName } from '../ui/GamePiece';
import type { IconComponent } from '../ui/icons/base';
import {
   ArrowLeftIcon,
   ArrowRightIcon,
   BulbIcon,
   CheckIcon,
   ChevronDownIcon,
   EyeIcon,
   HelpIcon,
   MinusIcon,
   PencilIcon,
   PlusIcon,
   TrashIcon,
   UsersIcon,
} from '../ui/icons/UiIcons';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { PackageSelectionScreen } from './PackageScreens';

type Props = { data: GameData; dispatch: (action: GameAction) => void };
type SubpageProps = Props & { onBack: () => void };
type Step = 'setup' | 'rules' | 'players' | 'time' | 'vote-time' | 'rounds' | 'packages';
const appCredit = `Versión ${version} · Por ${author}`;
const roundOptions = Array.from({ length: MAX_ROUNDS + 1 }, (_, limit) => ({
   value: limit,
   label: limit === 0 ? 'Sin límite' : limit === 1 ? '1 ronda' : `${limit} rondas`,
}));
const instructions = [
   [
      'Reparte',
      'Elijan los paquetes de la ronda y pasen el celular. Cada jugador mira su carta en secreto: todos ven la misma palabra, menos el impostor.',
   ],
   [
      'Describe',
      'Por turnos, cada uno dice una palabra relacionada. Ni tan obvia que la regale, ni tan rara que levante sospechas.',
   ],
   [
      'Debate y expulsa',
      'Mientras corre el tiempo pueden expulsar a quien les parezca sospechoso y se revela su rol. Los civiles ganan al expulsar a todos los impostores. Los impostores ganan si superan a los civiles o solo quedan un impostor y un civil. Un empate de dos o más por bando permite seguir jugando.',
   ],
   [
      'Votación final',
      'Se abre al acabar el tiempo. Elijan juntos tantos sospechosos como impostores sigan ocultos. Si descubren a todos, ganan los civiles; si queda alguno, ganan los impostores. Con «Adivinar palabra» activado, un impostor también puede ganar si acierta la palabra durante el debate o en su última oportunidad tras ser expulsado.',
   ],
];

/**
 * Opens a setting and shows its current value.
 * @param props The row content and navigation action.
 * @param props.title The visible and accessible label.
 * @param props.value The current setting.
 * @param props.piece Optional menu illustration.
 * @param props.detail Optional context for the current value.
 * @param props.divided Whether to draw a line above the row.
 * @param props.onPress Opens the setting.
 * @returns The navigation row.
 */
function SetupLink({
   title,
   value,
   piece,
   detail,
   divided,
   onPress,
}: {
   title: string;
   value: string;
   piece?: PieceName;
   detail?: string;
   divided?: boolean;
   onPress: () => void;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="button"
         accessibilityLabel={title}
         accessibilityHint={detail ? `${value}, ${detail}` : value}
         onPress={onPress}
         style={({ pressed }) => [
            styles.settingRow,
            divided && styles.optionDivider,
            pressed && layout.pressed,
         ]}
      >
         {piece ? <GamePiece name={piece} /> : null}
         <Text
            face="sans700"
            style={styles.settingLabel}
            adjustsFontSizeToFit={!!piece}
            numberOfLines={piece ? 1 : undefined}
         >
            {title}
         </Text>
         <View style={styles.settingValue}>
            <Text face="sans600" style={styles.value}>
               {value}
            </Text>
            {detail ? <Text style={styles.valueDetail}>{detail}</Text> : null}
         </View>
         <View style={styles.chevron}>
            <ChevronDownIcon size={size.icon} color={color.muted} strokeWidth={2.5} />
         </View>
      </Pressable>
   );
}

/**
 * Renders a setting that can be turned on or off.
 * @param props The switch content and value.
 * @param props.icon The glyph for the setting.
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
         style={({ pressed }) => [styles.settingRow, pressed && layout.pressed]}
      >
         <Icon size={size.icon} color={color.muted} />
         <Text face="sans600" style={styles.settingLabel}>
            {title}
         </Text>
         <View style={[styles.track, checked && styles.trackActive]}>
            <View style={[styles.thumb, checked && styles.thumbActive]} />
         </View>
      </Pressable>
   );
}

/**
 * Shows an editable role count in the main menu.
 * @param props The participant control.
 * @param props.title The role label.
 * @param props.count The selected number of participants.
 * @param props.piece The role illustration.
 * @param props.onPress Opens the editor for this count.
 * @returns A button with its current value.
 */
function ParticipantButton({
   title,
   count,
   piece,
   onPress,
}: {
   title: string;
   count: number;
   piece: PieceName;
   onPress: () => void;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="button"
         accessibilityLabel={`Editar ${title.toLocaleLowerCase('es')}`}
         accessibilityValue={{ text: String(count) }}
         onPress={onPress}
         style={({ pressed }) => [styles.surface, styles.participant, pressed && layout.pressed]}
      >
         <View style={styles.participantHeading}>
            <GamePiece name={piece} />
            <Text
               face="sans700"
               numberOfLines={1}
               adjustsFontSizeToFit
               style={styles.participantLabel}
            >
               {title}
            </Text>
         </View>
         <View style={styles.counter}>
            <Entrance key={count} variant="pop">
               <Text face="sans800" maxFontSizeMultiplier={1} style={styles.playerNumber}>
                  {count}
               </Text>
            </Entrance>
            <View style={styles.editPlayers}>
               <PencilIcon size={size.iconSmall} color={color.dim} strokeWidth={2.3} />
            </View>
         </View>
      </Pressable>
   );
}

/**
 * Groups the optional rules and durations.
 * @param props The settings and navigation callbacks.
 * @param props.data The current game configuration.
 * @param props.dispatch Receives rule changes.
 * @param props.onNavigate Receives the destination setup step.
 * @returns The settings page.
 */
function RulesPage({
   data,
   dispatch,
   onNavigate,
}: Props & { onNavigate: (step: Step) => void }): ReactElement {
   const { setup } = data;
   const duration = debateTimeLabel(setup.seconds ?? recommendedSeconds(setup.players.length));
   const rounds = roundOptions[setup.roundLimit].label;
   return (
      <Page>
         <View style={styles.subheader}>
            <Action
               label="Volver"
               variant="quiet"
               icon={ArrowLeftIcon}
               onPress={() => onNavigate('setup')}
            />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.pageTitle}>
            Ajustes de partida
         </Text>
         <View style={[styles.surface, styles.settings]}>
            <SetupToggle
               icon={BulbIcon}
               title="Pista para el impostor"
               description="Recibe una palabra relacionada para disimular."
               checked={setup.impostorHint}
               onChange={(impostorHint) => dispatch({ type: 'setup', patch: { impostorHint } })}
            />
            <View style={styles.optionDivider} />
            <SetupToggle
               icon={EyeIcon}
               title="Adivinar palabra"
               description={`Quien acierte gana ${POINTS.impostorGuess} puntos y la ronda para los impostores.`}
               checked={setup.impostorGuess}
               onChange={(impostorGuess) => dispatch({ type: 'setup', patch: { impostorGuess } })}
            />
         </View>
         <View style={[styles.surface, styles.settings]}>
            <SetupLink
               title="Tiempo de debate"
               value={duration}
               detail={setup.seconds === null ? 'Recomendado' : undefined}
               onPress={() => onNavigate('time')}
            />
            <SetupLink
               title="Tiempo de votación"
               value={setup.voteSeconds > 0 ? `${setup.voteSeconds} s` : 'Desactivado'}
               divided
               onPress={() => onNavigate('vote-time')}
            />
            <SetupLink title="Rondas" value={rounds} divided onPress={() => onNavigate('rounds')} />
         </View>
      </Page>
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
   const [controlsHeight, setControlsHeight] = useState<number>(size.menuControls);
   const [step, setStep] = useState<Step>('setup');
   const [sheet, setSheet] = useState<'help' | 'impostors' | null>(null);
   const { height, width } = useWindowDimensions();
   const insets = useSafeAreaInsets();
   const { setup } = data;
   const players = data.setup.players;
   const limit = maxImpostors(players.length);
   const impostors = Math.min(setup.impostors, limit);
   const problem = setupProblem(data);
   const parent = step === 'time' || step === 'vote-time' || step === 'rounds' ? 'rules' : 'setup';
   useEffect(() => {
      if (step === 'setup') return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
         setStep(parent);
         return true;
      });
      return () => back.remove();
   }, [step, parent]);
   if (step === 'rules') return <RulesPage data={data} dispatch={dispatch} onNavigate={setStep} />;
   if (step === 'players')
      return (
         <PlayersPage data={data} dispatch={dispatch} save={save} onBack={() => setStep(parent)} />
      );
   if (step === 'packages')
      return (
         <PackageSelectionScreen data={data} dispatch={dispatch} onBack={() => setStep(parent)} />
      );
   if (step === 'time')
      return <DebateTimePage data={data} dispatch={dispatch} onBack={() => setStep(parent)} />;
   if (step === 'vote-time')
      return (
         <SetupOptionsPage
            title="Tiempo de votación"
            options={[
               { value: 0, label: 'Desactivado' },
               ...[30, 60, 90, 120].map((value) => ({ value, label: `${value} s` })),
            ]}
            value={setup.voteSeconds}
            inputLabel="Segundos de votación"
            onCustomSelect={(voteSeconds) => dispatch({ type: 'setup', patch: { voteSeconds } })}
            onSelect={(voteSeconds) => dispatch({ type: 'setup', patch: { voteSeconds } })}
            onBack={() => setStep(parent)}
         />
      );
   if (step === 'rounds')
      return (
         <SetupOptionsPage
            title="Rondas"
            options={[...roundOptions.slice(2, 7), roundOptions[0]]}
            value={setup.roundLimit}
            inputLabel="Número de rondas"
            max={MAX_ROUNDS}
            onCustomSelect={(roundLimit) => dispatch({ type: 'setup', patch: { roundLimit } })}
            onSelect={(roundLimit) => dispatch({ type: 'setup', patch: { roundLimit } })}
            onBack={() => setStep(parent)}
         />
      );
   const split = width >= size.splitMenu && height < size.compactHeight;
   const wide = width >= size.content && !split;
   const available = height - insets.top - insets.bottom - space.lg * 2;
   const coverWidth = split
      ? Math.min(width * 0.4, size.sheet)
      : Math.min(width, size.menu) - space.lg * 2;
   const artHeight = Math.min(
      coverWidth / size.coverRatio,
      Math.max(
         size.button * 3,
         available - (split ? 0 : controlsHeight + space.md) - (wide ? 0 : size.toolbar)
      )
   );
   return (
      <>
         <Page menu maxWidth={split ? size.content : size.menu}>
            <View
               style={[
                  styles.setupContent,
                  !wide && !split && styles.mobileContent,
                  split && styles.splitContent,
               ]}
            >
               <GameCover artHeight={artHeight} />
               <View
                  style={[styles.menuControls, split && styles.splitControls]}
                  onLayout={({ nativeEvent }) => setControlsHeight(nativeEvent.layout.height)}
               >
                  <Entrance order={2} style={styles.participants}>
                     <ParticipantButton
                        title="Jugadores"
                        piece="player"
                        count={players.length}
                        onPress={() => setStep('players')}
                     />
                     <ParticipantButton
                        title="Impostores"
                        piece="impostor"
                        count={impostors}
                        onPress={() => setSheet('impostors')}
                     />
                  </Entrance>
                  <Entrance order={3} style={[styles.surface, styles.settings]}>
                     <SetupLink
                        piece="deck"
                        title="Paquetes de palabras"
                        value={String(setup.packageIds.length)}
                        onPress={() => setStep('packages')}
                     />
                     <SetupLink
                        piece="settings"
                        title="Ajustes de partida"
                        value={roundOptions[setup.roundLimit].label}
                        divided
                        onPress={() => setStep('rules')}
                     />
                  </Entrance>
                  {problem ? (
                     <Text accessibilityLiveRegion="polite" style={[layout.error, styles.problem]}>
                        {problem}
                     </Text>
                  ) : null}
                  <Entrance order={4}>
                     <Action
                        label="Iniciar partida"
                        icon={ArrowRightIcon}
                        trailing
                        variant="play"
                        disabled={!!problem}
                        onPress={() => dispatch(startRoundAction())}
                     />
                  </Entrance>
               </View>
            </View>
         </Page>
         <View
            style={[
               styles.headerActions,
               wide && styles.wideHeader,
               {
                  top: insets.top + (wide ? space.xl : space.inset),
                  left: insets.left + (wide ? space.xl : space.md),
               },
            ]}
            pointerEvents="box-none"
         >
            <IconAction
               label="Cómo se juega"
               icon={HelpIcon}
               framed
               large={wide}
               ink={color.text}
               onPress={() => setSheet('help')}
            />
            <IconAction
               label="Clasificación"
               piece="trophy"
               framed
               large={wide}
               onPress={() => dispatch({ type: 'ranking', open: true })}
            />
         </View>
         {sheet === 'impostors' ? (
            <Sheet
               title={limit === 1 ? '1 impostor disponible' : 'Impostores'}
               onClose={() => setSheet(null)}
            >
               <View style={styles.roleSummary}>
                  <GamePiece name="impostor" side={size.primaryButton} />
                  {limit === 1 ? (
                     <Text face="sans600" style={layout.fill}>
                        {players.length === 4
                           ? 'Agrega 1 jugador más para elegir 2 impostores.'
                           : 'Agrega 2 jugadores más para elegir 2 impostores.'}
                     </Text>
                  ) : (
                     <Stepper
                        min={1}
                        max={limit}
                        value={impostors}
                        onChange={(value) =>
                           dispatch({ type: 'setup', patch: { impostors: value } })
                        }
                     />
                  )}
               </View>
               {limit > 1 ? (
                  <Text style={layout.muted}>
                     Con {players.length} jugadores puedes elegir hasta {limit} impostores.
                  </Text>
               ) : null}
               <Action
                  label={limit === 1 ? 'Agregar jugadores' : 'Editar jugadores'}
                  variant={limit === 1 ? 'primary' : 'secondary'}
                  icon={UsersIcon}
                  onPress={() => {
                     setSheet(null);
                     setStep('players');
                  }}
               />
               <Action
                  label={limit === 1 ? 'Mantener 1 impostor' : 'Listo'}
                  variant={limit === 1 ? 'quiet' : 'primary'}
                  onPress={() => setSheet(null)}
               />
            </Sheet>
         ) : null}
         {sheet === 'help' ? (
            <Sheet title="Cómo se juega" onClose={() => setSheet(null)}>
               <GameIllustration fadeBottom source={group} style={styles.helpArt} />
               {instructions.map(([title, body]) => (
                  <View key={title} style={styles.helpRow}>
                     <Text face="sans600">{title}</Text>
                     <Text style={layout.muted}>{body}</Text>
                  </View>
               ))}
               <Text style={styles.appCredit}>{appCredit}</Text>
            </Sheet>
         ) : null}
      </>
   );
}

/**
 * Keeps player names visible during roster edits.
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
    * Adds a player with a submitted name or a numbered fallback.
    * @param name The final field text from the keyboard or the visible draft.
    * @returns Nothing.
    */
   function addPlayer(name: string): void {
      if (players.length >= MAX_PLAYERS) return;
      dispatch({
         type: 'add-player',
         player: { id: newId(), name: name.trim() || availableName(players) },
      });
      setDraft('');
   }
   return (
      <Page
         followInputs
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
                  <GamePiece name="player" />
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
                  placeholder="Nombre"
               />
               <Action
                  label="Agregar"
                  icon={PlusIcon}
                  variant="light"
                  style={styles.add}
                  onPress={() => addPlayer(draft)}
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
   return seconds / 60 + ' min';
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
      <SetupOptionsPage
         title="Tiempo de debate"
         options={[
            {
               value: null,
               label:
                  'Recomendado · ' + debateTimeLabel(recommendedSeconds(data.setup.players.length)),
            },
            ...[2, 3, 5, 10, 15, 20].map((minutes) => ({
               value: minutes * 60,
               label: debateTimeLabel(minutes * 60),
            })),
         ]}
         value={data.setup.seconds}
         inputLabel="Minutos de debate"
         inputValue={data.setup.seconds === null ? '' : String(data.setup.seconds / 60)}
         onCustomSelect={(minutes) => dispatch({ type: 'setup', patch: { seconds: minutes * 60 } })}
         onSelect={(seconds) => dispatch({ type: 'setup', patch: { seconds } })}
         onBack={onBack}
      />
   );
}

/**
 * Presents a setup setting as a list of choices.
 * @param props The title, options and navigation controls.
 * @param props.title The heading and accessible group name.
 * @param props.options The selectable values and their visible labels.
 * @param props.value The saved selection.
 * @param props.onSelect Receives the chosen value before returning to setup.
 * @param props.onBack Returns to setup.
 * @param props.inputLabel The numeric input label and unit.
 * @param props.inputValue Optional initial numeric text.
 * @param props.max Optional upper limit for the numeric input.
 * @param props.onCustomSelect Saves the custom numeric value.
 * @returns The selection screen.
 */
function SetupOptionsPage<Value extends number | null>({
   title,
   options,
   value,
   onSelect,
   onBack,
   inputLabel,
   inputValue = value === null || value === 0 ? '' : String(value),
   max = Math.floor(Number.MAX_SAFE_INTEGER / 60000),
   onCustomSelect,
}: {
   title: string;
   options: readonly { value: Value; label: string }[];
   value: Value;
   onSelect: (value: Value) => void;
   onBack: () => void;
   inputLabel: string;
   inputValue?: string;
   max?: number;
   onCustomSelect: (value: number) => void;
}): ReactElement {
   const [draft, setDraft] = useState(value === 0 ? '' : inputValue);
   const number = Number(draft);
   const valid =
      /^\d+$/.test(draft) && Number.isSafeInteger(number) && number >= 1 && number <= max;
   /**
    * Applies the current custom amount when valid. Takes no input.
    * @returns Nothing.
    */
   function saveCustom(): void {
      if (!valid) return;
      onCustomSelect(number);
      onBack();
   }
   return (
      <Page
         footer={
            <Action label="Guardar" variant="primary" disabled={!valid} onPress={saveCustom} />
         }
      >
         <View style={styles.subheader}>
            <Action label="Volver" variant="quiet" icon={ArrowLeftIcon} onPress={onBack} />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.pageTitle}>
            {title}
         </Text>
         <Text face="sans600">Selección rápida</Text>
         <View
            accessibilityRole="radiogroup"
            accessibilityLabel={title}
            style={[styles.surface, styles.togglePanel]}
         >
            {options.map(({ value: option, label }, index) => {
               const checked = option === value;
               return (
                  <Pressable
                     key={option ?? 'recommended'}
                     accessibilityRole="radio"
                     accessibilityState={{ checked }}
                     aria-checked={checked}
                     onPress={() => {
                        onSelect(option);
                        onBack();
                     }}
                     style={({ pressed }) => [
                        styles.toggle,
                        index > 0 && styles.optionDivider,
                        pressed && layout.pressed,
                     ]}
                  >
                     <Text face="sans600" style={layout.fill}>
                        {label}
                     </Text>
                     {checked ? (
                        <CheckIcon size={20} color={color.accent} strokeWidth={2.5} />
                     ) : null}
                  </Pressable>
               );
            })}
         </View>
         <View style={layout.stack}>
            <Text face="sans600">{inputLabel}</Text>
            <View style={styles.numericControl}>
               <IconAction
                  label="Disminuir cantidad"
                  icon={MinusIcon}
                  framed
                  disabled={!valid || number <= 1}
                  onPress={() => setDraft(String(number - 1))}
               />
               <Field
                  label={inputLabel}
                  value={draft}
                  onChange={(next) => {
                     if (/^\d*$/.test(next)) setDraft(next);
                  }}
                  maxLength={16}
                  inputMode="numeric"
                  onSubmit={saveCustom}
                  placeholder="Cantidad"
                  style={styles.numericInput}
               />
               <IconAction
                  label="Aumentar cantidad"
                  icon={PlusIcon}
                  framed
                  disabled={valid && number >= max}
                  onPress={() => setDraft(String(valid ? number + 1 : 1))}
               />
            </View>
            <Text style={layout.muted}>
               {title === 'Tiempo de votación'
                  ? 'Sin una expulsión confirmada, vuelven a dar palabras al terminar el tiempo.'
                  : title === 'Rondas'
                    ? `Escribe entre 1 y ${max} rondas o elige «Sin límite» arriba.`
                    : 'Escribe la duración en minutos.'}
            </Text>
            {draft && !valid ? (
               <Text accessibilityRole="alert" style={layout.error}>
                  Introduce una cantidad entera válida.
               </Text>
            ) : null}
         </View>
      </Page>
   );
}

const styles = StyleSheet.create({
   appCredit: { color: color.muted, fontSize: typeSize.caption, textAlign: 'center' },
   numericControl: { flexDirection: 'row', alignItems: 'center', gap: 12 },
   numericInput: { flex: 1, minWidth: 0, minHeight: 64, fontSize: 26, textAlign: 'center' },
   setupContent: { flexGrow: 1, justifyContent: 'center', gap: space.md, paddingTop: space.lg },
   menuControls: { gap: space.md },
   splitContent: { flexDirection: 'row', alignItems: 'center' },
   splitControls: { flex: 1, maxWidth: size.sheet },
   mobileContent: { paddingTop: size.toolbar + space.lg },
   participants: { flexDirection: 'row', gap: space.inset },
   participant: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: space.sm,
      paddingHorizontal: space.xs,
      gap: space.xxs,
   },
   participantHeading: {
      flexDirection: 'row',
      gap: space.xs,
      alignItems: 'center',
      justifyContent: 'center',
   },
   participantLabel: { fontSize: typeSize.action, flexShrink: 1 },
   counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' },
   playerNumber: { fontSize: typeSize.display, lineHeight: size.button },
   editPlayers: {
      position: 'absolute',
      right: space.xxs,
      width: size.chip,
      height: size.chip,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.small,
      backgroundColor: color.raised,
   },
   settings: { overflow: 'hidden' },
   surface: {
      borderWidth: depth.outline,
      borderColor: color.outline,
      borderRadius: radius.control,
      backgroundColor: color.glass,
      boxShadow: depth.panel,
   },
   settingRow: {
      minHeight: size.menuRow,
      paddingHorizontal: space.inset,
      paddingVertical: space.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.sm,
   },
   settingLabel: { flex: 1, fontSize: typeSize.action },
   settingValue: { maxWidth: '42%', alignItems: 'flex-end' },
   value: { color: color.muted, fontSize: typeSize.body, textAlign: 'right' },
   valueDetail: { color: color.muted, fontSize: typeSize.caption, textAlign: 'right' },
   chevron: { transform: [{ rotate: '-90deg' }] },
   problem: {
      backgroundColor: color.surface,
      borderRadius: radius.small,
      padding: space.sm,
      textAlign: 'center',
   },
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
      fontSize: typeSize.section,
   },
   draft: { flex: 1, minWidth: 0, borderStyle: 'dashed', backgroundColor: 'transparent' },
   add: { minHeight: 48 },
   togglePanel: { borderRadius: 24, overflow: 'hidden' },
   toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
   track: {
      width: size.switchWidth,
      height: size.switchHeight,
      padding: (size.switchHeight - size.switchThumb) / 2,
      borderRadius: radius.pill,
      backgroundColor: color.outline,
   },
   thumbActive: { backgroundColor: color.onPrimaryAction },
   trackActive: { alignItems: 'flex-end', backgroundColor: color.accent },
   thumb: {
      width: size.switchThumb,
      height: size.switchThumb,
      borderRadius: radius.pill,
      backgroundColor: color.text,
   },
   headerActions: {
      position: 'absolute',
      flexDirection: 'row',
      gap: space.sm,
   },
   wideHeader: { right: space.xl, justifyContent: 'space-between' },
   helpArt: { height: 128 },
   helpRow: { gap: 4, paddingVertical: 6 },
   roleSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.md,
      paddingBottom: space.inset,
   },
   subheader: {
      minHeight: 54,
      alignItems: 'center',
      justifyContent: 'space-between',
      flexDirection: 'row',
   },
   pageTitle: { fontSize: typeSize.title, letterSpacing: -0.9 },
   optionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
});
