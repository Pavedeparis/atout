import type { Game, Match } from '../domain/entities';
import { computeMatchRanking } from '../domain/rules/scoringRules';
import type { MatchHistoryEntry } from './hooks/useMatchHistory';

/** Ligne d'historique enrichie du vainqueur calculé par le domaine. */
export interface MatchHistoryRow extends MatchHistoryEntry {
  winnerName: string | null;
  winnerScore: number | null;
}

export interface MatchHistoryStats {
  rounds: number;
  favoriteGame: Game | null;
  favoriteGameCount: number;
  championId: string | null;
  championWins: number;
  /** Nombre de parties terminées par jour, du lundi au dimanche. */
  activity: number[];
  activityMax: number;
}

/**
 * Prépare les lignes de l'historique. Seul le classement vient du domaine ;
 * la résolution des noms reste une affaire de présentation.
 */
export function buildHistoryRows(
  history: readonly MatchHistoryEntry[],
  playerNames: ReadonlyMap<string, string>,
): MatchHistoryRow[] {
  return history.map((entry) => {
    const standings = computeMatchRanking(entry.game, entry.match);
    const winner = standings.find((standing) => standing.is_winner);

    return {
      ...entry,
      winnerName: winner
        ? (playerNames.get(winner.player_id) ?? winner.player_id)
        : null,
      winnerScore: winner?.score ?? null,
    };
  });
}

/** Compte les manches de toutes les parties terminées. */
export function countRounds(history: readonly MatchHistoryEntry[]): number {
  return history.reduce(
    (total, entry) => total + entry.match.rounds.length,
    0,
  );
}

/**
 * Restaure les joueurs d’une table dans l’ordre des places pour un replay.
 * Les joueurs supprimés sont ignorés ; l’effectif reste plafonné.
 */
export function selectReplayPlayerIds(
  match: Match,
  knownPlayerIds: readonly string[],
  playersMax: number,
): string[] {
  const knownPlayers = new Set(knownPlayerIds);
  const participants = Array.isArray(match.participants)
    ? match.participants
    : [];

  return [...participants]
    .sort((a, b) => a.seat - b.seat)
    .map((participant) => participant.player_id)
    .filter((playerId) => knownPlayers.has(playerId))
    .slice(0, playersMax);
}

/**
 * Calcule les chiffres du carnet à partir des seules parties terminées :
 * jeu favori, joueur le plus victorieux et activité hebdomadaire.
 */
export function buildHistoryStats(
  history: readonly MatchHistoryEntry[],
): MatchHistoryStats {
  const gameCounts = new Map<string, { game: Game; count: number }>();
  const wins = new Map<string, number>();
  const activity = [0, 0, 0, 0, 0, 0, 0];

  for (const entry of history) {
    const currentGame = gameCounts.get(entry.game.id);
    gameCounts.set(entry.game.id, {
      game: entry.game,
      count: (currentGame?.count ?? 0) + 1,
    });

    for (const standing of computeMatchRanking(entry.game, entry.match)) {
      if (standing.is_winner) {
        wins.set(
          standing.player_id,
          (wins.get(standing.player_id) ?? 0) + 1,
        );
      }
    }

    const weekday = (new Date(entry.match.updated_at).getDay() + 6) % 7;
    if (Number.isInteger(weekday) && weekday >= 0 && weekday < 7) {
      activity[weekday] += 1;
    }
  }

  const favoriteGame = [...gameCounts.values()].sort(
    (a, b) => b.count - a.count,
  )[0];
  const champion = [...wins.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    rounds: countRounds(history),
    favoriteGame: favoriteGame?.game ?? null,
    favoriteGameCount: favoriteGame?.count ?? 0,
    championId: champion?.[0] ?? null,
    championWins: champion?.[1] ?? 0,
    activity,
    activityMax: Math.max(...activity, 1),
  };
}
