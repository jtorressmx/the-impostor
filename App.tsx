import { useAssets } from 'expo-asset';
import { hide, preventAutoHideAsync, setOptions } from 'expo-splash-screen';
import {
   useCallback,
   useEffect,
   useRef,
   useState,
   type ComponentRef,
   type ReactElement,
} from 'react';
import { BackHandler, Platform, StatusBar, StyleSheet, View } from 'react-native';
import {
   initialWindowMetrics,
   SafeAreaProvider,
   SafeAreaView,
} from 'react-native-safe-area-context';

import city from './src/assets/ciudad.png';
import portrait from './src/assets/ciudad_vertical.png';
import logo from './src/assets/impostor.png';
import pieces from './src/assets/piezas.png';
import cover from './src/assets/portada.png';
import { getPackages } from './src/game/categories';
import { matchStatus } from './src/game/rules';
import type { GameAction } from './src/game/state';
import type { GameState } from './src/game/types';
import { useGame } from './src/game/useGame';
import { RemoteViewProvider } from './src/remote/RemoteView';
import { DebateScreen } from './src/screens/DebateScreen';
import { LoadingScreen } from './src/screens/LoadingScreen';
import { RoundPackagesScreen } from './src/screens/PackageScreens';
import { RankingScreen } from './src/screens/RankingScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { RevealScreen } from './src/screens/RevealScreen';
import {
   DebateCountdown,
   PausedRound,
   QuitConfirmation,
   ResultCountdown,
   WordScreen,
} from './src/screens/RoundControls';
import { SetupScreen } from './src/screens/SetupScreen';
import { AbsenceScreen, VoteScreen } from './src/screens/VotingScreens';
import { VotePodiumScreen } from './src/screens/VotePodiumScreen';
import { ThemeFonts, ThemeText, useThemeFontsPending } from './src/theme/fonts';
import { statusBarStyle } from './src/theme/tokens';
import { Action, Page } from './src/ui/components';
import { GameBackdrop } from './src/ui/GameBackdrop';
import { IntroLogoTarget } from './src/ui/GameIllustration';
import { PresentationProvider, PresentationViewport } from './src/ui/Presentation';
import { color } from './src/ui/theme';
import { MotionPreference, useMotionPreference } from './src/ui/useReducedMotion';

const startupAssets = [cover, logo, city, portrait, pieces].filter(
   (source): source is number => typeof source === 'number'
);
const splashRetention = preventAutoHideAsync().then(Boolean, () => false);
if (Platform.OS === 'android') setOptions({ duration: 0 });

type ScreenProps = {
   state: GameState;
   dispatch: (action: GameAction) => void;
   save: () => Promise<boolean>;
};

/**
 * Displays the screen for the current game phase.
 * @param props The loaded game and action dispatcher.
 * @param props.state The current session and active round.
 * @param props.dispatch Receives actions from the active screen.
 * @param props.save Flushes the current persistent state.
 * @returns The active screen.
 */
function GameScreen({ state, dispatch, save }: ScreenProps): ReactElement {
   const { data, match, rankingOpen } = state;
   if (rankingOpen) {
      return (
         <RankingScreen
            data={data}
            dispatch={dispatch}
            allowRotation={match?.phase.kind === 'result'}
         />
      );
   }
   if (!match) return <SetupScreen data={data} dispatch={dispatch} save={save} />;

   const { phase, round } = match;
   switch (phase.kind) {
      case 'packages':
         return (
            <RoundPackagesScreen
               round={round}
               packages={getPackages(data.customPackages)}
               dispatch={dispatch}
            />
         );
      case 'reveal':
         return (
            <RevealScreen
               key={round.number}
               round={{ ...round, players: matchStatus(match).players }}
               phase={phase}
               dispatch={dispatch}
            />
         );
      case 'absence':
         return <AbsenceScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'ready': {
         const remaining = matchStatus(match).players;
         const starter = remaining.find(({ id }) => id === round.starterId) ?? remaining[0];
         return (
            <DebateCountdown
               name={starter.name}
               until={phase.until}
               dispatch={dispatch}
               wordRound={phase.reason === 'vote-timeout'}
            />
         );
      }
      case 'debate':
         return <DebateScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'word':
         return (
            <WordScreen
               phase={phase}
               players={matchStatus(match).players}
               canGuess={match.round.impostorGuess}
               dispatch={dispatch}
            />
         );
      case 'vote':
         return <VoteScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'podium':
         return <VotePodiumScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'result': {
         const result = (
            <ResultScreen data={data} match={match} end={phase.end} dispatch={dispatch} />
         );
         return phase.end.reason === 'adivinada' ? (
            result
         ) : (
            <ResultCountdown key={round.number} until={phase.revealUntil}>
               {result}
            </ResultCountdown>
         );
      }
   }
}

/**
 * Coordinates the native splash, the intro and the restored game. Takes no input.
 * @returns The game inside its safe area.
 */
