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
   mostVoted,
   recordRound,
   scoreRound,
   seriesComplete,
   setupProblem,
   votesFor,
} from './rules';
import { defaultGameData } from './storage';
import type {
   Absence,
   Debate,
   GameData,
   GameState,
   Match,
   Outcome,
   Player,
   RoundPhase,
   Setup,
   Vote,
   VoteMode,
} from './types';
import { closestSurvivors, PODIUM_STEP_MS, voteStatus, voteTotals } from './voting';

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
   | { type: 'select-packages'; packageIds: string[] }
   | { type: 'select-player'; id: string }
   | { type: 'announce-guess'; announced: boolean }
   | { type: 'confirm-packages'; packageIds: string[]; seed: number }
   | { type: 'toggle-role' }
   | { type: 'see-role' }
   | { type: 'next-role'; now: number }
   | { type: 'begin-debate'; now: number }
   | { type: 'open-vote' | 'resume-debate'; now: number }
   | { type: 'set-vote-mode'; mode: VoteMode; now: number }
   | { type: 'accept-turn'; id: string; now: number }
   | { type: 'advance-podium'; visible: number; now: number }
   | { type: 'open-absence' | 'close-absence'; now: number }
   | { type: 'withdraw'; id: string }
   | { type: 'resolve-expulsion'; guesserId: string | null; now: number }
   | { type: 'vote'; now: number }
   | { type: 'select-suspect'; id: string; now: number }
   | { type: 'confirm-vote' | 'vote-timeout'; now: number; seed: number }
   | { type: 'open-word'; now: number }
   | { type: 'confirm-word'; id: string; announced: boolean; now: number };

type MatchAction = Extract<
   GameAction,
   {
      type:
         | 'confirm-packages'
         | 'select-packages'
         | 'select-player'
         | 'announce-guess'
         | 'toggle-role'
         | 'see-role'
         | 'next-role'
         | 'begin-debate'
         | 'open-vote'
         | 'set-vote-mode'
         | 'accept-turn'
         | 'advance-podium'
         | 'resume-debate'
         | 'open-absence'
         | 'close-absence'
         | 'withdraw'
         | 'select-suspect'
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
   return {
      data,
      match: null,
      suspendedAt: null,
      rankingOpen: false,
      roundNumber: 0,
      usedWords: [],
   };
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
 * @param now The moment scoring was confirmed.
 * @param guesserId The player who guessed the word, when applicable.
 * @param endingVote The players expelled by the deciding vote, if applicable.
 * @returns The result phase and updated standings.
 */
function finish(
   state: GameState,
   match: Match,
   outcome: Outcome,
   now: number,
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
      match: {
         ...match,
         phase: {
            kind: 'result',
            end,
            revealUntil: match.phase.kind === 'podium' ? now : now + COUNTDOWN_SECONDS * 1000,
         },
      },
   };
}

/**
 * Finishes a match when a valid impostor guesses the secret word.
 * @param state The current session.
 * @param match The match and its current expulsions.
 * @param id The impostor who guessed the word.
 * @param now The moment the guess was confirmed.
 * @returns The finished match with its credited guess.
 */
