import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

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
import { ThemeText as Text } from '../theme/fonts';
import { typeSize } from '../theme/tokens';
import { Action, Field, IconAction, layout, Page, Sheet } from '../ui/components';
import { GameCover, GameIllustration } from '../ui/GameIllustration';
import type { IconComponent } from '../ui/icons/base';
import {
   ArrowLeftIcon,
   ArrowRightIcon,
   BulbIcon,
   CheckIcon,
   HelpIcon,
   MinusIcon,
   PencilIcon,
   PlusIcon,
   TrashIcon,
   TrophyIcon,
} from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { PackageSelectionScreen } from './PackageScreens';

type Props = { data: GameData; dispatch: (action: GameAction) => void };
type SubpageProps = Props & { onBack: () => void };
type Step = 'setup' | 'players' | 'time' | 'vote-time' | 'rounds' | 'packages';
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
 * @param props.detail Optional context for the current value.
 * @param props.divided Whether to draw a line above the row.
 * @param props.onPress Opens the setting.
 * @returns The navigation row.
 */
function SetupLink({
   title,
   value,
   detail,
   divided,
   onPress,
}: {
   title: string;
   value: string;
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
            pressed && styles.settingPressed,
         ]}
      >
         <Text face="sans600" style={styles.settingLabel}>
            {title}
         </Text>
         <View style={styles.settingValue}>
            <Text face="sans600" style={styles.value}>
               {value}
            </Text>
            {detail ? <Text style={styles.valueDetail}>{detail}</Text> : null}
         </View>
         <ArrowRightIcon size={20} color={color.muted} />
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
         style={({ pressed }) => [
            styles.settingRow,
            styles.optionDivider,
            pressed && styles.settingPressed,
         ]}
      >
         <Icon size={22} color={color.muted} />
         <Text face="sans600" style={styles.settingLabel}>
            {title}
         </Text>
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
   const { height } = useWindowDimensions();
   const { setup } = data;
   const players = data.setup.players;
   const limit = maxImpostors(players.length);
   const impostors = Math.min(setup.impostors, limit);
   const problem = setupProblem(data);
   const duration = debateTimeLabel(setup.seconds ?? recommendedSeconds(players.length));
   const rounds = roundOptions[setup.roundLimit].label;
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
   if (step === 'packages')
      return (
         <PackageSelectionScreen data={data} dispatch={dispatch} onBack={() => setStep('setup')} />
      );
   if (step === 'time')
      return <DebateTimePage data={data} dispatch={dispatch} onBack={() => setStep('setup')} />;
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
            onBack={() => setStep('setup')}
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
            onBack={() => setStep('setup')}
         />
      );
   return (
      <Page
         maxWidth={560}
         footer={
            <>
               {problem ? (
                  <Text accessibilityLiveRegion="polite" style={[layout.error, styles.center]}>
                     {problem}
                  </Text>
               ) : null}
               <Action
                  label="Iniciar partida"
                  style={styles.start}
                  icon={ArrowRightIcon}
                  trailing
                  variant="primary"
                  disabled={!!problem}
                  onPress={() => dispatch(startRoundAction())}
               />
            </>
         }
      >
         <View style={styles.headerActions}>
            <IconAction label="Cómo se juega" icon={HelpIcon} onPress={() => setHelpOpen(true)} />
            <IconAction
               label="Clasificación"
               icon={TrophyIcon}
               ink={color.gold}
               onPress={() => dispatch({ type: 'ranking', open: true })}
            />
         </View>
         <View style={styles.setupContent}>
            <View style={styles.header}>
               <GameCover artHeight={Math.min(240, Math.max(132, height * 0.26))} />
            </View>
            <View style={styles.participants}>
               <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Editar jugadores"
                  accessibilityHint={String(players.length) + ' jugadores'}
                  onPress={() => setStep('players')}
                  style={({ pressed }) => [styles.participant, pressed && styles.settingPressed]}
               >
                  <Text face="sans600" style={styles.participantLabel}>
                     Jugadores
                  </Text>
                  <Text face="sans800" style={styles.playerNumber}>
                     {players.length}
                  </Text>
                  <View style={styles.editPlayers}>
                     <PencilIcon size={20} color={color.muted} />
                  </View>
               </Pressable>
               <View style={styles.participantRule} />
               <View style={styles.participant}>
                  <Text face="sans600" style={styles.participantLabel}>
                     Impostores
                  </Text>
                  <Text
                     face="sans800"
                     accessibilityLabel={impostors === 1 ? '1 impostor' : impostors + ' impostores'}
                     style={[styles.playerNumber, styles.impostorNumber]}
                  >
                     {impostors}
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
                     <IconAction
                        label="Agregar uno"
                        icon={PlusIcon}
                        framed
                        disabled={impostors >= limit}
                        onPress={() =>
                           dispatch({ type: 'setup', patch: { impostors: impostors + 1 } })
                        }
                     />
                  </View>
               </View>
            </View>
            <Pressable
               accessibilityRole="button"
               accessibilityLabel="Paquetes de palabras"
               onPress={() => setStep('packages')}
               style={({ pressed }) => [
                  styles.surface,
                  styles.packageCard,
                  pressed && styles.settingPressed,
               ]}
            >
               <View style={[layout.fill, layout.stack]}>
                  <Text face="sans700" style={styles.packageTitle}>
                     Paquetes de palabras
                  </Text>
               </View>
               <ArrowRightIcon size={20} color={color.muted} />
            </Pressable>
            <View style={styles.settings}>
               <SetupToggle
                  icon={BulbIcon}
                  title="Pista para el impostor"
                  description="Recibe una palabra relacionada para disimular."
                  checked={setup.impostorHint}
                  onChange={(impostorHint) => dispatch({ type: 'setup', patch: { impostorHint } })}
               />
               <SetupToggle
                  icon={BulbIcon}
                  title="Adivinar palabra"
                  description={`Quien acierte gana ${POINTS.impostorGuess} puntos y la ronda para los impostores.`}
                  checked={setup.impostorGuess}
                  onChange={(impostorGuess) =>
                     dispatch({ type: 'setup', patch: { impostorGuess } })
                  }
               />
            </View>
            <View style={styles.settings}>
               <SetupLink
                  title="Tiempo de debate"
                  value={duration}
                  detail={setup.seconds === null ? 'Recomendado' : undefined}
                  onPress={() => setStep('time')}
               />
               <SetupLink
                  title="Tiempo de votación"
                  value={setup.voteSeconds > 0 ? `${setup.voteSeconds} s` : 'Desactivado'}
                  divided
                  onPress={() => setStep('vote-time')}
               />
               <SetupLink title="Rondas" value={rounds} divided onPress={() => setStep('rounds')} />
            </View>
         </View>
         {helpOpen ? (
            <Sheet title="Cómo se juega" onClose={() => setHelpOpen(false)}>
               <GameIllustration source={group} style={styles.helpArt} />
               {instructions.map(([title, body]) => (
                  <View key={title} style={styles.helpRow}>
                     <Text face="sans600">{title}</Text>
                     <Text style={layout.muted}>{body}</Text>
                  </View>
               ))}
               <Text style={styles.appCredit}>{appCredit}</Text>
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
                  label="Agregar"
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
            { value: 0, label: 'Sin límite' },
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
                     style={[styles.toggle, index > 0 && styles.optionDivider]}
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
                    : 'Escribe los minutos enteros o elige «Sin límite» arriba.'}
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
   packageCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
   packageTitle: { fontSize: 18 },
   numericControl: { flexDirection: 'row', alignItems: 'center', gap: 12 },
   numericInput: { flex: 1, minWidth: 0, minHeight: 64, fontSize: 26, textAlign: 'center' },
   center: { textAlign: 'center' },
   setupContent: { flexGrow: 1, justifyContent: 'center', gap: space.lg },
   participants: { flexDirection: 'row', alignItems: 'stretch' },
   participant: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12 },
   participantRule: { width: 1, backgroundColor: color.border, marginVertical: 12 },
   participantLabel: { color: color.text, fontSize: 19 },
   playerNumber: { fontSize: 80, lineHeight: 92, letterSpacing: -3 },
   impostorNumber: { color: color.accent },
   editPlayers: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
   settings: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
   surface: {
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.surface,
   },
   settingRow: {
      minHeight: 64,
      paddingHorizontal: 12,
      paddingVertical: 4,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
   },
   settingPressed: { backgroundColor: color.raised },
   settingLabel: { flex: 1, fontSize: 18 },
   settingValue: { maxWidth: '42%', alignItems: 'flex-end' },
   value: { color: color.text, fontSize: 17, textAlign: 'right' },
   valueDetail: { color: color.muted, fontSize: 13, textAlign: 'right' },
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
      width: 50,
      height: 30,
      padding: 2,
      borderRadius: radius.pill,
      backgroundColor: color.outline,
   },
   trackActive: { alignItems: 'flex-end', backgroundColor: color.accent },
   thumb: { width: 26, height: 26, borderRadius: radius.pill, backgroundColor: color.text },
   header: { alignItems: 'center' },
   headerActions: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 4, gap: 8 },
   start: { borderRadius: radius.pill, minHeight: 64 },
   helpArt: { height: 128 },
   helpRow: { gap: 4, paddingVertical: 6 },
   stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
   },
   subheader: {
      minHeight: 54,
      alignItems: 'center',
      justifyContent: 'space-between',
      flexDirection: 'row',
   },
   pageTitle: { fontSize: 32, letterSpacing: -0.9 },
   optionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
});
