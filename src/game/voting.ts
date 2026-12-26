import { matchStatus, votesFor } from './rules';
import type { Ballot, Match, Player, Vote, VoteCount, VotePodium } from './types';

export const PODIUM_STEP_MS = 2200;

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
   const limit = phase.ballots ? votesFor(players.length, match.round.votesPerPlayer) : required;
   return { players, required, voter, candidates, limit };
}

/**
 * Picks the two closest survivors and presents the lower vote count first.
 * @param players The players who were eligible for this ballot.
 * @param ranking Positive vote counts from the completed ballot.
 * @param expelled The IDs chosen for expulsion after any tie draw.
 * @returns The saved players, including zero counts when necessary.
 */
export function closestSurvivors(
   players: Player[],
   ranking: VoteCount[],
   expelled: string[]
): VoteCount[] {
   const totals = new Map(ranking.map((entry) => [entry.id, entry.votes]));
   return players
      .filter(({ id }) => !expelled.includes(id))
      .map(({ id }) => ({ id, votes: totals.get(id) ?? 0 }))
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 2)
      .reverse();
}

/**
 * Lists only the public results that have already appeared on the podium.
 * @param match The round and confirmed counts.
 * @param phase The current reveal step.
 * @returns The visible names and counts with roles only for expelled players.
 */
export function podiumRows(match: Match, phase: VotePodium) {
   const saved = phase.safe.slice(0, phase.visible).map((count) => ({
      id: count.id,
      name: match.round.players.find((player) => player.id === count.id)?.name ?? '',
      votes: voteLabel(count),
      impostor: null,
   }));
   const out = [...phase.ids].reverse().slice(0, Math.max(0, phase.visible - phase.safe.length));
   return [...saved, ...revealedPlayers(match, out)];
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

/**
 * Formats a public vote count and the outcome of a tie.
 * @param count The candidate's confirmed total.
 * @returns The visible vote summary.
 */
export function voteLabel(count: VoteCount): string {
   return (
      count.votes + (count.votes === 1 ? ' voto' : ' votos') + (count.byDraw ? ' · Sorteo' : '')
   );
}

/**
 * Looks up the players and public information for a reveal.
 * @param match The current round and vote results.
 * @param ids The participants whose roles may be shown in order.
 * @returns The ordered roles and any public vote totals.
 */
export function revealedPlayers(match: Match, ids: string[]) {
   return ids.flatMap((id) => {
      const player = match.round.players.find((entry) => entry.id === id);
      if (!player) return [];
      const count = match.tally.find((entry) => entry.id === id);
      return [
         {
            ...player,
            impostor: match.round.impostorIds.includes(id),
            votes: count ? voteLabel(count) : '',
         },
      ];
   });
}
