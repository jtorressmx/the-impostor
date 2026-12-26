import { getPackages, normalizePackageSelection } from './categories';
import type {
   Debate,
   GameData,
   Match,
   Outcome,
   Player,
   Round,
   RoundEnd,
   Standing,
   Stats,
   VoteCount,
} from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const MAX_NAME = 16;
export const TIME_OPTIONS = [60, 120, 180, 300, 600];
export const MAX_ROUNDS = 20;
export const COUNTDOWN_SECONDS = 3;
export const POINTS = { civilWin: 1, impostorEscape: 2, impostorGuess: 3 };

/**
 * Recommends one minute per player.
 * @param players The size of the current roster.
 * @returns The recommended debate duration in seconds.
 */
export function recommendedSeconds(players: number): number {
   return players * 60;
}

/**
 * Checks whether the configured series has reached its end.
 * @param data The saved round count and settings.
 * @returns Whether another series must be started before playing.
 */
export function seriesComplete(data: GameData): boolean {
   return data.setup.roundLimit > 0 && data.completedRounds >= data.setup.roundLimit;
}

/**
 * Creates an identifier for a new player.
 * @returns A local identifier.
 */
export function newId(): string {
   return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Produces the case-insensitive key used to compare participant names.
 * @param name The display name.
 * @returns The normalized name.
 */
export function nameKey(name: string): string {
   return name.trim().toLocaleLowerCase('es');
}

/**
 * Calculates the maximum impostors while keeping a civilian majority.
 * @param players The number of eligible players.
 * @returns The maximum impostor count from one to five.
 */
export function maxImpostors(players: number): number {
   return Math.min(5, Math.max(1, Math.floor((players - 1) / 2)));
}

/**
 * Bounds a debate ballot to leave at least two players at the table.
 * @param players The current number of participants.
 * @param requested The configured ballot size, or the maximum if omitted.
 * @returns The available number of expulsions.
 */
export function expulsionsFor(players: number, requested = MAX_PLAYERS): number {
   return Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, players - 2)) : 1;
}

/**
 * Limits each voter to distinct opponents.
 * @param players The number of active participants.
 * @param requested The desired limit or the maximum when omitted.
 * @returns The number of choices a voter may submit.
 */
export function votesFor(players: number, requested = MAX_PLAYERS): number {
   return Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, players - 1)) : 1;
}

/**
 * Formats a duration for the game clock.
 * @param seconds The time in seconds.
 * @returns Minutes and seconds in clock format.
 */
export function formatTime(seconds: number): string {
   const time = Math.max(0, Math.ceil(seconds));
   return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
}

/**
 * Creates empty statistics for a new player.
 * @returns All scoring counters initialized to zero.
 */
export function emptyStats(): Stats {
   return { points: 0, played: 0, impostor: 0, wins: 0, guesses: 0 };
}

/**
 * Validates the participant roster before starting a round.
 * @param data The saved roster.
 * @returns A message describing the first blocking problem or null when valid.
 */
export function rosterProblem(data: GameData): string | null {
   const { players } = data.setup;
   if (players.length < MIN_PLAYERS) return 'Agrega al menos 3 jugadores.';
   if (players.some((player) => !nameKey(player.name))) return 'Hay jugadores sin nombre.';

   const names = players.map((player) => nameKey(player.name)).filter(Boolean);
   if (new Set(names).size !== names.length) return 'Hay nombres repetidos.';
   return null;
}

/**
 * Checks whether the roster and word catalog can start a round.
 * @param data The saved game settings and roster.
 * @returns The first blocking issue or null when the setup is valid.
 */
export function setupProblem(data: GameData): string | null {
   const problem = rosterProblem(data);
   if (problem) return problem;
   const packages = getPackages(data.customPackages);
   if (!packages.length) return 'El catálogo necesita al menos una palabra.';
   if (!packages.some(({ id }) => data.setup.packageIds.includes(id))) {
      return 'Elige al menos un paquete de palabras.';
   }
   return null;
}

/**
 * Provides a distinct fallback name for a new player.
 * @param players The existing roster.
 * @returns The first available numbered player name.
 */
