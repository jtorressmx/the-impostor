import type { Category } from './categories';
export type Player = { id: string; name: string };

type VotingRules = {
   turnVoting: boolean;
   votesPerPlayer: number;
   liveTally: boolean;
};

export type Setup = VotingRules & {
   players: Player[];
   impostors: number;
   expulsionsPerVote: number;
   seconds: number | null;
   roundLimit: number;
   impostorHint: boolean;
   impostorGuess: boolean;
   backgroundPlay: boolean;
   voteSeconds: number;
   packageIds: string[];
};

export type Stats = {
   points: number;
   played: number;
   impostor: number;
   wins: number;
   guesses: number;
};

export type Ranking = Record<string, Stats & { name: string }>;
export type Standing = Player & Stats;
export type GameData = {
   setup: Setup;
   ranking: Ranking;
   recentImpostors: string[][];
   completedRounds: number;
   customPackages: Category[];
};

export type Round = VotingRules & {
   number: number;
   players: Player[];
   word: string;
   hint: string;
   impostorIds: string[];
   expulsionsPerVote: number;
   starterId: string;
   seconds: number;
   impostorHint: boolean;
   impostorGuess: boolean;
   voteSeconds: number;
   packageIds: string[];
};

export type Outcome = { winner: 'civiles' | 'impostores' } & (
   | { reason: 'atrapados' | 'superados' | 'tiempo' | 'adivinada' }
   | { reason: 'dicha'; speakerId: string }
);

export type RoundEnd = Outcome & {
   guesserId: string | null;
   deltas: Record<string, number>;
   endingVote?: string[];
};
export type Debate = {
   kind: 'debate';
   startedAt: number;
   pausedAt: number | null;
   pending: string[] | null;
   revealUntil?: number;
   extraWordRound?: boolean;
   overtime?: boolean;
};
export type Reveal = { kind: 'reveal'; index: number; visible: boolean; seen: boolean };
export type Ballot = { voterId: string; choices: string[] };
export type VoteCount = { id: string; votes: number; byDraw?: boolean };
export type VoteMode = 'turns' | 'direct';
export type Vote = {
   kind: 'vote';
   step: 'choose' | 'pass' | 'ballot';
   final: boolean;
   ballots: Ballot[] | null;
   selected: string[];
   until: number | null;
   resume: Debate;
};
export type VotePodium = {
   kind: 'podium';
   safe: VoteCount[];
   ids: string[];
   visible: number;
   until: number | null;
   resume: Debate;
};
export type Absence = {
   kind: 'absence';
   resume: Reveal | Debate | Vote;
   pausedAt: number;
   removed: string | null;
   selected: string | null;
};
export type WordReport = {
   kind: 'word';
   resume: Debate;
   selected: string | null;
   announced: boolean;
};
export type RoundPhase =
   | { kind: 'packages' }
   | Reveal
   | { kind: 'ready'; until: number; resume: Debate | null; reason?: 'vote-timeout' }
   | Debate
   | WordReport
   | Vote
   | VotePodium
   | Absence
   | { kind: 'result'; end: RoundEnd; revealUntil: number };
export type Match = {
   round: Round;
   expelled: string[];
   tally: VoteCount[];
   absent: string[];
   phase: RoundPhase;
};

export type GameState = {
   data: GameData;
   suspendedAt: number | null;
   match: Match | null;
   rankingOpen: boolean;
   roundNumber: number;
   usedWords: string[];
};
