import type {
  Criterion,
  CriterionAttribution,
  CriterionTiePolicy,
  EndCondition,
  Game,
  GameRules,
  RankingMode,
  RoundLimit,
  RoundRange,
  ScoringKind,
  WinningDirection,
} from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import rawGamesData from './games.json';

const VALID_SCORING_KINDS: ReadonlySet<ScoringKind> = new Set([
  'winner',
  'hierarchy',
  'criteria',
  'points',
]);

const VALID_ATTRIBUTIONS: ReadonlySet<CriterionAttribution> = new Set([
  'most',
  'each',
  'per_unit',
]);

const VALID_TIE_POLICIES: ReadonlySet<CriterionTiePolicy> = new Set([
  'none',
  'shared',
  'split',
]);

const VALID_WINNING_DIRECTIONS: ReadonlySet<WinningDirection> = new Set([
  'highest',
  'lowest',
]);

const VALID_END_CONDITIONS: ReadonlySet<EndCondition> = new Set([
  'rounds',
  'target_score',
  'last_active_player',
  'manual',
]);

const VALID_RANKING_MODES: ReadonlySet<RankingMode> = new Set([
  'score',
  'elimination',
]);

type RoundLimitType = RoundLimit['type'];

const VALID_ROUND_LIMIT_TYPES: ReadonlySet<RoundLimitType> = new Set([
  'fixed',
  'per_player',
  'by_player_count',
  'chosen',
]);

function fail(message: string): never {
  throw new Error(`[games.json] ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    fail(`"${field}" doit être une chaîne non vide.`);
  }
  return value.trim();
}

function readInteger(value: unknown, field: string, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum) {
    fail(`"${field}" doit être un entier supérieur ou égal à ${minimum}.`);
  }
  return value;
}

function readFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`"${field}" doit être un nombre fini.`);
  }
  return value;
}

function readNullableScore(value: unknown, field: string): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const score = readFiniteNumber(value, field);
  if (score < 0) {
    fail(`"${field}" doit être positif ou nul.`);
  }
  return score;
}

function readEnum<T extends string>(
  value: unknown,
  field: string,
  allowed: ReadonlySet<T>,
): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    fail(`"${field}" doit être l'une des valeurs : ${[...allowed].join(', ')}.`);
  }
  return value as T;
}

function normalizeRoundRange(raw: unknown, field: string): RoundRange {
  if (!isRecord(raw)) {
    fail(`"${field}" doit être un objet.`);
  }

  const min = readInteger(raw.min, `${field}.min`, 1);
  const max = readInteger(raw.max, `${field}.max`, 1);

  if (min > max) {
    fail(`"${field}.min" doit être inférieur ou égal à "${field}.max".`);
  }

  return {
    min,
    max,
    rounds: readInteger(raw.rounds, `${field}.rounds`, 1),
  };
}

function normalizeRoundLimit(raw: unknown): RoundLimit | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }

  if (!isRecord(raw)) {
    fail('"rules.round_limit" doit être un objet.');
  }

  const type = readEnum(
    raw.type,
    'rules.round_limit.type',
    VALID_ROUND_LIMIT_TYPES,
  );

  switch (type) {
    case 'fixed':
      return {
        type: 'fixed',
        rounds: readInteger(raw.rounds, 'rules.round_limit.rounds', 1),
      };
    case 'per_player':
      return {
        type: 'per_player',
        rounds: readInteger(raw.rounds, 'rules.round_limit.rounds', 1),
      };
    case 'chosen': {
      const min =
        raw.min === undefined
          ? undefined
          : readInteger(raw.min, 'rules.round_limit.min', 1);
      const max =
        raw.max === undefined
          ? undefined
          : readInteger(raw.max, 'rules.round_limit.max', 1);

      if (min !== undefined && max !== undefined && min > max) {
        fail('"rules.round_limit.min" doit être inférieur ou égal à "max".');
      }

      return {
        type: 'chosen',
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
      };
    }
    case 'by_player_count': {
      if (!Array.isArray(raw.ranges) || raw.ranges.length === 0) {
        fail('"rules.round_limit.ranges" doit être un tableau non vide.');
      }

      const ranges = raw.ranges.map((item, index) =>
        normalizeRoundRange(item, `rules.round_limit.ranges[${index}]`),
      );

      ranges.sort((a, b) => a.min - b.min);
      for (let index = 1; index < ranges.length; index += 1) {
        if (ranges[index].min <= ranges[index - 1].max) {
          fail('"rules.round_limit.ranges" ne doit pas contenir de plages qui se chevauchent.');
        }
      }

      return { type: 'by_player_count', ranges };
    }
    default: {
      const exhaustiveCheck: never = type;
      return exhaustiveCheck;
    }
  }
}

function normalizeCriterion(raw: unknown, index: number): Criterion {
  const field = `criteria[${index}]`;

  if (!isRecord(raw)) {
    fail(`"${field}" doit être un objet.`);
  }

  const id = readString(raw.id, `${field}.id`);
  const label = readString(raw.label, `${field}.label`);
  const points = readFiniteNumber(raw.points, `${field}.points`);
  const attribution = readEnum(
    raw.attribution,
    `${field}.attribution`,
    VALID_ATTRIBUTIONS,
  );

  const tiePolicy =
    raw.tie_policy === undefined || raw.tie_policy === null
      ? undefined
      : readEnum(raw.tie_policy, `${field}.tie_policy`, VALID_TIE_POLICIES);

  if (tiePolicy !== undefined && attribution !== 'most') {
    fail(`"${field}.tie_policy" n'est autorisé que pour l'attribution "most".`);
  }

  return {
    id,
    label,
    points,
    attribution,
    ...(tiePolicy ? { tie_policy: tiePolicy } : {}),
  };
}

