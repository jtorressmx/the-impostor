import { useEffect, useState, type ReactElement } from 'react';
import {
   ActivityIndicator,
   BackHandler,
   Platform,
   StatusBar,
   StyleSheet,
   View,
} from 'react-native';
import {
   initialWindowMetrics,
   SafeAreaProvider,
   SafeAreaView,
} from 'react-native-safe-area-context';

import type { GameAction } from './src/game/state';
import type { GameState } from './src/game/types';
import { useGame } from './src/game/useGame';
import { DebateScreen } from './src/screens/DebateScreen';
import { RankingScreen } from './src/screens/RankingScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { RevealScreen } from './src/screens/RevealScreen';
import { DebateCountdown, QuitConfirmation } from './src/screens/RoundControls';
import { SetupScreen } from './src/screens/SetupScreen';
import { VerdictScreen, VoteScreen } from './src/screens/VotingScreens';
import { ThemeFonts, ThemeText } from './src/theme/fonts';
import { GameBackdrop } from './src/ui/GameBackdrop';
import { color } from './src/ui/theme';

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
      return <RankingScreen data={data} dispatch={dispatch} />;
   }
   if (!match) return <SetupScreen data={data} dispatch={dispatch} save={save} />;

   const { phase, round } = match;
   switch (phase.kind) {
      case 'reveal':
         return <RevealScreen key={round.number} round={round} phase={phase} dispatch={dispatch} />;
      case 'ready': {
         const remaining = round.players.filter(({ id }) => !match.expelled.includes(id));
         const starter = remaining.find(({ id }) => id === round.starterId) ?? remaining[0];
         return <DebateCountdown name={starter.name} until={phase.until} dispatch={dispatch} />;
      }
      case 'debate':
         return <DebateScreen match={match} phase={phase} dispatch={dispatch} />;
      case 'vote':
         return <VoteScreen match={match} dispatch={dispatch} />;
      case 'verdict':
         return <VerdictScreen match={match} votedId={phase.votedId} dispatch={dispatch} />;
      case 'result':
         return (
            <ResultScreen
               data={data}
               match={match}
               end={phase.end}
               previousLeaders={phase.previousLeaders}
               dispatch={dispatch}
            />
         );
   }
}

/**
 * Starts the game without inputs and restores local settings and rankings.
 * @returns The Expo game root.
 */
export default function App(): ReactElement {
   const { state, dispatch, save, storageError } = useGame();
   const [quitOpen, setQuitOpen] = useState(false);
   const phase = state?.match?.phase.kind;
   const rankingOpen = state?.rankingOpen;

   useEffect(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
         if (rankingOpen) dispatch({ type: 'ranking', open: false });
         else if (phase === 'result') dispatch({ type: 'quit' });
         else if (phase) setQuitOpen(true);
         else return false;
         return true;
      });
      return () => subscription.remove();
   }, [dispatch, phase, rankingOpen]);

   return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
         <ThemeFonts>
            <SafeAreaView style={styles.surface} edges={phase === 'reveal' ? [] : undefined}>
               <StatusBar barStyle="light-content" />
               <GameBackdrop />
               {storageError ? (
                  <ThemeText accessibilityRole="alert" style={styles.notice}>
                     El guardado local no está disponible. Puedes seguir jugando.
                  </ThemeText>
               ) : null}
               {state ? (
                  <GameScreen state={state} dispatch={dispatch} save={save} />
               ) : (
                  <View style={styles.loading}>
                     <ActivityIndicator
                        accessibilityLabel="Cargando Impostor"
                        color={color.accent}
                     />
                  </View>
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
            </SafeAreaView>
         </ThemeFonts>
      </SafeAreaProvider>
   );
}

const styles = StyleSheet.create({
   surface: { flex: 1, backgroundColor: color.background },
   loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
   notice: { padding: 8, textAlign: 'center', backgroundColor: color.surface },
});
