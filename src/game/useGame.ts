import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { activeDeadline, restoreSession, resumeGame, serializeGame, suspendGame } from './session';
import { initialState, reduceGame, type GameAction } from './state';
import { restoreGameData } from './storage';
import type { GameState } from './types';

const storageKey = 'impostor:game:v1';
const clockKey = 'impostor:clock:v1';
const legacyKeys = ['impostor:setup', 'impostor:ranking', 'impostor:tables'];

/**
 * Restores the current game and any matching timer checkpoint.
 * @returns The last saved game or a new lobby migrated from older settings.
 */
async function readSavedGame() {
   const [[, snapshot], [, clock]] = await AsyncStorage.multiGet([storageKey, clockKey]);
   if (snapshot !== null) return restoreSession(snapshot, clock);
   const legacy = await AsyncStorage.multiGet(legacyKeys);
   const data = restoreGameData(
      null,
      legacy.map(([, value]) => value)
   );
   return { state: initialState(data), invalidRound: false };
}

/**
 * Persists gameplay and freezes all clocks when the host leaves the app.
 * @returns Game controls, recovery actions and storage status.
 */
export function useGame() {
   const [state, setState] = useState<GameState | null>(null);
   const [storageError, setStorageError] = useState(false);
   const [invalidRound, setInvalidRound] = useState(false);
   const [readError, setReadError] = useState(false);
   const [attempt, setAttempt] = useState(0);
   const current = useRef<GameState | null>(null);
   const savedAt = useRef(0);
   const pending = useRef(Promise.resolve(true));

   useEffect(() => {
      let mounted = true;
      /**
       * Applies the recovered session once local storage is available.
       * @param saved Validated session and recovery status.
       * @returns Nothing.
       */
      function load(saved: Awaited<ReturnType<typeof readSavedGame>>): void {
         if (!mounted) return;
         current.current = saved.state;
         setInvalidRound(saved.invalidRound);
         setState(current.current);
      }
      void readSavedGame().then(load, () => {
         if (!mounted) return;
         setReadError(true);
      });
      return () => {
         mounted = false;
      };
   }, [attempt]);

   /**
    * Saves the latest persistent data immediately on web and in order on native.
    * @param clearLegacy Whether to remove the old local keys after resetting all data.
    * @returns Whether the save succeeded.
    */
   const save = useCallback((clearLegacy = false): Promise<boolean> => {
      if (!current.current) return Promise.resolve(false);
      const now = current.current.suspendedAt ?? Date.now();
      savedAt.current = now;
      const snapshot = serializeGame(current.current, now);
      /**
       * Writes the current snapshot and clears retired keys after a full reset.
       * @returns A promise that resolves when the storage update finishes.
       */
      async function writeSnapshot(): Promise<void> {
         await AsyncStorage.setItem(storageKey, snapshot);
         if (clearLegacy) await AsyncStorage.multiRemove([...legacyKeys, clockKey]);
      }
      const write = Platform.OS === 'web' ? writeSnapshot() : pending.current.then(writeSnapshot);
      pending.current = write.then(
         () => {
            setStorageError(false);
            return true;
         },
         () => {
            setStorageError(true);
            return false;
         }
      );
      return pending.current;
   }, []);

   /**
    * Commits a transition synchronously in memory before queuing its disk write.
    * @param next The next authoritative game state.
    * @param reset Whether to remove legacy records as well.
    * @returns Nothing.
    */
   const commit = useCallback(
      (next: GameState, reset = false): void => {
         if (next === current.current) return;
         current.current = next;
         setState(next);
         setInvalidRound(false);
         void save(reset);
      },
      [save]
   );

   useEffect(() => {
      /**
       * Captures the last active instant before app suspension or browser navigation.
       * @returns Nothing.
       */
      function pause(): void {
         if (current.current) commit(suspendGame(current.current, Date.now()));
      }
      const subscription = AppState.addEventListener('change', (status) => {
         if (status !== 'active') pause();
      });
      if (Platform.OS === 'web') window.addEventListener('pagehide', pause);
      return () => {
         subscription.remove();
         if (Platform.OS === 'web') window.removeEventListener('pagehide', pause);
      };
   }, [commit]);

   const until = state?.match && state.suspendedAt === null ? activeDeadline(state.match) : null;
   useEffect(() => {
      if (until === null || until <= Date.now()) return;
      const timer = setInterval(() => {
         const game = current.current;
         if (!game?.match || game.suspendedAt !== null || activeDeadline(game.match) !== until)
            return;
         const at = Date.now();
         if (at >= until) clearInterval(timer);
         const snapshot = JSON.stringify({ savedAt: savedAt.current, at });
         void AsyncStorage.setItem(clockKey, snapshot).catch(() => setStorageError(true));
      }, 1000);
      return () => clearInterval(timer);
   }, [until]);

   /**
    * Applies a game action and queues any persistent changes before rendering.
    * @param action The requested action.
    * @returns Nothing.
    */
   const dispatch = useCallback(
      (action: GameAction): void => {
         const previous = current.current;
         if (!previous) return;
         commit(reduceGame(previous, action), action.type === 'reset-data');
      },
      [commit]
   );

   /**
    * Restarts the suspended timers after the host confirms.
    * @returns Nothing.
    */
   function resume(): void {
      if (current.current) commit(resumeGame(current.current, Date.now()));
   }

   /**
    * Retries a failed read without replacing existing data with the defaults.
    * @returns Nothing.
    */
   function retry(): void {
      setReadError(false);
      setAttempt((value) => value + 1);
   }

   return { state, dispatch, save, resume, retry, readError, invalidRound, storageError };
}
