import type { Game } from '../entities';

export interface RuleCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * Normalise une chaîne de caractères (sans accents, en minuscules, espaces nettoyés)
 * pour la recherche et la comparaison insensibles à la casse et aux diacritiques.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Filtre les jeux selon une requête textuelle et, facultativement, selon un
 * nombre de joueurs. Le tableau d'origine n'est jamais muté. Un nombre de
 * joueurs invalide (nul, négatif ou non entier) est ignoré.
 */
export function filterGames(
  games: readonly Game[],
  query: string,
  playerCount: number | null = null,
): Game[] {
  const normalizedQuery = normalizeText(query);
  const playerFilter =
    typeof playerCount === 'number' &&
    Number.isInteger(playerCount) &&
    playerCount > 0
      ? playerCount
      : null;

  return games.filter((game) => {
    const name = normalizeText(game.name);
    const id = normalizeText(game.id);
    const matchesQuery =
      !normalizedQuery ||
      name.includes(normalizedQuery) ||
      id.includes(normalizedQuery);
    const matchesPlayerCount =
      playerFilter === null ||
      (playerFilter >= game.players_min && playerFilter <= game.players_max);

    return matchesQuery && matchesPlayerCount;
  });
}

/**
 * Vérifie si un nombre de joueurs respecte les bornes inclusives [players_min, players_max]
 * définies sur le jeu.
 */
export function canStartMatch(game: Game, playerCount: number): RuleCheckResult {
  if (!Number.isInteger(playerCount) || playerCount <= 0) {
    return {
      valid: false,
      reason: 'Le nombre de joueurs doit être un entier positif.',
    };
  }

  if (playerCount < game.players_min) {
    return {
      valid: false,
      reason: `Nombre de joueurs insuffisant (minimum : ${game.players_min}).`,
    };
  }

  if (playerCount > game.players_max) {
    return {
      valid: false,
      reason: `Nombre de joueurs trop élevé (maximum : ${game.players_max}).`,
    };
  }

  return { valid: true };
}

/**
 * Retourne le nombre de manches prévu par la configuration du jeu, ou `null`
 * lorsque le jeu n'impose pas de limite de manches.
 */
export function getExpectedRoundsCount(game: Game, playerCount: number): number | null {
  if (!Number.isInteger(playerCount) || playerCount <= 0) {
    return null;
  }

  const roundLimit = game.rules?.round_limit;
  if (!roundLimit) {
    return null;
  }

  switch (roundLimit.type) {
    case 'fixed':
      return Number.isInteger(roundLimit.rounds) && roundLimit.rounds > 0
        ? roundLimit.rounds
        : null;
    case 'per_player':
      return Number.isInteger(roundLimit.rounds) && roundLimit.rounds > 0
        ? roundLimit.rounds * playerCount
        : null;
    case 'by_player_count': {
      const range = roundLimit.ranges.find(
        (candidate) => playerCount >= candidate.min && playerCount <= candidate.max,
      );
      return range && Number.isInteger(range.rounds) && range.rounds > 0
        ? range.rounds
        : null;
    }
    case 'chosen':
      // Le nombre est stocké dans `Match.planned_rounds`, pas dans le jeu.
      return null;
    default: {
      const exhaustiveCheck: never = roundLimit;
      return exhaustiveCheck;
    }
  }
}
