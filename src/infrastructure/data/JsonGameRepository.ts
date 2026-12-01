import type { Game } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import rawGamesData from './games.json';

function normalizeGame(raw: unknown): Game | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') {
    return null;
  }

  return {
    id: candidate.id,
    source: typeof candidate.source === 'string' ? candidate.source : null,
    name: candidate.name,
    players_min: typeof candidate.players_min === 'number' ? candidate.players_min : 1,
    players_max: typeof candidate.players_max === 'number' ? candidate.players_max : 1,
    rules: (candidate.rules as Game['rules']) ?? null,
    scoring_kind: (candidate.scoring_kind as Game['scoring_kind']) ?? null,
    winner: typeof candidate.winner === 'string' ? candidate.winner : null,
    target_score: typeof candidate.target_score === 'number' ? candidate.target_score : null,
    initial_lives: typeof candidate.initial_lives === 'number' ? candidate.initial_lives : null,
    ...(Array.isArray(candidate.criteria) ? { criteria: candidate.criteria as Game['criteria'] } : {}),
  };
}

/**
 * Implémentation de GameRepository alimentée par le fichier statique games.json.
 * Nécessite "resolveJsonModule": true dans tsconfig.json.
 */
export class JsonGameRepository implements GameRepository {
  private readonly games: Game[];

  constructor(sourceData: unknown = rawGamesData) {
    const items = Array.isArray(sourceData) ? sourceData : [];
    this.games = items
      .map(normalizeGame)
      .filter((game): game is Game => game !== null);
  }

  findAll(): Game[] {
    return this.games.map((game) => ({ ...game }));
  }

  findById(id: string): Game | null {
    const found = this.games.find((game) => game.id === id);
    return found ? { ...found } : null;
  }
}