function GameStartup(): ReactElement {
   const { state, dispatch, save, storageError, resume, readError, retry, invalidRound } =
      useGame();
   const fontsPending = useThemeFontsPending();
   const [assets, assetError] = useAssets(startupAssets);
   const [layoutReady, setLayoutReady] = useState(false);
   const [logoReady, setLogoReady] = useState(false);
   const [splashHidden, setSplashHidden] = useState(false);
   const [introDone, setIntroDone] = useState(false);
   const target = useRef<ComponentRef<typeof View>>(null);
   const finishIntro = useCallback(() => setIntroDone(true), []);
   const [useFallback, setUseFallback] = useState(false);
   const resourcesReady = !fontsPending && (assets !== undefined || assetError !== undefined);
   const startupReady = state !== null && (resourcesReady || useFallback);
   const [quitOpen, setQuitOpen] = useState(false);
   const activity = state?.match?.phase;
   const phase = activity?.kind;
   const debateVote = activity?.kind === 'vote' && !activity.final;
   const rankingOpen = state?.rankingOpen;
   const suspended = state?.suspendedAt != null;
   const landscapeAllowed =
      phase === 'vote' ||
      phase === 'podium' ||
      phase === 'word' ||
      phase === 'debate' ||
      phase === 'result' ||
      phase === 'ready' ||
      (activity?.kind === 'absence' && activity.resume.kind !== 'reveal');

   useEffect(() => {
      if (resourcesReady && logoReady) return;
      const timeout = setTimeout(() => setUseFallback(true), 2500);
      return () => clearTimeout(timeout);
   }, [resourcesReady, logoReady]);

   useEffect(() => {
      if (!layoutReady || (!logoReady && !useFallback) || splashHidden) return;
      let active = true;
      const frame = requestAnimationFrame(() => {
         void splashRetention.then((held) => {
            if (!active) return;
            if (held) hide();
            setSplashHidden(true);
         });
      });
      return () => {
         active = false;
         cancelAnimationFrame(frame);
      };
   }, [layoutReady, logoReady, useFallback, splashHidden]);

   useEffect(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
         if (suspended) return false;
         if (phase === 'podium') return true;
         if (rankingOpen) dispatch({ type: 'ranking', open: false });
         else if (phase === 'absence') dispatch({ type: 'close-absence', now: Date.now() });
         else if (phase === 'word') dispatch({ type: 'resume-debate', now: Date.now() });
         else if (debateVote) return false;
         else if (phase === 'result') dispatch({ type: 'quit' });
         else if (phase) setQuitOpen(true);
         else return false;
         return true;
      });
      return () => subscription.remove();
   }, [debateVote, dispatch, phase, rankingOpen, suspended]);

   return (
      <PresentationViewport enabled={landscapeAllowed}>
         <View style={styles.surface} onLayout={() => setLayoutReady(true)}>
            <GameBackdrop />
            <StatusBar barStyle={statusBarStyle} hidden />
            <IntroLogoTarget.Provider value={introDone ? null : target}>
               <View
                  style={styles.content}
                  pointerEvents={introDone ? 'auto' : 'none'}
                  aria-hidden={!introDone}
               >
                  {storageError || assetError || invalidRound ? (
                     <SafeAreaView edges={['top']} style={styles.noticeArea}>
                        {storageError ? (
                           <ThemeText accessibilityRole="alert" style={styles.notice}>
                              No se pudo guardar el último cambio. Vuelve a intentarlo antes de
                              salir.
                           </ThemeText>
                        ) : null}
                        {storageError ? (
                           <Action label="Volver a guardar" onPress={() => void save()} />
                        ) : null}
                        {invalidRound ? (
                           <ThemeText accessibilityRole="alert" style={styles.notice}>
                              No se pudo recuperar la ronda. Se conservaron los ajustes y los puntos
                              disponibles.
                           </ThemeText>
                        ) : null}
                        {assetError ? (
                           <ThemeText accessibilityRole="alert" style={styles.notice}>
                              Algunas imágenes no están disponibles. Puedes seguir jugando.
                           </ThemeText>
                        ) : null}
                     </SafeAreaView>
                  ) : null}
                  {readError ? (
                     <Page>
                        <ThemeText accessibilityRole="alert" style={styles.notice}>
                           No se pudo leer la partida guardada. Tus datos siguen en el dispositivo.
                        </ThemeText>
                        <Action variant="primary" label="Reintentar" onPress={retry} />
                     </Page>
                  ) : state && startupReady ? (
                     <RemoteViewProvider state={state}>
                        {state.match && state.suspendedAt !== null ? (
                           <PausedRound
                              match={state.match}
                              at={state.suspendedAt}
                              resume={resume}
                              dispatch={dispatch}
                           />
                        ) : (
                           <GameScreen state={state} dispatch={dispatch} save={save} />
                        )}
                     </RemoteViewProvider>
                  ) : null}
                  {quitOpen ? (
                     <QuitConfirmation
                        bottom={phase === 'reveal'}
                        onClose={() => setQuitOpen(false)}
                        onConfirm={() => {
                           setQuitOpen(false);
                           dispatch({ type: 'quit' });
                        }}
                     />
                  ) : null}
               </View>
            </IntroLogoTarget.Provider>
            {!introDone && (
               <LoadingScreen
                  target={target}
                  ready={splashHidden && (startupReady || readError)}
                  onLoad={() => setLogoReady(true)}
                  onFinish={finishIntro}
               />
            )}
         </View>
      </PresentationViewport>
   );
}

/**
 * Starts the game with safe area and font providers.
 * @returns The Expo game root.
 */
export default function App(): ReactElement {
   const reduced = useMotionPreference();
   return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
         <ThemeFonts>
            <MotionPreference value={reduced}>
               <PresentationProvider>
                  <GameStartup />
               </PresentationProvider>
            </MotionPreference>
         </ThemeFonts>
      </SafeAreaProvider>
   );
}

const styles = StyleSheet.create({
   surface: { flex: 1, backgroundColor: color.background },
   content: { flex: 1, overflow: 'hidden' },
   noticeArea: { backgroundColor: color.surface },
   notice: { padding: 8, textAlign: 'center' },
});
