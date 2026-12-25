import { useAssets } from 'expo-asset';
import { hide, preventAutoHideAsync } from 'expo-splash-screen';
import { useEffect, useState, type ReactElement } from 'react';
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
   QuitConfirmation,
   ResultCountdown,
   WordScreen,
} from './src/screens/RoundControls';
import { SetupScreen } from './src/screens/SetupScreen';
import { AbsenceScreen, VoteScreen } from './src/screens/VotingScreens';
import { ThemeFonts, ThemeText, useThemeFontsPending } from './src/theme/fonts';
import { statusBarStyle } from './src/theme/tokens';
import { GameBackdrop } from './src/ui/GameBackdrop';
import { PresentationProvider, PresentationViewport, usePresentation } from './src/ui/Presentation';
import { color } from './src/ui/theme';
import { MotionPreference, useMotionPreference } from './src/ui/useReducedMotion';

const startupAssets = [cover, logo, city, portrait, pieces].filter(
   (source): source is number => typeof source === 'number'
);
const splashRetention = preventAutoHideAsync().then(Boolean, () => false);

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
               players={matchStatus(match).players}
               canGuess={match.round.impostorGuess}
               dispatch={dispatch}
            />
         );
      case 'vote':
         return <VoteScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'result': {
         const result = (
            <ResultScreen data={data} match={match} end={phase.end} dispatch={dispatch} />
         );
         return phase.end.reason === 'adivinada' ? (
            result
         ) : (
            <ResultCountdown key={round.number}>{result}</ResultCountdown>
         );
      }
   }
}

/**
 * Keeps the native splash visible until data, fonts, artwork and layout are ready. Takes no input.
 * @returns The game inside its safe area.
 */
function GameStartup(): ReactElement {
   const { state, dispatch, save, storageError } = useGame();
   const fontsPending = useThemeFontsPending();
   const [assets, assetError] = useAssets(startupAssets);
   const [layoutReady, setLayoutReady] = useState(false);
   const [useFallback, setUseFallback] = useState(false);
   const resourcesReady = !fontsPending && (assets !== undefined || assetError !== undefined);
   const startupReady = state !== null && (resourcesReady || useFallback);
   const [quitOpen, setQuitOpen] = useState(false);
   const activity = state?.match?.phase;
   const phase = activity?.kind;
   const debateVote = activity?.kind === 'vote' && !activity.final;
   const rankingOpen = state?.rankingOpen;
   const { rotated } = usePresentation();
   const landscapeAllowed =
      phase === 'vote' ||
      phase === 'word' ||
      phase === 'debate' ||
      phase === 'result' ||
      phase === 'ready' ||
      (activity?.kind === 'absence' && activity.resume.kind !== 'reveal');

   useEffect(() => {
      if (resourcesReady) return;
      const timeout = setTimeout(() => setUseFallback(true), 2500);
      return () => clearTimeout(timeout);
   }, [resourcesReady]);

   useEffect(() => {
      if (!layoutReady) return;
      let active = true;
      const frame = requestAnimationFrame(() => {
         void splashRetention.then((held) => {
            if (active && held) hide();
         });
      });
      return () => {
         active = false;
         cancelAnimationFrame(frame);
      };
   }, [layoutReady]);

   useEffect(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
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
   }, [debateVote, dispatch, phase, rankingOpen]);

   return (
      <PresentationViewport enabled={landscapeAllowed}>
         <View style={styles.surface} onLayout={() => setLayoutReady(true)}>
            <GameBackdrop />
            <StatusBar barStyle={statusBarStyle} hidden={rotated && landscapeAllowed} />
            <View style={styles.content}>
               {storageError || assetError ? (
                  <SafeAreaView edges={['top']} style={styles.noticeArea}>
                     {storageError ? (
                        <ThemeText accessibilityRole="alert" style={styles.notice}>
                           El guardado local no está disponible. Puedes seguir jugando.
                        </ThemeText>
                     ) : null}
                     {assetError ? (
                        <ThemeText accessibilityRole="alert" style={styles.notice}>
                           Algunas imágenes no están disponibles. Puedes seguir jugando.
                        </ThemeText>
                     ) : null}
                  </SafeAreaView>
               ) : null}
               {state && startupReady ? (
                  <RemoteViewProvider state={state}>
                     <GameScreen state={state} dispatch={dispatch} save={save} />
                  </RemoteViewProvider>
               ) : (
                  <LoadingScreen />
               )}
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
