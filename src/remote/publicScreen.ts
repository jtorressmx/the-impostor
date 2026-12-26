import { getPackages } from '../game/categories';
import {
   deadline,
   formatTime,
   matchStatus,
   maxImpostors,
   recommendedSeconds,
   seriesComplete,
   standings,
} from '../game/rules';
import { pauseLabel } from '../game/session';
import type { GameState, Match, Player } from '../game/types';
import { podiumRows, revealedPlayers, voteLabel, voteStatus, voteTotals } from '../game/voting';
import type { PublicPlayer, PublicScreen } from './web/types';

export type DisplayDetail =
   { kind: 'packages'; value: readonly string[] } | { kind: 'countdown'; value: number };

/**
 * Lists the configured package names without the underlying word catalog.
 * @param state The current local session.
 * @param selected The currently checked package identifiers.
 * @returns Public package labels.
 */
function packageNames(state: GameState, selected: readonly string[]): string[] {
   return getPackages(state.data.customPackages)
      .filter((pack) => selected.includes(pack.id))
      .map((pack) => pack.name);
}

/**
 * Limits the shared podium to the players at this table.
 * @param state The phone's session and local scores.
 * @param players The roster for the current or upcoming round.
 * @returns The first three public standings without player identifiers.
 */
function podium(state: GameState, players: Player[]): PublicScreen['standings'] {
   const ids = new Set(players.map((player) => player.id));
   return standings(state.data)
      .filter(({ id }) => ids.has(id))
      .slice(0, 3)
      .map(({ name, points }) => ({ name, points }));
}

/**
 * Builds a voter-facing roster without disclosing hidden roles.
 * @param match The active round.
 * @returns The names and public selection states.
 */
function ballot(match: Match): PublicPlayer[] {
   const selection =
      match.phase.kind === 'vote' && !match.phase.ballots ? match.phase.selected : [];
   return match.round.players.map(({ id, name }) => ({
      name,
      status: match.absent.includes(id)
         ? 'absent'
         : match.expelled.includes(id)
           ? 'out'
           : selection.includes(id)
             ? 'selected'
             : 'playing',
   }));
}

/**
 * Projects public roles for a confirmed group of players.
 * @param match The current round.
 * @param ids The participants whose roles may be shared.
 * @returns The authorized names and roles.
 */
function revealed(match: Match, ids: string[]): PublicPlayer[] {
   const end = match.phase.kind === 'result' ? match.phase.end : undefined;
   return revealedPlayers(match, ids).map(({ id, name, impostor, votes }) => ({
      name,
      status: impostor ? 'impostor' : 'civil',
      detail: [
         end?.reason === 'dicha' && id === end.speakerId ? 'Dijo la palabra' : '',
         end?.guesserId === id ? 'Adivinó la palabra' : '',
         match.absent.includes(id)
            ? 'Ausente'
            : end?.endingVote?.includes(id)
              ? 'Sale ahora'
              : match.expelled.includes(id)
                ? 'Expulsado'
                : '',
         votes,
      ]
         .filter(Boolean)
         .join(' · '),
   }));
}

/**
 * Projects only the information already public on the host phone.
 * @param state The private game session.
 * @param detail The visible screen's transient selection or reveal deadline.
 * @returns A standalone spectator frame containing no private game records.
 */
