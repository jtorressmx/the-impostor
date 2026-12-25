import type { Ballot, VoteCount } from './types';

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
