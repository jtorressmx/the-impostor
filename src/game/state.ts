import {
   getPackages,
   normalizePackageSelection,
   packageProblem,
   togglePackageSelection,
   type Category,
} from './categories';
import {
   COUNTDOWN_SECONDS,
   deadline,
   dealRound,
   expulsionsFor,
   matchStatus,
   MAX_NAME,
   MAX_PLAYERS,
   MIN_PLAYERS,
   recordRound,
   scoreRound,
   seriesComplete,
   setupProblem,
} from './rules';
import { defaultGameData } from './storage';
import type {
   Debate,
   GameData,
   GameState,
   Match,
   Outcome,
   Player,
   RoundPhase,
   Setup,
} from './types';

export type GameAction =
   | { type: 'setup'; patch: Partial<Omit<Setup, 'players'>> }
   | { type: 'add-player'; player: Player }
   | { type: 'rename-player'; id: string; name: string }
   | { type: 'remove-player'; id: string }
   | { type: 'reset-ranking' }
   | { type: 'reset-data' }
   | { type: 'ranking'; open: boolean }
   | { type: 'start'; seed: number }
   | { type: 'create-package'; pack: Category }
   | { type: 'quit' }
   | { type: 'confirm-packages'; packageIds: string[]; seed: number }
   | { type: 'toggle-role' }
   | { type: 'see-role' }
   | { type: 'next-role'; now: number }
   | { type: 'begin-debate'; now: number }
   | { type: 'pause-debate' | 'resume-debate'; now: number }
   | { type: 'expel'; id: string; now: number }
   | { type: 'resolve-expulsion'; guessed: boolean; now: number }
   | { type: 'vote'; now: number }
   | { type: 'confirm-vote'; ids: string[]; now: number }
   | { type: 'vote-timeout'; now: number }
   | { type: 'open-word'; now: number }
   | { type: 'confirm-word'; id: string; announced: boolean };

type MatchAction = Extract<
   GameAction,
   {
      type:
         | 'confirm-packages'
         | 'toggle-role'
         | 'see-role'
         | 'next-role'
         | 'begin-debate'
         | 'pause-debate'
         | 'resume-debate'
         | 'expel'
         | 'resolve-expulsion'
         | 'vote'
         | 'confirm-vote'
         | 'vote-timeout'
         | 'open-word'
         | 'confirm-word';
   }
>;

/**
 * Initializes an app session with the restored settings and standings.
 * @param data The saved game data.
 * @returns The initial state before a round starts.
 */
export function initialState(data: GameData): GameState {
   return { data, match: null, rankingOpen: false, roundNumber: 0, usedWords: [] };
}

/**
 * Clears tournament counters while preserving the configured roster and settings.
 * @param data The completed tournament's saved data.
 * @returns A fresh session with empty standings and round progress.
 */
function resetSeries(data: GameData): GameState {
   return initialState({ ...data, ranking: {}, completedRounds: 0 });
}

/**
 * Supplies the random input for a new round outside the state reducer.
 * @returns A start-round action with an unsigned seed.
 */
export function startRoundAction(): GameAction {
   return { type: 'start', seed: Math.floor(Math.random() * 2 ** 32) };
}

/**
 * Finalizes a match and records its points atomically.
 * @param state The current session.
 * @param match The match and its current expulsions.
 * @param outcome The reason and winner.
 * @param guesserId The player who guessed the word, when applicable.
 * @param endingVote The players expelled by the deciding vote, if applicable.
 * @returns The result phase and updated standings.
 */
function finish(
   state: GameState,
   match: Match,
   outcome: Outcome,
   guesserId: string | null = null,
   endingVote?: string[]
): GameState {
   const participants = {
      ...match.round,
      players: match.round.players.filter(({ id }) => !match.absent.includes(id)),
   };
   const end = { ...scoreRound(participants, outcome, guesserId), endingVote };
   return {
      ...state,
      data: {
         ...recordRound(state.data, participants, end),
         completedRounds: state.data.completedRounds + Number(state.data.setup.roundLimit > 0),
      },
      match: { ...match, phase: { kind: 'result', end } },
   };
}

/**
 * Finishes a match when a valid impostor guesses the secret word.
 * @param state The current session.
 * @param match The match and its current expulsions.
 * @param id The impostor who guessed the word.
 * @returns The finished match with its credited guess.
 */
