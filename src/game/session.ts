import * as z from 'zod/mini';

import { deadline, formatTime, MIN_PLAYERS } from './rules';
import { initialState } from './state';
import { decode, gameDataVersion, restoreGameData } from './storage';
import type { Debate, GameState, Match, RoundPhase, Vote } from './types';

const id = z.string().check(z.minLength(1));
const ids = z.array(id);
const count = z.int().check(z.nonnegative());
const timestamp = z.int();
const reveal = z.object({
   kind: z.literal('reveal'),
   index: count,
   visible: z.boolean(),
   seen: z.boolean(),
});
const debate = z.object({
   kind: z.literal('debate'),
   startedAt: timestamp,
   pausedAt: z.nullable(timestamp),
   pending: z.nullable(ids),
   revealUntil: z.optional(timestamp),
   extraWordRound: z.optional(z.boolean()),
   overtime: z.optional(z.boolean()),
});
const vote = z.object({
   kind: z.literal('vote'),
   step: z._default(z.enum(['choose', 'pass', 'ballot']), 'ballot'),
   final: z.boolean(),
   resume: debate,
   ballots: z.nullable(z.array(z.object({ voterId: id, choices: ids }))),
   selected: ids,
   until: z.nullable(timestamp),
});
const score = {
   winner: z.enum(['civiles', 'impostores']),
   guesserId: z.nullable(id),
   deltas: z.record(id, z.int()),
   endingVote: z.optional(ids),
};
const phase = z.discriminatedUnion('kind', [
   z.object({ kind: z.literal('packages') }),
   reveal,
   z.object({
      kind: z.literal('ready'),
      until: timestamp,
      resume: z.nullable(debate),
      reason: z.optional(z.literal('vote-timeout')),
   }),
   debate,
   vote,
   z.object({
      kind: z.literal('podium'),
      safe: z.array(z.object({ id, votes: count })).check(z.length(2)),
      ids: ids.check(z.minLength(1)),
      visible: count,
      until: z.nullable(timestamp),
      resume: debate,
   }),
   z.object({
      kind: z.literal('word'),
      resume: debate,
      selected: z.nullable(id),
      announced: z.boolean(),
   }),
   z.object({
      kind: z.literal('absence'),
      pausedAt: timestamp,
      removed: z.nullable(id),
      selected: z.nullable(id),
      resume: z.discriminatedUnion('kind', [reveal, debate, vote]),
   }),
   z.object({
      kind: z.literal('result'),
      revealUntil: timestamp,
      end: z.union([
         z.object({ ...score, reason: z.enum(['atrapados', 'superados', 'tiempo', 'adivinada']) }),
         z.object({ ...score, reason: z.literal('dicha'), speakerId: id }),
      ]),
   }),
]);
const session = z.object({
   version: z.literal(1),
   savedAt: timestamp,
   rankingOpen: z.boolean(),
   roundNumber: count,
   usedWords: z.array(z.string()),
   match: z.nullable(
      z.object({
         round: z.object({
            number: count,
            players: z.array(z.object({ id, name: id })).check(z.minLength(MIN_PLAYERS)),
            word: z.string(),
            hint: z.string(),
            impostorIds: ids.check(z.minLength(1)),
            expulsionsPerVote: count,
            turnVoting: z._default(z.boolean(), true),
            votesPerPlayer: z._default(count, 2),
            liveTally: z._default(z.boolean(), true),
            starterId: id,
            seconds: count,
            voteSeconds: count,
            impostorHint: z.boolean(),
            impostorGuess: z.boolean(),
            packageIds: ids,
         }),
         expelled: ids,
         absent: ids,
         tally: z.array(z.object({ id, votes: count, byDraw: z.optional(z.boolean()) })),
         phase,
      })
   ),
});
const checkpoint = z.object({ savedAt: timestamp, at: timestamp });

/**
 * Checks references used for handoffs, voting and eliminations before mounting any screen.
 * @param match The structurally validated round.
 * @returns Whether the restored players and current turn are consistent.
 */
