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
 * Filtre les jeux selon une requête textuelle sans muter le tableau d'origine.
 */
export function filterGames(games: readonly Game[], query: string): Game[] {
  const normalizedQuery = normalizeText(query);

  const matches = !normalizedQuery
    ? games
    : games.filter((game) => {
        const name = normalizeText(game.name);
        const id = normalizeText(game.id);
        return name.includes(normalizedQuery) || id.includes(normalizedQuery);
      });

  return matches.map((game) => ({ ...game }));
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

  if (
    typeof game.players_min === 'number' &&
    Number.isInteger(game.players_min) &&
    playerCount < game.players_min
  ) {
    return {
      valid: false,
      reason: `Nombre de joueurs insuffisant (minimum : ${game.players_min}).`,
    };
  }

  if (
    typeof game.players_max === 'number' &&
    Number.isInteger(game.players_max) &&
    playerCount > game.players_max
  ) {
    return {
      valid: false,
      reason: `Nombre de joueurs trop élevé (maximum : ${game.players_max}).`,
    };
  }

  return { valid: true };
}

/**
 * Retourne un nombre de manches prévu uniquement lorsqu'une règle générique
 * l'explicite dans la configuration du jeu, ou `null` sinon (partie libre / à seuil).
 */
export function getExpectedRoundsCount(game: Game, playerCount: number): number | null {
  if (!Number.isInteger(playerCount) || playerCount <= 0) {
    return null;
  }

  const rules = game.rules;
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
    return null;
  }

  const record = rules as Record<string, unknown>;

  if (
    typeof record.fixed_rounds === 'number' &&
    Number.isInteger(record.fixed_rounds) &&
    record.fixed_rounds > 0
  ) {
    return record.fixed_rounds;
  }

  if (
    typeof record.rounds_per_player === 'number' &&
    Number.isInteger(record.rounds_per_player) &&
    record.rounds_per_player > 0
  ) {
    return record.rounds_per_player * playerCount;
  }

  return null;
}