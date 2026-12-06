import type {
  Criterion,
  CriterionAttribution,
  CriterionTiePolicy,
  EndCondition,
  Game,
  MatchStatus,
  RankingMode,
  RoundLimit,
  ScoringKind,
  WinningDirection,
} from '../domain/entities';

/**
 * Libellés français partagés par les écrans de la bibliothèque, de la fiche
 * et de la partie. Ce module ne contient aucune règle métier : uniquement de
 * la présentation.
 */
export const SCORING_KIND_LABELS: Record<ScoringKind, string> = {
  points: 'Points',
  hierarchy: 'Hiérarchie',
  criteria: 'Critères',
  winner: 'Vainqueur',
};

export const WINNING_DIRECTION_LABELS: Record<WinningDirection, string> = {
  highest: 'Le plus haut gagne',
  lowest: 'Le plus bas gagne',
};

export const RANKING_MODE_LABELS: Record<RankingMode, string> = {
  score: 'Au score',
  elimination: 'Par élimination',
};

export const END_CONDITION_LABELS: Record<EndCondition, string> = {
  rounds: 'Après les manches prévues',
  target_score: 'Score cible',
  last_active_player: 'Dernier joueur actif',
  manual: 'Fin manuelle',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  in_progress: 'Partie en cours',
  paused: 'Partie en pause',
  finished: 'Partie terminée',
  abandoned: 'Partie abandonnée',
};

export const ATTRIBUTION_LABELS: Record<CriterionAttribution, string> = {
  most: 'Majorité',
  each: 'Chaque réalisation',
  per_unit: 'Par unité',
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

export function formatEndCondition(game: Game): string {
  switch (game.end_condition) {
    case 'rounds':
      return END_CONDITION_LABELS.rounds;
    case 'target_score':
      return game.target_score === null
        ? END_CONDITION_LABELS.target_score
        : `Score cible : ${game.target_score}`;
    case 'last_active_player':
      return END_CONDITION_LABELS.last_active_player;
    case 'manual':
      return END_CONDITION_LABELS.manual;
    default: {
      const exhaustiveCheck: never = game.end_condition;
      return exhaustiveCheck;
    }
  }
}

export function formatRoundLimit(limit: RoundLimit): string[] {
  switch (limit.type) {
    case 'fixed':
      return [formatRounds(limit.rounds)];
    case 'per_player':
      return [`${formatRounds(limit.rounds)} par joueur`];
    case 'by_player_count':
      return limit.ranges.map(
        (range) =>
          `${formatPlayerRange(range.min, range.max)} : ${formatRounds(range.rounds)}`,
      );
    case 'chosen': {
      const bounds =
        limit.min !== undefined && limit.max !== undefined
          ? `${limit.min} à ${limit.max}`
          : limit.min !== undefined
            ? `minimum ${limit.min}`
            : limit.max !== undefined
              ? `maximum ${limit.max}`
              : 'libre';

      return [`Nombre choisi au lancement (${bounds})`];
    }
    default: {
      const exhaustiveCheck: never = limit;
      return exhaustiveCheck;
    }
  }
}

const TIE_POLICY_LABELS: Record<CriterionTiePolicy, string> = {
  none: 'aucun point en cas d’égalité',
  shared: 'chaque ex æquo reçoit les points',
  split: 'points répartis entre les ex æquo',
};

export function formatCriterionAttribution(criterion: Criterion): string {
  const base = ATTRIBUTION_LABELS[criterion.attribution];

  if (criterion.attribution !== 'most' || criterion.tie_policy === undefined) {
    return base;
  }

  return `${base} (${TIE_POLICY_LABELS[criterion.tie_policy]})`;
}

export function formatRuleKey(key: string): string {
  const known = RULE_KEY_LABELS[key];

  if (known) {
    return known;
  }

  const words = key.replace(/_/g, ' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}