function validMatch(match: Match): boolean {
   const { round, absent, expelled, phase } = match;
   const roster = new Set(round.players.map((player) => player.id));
   const inactive = new Set([...absent, ...expelled]);
   if (
      roster.size !== round.players.length ||
      inactive.size !== absent.length + expelled.length ||
      ![round.starterId, ...round.impostorIds, ...inactive].every((player) => roster.has(player))
   )
      return false;
   const turn = phase.kind === 'absence' ? phase.resume : phase;
   const size =
      roster.size - inactive.size + Number(phase.kind === 'absence' && phase.removed !== null);
   if (turn.kind === 'reveal') return turn.index < size;
   if (turn.kind === 'podium') {
      const total = turn.ids.length + turn.safe.length;
      return (
         turn.visible > 0 &&
         turn.visible <= total &&
         (turn.visible === total) === (turn.until === null) &&
         turn.safe.every((player) => roster.has(player.id) && !inactive.has(player.id)) &&
         turn.ids.every((player) => expelled.includes(player))
      );
   }
   if (turn.kind === 'vote') {
      const ballots = turn.ballots ?? [];
      return (
         ballots.length <= size &&
         new Set(ballots.map((ballot) => ballot.voterId)).size === ballots.length &&
         turn.selected.every((player) => roster.has(player)) &&
         ballots.every(
            (ballot) =>
               roster.has(ballot.voterId) && ballot.choices.every((player) => roster.has(player))
         )
      );
   }
   return phase.kind === 'result' || size > 0;
}

/**
 * Freezes a round and covers private cards before the app leaves the foreground.
 * @param state The current game.
 * @param now The last visible instant.
 * @returns A paused game or the unchanged lobby or already suspended round.
 */
export function suspendGame(state: GameState, now: number): GameState {
   const { match } = state;
   if (!match || state.suspendedAt !== null) return state;
   const { phase } = match;
   return {
      ...state,
      suspendedAt: now,
      match: phase.kind === 'reveal' ? { ...match, phase: { ...phase, visible: false } } : match,
   };
}

/**
 * Saves the scoreboard and the round that produced it in one record.
 * @param state The latest accepted game state.
 * @param now The checkpoint time used for an active round.
 * @returns The serialized game with private cards covered.
 */
export function serializeGame(state: GameState, now: number): string {
   const { data, suspendedAt, ...progress } = suspendGame(state, now);
   return JSON.stringify({
      version: gameDataVersion,
      ...data,
      session: { ...progress, version: 1, savedAt: suspendedAt ?? now },
   });
}

/**
 * Restores a saved round without replaying game actions or advancing any clock.
 * @param snapshot The game and standings from local storage.
 * @param clock The last completed timer checkpoint.
 * @returns A paused game or a lobby with any recoverable standings.
 */
export function restoreSession(snapshot: string, clock: string | null) {
   const saved = decode(snapshot);
   if (!saved || typeof saved !== 'object' || Array.isArray(saved))
      throw new Error('Invalid game data');
   const state = initialState(restoreGameData(saved));
   if (!('session' in saved)) return { state, invalidRound: false };
   const result = session.safeParse(saved.session);
   if (!result.success || (result.data.match && !validMatch(result.data.match))) {
      return { state, invalidRound: true };
   }
   const { savedAt, match, rankingOpen, roundNumber, usedWords } = result.data;
   const tick = checkpoint.safeParse(decode(clock));
   const at =
      tick.success && tick.data.savedAt === savedAt ? Math.max(savedAt, tick.data.at) : savedAt;
   return {
      state: suspendGame({ ...state, match, rankingOpen, roundNumber, usedWords }, at),
      invalidRound: false,
   };
}

/**
 * Shifts a debate including any nested voting or results pause.
 * @param phase The active or suspended debate.
 * @param offset The wall time spent outside the game.
 * @returns The debate at the same elapsed time on the new clock.
 */
