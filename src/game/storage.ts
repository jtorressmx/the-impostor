import {
   CATEGORIES,
   FAMILY_PACKAGE_ID,
   getPackages,
   normalizePackageSelection,
   packageProblem,
   type Category,
   type WordEntry,
} from './categories';
import {
   emptyStats,
   expulsionsFor,
   MAX_NAME,
   MAX_PLAYERS,
   MAX_ROUNDS,
   MIN_PLAYERS,
   nameKey,
   votesFor,
} from './rules';
import type { GameData, Player, Ranking, Setup, Stats } from './types';

export const gameDataVersion = 2;

/**
 * Returns the initial settings for a new installation.
 * @returns Default players and game options.
 */
function defaultSetup(): Setup {
   return {
      players: ['Ana', 'Bruno', 'Carla', 'Diego'].map((name, index) => ({
         id: `default-${index + 1}`,
         name,
      })),
      impostors: 1,
      expulsionsPerVote: 1,
      turnVoting: true,
      votesPerPlayer: 1,
      liveTally: false,
      seconds: null,
      roundLimit: 5,
      impostorHint: false,
      impostorGuess: true,
      backgroundPlay: false,
      voteSeconds: 0,
      packageIds: CATEGORIES.filter(({ id }) => id !== FAMILY_PACKAGE_ID).map(({ id }) => id),
   };
}

/**
 * Checks whether a JSON value is a keyed object.
 * @param value The decoded JSON value.
 * @returns Whether the value can be read by property names.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads a JSON array as untrusted entries.
 * @param value The decoded JSON value.
 * @returns The array or an empty list.
 */
function list(value: unknown): readonly unknown[] {
   return Array.isArray(value) ? value : [];
}

/**
 * Reads a nonnegative integer from a saved counter.
 * @param value The stored value.
 * @returns A valid counter or zero.
 */
