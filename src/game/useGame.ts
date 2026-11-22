import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { initialState, reduceGame, type GameAction } from './state';
import { defaultGameData, gameDataVersion, restoreGameData } from './storage';
import type { GameState } from './types';

const storageKey = 'impostor:game:v1';
const legacyKeys = ['impostor:setup', 'impostor:ranking', 'impostor:tables'];

/**
 * Restores settings and accumulated standings from local storage.
 * @returns The data for a new session.
 */
async function readSavedGame() {
   const snapshot = await AsyncStorage.getItem(storageKey);
   if (snapshot !== null) return restoreGameData(snapshot);
   const legacy = await AsyncStorage.multiGet(legacyKeys);
   return restoreGameData(
      null,
      legacy.map(([, value]) => value)
   );
}

/**
 * Applies actions and saves roster, settings and score changes as they happen.
 * @returns The active game, its dispatcher, an explicit save action and storage status.
 */
export function useGame() {
   const [state, setState] = useState<GameState | null>(null);
   const [storageError, setStorageError] = useState(false);
   const current = useRef<GameState | null>(null);
   const pending = useRef(Promise.resolve(true));

   useEffect(() => {
      let mounted = true;
      /**
       * Starts a new session with the saved roster and standings.
       * @param saved Local settings and standings.
       * @returns Nothing.
       */
      function load(saved: Awaited<ReturnType<typeof readSavedGame>>): void {
         if (!mounted) return;
         current.current = initialState(saved);
         setState(current.current);
      }
      void readSavedGame().then(load, () => {
         if (!mounted) return;
         load(defaultGameData());
         setStorageError(true);
      });
      return () => {
         mounted = false;
      };
   }, []);

   /**
    * Saves the latest persistent data immediately on web and in order on native.
    * @param clearLegacy Whether to remove the old local keys after resetting all data.
    * @returns Whether the save succeeded.
    */
   const save = useCallback((clearLegacy = false): Promise<boolean> => {
      if (!current.current) return Promise.resolve(false);
      const snapshot = JSON.stringify({ version: gameDataVersion, ...current.current.data });
      /**
       * Writes the current snapshot and clears retired keys after a full reset.
       * @returns A promise that resolves when the storage update finishes.
       */
      async function writeSnapshot(): Promise<void> {
         await AsyncStorage.setItem(storageKey, snapshot);
         if (clearLegacy) await AsyncStorage.multiRemove(legacyKeys);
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
    * Applies a game action and queues any persistent changes before rendering.
    * @param action The requested action.
    * @returns Nothing.
    */
   const dispatch = useCallback(
      (action: GameAction): void => {
         const previous = current.current;
         if (!previous) return;
         const next = reduceGame(previous, action);
         if (next === previous) return;
         current.current = next;
         setState(next);
         if (next.data !== previous.data) void save(action.type === 'reset-data');
      },
      [save]
   );

   return { state, dispatch, save, storageError };
}