function shiftDebate(phase: Debate, offset: number): Debate {
   return {
      ...phase,
      startedAt: phase.startedAt + offset,
      pausedAt: phase.pausedAt === null ? null : phase.pausedAt + offset,
      revealUntil: phase.revealUntil === undefined ? undefined : phase.revealUntil + offset,
   };
}

/**
 * Shifts the current voter's deadline and the underlying debate together.
 * @param phase The active ballot.
 * @param offset The time spent away.
 * @returns The unchanged selections with updated clocks.
 */
function shiftVote(phase: Vote, offset: number): Vote {
   return {
      ...phase,
      until: phase.until === null ? null : phase.until + offset,
      resume: shiftDebate(phase.resume, offset),
   };
}

/**
 * Preserves every nested pause even when the device clock changed during a restart.
 * @param phase The recovered phase.
 * @param offset The signed difference between the new clock and the saved instant.
 * @returns The phase ready to run again.
 */
function shiftPhase(phase: RoundPhase, offset: number): RoundPhase {
   switch (phase.kind) {
      case 'ready':
         return {
            ...phase,
            until: phase.until + offset,
            resume: phase.resume && shiftDebate(phase.resume, offset),
         };
      case 'debate':
         return shiftDebate(phase, offset);
      case 'vote':
         return shiftVote(phase, offset);
      case 'podium':
         return {
            ...phase,
            until: phase.until === null ? null : phase.until + offset,
            resume: shiftDebate(phase.resume, offset),
         };
      case 'word':
         return { ...phase, resume: shiftDebate(phase.resume, offset) };
      case 'absence': {
         const { resume } = phase;
         return {
            ...phase,
            pausedAt: phase.pausedAt + offset,
            resume:
               resume.kind === 'vote'
                  ? shiftVote(resume, offset)
                  : resume.kind === 'debate'
                    ? shiftDebate(resume, offset)
                    : resume,
         };
      }
      case 'result':
         return { ...phase, revealUntil: phase.revealUntil + offset };
      default:
         return phase;
   }
}

/**
 * Resumes only after the host is ready to continue.
 * @param state The current game.
 * @param now The instant the host tapped resume.
 * @returns A running game with all previously remaining time intact.
 */
export function resumeGame(state: GameState, now: number): GameState {
   const { match, suspendedAt } = state;
   if (!match || suspendedAt === null) return state;
   return {
      ...state,
      suspendedAt: null,
      match: { ...match, phase: shiftPhase(match.phase, now - suspendedAt) },
   };
}

/**
 * Identifies the visible deadline for periodic checkpoints and a frozen time preview.
 * @param match The current round.
 * @returns The running deadline, or null when no countdown is visible.
 */
export function activeDeadline(match: Match): number | null {
   const { phase, round } = match;
   switch (phase.kind) {
      case 'ready':
      case 'podium':
      case 'vote':
         return phase.until;
      case 'debate':
         if (phase.pending) return phase.revealUntil ?? null;
         return phase.pausedAt === null && !phase.overtime ? deadline(round, phase) : null;
      case 'result':
         return phase.end.reason === 'adivinada' ? null : phase.revealUntil;
      default:
         return null;
   }
}

/**
 * Formats the frozen phase without revealing selections, roles or the secret word.
 * @param match The paused round.
 * @param at The last visible instant.
 * @returns A safe description for the phone and shared display.
 */
export function pauseLabel(match: Match, at: number): string {
   const { phase } = match;
   const titles = {
      packages: 'Selección de paquetes',
      reveal: 'Reparto de roles',
      ready: 'Inicio del debate',
      debate: phase.kind === 'debate' && phase.pending ? 'Resultado de la votación' : 'Debate',
      word: 'Palabra dicha',
      vote: phase.kind === 'vote' && phase.ballots ? 'Votación por turnos' : 'Votación',
      absence: 'Ausencias',
      podium: 'Recuento de votos',
      result: 'Resultado de la ronda',
   };
   const until = activeDeadline(match);
   return until !== null && until > at
      ? titles[phase.kind] + ' · ' + formatTime((until - at) / 1000)
      : titles[phase.kind];
}