function count(value: unknown): number {
   return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/**
 * Validates the identity of a saved player.
 * @param value The stored player or table participant.
 * @returns A player with a bounded name, or null when invalid.
 */
function readPlayer(value: unknown): Player | null {
   if (
      !isRecord(value) ||
      typeof value.id !== 'string' ||
      !value.id ||
      typeof value.name !== 'string'
   ) {
      return null;
   }
   return { id: value.id, name: value.name.trim().slice(0, MAX_NAME).trimEnd() };
}

/**
 * Deduplicates recovered entries by identifier.
 * @param entries The validated entries.
 * @returns One entry per identifier.
 */
function uniqueEntries<T extends { id: string }>(entries: T[]): T[] {
   return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
}

/**
 * Reads the counters of a saved ranking row.
 * @param value The stored properties of the row.
 * @returns Validated player statistics.
 */
function readStats(value: Record<string, unknown>): Stats {
   return {
      points: count(value.points),
      played: count(value.played),
      impostor: count(value.impostor),
      wins: count(value.wins),
      guesses: count(value.guesses),
   };
}

/**
 * Recovers configuration with valid defaults for missing fields.
 * @param value The saved settings.
 * @param players The recovered active roster.
 * @param customPackages The validated custom packages.
 * @returns The validated settings.
 */
function readSetup(
   value: Record<string, unknown>,
   players: Player[],
   customPackages: Category[]
): Setup {
   const fallback = defaultSetup();
   const roster = players.length >= MIN_PLAYERS ? players : fallback.players;
   return {
      players: roster,
      expulsionsPerVote: expulsionsFor(roster.length, count(value.expulsionsPerVote)),
      turnVoting: value.turnVoting !== false,
      votesPerPlayer: votesFor(roster.length, count(value.votesPerPlayer)),
      liveTally: value.liveTally === true,
      impostors: Math.min(5, Math.max(1, count(value.impostors))),
      seconds:
         typeof value.seconds === 'number' &&
         Number.isSafeInteger(value.seconds) &&
         value.seconds > 0 &&
         value.seconds <= Number.MAX_SAFE_INTEGER / 1000
            ? value.seconds
            : fallback.seconds,
      impostorHint: value.impostorHint === true,
      backgroundPlay: value.backgroundPlay === true,
      voteSeconds:
         typeof value.voteSeconds === 'number' &&
         Number.isSafeInteger(value.voteSeconds) &&
         value.voteSeconds >= 0 &&
         value.voteSeconds <= Number.MAX_SAFE_INTEGER / 1000
            ? value.voteSeconds
            : value.timedVote === true
              ? 60
              : 0,
      impostorGuess:
         typeof value.impostorGuess === 'boolean' ? value.impostorGuess : fallback.impostorGuess,
      packageIds: Array.isArray(value.packageIds)
         ? normalizePackageSelection(
              getPackages(customPackages)
                 .filter(({ id }) => list(value.packageIds).includes(id))
                 .map(({ id }) => id)
           )
         : fallback.packageIds,
      roundLimit: Math.min(
         MAX_ROUNDS,
         value.roundLimit === 0 ? 0 : count(value.roundLimit) || fallback.roundLimit
      ),
   };
}

/**
 * Restores complete custom packages with complete entries and unique words.
 * @param value The untrusted saved packages.
 * @returns Valid custom packages without name or identifier collisions.
 */
function readCustomPackages(value: unknown): Category[] {
   const packages: Category[] = [];
   for (const saved of list(value)) {
      if (
         !isRecord(saved) ||
         typeof saved.id !== 'string' ||
         typeof saved.name !== 'string' ||
         !Array.isArray(saved.words)
      )
         continue;
      const words: WordEntry[] = [];
      const entries = list(saved.words);
      for (const entry of entries) {
         if (isRecord(entry) && typeof entry.word === 'string' && typeof entry.hint === 'string') {
            words.push({ word: entry.word.trim(), hint: entry.hint.trim() });
         }
      }
      if (words.length !== entries.length) continue;
      const pack: Category = { id: saved.id, name: saved.name.trim(), words };
      if (!packageProblem(pack, getPackages(packages))) packages.push(pack);
   }
   return packages;
}

/**
 * Restores a roster from saved players with bounded names and unique IDs.
 * @param value The saved roster entries.
 * @returns The validated players.
 */
function readRoster(value: unknown): Player[] {
   return uniqueEntries(
      list(value)
         .map(readPlayer)
         .filter((player) => player !== null)
   ).slice(0, MAX_PLAYERS);
}

/**
 * Returns fresh configuration and an empty set of standings.
 * @returns The default persistent game data.
 */
export function defaultGameData(): GameData {
   return {
      setup: defaultSetup(),
      ranking: {},
      recentImpostors: [],
      completedRounds: 0,
      customPackages: [],
   };
}

/**
 * Validates saved ranking entries while preserving their identifiers.
 * @param value The stored standings.
 * @returns The validated standings keyed by their saved identifier.
 */
function readRanking(value: unknown): Ranking {
   return Object.fromEntries(
      Object.entries(isRecord(value) ? value : {}).flatMap(([id, row]) =>
         id && isRecord(row) && typeof row.name === 'string'
            ? [[id, { name: row.name.slice(0, MAX_NAME), ...readStats(row) }]]
            : []
      )
   );
}

/**
 * Consolidates previous standings by normalized name.
 * @param ranking The saved free-play standings.
 * @param tables The previous tournament records.
 * @param players Players on the active roster, whose IDs are retained.
 * @returns The consolidated statistics keyed by player ID.
 */
function mergeLegacyRanking(
   ranking: Ranking,
   tables: Record<string, unknown>[],
   players: Player[]
): Ranking {
   const rosterIds = new Map(players.map(({ id, name }) => [nameKey(name), id]));
   const tournamentRows = tables.flatMap(({ players: entries }) =>
      list(entries).flatMap((entry) => {
         const player = readPlayer(entry);
         return player && isRecord(entry) ? [{ name: player.name, ...readStats(entry) }] : [];
      })
   );
   const merged = new Map<string, Ranking[string]>();
   for (const row of [...Object.values(ranking), ...tournamentRows]) {
      const key = nameKey(row.name);
      if (!key || !row.played) continue;
      const id = rosterIds.get(key) ?? 'legacy:' + key;
      const previous = merged.get(id) ?? emptyStats();
      merged.set(id, {
         name: row.name.trim(),
         points: previous.points + row.points,
         played: previous.played + row.played,
         impostor: previous.impostor + row.impostor,
         wins: previous.wins + row.wins,
         guesses: previous.guesses + row.guesses,
      });
   }
   for (const player of players) {
      const row = merged.get(player.id);
      if (row) merged.set(player.id, { ...row, name: player.name.trim() });
   }
   return Object.fromEntries(merged);
}

/**
 * Parses saved JSON independently so one malformed value cannot erase other records.
 * @param stored The serialized value or null if absent.
 * @returns The decoded data, or null for an absent or malformed value.
 */
export function decode(stored: string | null): unknown {
   if (stored === null) return null;
   try {
      return JSON.parse(stored);
   } catch {
      return null;
   }
}

/**
 * Restores local data and consolidates standings from older versions.
 * @param current The decoded game data.
 * @param legacy The prototype values in setup, ranking and tables order, if available.
 * @returns The validated game settings and rankings.
 */
export function restoreGameData(current: unknown, legacy?: readonly (string | null)[]): GameData {
   const saved = isRecord(current)
      ? current
      : {
           setup: decode(legacy?.[0] ?? null),
           ranking: decode(legacy?.[1] ?? null),
           tables: decode(legacy?.[2] ?? null),
        };
   const savedSetup = isRecord(saved.setup) ? saved.setup : {};
   const roster = readRoster(savedSetup.players);
   const ranking = readRanking(saved.ranking);
   const customPackages = readCustomPackages(saved.customPackages);
   if (saved.version === gameDataVersion)
      return {
         setup: readSetup(savedSetup, roster, customPackages),
         ranking,
         recentImpostors: list(saved.recentImpostors)
            .slice(0, 2)
            .map((round) => {
               const ids = new Set(list(round));
               return roster.filter(({ id }) => ids.has(id)).map(({ id }) => id);
            }),
         customPackages,
         completedRounds: count(saved.completedRounds),
      };

   const tables = list(saved.tables).filter(isRecord);
   const active = tables.find(({ id }) => id === savedSetup.tableId);
   const activePlayers = readRoster(
      list(active?.players).filter((player) => isRecord(player) && player.disqualified !== true)
   );
   const setup = readSetup(
      savedSetup,
      activePlayers.length >= MIN_PLAYERS ? activePlayers : roster,
      customPackages
   );
   return {
      setup,
      customPackages,
      ranking: mergeLegacyRanking(ranking, tables, setup.players),
      recentImpostors: [],
      completedRounds: 0,
   };
}
