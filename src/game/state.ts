import {
   COUNTDOWN_SECONDS,
   deadline,
   dealRound,
   matchStatus,
   MAX_NAME,
   MAX_PLAYERS,
   MIN_PLAYERS,
   recordRound,
   scoreRound,
   seriesComplete,
   setupProblem,
   standings,
} from './rules';
import { defaultGameData } from './storage';
import type { Debate, GameData, GameState, Match, Outcome, Player, Setup } from './types';

export type GameAction =
   | { type: 'setup'; patch: Partial<Omit<Setup, 'players'>> }
   | { type: 'add-player'; player: Player }
   | { type: 'rename-player'; id: string; name: string }
   | { type: 'remove-player'; id: string }
   | { type: 'reset-ranking' }
   | { type: 'reset-data' }
   | { type: 'ranking'; open: boolean }
   | { type: 'start'; seed: number }
   | { type: 'new-series' }
   | { type: 'quit' }
   | { type: 'toggle-role' }
   | { type: 'see-role' }
   | { type: 'next-role'; now: number }
   | { type: 'begin-debate'; now: number }
   | { type: 'pause-debate' | 'resume-debate'; now: number }
   | { type: 'expel'; id: string }
   | { type: 'resolve-expulsion'; guessed: boolean; now: number }
   | { type: 'vote'; now: number }
   | { type: 'confirm-vote'; id: string }
   | { type: 'guess'; id: string; now: number }
   | { type: 'verdict' };

type MatchAction = Extract<
   GameAction,
   {
      type:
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
         | 'guess'
         | 'verdict';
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
 * @returns The result phase and updated standings.
 */
function finish(
   state: GameState,
   match: Match,
   outcome: Outcome,
   guesserId: string | null = null
): GameState {
   const end = scoreRound(match.round, outcome, guesserId);
   const previousLeaders = standings(state.data)
      .slice(0, 3)
      .map(({ id }) => id);
   return {
      ...state,
      data: {
         ...recordRound(state.data, match.round, end),
         completedRounds: state.data.completedRounds + Number(state.data.setup.roundLimit > 0),
      },
      match: { ...match, phase: { kind: 'result', end, previousLeaders } },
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
         const next = phase.index + 1;
         return {
            ...state,
            match: {
               ...match,
               phase:
                  next < round.players.length
                     ? { kind: 'reveal', index: next, seen: false, visible: false }
                     : {
                          kind: 'ready',
                          until: action.now + COUNTDOWN_SECONDS * 1000,
                          resume: null,
                       },
            },
         };
      }
      case 'begin-debate': {
         if (phase.kind !== 'ready' || action.now < phase.until) return state;
         const debate: Debate = phase.resume
            ? resumeDebate(phase.resume, action.now)
            : { kind: 'debate', startedAt: action.now, pausedAt: null, pending: null };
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
         if (phase.kind !== 'debate' || phase.pausedAt === null || phase.pending) return state;
         return { ...state, match: { ...match, phase: resumeDebate(phase, action.now) } };
      case 'expel':
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt === null ||
            phase.pending ||
            !matchStatus(match).players.some(({ id }) => id === action.id)
         )
            return state;
         return {
            ...state,
            match: {
               ...match,
               expelled: [...expelled, action.id],
               phase: { ...phase, pending: action.id },
            },
         };
      case 'resolve-expulsion': {
         if (phase.kind !== 'debate' || !phase.pending) return state;
         if (action.guessed && round.impostorIds.includes(phase.pending)) {
            return finishGuess(state, match, phase.pending);
         }
         const { outcome } = matchStatus(match);
         if (outcome) return finish(state, match, outcome);
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'ready',
                  until: action.now + COUNTDOWN_SECONDS * 1000,
                  resume: phase,
               },
            },
         };
      }
      case 'vote':
         if (
            phase.kind !== 'debate' ||
            phase.pausedAt !== null ||
            (round.seconds > 0 && action.now < deadline(round, phase))
         )
            return state;
         return { ...state, match: { ...match, phase: { kind: 'vote' } } };
      case 'confirm-vote':
         if (
            phase.kind !== 'vote' ||
            !matchStatus(match).players.some(({ id }) => id === action.id)
         )
            return state;
         return {
            ...state,
            match: {
               ...match,
               expelled: [...expelled, action.id],
               phase: { kind: 'verdict', votedId: action.id },
            },
         };
      case 'guess': {
         const allowed =
            phase.kind === 'debate' &&
            phase.pausedAt === null &&
            (round.seconds === 0 || action.now < deadline(round, phase));
         return allowed && matchStatus(match).impostorIds.includes(action.id)
            ? finishGuess(state, match, action.id)
            : state;
      }
      case 'verdict':
         if (phase.kind !== 'verdict') return state;
         return matchStatus(match).impostorIds.length
            ? finish(state, match, { winner: 'impostores', reason: 'tiempo' })
            : finish(state, match, { winner: 'civiles', reason: 'atrapados' });
   }
}

/**
 * Resumes the debate without counting time spent on an expulsion vote.
 * @param debate The paused debate.
 * @param now The time at which the vote was closed or resolved.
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
      case 'setup':
         return {
            ...state,
            data: {
               ...data,
               completedRounds: action.patch.roundLimit === 0 ? 0 : data.completedRounds,
               setup: { ...setup, ...action.patch },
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
      case 'remove-player':
         if (setup.players.length <= MIN_PLAYERS) return state;
         return {
            ...state,
            data: {
               ...data,
               setup: { ...setup, players: setup.players.filter(({ id }) => id !== action.id) },
            },
         };
      case 'reset-ranking':
         return state.rankingOpen && !match
            ? { ...state, data: { ...data, ranking: {}, completedRounds: 0 } }
            : state;
      case 'reset-data':
         return state.rankingOpen && !match
            ? { ...initialState(defaultGameData()), rankingOpen: true }
            : state;
      case 'ranking':
         return !match ? { ...state, rankingOpen: action.open } : state;
      case 'new-series':
         return seriesComplete(data) && (!match || match.phase.kind === 'result')
            ? { ...state, data: { ...data, completedRounds: 0 }, match: null }
            : state;
      case 'start': {
         if (seriesComplete(data) || state.rankingOpen || (match && match.phase.kind !== 'result'))
            return state;
         if (setupProblem(data)) return match ? { ...state, match: null } : state;
         const roundNumber = state.roundNumber + 1;
         const { round, usedWords } = dealRound(data, state.usedWords, roundNumber, action.seed);
         return {
            ...state,
            roundNumber,
            usedWords,
            match: {
               round,
               expelled: [],
               phase: { kind: 'reveal', index: 0, visible: false, seen: false },
            },
         };
      }
      case 'quit':
         return { ...state, match: null, rankingOpen: false };
      default:
         return play(state, action);
   }
}
