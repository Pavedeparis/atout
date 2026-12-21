import type {
  EndCondition,
  Field,
  FieldPhase,
  FieldScope,
  FieldValue,
  Game,
  ID,
  MatchStatus,
  NumOrParam,
  Param,
  ParamValue,
  Ranking,
  RoundPlan,
  ScoreRule,
  ScoreSource,
  Scoring,
} from '../domain/entities';

/**
 * Libellés et formatage français propres à la présentation.
 * Ce module ne contient aucune règle métier : il ne fait que traduire les
 * données du domaine en textes lisibles par la table.
 */

export type GameFamily = 'points' | 'hierarchy' | 'criteria' | 'winner';

export const GAME_FAMILY_LABELS: Record<GameFamily, string> = {
  points: 'Points',
  hierarchy: 'Hiérarchie',
  criteria: 'Critères',
  winner: 'Vainqueur',
};

export const SCORING_KIND_LABELS: Record<Scoring['kind'], string> = {
  none: 'Sans calcul de score',
  rules: 'Score par règles',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  playing: 'Partie en cours',
  paused: 'Partie en pause',
  finished: 'Partie terminée',
  abandoned: 'Partie abandonnée',
};

export const FIELD_KIND_LABELS: Record<Field['kind'], string> = {
  number: 'Nombre',
  boolean: 'Case à cocher',
  exclusive: 'Joueur désigné',
  rank: 'Classement',
  note: 'Note',
};

export const FIELD_PHASE_LABELS: Record<FieldPhase, string> = {
  before: 'Avant la manche',
  after: 'Après la manche',
};

export const FIELD_SCOPE_LABELS: Record<FieldScope, string> = {
  player: 'Par joueur',
  round: 'Par manche',
};

export const PARAM_KIND_LABELS: Record<Param['kind'], string> = {
  number: 'Nombre',
  boolean: 'Oui / Non',
  choice: 'Choix',
};

export const DEALER_LABELS: Record<
  NonNullable<RoundPlan['dealer']>,
  string
> = {
  none: 'Aucun donneur',
  rotate: 'Rotation entre les joueurs',
  winner: 'Vainqueur de la manche précédente',
  loser: 'Perdant de la manche précédente',
};

export const ORDER_LABELS: Record<'desc' | 'asc', string> = {
  desc: 'Le plus haut gagne',
  asc: 'Le plus bas gagne',
};

export const RULE_KEY_LABELS: Record<string, string> = {
  objective: 'Objectif',
  deck: 'Matériel',
  play_rules: 'Déroulement',
  pass_direction: 'Distribution',
  scoring_details: 'Détail des points',
  deal_and_play: 'Distribution et jeu',
  scopa_rule: 'Règle de la Scopa',
  end_of_deal: 'Fin de donne',
  special_mechanics: 'Mécaniques spéciales',
  special_cards: 'Cartes spéciales',
  slap_rule: 'Règle de la tape',
  ranks: 'Rangs',
  description: 'Description',
  varies_each_round: 'Varie à chaque manche',
  papayoo_card: 'Carte Payoo',
  payoo_suit_cards: 'Cartes de la couleur Payoo',
  penalty_cards: 'Cartes pénalisantes',
  clear_pile: 'Vider la défausse',
  revolution: 'Révolution',
  social_exchange: 'Échange social',
  as: 'As',
  roi: 'Roi',
  dame: 'Dame',
  valet: 'Valet',
};

