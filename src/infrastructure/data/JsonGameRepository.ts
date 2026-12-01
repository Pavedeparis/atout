import type { Criterion, CriterionAttribution, Game, ScoringKind } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import rawGamesData from './games.json';

const VALID_SCORING_KINDS: ReadonlySet<string> = new Set([
  'winner',
  'hierarchy',
  'criteria',
  'points',
]);

const VALID_ATTRIBUTIONS: ReadonlySet<string> = new Set([
  'most',
  'each',
  'per_unit',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCriteria(rawCriteria: unknown, fallbackGameId: string): Criterion[] {
  if (!Array.isArray(rawCriteria)) {
    return [];
  }

  const normalized: Criterion[] = [];

  for (const item of rawCriteria) {
    if (!isRecord(item)) {
      continue;
    }

    if (
      typeof item.id !== 'string' ||
      typeof item.label !== 'string' ||
      typeof item.points !== 'number' ||
      !Number.isFinite(item.points)
    ) {
      continue;
    }

    const attribution: CriterionAttribution | null =
      typeof item.attribution === 'string' && VALID_ATTRIBUTIONS.has(item.attribution)
        ? (item.attribution as CriterionAttribution)
        : null;

    normalized.push({
      id: item.id,
      game_id: typeof item.game_id === 'string' ? item.game_id : fallbackGameId,
      label: item.label,
      points: item.points,
      attribution,
    });
  }

  return normalized;
}

function normalizeGame(raw: unknown): Game | null {
  if (!isRecord(raw)) {
    return null;
  }

  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null;
  }

  const scoringKind: ScoringKind | null =
    typeof raw.scoring_kind === 'string' && VALID_SCORING_KINDS.has(raw.scoring_kind)
      ? (raw.scoring_kind as ScoringKind)
      : null;

  const game: Game = {
    id: raw.id,
    name: raw.name,
    players_min: typeof raw.players_min === 'number' ? raw.players_min : 1,
    players_max: typeof raw.players_max === 'number' ? raw.players_max : 1,
    rules: (raw.rules as Game['rules']) ?? null,
    scoring_kind: scoringKind,
    winner: typeof raw.winner === 'string' ? raw.winner : null,
    target_score: typeof raw.target_score === 'number' ? raw.target_score : null,
    initial_lives: typeof raw.initial_lives === 'number' ? raw.initial_lives : null,
  };

  if (scoringKind === 'criteria' || Array.isArray(raw.criteria)) {
    game.criteria = normalizeCriteria(raw.criteria, raw.id);
  }

  return game;
}

export class JsonGameRepository implements GameRepository {
  private readonly games: Game[];

  constructor(sourceData: unknown = rawGamesData) {
    const items = Array.isArray(sourceData) ? sourceData : [];
    this.games = items
      .map(normalizeGame)
      .filter((game): game is Game => game !== null);
  }

  findAll(): Game[] {
    return this.games.map((game) => ({
      ...game,
      criteria: game.criteria ? game.criteria.map((criterion) => ({ ...criterion })) : undefined,
    }));
  }

  findById(id: string): Game | null {
    const found = this.games.find((game) => game.id === id);
    if (!found) {
      return null;
    }

    return {
      ...found,
      criteria: found.criteria ? found.criteria.map((criterion) => ({ ...criterion })) : undefined,
    };
  }
}