function finishGuess(state: GameState, match: Match, id: string): GameState {
   return finish(state, match, { winner: 'impostores', reason: 'adivinada' }, id);
}

/**
 * Advances the private handoff or starts the debate countdown.
 * @param index The next eligible player's index.
 * @param count The number of participants still present.
 * @param now The current time in milliseconds.
 * @returns The next private turn or countdown.
 */
function revealAt(index: number, count: number, now: number): RoundPhase {
   return index < count
      ? { kind: 'reveal', index, seen: false, visible: false }
      : { kind: 'ready', until: now + COUNTDOWN_SECONDS * 1000, resume: null };
}

/**
 * Applies an action for the current stage of a round.
 * @param state The current session.
 * @param action The requested round transition.
 * @returns The next session, or the current session for an unavailable action.
 */
function play(state: GameState, action: MatchAction): GameState {
   const { match } = state;
   if (!match || state.rankingOpen) return state;
   const { phase, round, expelled } = match;

   switch (action.type) {
      case 'confirm-packages': {
         if (
            phase.kind !== 'packages' ||
            action.packageIds.length === 0 ||
            !action.packageIds.every((id) =>
               getPackages(state.data.customPackages).some((pack) => pack.id === id)
            )
         )
            return state;
         const configuration: GameData = {
            ...state.data,
            setup: {
               ...state.data.setup,
               players: round.players,
               impostors: round.impostorIds.length,
               seconds: round.seconds,
               impostorHint: round.impostorHint,
               impostorGuess: round.impostorGuess,
               voteSeconds: round.voteSeconds,
               packageIds: action.packageIds,
            },
         };
         const dealt = dealRound(configuration, state.usedWords, round.number, action.seed);
         return {
            ...state,
            usedWords: dealt.usedWords,
            match: {
               ...match,
               round: dealt.round,
               phase: { kind: 'reveal', index: 0, seen: false, visible: false },
            },
         };
      }
      case 'see-role':
         if (phase.kind !== 'reveal' || phase.seen) return state;
         return { ...state, match: { ...match, phase: { ...phase, seen: true } } };
      case 'toggle-role':
         if (phase.kind !== 'reveal') return state;
         return {
            ...state,
            match: { ...match, phase: { ...phase, visible: !phase.visible, seen: true } },
         };
      case 'next-role': {
         if (phase.kind !== 'reveal' || !phase.seen) return state;
         return {
            ...state,
            match: {
               ...match,
               phase: revealAt(phase.index + 1, matchStatus(match).players.length, action.now),
            },
         };
      }
      case 'begin-debate': {
         if (phase.kind !== 'ready' || action.now < phase.until) return state;
         const debate: Debate = phase.resume
            ? {
                 ...resumeDebate(phase.resume, action.now),
                 extraWordRound: phase.reason === 'vote-timeout' || phase.resume.extraWordRound,
                 overtime:
                    phase.resume.overtime ||
                    (round.seconds > 0 &&
                       deadline(round, phase.resume) <= (phase.resume.pausedAt ?? action.now)),
              }
            : {
                 kind: 'debate',
                 startedAt: action.now,
                 pausedAt: null,
                 pending: null,
                 extraWordRound: phase.reason === 'vote-timeout',
              };
         return { ...state, match: { ...match, phase: debate } };
      }
      case 'pause-debate':
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt !== null ||
            (round.seconds > 0 && action.now >= deadline(round, phase))
         )
            return state;
         return { ...state, match: { ...match, phase: { ...phase, pausedAt: action.now } } };
      case 'resume-debate':
         if (phase.kind === 'word')
            return { ...state, match: { ...match, phase: resumeDebate(phase.resume, action.now) } };
         if (phase.kind !== 'debate' || phase.pausedAt === null || phase.pending) return state;
         return { ...state, match: { ...match, phase: resumeDebate(phase, action.now) } };
      case 'expel': {
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt === null ||
            phase.pending ||
            (round.voteSeconds > 0 && action.now >= phase.pausedAt + round.voteSeconds * 1000) ||
            !matchStatus(match).players.some(({ id }) => id === action.id)
         )
            return state;
         const updated: Match = {
            ...match,
            expelled: [...expelled, action.id],
            phase: { ...phase, pending: action.id },
         };
         const { outcome } = matchStatus(updated);
         return outcome ? finish(state, updated, outcome, null, [action.id]) : { ...state, match: updated };
      }
      case 'resolve-expulsion': {
         if (phase.kind !== 'debate' || !phase.pending) return state;
         if (action.guessed && !round.impostorGuess) return state;
         if (action.guessed && round.impostorIds.includes(phase.pending)) {
            return finishGuess(state, match, phase.pending);
         }
         const { outcome } = matchStatus(match);
         if (outcome) return finish(state, match, outcome);
         return {
            ...state,
            match: {
               ...match,
               phase: resumeDebate(phase, action.now),
            },
         };
      }
      case 'vote':
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt !== null ||
            round.seconds === 0 ||
            action.now < deadline(round, phase)
         )
            return state;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'vote',
                  final: true,
                  ballots: null,
                  selected: [],
                  until: round.voteSeconds > 0 ? action.now + round.voteSeconds * 1000 : null,
                  resume: { ...phase, pausedAt: action.now },
               },
            },
         };
      case 'vote-timeout': {
         const until =
            phase.kind === 'vote'
               ? phase.until
               : phase.kind === 'debate' &&
                   phase.pausedAt !== null &&
                   !phase.pending &&
                   round.voteSeconds > 0
                 ? phase.pausedAt + round.voteSeconds * 1000
                 : null;
         if (until === null || action.now < until) return state;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'ready',
                  until: action.now + COUNTDOWN_SECONDS * 1000,
                  resume:
                     phase.kind === 'vote' ? phase.resume : phase.kind === 'debate' ? phase : null,
                  reason: 'vote-timeout',
               },
            },
         };
      }
      case 'confirm-vote': {
         const remaining = matchStatus(match);
         if (
            phase.kind !== 'vote' ||
            (phase.until !== null && action.now >= phase.until) ||
            action.ids.length !== remaining.impostorIds.length ||
            new Set(action.ids).size !== action.ids.length ||
            !action.ids.every((id) => remaining.players.some((player) => player.id === id))
         )
            return state;
         const updated: Match = {
            ...match,
            expelled: [...expelled, ...action.ids],
         };
         return matchStatus(updated).impostorIds.length
            ? finish(state, updated, { winner: 'impostores', reason: 'tiempo' }, null, action.ids)
            : finish(state, updated, { winner: 'civiles', reason: 'atrapados' }, null, action.ids);
      }
      case 'open-word': {
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt !== null ||
            (!phase.overtime && round.seconds > 0 && action.now >= deadline(round, phase))
         )
            return state;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'word',
                  resume: { ...phase, pausedAt: action.now },
               },
            },
         };
      }
      case 'confirm-word': {
         if (phase.kind !== 'word' || (action.announced && !round.impostorGuess)) return state;
         const { players, impostorIds } = matchStatus(match);
         if (!players.some(({ id }) => id === action.id)) return state;
         const impostor = impostorIds.includes(action.id);
         if (impostor && action.announced) {
            return finishGuess(state, match, action.id);
         }
         return finish(state, match, {
            winner: impostor ? 'civiles' : 'impostores',
            reason: 'dicha',
            speakerId: action.id,
         });
      }
   }
}

