import { matchStatus } from './rules';
import type { Ballot, Match, Vote, VoteCount } from './types';

/**
 * Computes the next voter, choices and limits for a ballot.
 * @param match The current roster and rules.
 * @param phase The open vote.
 * @returns The active players, voter and eligible choices.
 */
export function voteStatus(match: Match, phase: Vote) {
   const { players, required } = matchStatus({ ...match, phase });
   const voted = new Set(phase.ballots?.map(({ voterId }) => voterId));
   const voter = phase.ballots ? players.find(({ id }) => !voted.has(id)) : undefined;
   const candidates = players.filter(({ id }) => id !== voter?.id);
   const limit = phase.ballots ? 2 : required;
   return { players, required, voter, candidates, limit };
}

/**
 * Counts confirmed choices without disclosing who cast each ballot.
 * @param ballots The completed turns.
 * @returns Positive totals in descending order.
 */
export function voteTotals(ballots: Ballot[]): VoteCount[] {
   const counts = new Map<string, number>();
   for (const { choices } of ballots) {
      for (const id of choices) counts.set(id, (counts.get(id) ?? 0) + 1);
   }
   return Array.from(counts, ([id, votes]) => ({ id, votes })).sort((a, b) => b.votes - a.votes);
}