function finishGuess(state: GameState, match: Match, id: string, now: number): GameState {
   return finish(state, match, { winner: 'impostores', reason: 'adivinada' }, now, id);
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
 * Restores the interrupted phase with the remaining players and time.
 * @param match The round after the absence decision.
 * @param phase The paused activity and confirmed departure, if any.
 * @param now The time at which the host continued.
 * @returns The adjusted phase.
 */
function afterAbsence(match: Match, phase: Absence, now: number): RoundPhase {
   const { resume, removed } = phase;
   const delay = Math.max(0, now - phase.pausedAt);
   if (resume.kind === 'debate') return { ...resume, startedAt: resume.startedAt + delay };
   if (resume.kind === 'vote') {
      const ballots =
         resume.ballots && removed
            ? resume.ballots
                 .filter(({ voterId }) => voterId !== removed)
                 .map(({ voterId, choices }) => ({
                    voterId,
                    choices: choices.filter((id) => id !== removed),
                 }))
            : resume.ballots;
      const { limit } = voteStatus(match, resume);
      const previous = { ...match, absent: match.absent.filter((id) => id !== removed) };
      const changedTurn = removed && voteStatus(previous, resume).voter?.id === removed;
      const complete = ballots && ballots.length >= matchStatus(match).players.length;
      return {
         ...resume,
         ballots,
         step: complete ? 'ballot' : changedTurn ? 'pass' : resume.step,
         until: changedTurn || complete || resume.until === null ? null : resume.until + delay,
         selected: changedTurn
            ? []
            : resume.selected.filter((id) => id !== removed).slice(0, limit),
      };
   }
   if (!removed) return resume;
   const players = matchStatus(match).players;
   const index = match.round.players
      .filter(({ id }) => id === removed || !match.absent.includes(id))
      .findIndex(({ id }) => id === removed);
   return index === resume.index
      ? revealAt(index, players.length, now)
      : { ...resume, index: resume.index - Number(index < resume.index) };
}

/**
 * Advances a voting turn or resolves the entire ballot at once.
 * @param state The active session.
 * @param match The eligible participants and round rules.
 * @param phase The current ballot.
 * @param action The confirmation or expiration event.
 * @returns The next vote, resumed debate or result.
 */
function settleVote(
   state: GameState,
   match: Match,
   phase: Vote,
   action: Extract<MatchAction, { type: 'confirm-vote' | 'vote-timeout' }>
): GameState {
   const { now, seed } = action;
   if (phase.step !== 'ballot') return state;
   const expired = phase.until !== null && now >= phase.until;
   if (expired !== (action.type === 'vote-timeout')) return state;
   const { players, candidates, required, voter, limit } = voteStatus(match, phase);
   const choices = expired ? [] : phase.selected;
   if (
      choices.length > limit ||
      candidates.filter(({ id }) => choices.includes(id)).length !== choices.length
   )
      return state;
   let ids = choices;
   if (phase.ballots) {
      if (voter && !expired && !choices.length) return state;
      const ballots = voter ? [...phase.ballots, { voterId: voter.id, choices }] : phase.ballots;
      if (ballots.length < players.length) {
         return {
            ...state,
            match: {
               ...match,
               phase: { ...phase, ballots, selected: [], step: 'pass', until: null },
            },
         };
      }
      const ranking = voteTotals(ballots);
      const top = mostVoted(ranking, required, seed);
      ids = top.map(({ id }) => id);
      if (ids.length) {
         const safe = closestSurvivors(players, ranking, ids);
         return {
            ...state,
            match: {
               ...match,
               expelled: [...ids, ...match.expelled],
               tally: [...top, ...match.tally],
               phase: {
                  kind: 'podium',
                  safe,
                  ids,
                  visible: 1,
                  until: now + PODIUM_STEP_MS,
                  resume: phase.resume,
               },
            },
         };
      }
   } else if (!expired && choices.length !== required) return state;
   if (!ids.length) {
      return {
         ...state,
         match: {
            ...match,
            phase: {
               kind: 'ready',
               until: now + COUNTDOWN_SECONDS * 1000,
               resume: phase.resume,
               reason: 'vote-timeout',
            },
         },
      };
   }
   const updated = { ...match, expelled: [...ids, ...match.expelled] };
   const { outcome } = matchStatus(updated);
   if (phase.final && outcome?.winner !== 'civiles')
      return finish(state, updated, { winner: 'impostores', reason: 'tiempo' }, now, null, ids);
   if (outcome) return finish(state, updated, outcome, now, null, ids);
   const revealUntil = now + COUNTDOWN_SECONDS * 1000;
   return {
      ...state,
      match: { ...updated, phase: { ...phase.resume, pending: ids, revealUntil } },
   };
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
   const { phase, round } = match;

   switch (action.type) {
      case 'select-packages': {
         if (phase.kind !== 'packages') return state;
         const packageIds = normalizePackageSelection(action.packageIds);
         return {
            ...state,
            data: { ...state.data, setup: { ...state.data.setup, packageIds } },
            match: { ...match, round: { ...round, packageIds } },
         };
      }
      case 'select-player':
         if (phase.kind !== 'word' && phase.kind !== 'absence') return state;
         if (!matchStatus(match).players.some(({ id }) => id === action.id)) return state;
         return { ...state, match: { ...match, phase: { ...phase, selected: action.id } } };
      case 'announce-guess':
         if (phase.kind !== 'word' || !round.impostorGuess) return state;
         return { ...state, match: { ...match, phase: { ...phase, announced: action.announced } } };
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
            data: {
               ...state.data,
               setup: { ...state.data.setup, packageIds: dealt.round.packageIds },
            },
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
      case 'open-absence': {
         if (phase.kind !== 'reveal' && phase.kind !== 'debate' && phase.kind !== 'vote')
            return state;
         if (
            phase.kind === 'debate' &&
            (phase.pending || (!phase.overtime && action.now >= deadline(round, phase)))
         )
            return state;
         if (phase.kind === 'vote' && phase.until !== null && action.now >= phase.until)
            return state;
         const resume = phase.kind === 'reveal' ? { ...phase, visible: false } : phase;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'absence',
                  pausedAt: action.now,
                  resume,
                  removed: null,
                  selected: null,
               },
            },
         };
      }
      case 'withdraw': {
         if (
            phase.kind !== 'absence' ||
            phase.removed !== null ||
            !matchStatus(match).players.some(({ id }) => id === action.id)
         )
            return state;
         return {
            ...state,
            match: {
               ...match,
               absent: [...match.absent, action.id],
               phase: { ...phase, removed: action.id },
            },
         };
      }
      case 'close-absence': {
         if (phase.kind !== 'absence') return state;
         const { outcome } = matchStatus(match);
         return outcome
            ? finish(state, match, outcome, action.now)
            : {
                 ...state,
                 match: { ...match, phase: afterAbsence(match, phase, action.now) },
              };
      }
      case 'open-vote':
      case 'vote': {
         if (phase.kind !== 'debate' || phase.pausedAt !== null) return state;
         const final = round.seconds > 0 && action.now >= deadline(round, phase);
         if (final !== (action.type === 'vote')) return state;
         const choose = !final && round.turnVoting;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  kind: 'vote',
                  final,
                  step: choose ? 'choose' : 'ballot',
                  ballots: null,
                  selected: [],
                  until:
                     !choose && round.voteSeconds > 0
                        ? action.now + round.voteSeconds * 1000
                        : null,
                  resume: { ...phase, pausedAt: action.now },
               },
            },
         };
      }
      case 'set-vote-mode': {
         const byTurns = action.mode === 'turns';
         if (phase.kind !== 'vote' || phase.step !== 'choose' || phase.final || !round.turnVoting)
            return state;
         return {
            ...state,
            match: {
               ...match,
               phase: {
                  ...phase,
                  step: byTurns ? 'pass' : 'ballot',
                  ballots: byTurns ? [] : null,
                  until:
                     !byTurns && round.voteSeconds ? action.now + round.voteSeconds * 1000 : null,
               },
            },
         };
      }
      case 'accept-turn': {
         if (
            phase.kind !== 'vote' ||
            phase.step !== 'pass' ||
            voteStatus(match, phase).voter?.id !== action.id
         )
            return state;
         const until = round.voteSeconds ? action.now + round.voteSeconds * 1000 : null;
         return { ...state, match: { ...match, phase: { ...phase, step: 'ballot', until } } };
      }
      case 'advance-podium': {
         if (phase.kind !== 'podium' || phase.until === null || phase.visible !== action.visible)
            return state;
         const visible = phase.visible + 1;
         const until =
            visible < phase.ids.length + phase.safe.length ? action.now + PODIUM_STEP_MS : null;
         return { ...state, match: { ...match, phase: { ...phase, visible, until } } };
      }
      case 'resume-debate':
         if (phase.kind !== 'word' && (phase.kind !== 'vote' || phase.final)) return state;
         return { ...state, match: { ...match, phase: resumeDebate(phase.resume, action.now) } };
      case 'resolve-expulsion': {
         if (phase.kind !== 'podium' && phase.kind !== 'debate') return state;
         if (phase.kind === 'podium' && phase.until !== null) return state;
         const ids = phase.kind === 'podium' ? phase.ids : phase.pending;
         if (!ids) return state;
         if (phase.kind === 'podium') {
            const { outcome } = matchStatus(match);
            if (outcome) return finish(state, match, outcome, action.now, null, ids);
         }
         const { guesserId } = action;
         if (guesserId !== null) {
            return round.impostorGuess &&
               ids.includes(guesserId) &&
               round.impostorIds.includes(guesserId)
               ? finishGuess(state, match, guesserId, action.now)
               : state;
         }
         return {
            ...state,
            match: {
               ...match,
               phase: resumeDebate(phase.kind === 'podium' ? phase.resume : phase, action.now),
            },
         };
      }
      case 'select-suspect': {
         if (
            phase.kind !== 'vote' ||
            phase.step !== 'ballot' ||
            (phase.until !== null && action.now >= phase.until)
         )
            return state;
         const { candidates, limit, voter } = voteStatus(match, phase);
         if ((phase.ballots && !voter) || !candidates.some(({ id }) => id === action.id))
            return state;
         const { selected } = phase;
         const next = selected.includes(action.id)
            ? selected.filter((id) => id !== action.id)
            : limit === 1
              ? [action.id]
              : [...selected, action.id];
         if (next.length > limit) return state;
         return { ...state, match: { ...match, phase: { ...phase, selected: next } } };
      }
      case 'vote-timeout':
      case 'confirm-vote':
         if (phase.kind !== 'vote') return state;
         return settleVote(state, match, phase, action);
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
                  selected: null,
                  announced: false,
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
            return finishGuess(state, match, action.id, action.now);
         }
         return finish(
            state,
            match,
            {
               winner: impostor ? 'civiles' : 'impostores',
               reason: 'dicha',
               speakerId: action.id,
            },
            action.now
         );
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
   return {
      ...debate,
      startedAt: debate.startedAt + pausedFor,
      pausedAt: null,
      pending: null,
      revealUntil: undefined,
   };
}

/**
 * Applies a setup, ranking or round action.
 * @param state The current game session.
 * @param action The event requested by the active screen.
 * @returns The next game session.
 */
export function reduceGame(state: GameState, action: GameAction): GameState {
   if (state.suspendedAt !== null && action.type !== 'quit') return state;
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
                  votesPerPlayer: votesFor(
                     setup.players.length,
                     action.patch.votesPerPlayer ?? setup.votesPerPlayer
                  ),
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
                  votesPerPlayer: votesFor(players.length, setup.votesPerPlayer),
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
         return { ...state, match: null, suspendedAt: null, rankingOpen: false };
      default:
         return play(state, action);
   }
}