/**
 * Resumes the debate without counting time spent on a paused action.
 * @param debate The paused debate.
 * @param now The time at which the host resumed play.
 * @returns The running debate with its remaining time preserved.
 */
function resumeDebate(debate: Debate, now: number): Debate {
   const pausedFor = Math.max(0, now - (debate.pausedAt ?? now));
   return { ...debate, startedAt: debate.startedAt + pausedFor, pausedAt: null, pending: null };
}

/**
 * Applies a setup, ranking or round action.
 * @param state The current game session.
 * @param action The event requested by the active screen.
 * @returns The next game session.
 */
export function reduceGame(state: GameState, action: GameAction): GameState {
   const { data, match } = state;
   const { setup } = data;
   switch (action.type) {
      case 'create-package':
         if (
            match ||
            state.rankingOpen ||
            packageProblem(action.pack, getPackages(data.customPackages))
         )
            return state;
         return {
            ...state,
            data: {
               ...data,
               customPackages: [
                  ...data.customPackages,
                  {
                     ...action.pack,
                     name: action.pack.name.trim(),
                     words: action.pack.words.map(({ word, hint }) => ({
                        word: word.trim(),
                        hint: hint.trim(),
                     })),
                  },
               ],
               setup: {
                  ...setup,
                  packageIds: togglePackageSelection(setup.packageIds, action.pack.id),
               },
            },
         };
      case 'setup':
         return {
            ...state,
            data: {
               ...data,
               completedRounds: action.patch.roundLimit === 0 ? 0 : data.completedRounds,
               setup: {
                  ...setup,
                  ...action.patch,
                  expulsionsPerVote: expulsionsFor(
                     setup.players.length,
                     action.patch.expulsionsPerVote ?? setup.expulsionsPerVote
                  ),
                  seconds:
                     action.patch.seconds === 0
                        ? null
                        : action.patch.seconds === undefined
                          ? setup.seconds
                          : action.patch.seconds,
                  packageIds: normalizePackageSelection(
                     action.patch.packageIds ?? setup.packageIds
                  ),
               },
            },
         };
      case 'add-player':
         if (
            setup.players.length >= MAX_PLAYERS ||
            setup.players.some(({ id }) => id === action.player.id)
         )
            return state;
         return {
            ...state,
            data: {
               ...data,
               setup: {
                  ...setup,
                  players: [
                     ...setup.players,
                     {
                        ...action.player,
                        name: action.player.name.trim().slice(0, MAX_NAME).trimEnd(),
                     },
                  ],
               },
            },
         };
      case 'rename-player': {
         const player = setup.players.find(({ id }) => id === action.id);
         const name = action.name.trim().slice(0, MAX_NAME).trimEnd();
         if (!player || player.name === name) return state;
         const ranking =
            Object.hasOwn(data.ranking, player.id) && name
               ? { ...data.ranking, [player.id]: { ...data.ranking[player.id], name } }
               : data.ranking;
         return {
            ...state,
            data: {
               ...data,
               ranking,
               setup: {
                  ...setup,
                  players: setup.players.map((p) => (p.id === player.id ? { ...p, name } : p)),
               },
            },
         };
      }
      case 'remove-player': {
         if (setup.players.length <= MIN_PLAYERS) return state;
         const players = setup.players.filter(({ id }) => id !== action.id);
         return {
            ...state,
            data: {
               ...data,
               setup: {
                  ...setup,
                  players,
                  expulsionsPerVote: expulsionsFor(players.length, setup.expulsionsPerVote),
               },
            },
         };
      }
      case 'reset-ranking':
         return state.rankingOpen && !match
            ? { ...state, data: { ...data, ranking: {}, completedRounds: 0 } }
            : state;
      case 'reset-data':
         return state.rankingOpen && !match
            ? { ...initialState(defaultGameData()), rankingOpen: true }
            : state;
      case 'ranking':
         if (action.open && match?.phase.kind === 'result' && seriesComplete(data)) {
            return { ...state, match: null, rankingOpen: true };
         }
         if (!action.open && !match && seriesComplete(data)) return resetSeries(data);
         return !match ? { ...state, rankingOpen: action.open } : state;
      case 'start': {
         if (state.rankingOpen || (match && match.phase.kind !== 'result')) return state;
         if (seriesComplete(data)) {
            if (match || setupProblem(data)) return state;
            return reduceGame(resetSeries(data), action);
         }
         const continuing = match?.phase.kind === 'result';
         const configuration = continuing
            ? { ...data, setup: { ...setup, packageIds: match.round.packageIds } }
            : data;
         if (setupProblem(configuration)) return match ? { ...state, match: null } : state;
         const roundNumber = state.roundNumber + 1;
         const { round, usedWords } = dealRound(
            configuration,
            state.usedWords,
            roundNumber,
            action.seed
         );
         return {
            ...state,
            roundNumber,
            usedWords: continuing ? usedWords : state.usedWords,
            match: {
               round,
               expelled: [],
               tally: [],
               absent: [],
               phase: continuing
                  ? { kind: 'reveal', index: 0, visible: false, seen: false }
                  : { kind: 'packages' },
            },
         };
      }
      case 'quit':
         if (seriesComplete(data) && (!match || match.phase.kind === 'result')) {
            return resetSeries(data);
         }
         return { ...state, match: null, rankingOpen: false };
      default:
         return play(state, action);
   }
}