function normalizeCriteria(
  raw: unknown,
  scoringKind: ScoringKind,
): Criterion[] | undefined {
  if (raw === undefined || raw === null) {
    if (scoringKind === 'criteria') {
      fail('Un jeu "criteria" doit définir "criteria".');
    }
    return undefined;
  }

  if (scoringKind !== 'criteria') {
    fail(
      '"criteria" n\'est autorisé que pour un jeu dont "scoring_kind" vaut "criteria".',
    );
  }

  if (!Array.isArray(raw)) {
    fail('"criteria" doit être un tableau.');
  }

  const criteria = raw.map((item, index) => normalizeCriterion(item, index));

  if (criteria.length === 0 && scoringKind === 'criteria') {
    fail('Un jeu "criteria" doit définir au moins un critère.');
  }

  const ids = new Set<string>();
  for (const criterion of criteria) {
    if (ids.has(criterion.id)) {
      fail(`Critère dupliqué : "${criterion.id}".`);
    }
    ids.add(criterion.id);
  }

  return criteria;
}

function normalizeRules(raw: unknown): GameRules | null {
  if (raw === undefined || raw === null) {
    return null;
  }

  if (!isRecord(raw)) {
    fail('"rules" doit être un objet ou null.');
  }

  const { round_limit, ...descriptiveRules } = raw;
  const roundLimit = normalizeRoundLimit(round_limit);

  const rules: GameRules = {};
  for (const [key, value] of Object.entries(descriptiveRules)) {
    rules[key] = value as GameRules[string];
  }

  if (roundLimit) {
    rules.round_limit = roundLimit;
  }

  return rules;
}

function normalizeGame(raw: unknown, index: number): Game {
  if (!isRecord(raw)) {
    fail(`Le jeu à l'index ${index} doit être un objet.`);
  }

  const id = readString(raw.id, `games[${index}].id`);
  const field = `games[${index}] (${id})`;
  const name = readString(raw.name, `${field}.name`);
  const playersMin = readInteger(raw.players_min, `${field}.players_min`, 1);
  const playersMax = readInteger(raw.players_max, `${field}.players_max`, 1);

  if (playersMin > playersMax) {
    fail(`"${field}.players_min" doit être inférieur ou égal à "players_max".`);
  }

  const scoringKind = readEnum(
    raw.scoring_kind,
    `${field}.scoring_kind`,
    VALID_SCORING_KINDS,
  );
  const winningDirection = readEnum(
    raw.winning_direction,
    `${field}.winning_direction`,
    VALID_WINNING_DIRECTIONS,
  );
  const endCondition = readEnum(
    raw.end_condition,
    `${field}.end_condition`,
    VALID_END_CONDITIONS,
  );
  const rankingMode = readEnum(
    raw.ranking_mode,
    `${field}.ranking_mode`,
    VALID_RANKING_MODES,
  );
  const targetScore = readNullableScore(raw.target_score, `${field}.target_score`);
  const rules = normalizeRules(raw.rules);
  const criteria = normalizeCriteria(raw.criteria, scoringKind);

  if (endCondition === 'rounds' && !rules?.round_limit) {
    fail(`"${field}.rules.round_limit" est requis quand end_condition vaut "rounds".`);
  }

  if (endCondition === 'target_score' && targetScore === null) {
    fail(`"${field}.target_score" est requis quand end_condition vaut "target_score".`);
  }

  const roundLimit = rules?.round_limit;
  if (roundLimit?.type === 'by_player_count') {
    for (let playerCount = playersMin; playerCount <= playersMax; playerCount += 1) {
      const covered = roundLimit.ranges.some(
        (range) => playerCount >= range.min && playerCount <= range.max,
      );
      if (!covered) {
        fail(`"${field}.rules.round_limit" ne couvre pas ${playerCount} joueurs.`);
      }
    }
  }

  return {
    id,
    source: 'builtin',
    name,
    players_min: playersMin,
    players_max: playersMax,
    rules,
    scoring_kind: scoringKind,
    winning_direction: winningDirection,
    target_score: targetScore,
    end_condition: endCondition,
    ranking_mode: rankingMode,
    ...(criteria ? { criteria } : {}),
  };
}

export class JsonGameRepository implements GameRepository {
  private readonly games: Game[];

  constructor(sourceData: unknown = rawGamesData) {
    if (!Array.isArray(sourceData)) {
      fail('Le catalogue doit être un tableau de jeux.');
    }

    const games = sourceData.map((raw, index) => normalizeGame(raw, index));
    const ids = new Set<string>();

    for (const game of games) {
      if (ids.has(game.id)) {
        fail(`Identifiant de jeu dupliqué : "${game.id}".`);
      }
      ids.add(game.id);
    }

    this.games = games;
  }

  findAll(): Game[] {
    return this.games.map((game) => structuredClone(game));
  }

  findById(id: string): Game | null {
    const found = this.games.find((game) => game.id === id);
    return found ? structuredClone(found) : null;
  }
}