export function availableName(players: readonly Player[]): string {
   const names = new Set(players.map((player) => nameKey(player.name)));
   let number = players.length + 1;
   while (names.has(nameKey(`Jugador ${number}`))) number += 1;
   return `Jugador ${number}`;
}

/**
 * Creates a deterministic random generator for one draw.
 * @param seed An unsigned seed from the start-round action.
 * @returns A function that draws a uniform index in the requested range.
 */
function roundRandom(seed: number): (size: number) => number {
   let value = seed >>> 0;
   /**
    * Generates the next index in the draw.
    * @param size The number of available entries.
    * @returns An index from zero through size minus one.
    */
   return (size) => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return Math.floor((value / 2 ** 32) * size);
   };
}

/**
 * Draws only the remaining places at a tied cutoff.
 * @param ranked Positive vote counts ordered from highest to lowest.
 * @param required The maximum number of expulsions.
 * @param seed Random input from the host.
 * @returns The top candidates with any drawn places marked.
 */
export function mostVoted(ranked: VoteCount[], required: number, seed: number): VoteCount[] {
   const cutoff = ranked[required - 1];
   if (!cutoff || cutoff.votes !== ranked[required]?.votes) return ranked.slice(0, required);
   const winners = ranked.filter(({ votes }) => votes > cutoff.votes);
   const tied = ranked.filter(({ votes }) => votes === cutoff.votes);
   const draw = roundRandom(seed);
   while (winners.length < required) {
      const [entry] = tied.splice(draw(tied.length), 1);
      winners.push({ ...entry, byDraw: true });
   }
   return winners;
}

/**
 * Draws distinct impostors, giving consecutive repeaters one round off when possible.
 * @param data The current roster, role count and recent assignments.
 * @param draw Returns a random index below the supplied pool size.
 * @returns The selected player identifiers.
 */
function drawImpostors(data: GameData, draw: (size: number) => number): string[] {
   const { players, impostors } = data.setup;
   const count = Math.max(1, Math.min(impostors, maxImpostors(players.length)));
   const [last = [], previous = []] = data.recentImpostors;
   const eligible: string[] = [];
   const resting: string[] = [];
   for (const { id } of players) {
      const pool = last.includes(id) && previous.includes(id) ? resting : eligible;
      pool.push(id);
   }
   const selected: string[] = [];
   while (selected.length < count) {
      const pool = eligible.length ? eligible : resting;
      const [id] = pool.splice(draw(pool.length), 1);
      selected.push(id);
   }
   return selected;
}

/**
 * Draws a secret word, roles and turn order for a valid setup.
 * @param data The current setup and players.
 * @param usedWords Word keys used earlier in the session.
 * @param number The number of the new round.
 * @param seed Random input for the draw.
 * @returns The new round and updated word history.
 */
export function dealRound(data: GameData, usedWords: string[], number: number, seed: number) {
   const draw = roundRandom(seed);
   const { setup } = data;
   const players = setup.players.map(({ id, name }) => ({ id, name: name.trim() }));
   const selected = normalizePackageSelection(setup.packageIds);
   const packages = getPackages(data.customPackages).filter(({ id }) => selected.includes(id));
   if (!packages.length) throw new Error('At least one word package is required.');
   const pool = packages.flatMap(({ id, words }) =>
      words.map((entry) => ({ ...entry, key: id + ':' + entry.word }))
   );
   const used = new Set(usedWords);
   const fresh = pool.filter(({ key }) => !used.has(key));
   const candidates = fresh.length ? fresh : pool;
   if (!fresh.length) pool.forEach(({ key }) => used.delete(key));
   const pick = candidates[draw(candidates.length)];
   used.add(pick.key);

   const round: Round = {
      number,
      players,
      word: pick.word,
      hint: pick.hint,
      impostorIds: drawImpostors(data, draw),
      starterId: players[draw(players.length)].id,
      expulsionsPerVote: expulsionsFor(players.length, setup.expulsionsPerVote),
      turnVoting: setup.turnVoting,
      votesPerPlayer: votesFor(players.length, setup.votesPerPlayer),
      liveTally: setup.liveTally,
      seconds:
         setup.seconds !== null && setup.seconds > 0
            ? setup.seconds
            : recommendedSeconds(players.length),
      impostorHint: setup.impostorHint,
      impostorGuess: setup.impostorGuess,
      voteSeconds: setup.voteSeconds,
      packageIds: packages.map(({ id }) => id),
   };
   return { round, usedWords: [...used] };
}

