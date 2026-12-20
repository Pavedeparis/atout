import type { Game } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import rawGamesData from './games.json';

function extractGames(data: unknown): Game[] {
  if (typeof data !== 'object' || data === null || !('games' in data)) {
    throw new Error('[games.json] Le catalogue doit contenir un tableau "games".');
  }

  const games = (data as { games: unknown }).games;
  if (!Array.isArray(games)) {
    throw new Error('[games.json] "games" doit être un tableau.');
  }

  return games as Game[];
}

/**
 * Catalogue de jeux en lecture seule, chargé depuis games.json.
 * Retourne des copies pour que les appelants ne mutent pas la source.
 */
export class JsonGameRepository implements GameRepository {
  private readonly games: Game[];

  constructor(data: unknown = rawGamesData) {
    this.games = extractGames(data);
  }

  findAll(): Game[] {
    return this.games.map((game) => structuredClone(game));
  }

  findById(id: string): Game | null {
    const found = this.games.find((game) => game.id === id);
    return found ? structuredClone(found) : null;
  }
}
