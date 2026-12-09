import type { Game } from '../domain/entities';
import type { MatchHistoryEntry } from './hooks/useMatchHistory';

/**
 * Jeux récents : les jeux des parties terminées, dédupliqués dans l'ordre de
 * l'historique. Sans historique, les premiers jeux du catalogue sont utilisés.
 */
export function selectRecentGames(
  history: readonly MatchHistoryEntry[],
  games: readonly Game[],
  limit = 6,
): Game[] {
  const seen = new Set<string>();
  const recent: Game[] = [];

  for (const entry of history) {
    if (seen.has(entry.game.id)) {
      continue;
    }
    seen.add(entry.game.id);
    recent.push(entry.game);
  }

  const source = recent.length > 0 ? recent : games;
  return source.slice(0, limit);
}

/** Tire un jeu au hasard dans le catalogue, ou `null` si celui-ci est vide. */
export function pickRandomGame(
  games: readonly Game[],
  random: () => number = Math.random,
): Game | null {
  if (games.length === 0) {
    return null;
  }

  const index = Math.min(
    games.length - 1,
    Math.floor(random() * games.length),
  );
  return games[index] ?? null;
}