export function publicScreen(state: GameState, detail: DisplayDetail | null): PublicScreen {
   const { data, match, rankingOpen } = state;
   const { setup } = data;
   const limit = setup.roundLimit;
   const number = limit
      ? Math.min(limit, data.completedRounds + Number(match?.phase.kind !== 'result'))
      : (match?.round.number ?? state.roundNumber + 1);
   const view: PublicScreen = {
      phase: 'lobby',
      round: limit ? `Ronda ${number} de ${limit}` : `Ronda ${number}`,
      title: 'Antes de empezar',
      subtitle: '',
      players: [],
      standings: [],
      settings: [],
      packages: [],
      until: null,
      artwork: null,
   };
   if (match && state.suspendedAt !== null) {
      return {
         ...view,
         phase: 'paused',
         title: 'Partida en pausa',
         subtitle: pauseLabel(match, state.suspendedAt),
      };
   }
   if (!match || rankingOpen || match.phase.kind === 'packages') {
      view.artwork = 'portada';
      if (rankingOpen || seriesComplete(data)) {
         view.phase = 'ranking';
         view.title = seriesComplete(data) ? 'Resultados finales' : 'Clasificación';
         view.standings = standings(data).map(({ name, points }) => ({ name, points }));
         return view;
      }
      const config = match?.round ?? setup;
      const players = config.players;
      const count = match
         ? match.round.impostorIds.length
         : Math.min(setup.impostors, maxImpostors(players.length));
      view.players = players.map(({ name }, index) => ({
         name: name.trim() || `Jugador ${index + 1}`,
         status: 'playing',
      }));
      view.standings = podium(state, players);
      view.settings = [
         { label: 'Jugadores', value: String(players.length) },
         { label: 'Impostores', value: String(count) },
         { label: 'Expulsiones', value: String(config.expulsionsPerVote) },
         { label: 'Por turnos', value: config.turnVoting ? 'Sí' : 'No' },
         ...(config.turnVoting
            ? [
                 { label: 'Votos por persona', value: String(config.votesPerPlayer) },
                 { label: 'Conteo en vivo', value: config.liveTally ? 'Sí' : 'No' },
              ]
            : []),
         {
            label: 'Debate',
            value: formatTime(config.seconds ?? recommendedSeconds(players.length)),
         },
         {
            label: 'Votación',
            value: config.voteSeconds ? formatTime(config.voteSeconds) : 'Sin límite',
         },
         { label: 'Pista', value: config.impostorHint ? 'Sí' : 'No' },
         { label: 'Adivinar', value: config.impostorGuess ? 'Sí' : 'No' },
         { label: 'Rondas', value: limit ? String(limit) : 'Sin límite' },
      ];
      view.packages = packageNames(
         state,
         detail?.kind === 'packages' ? detail.value : config.packageIds
      );
      if (match || detail?.kind === 'packages') {
         view.phase = 'packages';
         view.title = 'Eligiendo paquetes';
      }
      return view;
   }
   const { phase, round, expelled } = match;
   if (phase.kind === 'podium') {
      const rows = podiumRows(match, phase);
      const current = rows[rows.length - 1];
      view.phase = 'podium';
      view.title = current.name + (current.impostor === null ? ' se salva' : ' queda fuera');
      view.subtitle =
         'Recuento de votos · ' + phase.visible + ' de ' + (phase.safe.length + phase.ids.length);
      view.players = rows.map((row) => ({
         name: row.name,
         detail: row.votes,
         status: row.impostor === null ? 'safe' : row.impostor ? 'impostor' : 'civil',
      }));
      return view;
   }
   if (phase.kind === 'vote' && phase.step === 'choose') {
      view.phase = 'vote';
      view.title = '¿Cómo van a votar?';
      view.subtitle = 'Por turnos o expulsión directa';
      return view;
   }
   if (phase.kind === 'word') {
      view.phase = 'debate';
      view.title = 'Debate en pausa';
      view.subtitle = 'Comprobando la palabra';
      return view;
   }
   const { players, required } = matchStatus(match);
   if (phase.kind === 'absence') {
      view.phase = 'absence';
      view.title = phase.removed ? 'Fuera de esta ronda' : 'Ronda en pausa';
      view.subtitle = phase.removed ? 'Sin puntos esta ronda' : 'Revisando una ausencia';
      if (phase.removed) view.players = revealed(match, [phase.removed]);
      return view;
   }
   if (phase.kind === 'reveal') {
      view.phase = 'reveal';
      view.title = 'Repartiendo las cartas';
      view.subtitle = `${phase.index} de ${players.length} turnos completados`;
      view.players = players.map(({ name }, index) => ({
         name,
         status: index < phase.index ? 'ready' : index === phase.index ? 'turn' : 'waiting',
      }));
      return view;
   }
   const starter = players.find(({ id }) => id === round.starterId) ?? players[0];
   if (phase.kind === 'ready') {
      view.phase = 'ready';
      view.title =
         phase.reason === 'vote-timeout' ? 'Otra ronda de palabras' : 'Empieza ' + starter?.name;
      view.subtitle =
         phase.reason === 'vote-timeout'
            ? 'Den una pista más por persona'
            : 'Prepárense para debatir';
      view.until = phase.until;
      return view;
   }
   const pending = phase.kind === 'debate' ? phase.pending : null;
   const hiddenResult = phase.kind === 'result' && phase.end.reason !== 'adivinada';
   if ((pending || hiddenResult) && (detail?.kind !== 'countdown' || detail.value !== 0)) {
      view.phase = 'countdown';
      view.title = pending ? 'Resultado de la votación' : 'Resultado de la ronda';
      view.until = detail?.kind === 'countdown' ? detail.value : null;
      return view;
   }
   if (phase.kind === 'result') {
      const civilians = phase.end.winner === 'civiles';
      view.phase = 'result';
      view.artwork = civilians ? 'civiles_ganan' : 'impostores_ganan';
      view.title = civilians
         ? 'Ganan los civiles'
         : round.impostorIds.filter((id) => !match.absent.includes(id)).length === 1
           ? 'Gana el impostor'
           : 'Ganan los impostores';
      view.subtitle = round.word;
      view.players = revealed(match, [
         ...expelled,
         ...players.map(({ id }) => id),
         ...match.absent,
      ]);
      view.standings = podium(state, round.players);
      return view;
   }
   if (pending) {
      view.phase = 'expulsion';
      view.title = pending.length === 1 ? 'Jugador expulsado' : 'Jugadores expulsados';
      view.players = revealed(match, pending);
      return view;
   }
   if (phase.kind === 'vote' && phase.ballots) {
      const { voter } = voteStatus(match, phase);
      const ranking = round.liveTally ? voteTotals(phase.ballots) : [];
      view.phase = 'poll';
      if (phase.step === 'pass') view.artwork = 'turno';
      view.title = voter
         ? (phase.step === 'pass' ? 'Pasa el celular a ' : 'Turno de ') + voter.name
         : 'Votación completa';
      view.subtitle = `${phase.ballots.length} de ${players.length} turnos completados · ${required === 1 ? 'Sale 1' : 'Salen hasta ' + required}`;
      view.players = ranking.slice(0, Math.max(5, required)).flatMap((count) => {
         const player = players.find(({ id }) => id === count.id);
         return player ? [{ name: player.name, status: 'playing', detail: voteLabel(count) }] : [];
      });
      view.until = phase.until;
      return view;
   }
   view.players = ballot(match);
   if (phase.kind === 'vote') {
      view.phase = 'vote';
      view.title = phase.final ? 'Votación final' : 'Expulsión directa';
      view.subtitle = `Selección · ${view.players.filter((player) => player.status === 'selected').length} de ${required}`;
      view.until = phase.until;
      return view;
   }
   view.phase = 'debate';
   view.title = phase.extraWordRound ? 'Otra ronda de palabras' : 'Debate';
   view.subtitle = phase.extraWordRound
      ? 'Una pista más por persona'
      : expelled.length
        ? ''
        : 'Empieza ' + starter?.name;
   view.until = deadline(round, phase);
   return view;
}