/**
 * Finds the players still in the round and the current outcome.
 * @param match The active match with expulsions and absences.
 * @returns The eligible players, side counts, ballot size and outcome.
 */
export function matchStatus(match: Match) {
   const inactive = new Set([...match.expelled, ...match.absent]);
   const players = match.round.players.filter((player) => !inactive.has(player.id));
   const impostorIds = match.round.impostorIds.filter((id) => !inactive.has(id));
   const required =
      match.phase.kind === 'vote' && match.phase.final
         ? impostorIds.length
         : expulsionsFor(players.length, match.round.expulsionsPerVote);
   const civilians = players.length - impostorIds.length;
   const outcome: Outcome | null =
      impostorIds.length === 0
         ? { winner: 'civiles', reason: 'atrapados' }
         : impostorIds.length > civilians || (impostorIds.length === 1 && civilians === 1)
           ? { winner: 'impostores', reason: 'superados' }
           : null;
   return { players, impostorIds, civilians, outcome, required };
}

/**
 * Calculates when a limited debate ends.
 * @param round The round's configured duration.
 * @param debate The debate's start time.
 * @returns The end time in milliseconds since the Unix epoch.
 */
export function deadline(round: Round, debate: Debate): number {
   return debate.startedAt + round.seconds * 1000;
}

/**
 * Computes the points awarded to each player.
 * @param round The completed round.
 * @param outcome The winner and reason.
 * @param guesserId The impostor who guessed the word, if applicable.
 * @returns The outcome and per-player point deltas.
 */
export function scoreRound(round: Round, outcome: Outcome, guesserId: string | null): RoundEnd {
   const deltas = Object.fromEntries(
      round.players.map(({ id }) => {
         const isImpostor = round.impostorIds.includes(id);
         const points =
            outcome.winner === 'civiles'
               ? isImpostor
                  ? 0
                  : POINTS.civilWin
               : !isImpostor
                 ? 0
                 : id === guesserId
                   ? POINTS.impostorGuess
                   : POINTS.impostorEscape;
         return [id, points];
      })
   );
   return { ...outcome, guesserId, deltas };
}

/**
 * Adds the completed round to a player's statistics.
 * @param stats The existing statistics.
 * @param id The player's round identifier.
 * @param round The completed round.
 * @param end The result and awarded points.
 * @returns The updated statistical record.
 */
function addStats(stats: Stats, id: string, round: Round, end: RoundEnd): Stats {
   const impostor = round.impostorIds.includes(id);
   return {
      points: stats.points + (end.deltas[id] ?? 0),
      played: stats.played + 1,
      impostor: stats.impostor + Number(impostor),
      wins: stats.wins + Number(impostor === (end.winner === 'impostores')),
      guesses: stats.guesses + Number(end.guesserId === id),
   };
}

/**
 * Records a completed round in the standings and recent role history.
 * @param data The currently saved standings.
 * @param round The completed round.
 * @param end The result and point deltas.
 * @returns The updated standings and two latest groups of impostors.
 */
export function recordRound(data: GameData, round: Round, end: RoundEnd): GameData {
   const ranking = new Map(Object.entries(data.ranking));
   for (const player of round.players) {
      ranking.set(player.id, {
         name: player.name,
         ...addStats(ranking.get(player.id) ?? emptyStats(), player.id, round, end),
      });
   }
   const current = round.impostorIds.filter((id) =>
      round.players.some((player) => player.id === id)
   );
   return {
      ...data,
      ranking: Object.fromEntries(ranking),
      recentImpostors: [current, ...data.recentImpostors.slice(0, 1)],
   };
}

/**
 * Orders saved standings by points, wins and name.
 * @param data The saved player statistics.
 * @returns The ordered standings.
 */
export function standings(data: GameData): Standing[] {
   return Object.entries(data.ranking)
      .map(([id, entry]) => ({ ...entry, id }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, 'es'));
}