export function formatRuleKey(key: string): string {
  const known = RULE_KEY_LABELS[key];

  if (known) {
    return known;
  }

  const words = key.replace(/_/g, ' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

function assertNever(value: never): never {
  throw new Error(`Valeur non prise en charge : ${JSON.stringify(value)}`);
}

export function formatPlayerRange(min: number, max: number): string {
  const noun = max > 1 ? 'joueurs' : 'joueur';
  return min === max ? `${min} ${noun}` : `${min} à ${max} ${noun}`;
}

export function formatGameCount(count: number): string {
  return `${count} ${count > 1 ? 'jeux' : 'jeu'}`;
}

export function formatRounds(count: number): string {
  return `${count} ${count > 1 ? 'manches' : 'manche'}`;
}

export function formatPoints(points: number): string {
  return `${points} ${points > 1 ? 'points' : 'point'}`;
}

/** « 1er », « 2e »… ou le libellé fourni par le champ `rank`. */
export function formatRankLabel(
  rank: number,
  labels?: readonly string[],
): string {
  const label = labels?.[rank - 1];
  if (label !== undefined && label !== '') {
    return label;
  }
  return rank === 1 ? '1er' : `${rank}e`;
}

/** Retrouve un paramètre de la fiche par son identifiant. */
export function findParam(game: Game | undefined, paramId: ID): Param | undefined {
  return game?.params.find((param) => param.id === paramId);
}

function findField(game: Game | undefined, fieldId: ID): Field | undefined {
  if (!game) {
    return undefined;
  }
  return (
    game.fields.find((field) => field.id === fieldId) ??
    game.finalFields.find((field) => field.id === fieldId)
  );
}

function findTrackLabel(game: Game | undefined, trackId: ID): string {
  return (
    game?.tracks.find((track) => track.id === trackId)?.label ?? trackId
  );
}

function fieldLabel(game: Game | undefined, fieldId: ID): string {
  return findField(game, fieldId)?.label ?? fieldId;
}

function paramLabel(game: Game | undefined, paramId: ID): string {
  return findParam(game, paramId)?.label ?? paramId;
}

/**
 * Résout un `NumOrParam` sans lever d'erreur : valeur de la partie si elle
 * existe, sinon valeur par défaut du paramètre de la fiche.
 */
export function resolveNumericValue(
  value: NumOrParam,
  params?: Readonly<Record<ID, ParamValue>>,
  game?: Game,
): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  const resolved = params?.[value.param];
  if (typeof resolved === 'number' && Number.isFinite(resolved)) {
    return resolved;
  }

  const param = findParam(game, value.param);
  if (param?.kind === 'number' && Number.isFinite(param.default)) {
    return param.default;
  }

  return undefined;
}

/** Valeur courte pour les cartes et résumés (« 4 » ou nom du paramètre). */
export function formatNumOrParam(
  value: NumOrParam,
  game?: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  if (typeof value === 'number') {
    return String(value);
  }

  const resolved = resolveNumericValue(value, params, game);
  return resolved === undefined ? paramLabel(game, value.param) : String(resolved);
}

/** Valeur détaillée pour les règles (« 11 (Score cible de victoire) »). */
export function formatNumOrParamDetailed(
  value: NumOrParam,
  game?: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  if (typeof value === 'number') {
    return String(value);
  }

  const resolved = resolveNumericValue(value, params, game);
  const label = paramLabel(game, value.param);
  return resolved === undefined ? label : `${resolved} (${label})`;
}

export function formatParamDefault(param: Param): string {
  switch (param.kind) {
    case 'number':
      return String(param.default);
    case 'boolean':
      return param.default ? 'Oui' : 'Non';
    case 'choice': {
      const option = param.options.find(
        (candidate) => candidate.value === param.default,
      );
      return option?.label ?? param.default;
    }
    default:
      return assertNever(param);
  }
}

export function formatParamBounds(param: Param): string {
  if (param.kind !== 'number') {
    return '—';
  }

  const parts: string[] = [];
  if (param.min !== undefined) {
    parts.push(`min ${param.min}`);
  }
  if (param.max !== undefined) {
    parts.push(`max ${param.max}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'libre';
}

export function formatEndConditionItem(
  condition: EndCondition,
  game: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  switch (condition.kind) {
    case 'roundCount': {
      if (typeof condition.n === 'number') {
        return formatRounds(condition.n);
      }
      if ('perPlayer' in condition.n) {
        return `${formatRounds(condition.n.perPlayer)} par joueur`;
      }
      const resolved = resolveNumericValue(condition.n, params, game);
      return resolved === undefined
        ? paramLabel(game, condition.n.param)
        : formatRounds(resolved);
    }
    case 'trackThreshold': {
      const comparator = condition.when === 'atLeast' ? '≥' : '≤';
      const scope = condition.scope === 'all' ? ' pour tous' : '';
      return `${findTrackLabel(game, condition.track)} ${comparator} ${formatNumOrParam(
        condition.value,
        game,
        params,
      )}${scope}`;
    }
    case 'lastStanding':
      return 'Dernier joueur en jeu';
    default:
      return assertNever(condition);
  }
}

/** Résumé lisible des conditions de fin, pour les cartes de jeu. */
export function formatEndCondition(
  game: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  if (game.end.length === 0) {
    return 'Fin à la demande';
  }
  return game.end
    .map((condition) => formatEndConditionItem(condition, game, params))
    .join(' · ');
}

export function formatScoreSource(
  source: ScoreSource,
  game: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  switch (source.kind) {
    case 'field': {
      const multiplier = source.multiplier ?? 1;
      const base = fieldLabel(game, source.field);
      return multiplier === 1 ? base : `${base} × ${multiplier}`;
    }
    case 'rankTable': {
      const table = source.points
        .map(
          (points, index) =>
            `${formatRankLabel(index + 1)} : ${formatNumOrParam(points, game, params)}`,
        )
        .join(', ');
      return `barème de « ${fieldLabel(game, source.field)} » (${table})`;
    }
    case 'exclusiveBonus':
      return `+${formatNumOrParam(source.points, game, params)} si « ${fieldLabel(
        game,
        source.field,
      )} » désigne ce joueur`;
    case 'maxField':
      return `+1 au seul joueur ayant le maximum de « ${fieldLabel(
        game,
        source.field,
      )} »`;
    case 'booleanBonus':
      return `+1 au seul joueur ayant coché « ${fieldLabel(
        game,
        source.field,
      )} »`;
    default:
      return assertNever(source);
  }
}

export function formatScoreRule(
  rule: ScoreRule,
  game: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string {
  const operator = rule.op === 'add' ? '+=' : '=';
  return `${findTrackLabel(game, rule.track)} ${operator} ${formatScoreSource(
    rule.from,
    game,
    params,
  )}`;
}

export function formatRanking(ranking: Ranking, game: Game): string {
  switch (ranking.kind) {
    case 'track': {
      const base = `${findTrackLabel(game, ranking.track)} (${ORDER_LABELS[ranking.order]})`;
      return ranking.tieBreak
        ? `${base}, départage : ${formatRanking(ranking.tieBreak, game)}`
        : base;
    }
    case 'countExclusive': {
      const base = `Nombre de fois désigné « ${fieldLabel(game, ranking.field)} »`;
      return ranking.tieBreak
        ? `${base}, départage : ${formatRanking(ranking.tieBreak, game)}`
        : base;
    }
    case 'countRank': {
      const field = findField(game, ranking.field);
      const labels = field?.kind === 'rank' ? field.labels : undefined;
      const base = `Nombre de fois classé ${formatRankLabel(ranking.rank, labels)} (${fieldLabel(
        game,
        ranking.field,
      )})`;
      return ranking.tieBreak
        ? `${base}, départage : ${formatRanking(ranking.tieBreak, game)}`
        : base;
    }
    case 'lastStanding':
      return ranking.fallback
        ? `Dernier joueur en jeu, sinon ${formatRanking(ranking.fallback, game)}`
        : 'Dernier joueur en jeu';
    case 'finalField':
      return `${fieldLabel(game, ranking.field)} à la fin (${ORDER_LABELS[ranking.order]})`;
    case 'manual':
      return 'Classement manuel';
    default:
      return assertNever(ranking);
  }
}

export function formatFieldMeta(
  field: Field,
  game?: Game,
  params?: Readonly<Record<ID, ParamValue>>,
): string[] {
  const parts: string[] = [];

  if (field.optional === true) {
    parts.push('Facultatif');
  }

  switch (field.kind) {
    case 'number': {
      if (field.min !== undefined) {
        parts.push(`min ${formatNumOrParamDetailed(field.min, game, params)}`);
      }
      if (field.max !== undefined) {
        parts.push(`max ${formatNumOrParamDetailed(field.max, game, params)}`);
      }
      if (field.default !== undefined) {
        parts.push(`défaut ${field.default}`);
      }
      break;
    }
    case 'boolean':
      break;
    case 'exclusive':
      parts.push(
        field.optional === true ? 'Personne possible' : 'Un joueur obligatoire',
      );
      break;
    case 'rank': {
      if (field.labels !== undefined && field.labels.length > 0) {
        parts.push(`rangs : ${field.labels.join(', ')}`);
      }
      parts.push(
        field.allowTies === true ? 'ex æquo autorisés' : 'rangs stricts',
      );
      break;
    }
    case 'note':
      break;
    default:
      return assertNever(field);
  }

  return parts;
}

/** Portée lisible d'un champ pour la fiche de règles. */
export function formatFieldScope(field: Field): string {
  switch (field.kind) {
    case 'number':
    case 'note':
      return FIELD_SCOPE_LABELS[field.scope];
    case 'boolean':
    case 'rank':
      return FIELD_SCOPE_LABELS.player;
    case 'exclusive':
      return 'Un seul joueur';
    default:
      return assertNever(field);
  }
}

/** Formate la valeur d'une entrée dans l'historique ou les règles. */
export function formatEntryValue(
  field: Field,
  value: FieldValue,
  nameOf: (playerId: ID) => string = (playerId) => playerId,
): string {
  switch (field.kind) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
        ? String(value)
        : '—';
    case 'boolean':
      return typeof value === 'boolean' ? (value ? 'Oui' : 'Non') : '—';
    case 'exclusive':
      if (value === null || value === undefined) {
        return 'Personne';
      }
      return typeof value === 'string' ? nameOf(value) : '—';
    case 'rank':
      return typeof value === 'number' && Number.isInteger(value) && value >= 1
        ? formatRankLabel(value, field.labels)
        : '—';
    case 'note':
      return typeof value === 'string' && value.trim() !== '' ? value : '—';
    default:
      return assertNever(field);
  }
}
