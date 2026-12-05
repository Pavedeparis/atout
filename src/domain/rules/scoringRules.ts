import type {
  Criterion,
  Game,
  Match,
  Round,
  ScoringKind,
  Standing,
} from '../entities';
import { getExpectedRoundsCount } from './gameRules';

export type RoundScoreMap = Record<string, number>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toFiniteNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const toCriterionNumber = (value: unknown): number => {
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return toFiniteNumber(value, 0);
};

const getCriteriaList = (game: Game): Criterion[] => game.criteria ?? [];

function computeCriteriaRoundScores(
  game: Game,
  playerIds: readonly string[],
  roundInput: Record<string, unknown>,
): RoundScoreMap {
  const criteria = getCriteriaList(game);
  const mostAwardsByCriterion = new Map<string, Map<string, number>>();

  // Pré-calcul des gagnants pour les critères `most`, afin de gérer les égalités.
  for (const criterion of criteria) {
    if (criterion.attribution !== 'most') {
      continue;
    }

    const perPlayerValues = new Map<string, number>();
    let maxValue = Number.NEGATIVE_INFINITY;

    for (const playerId of playerIds) {
      const playerEntry = isPlainObject(roundInput[playerId])
        ? (roundInput[playerId] as Record<string, unknown>)
        : {};
      const numericValue = toCriterionNumber(playerEntry[criterion.id]);

      perPlayerValues.set(playerId, numericValue);
      if (numericValue > maxValue) {
        maxValue = numericValue;
      }
    }

    const awards = new Map<string, number>();
    if (Number.isFinite(maxValue) && maxValue > 0) {
      const leaders = [...perPlayerValues.entries()].filter(
        ([, value]) => value === maxValue,
      );
      const tiePolicy = criterion.tie_policy ?? 'none';
      const points = toFiniteNumber(criterion.points, 0);

      if (leaders.length === 1) {
        awards.set(leaders[0][0], points);
      } else {
        switch (tiePolicy) {
          case 'none':
            // Aucun ex æquo ne marque.
            break;
          case 'shared':
            // Chaque ex æquo reçoit la totalité des points.
            for (const [playerId] of leaders) {
              awards.set(playerId, points);
            }
            break;
          case 'split': {
            // Répartition égale, arrondie au centième pour éviter le bruit
            // des flottants dans les totaux affichés.
            const share = Math.round((points / leaders.length) * 100) / 100;
            for (const [playerId] of leaders) {
              awards.set(playerId, share);
            }
            break;
          }
          default: {
            const exhaustiveCheck: never = tiePolicy;
            throw new Error(
              `Politique d'égalité non supportée : "${String(exhaustiveCheck)}".`,
            );
          }
        }
      }
    }

    mostAwardsByCriterion.set(criterion.id, awards);
  }

  const scores: RoundScoreMap = {};

  for (const playerId of playerIds) {
    const playerEntry = isPlainObject(roundInput[playerId])
      ? (roundInput[playerId] as Record<string, unknown>)
      : {};
    let totalForRound = 0;

    for (const criterion of criteria) {
      const rawValue = playerEntry[criterion.id];
      const points = toFiniteNumber(criterion.points, 0);

      switch (criterion.attribution) {
        case 'each':
          if (
            rawValue === true ||
            (typeof rawValue === 'number' && Number.isFinite(rawValue) && rawValue > 0)
          ) {
            totalForRound += points;
          }
          break;
        case 'per_unit':
          totalForRound += Math.max(0, toCriterionNumber(rawValue)) * points;
          break;
        case 'most':
          totalForRound += mostAwardsByCriterion.get(criterion.id)?.get(playerId) ?? 0;
          break;
        default: {
          const exhaustiveCheck: never = criterion.attribution;
          throw new Error(`Attribution non supportée : "${String(exhaustiveCheck)}".`);
        }
      }
    }

    scores[playerId] = toFiniteNumber(totalForRound, 0);
  }

  return scores;
}

/**
 * Calcule les scores d'une manche selon le mode de comptage du jeu (V6a, V6b, V6c).
 * Retourne toujours un score numérique fini pour chaque `playerId` fourni.
 */
export function computeRoundScores(
  game: Game,
  playerIds: readonly string[],
  roundInput: unknown,
): RoundScoreMap {
  const scores: RoundScoreMap = {};
  for (const playerId of playerIds) {
    scores[playerId] = 0;
  }

  if (playerIds.length === 0 || !isPlainObject(roundInput)) {
    return scores;
  }

  const kind: ScoringKind = game.scoring_kind;

  switch (kind) {
    case 'points':
      for (const playerId of playerIds) {
        scores[playerId] = toFiniteNumber(roundInput[playerId], 0);
      }
      return scores;

    case 'winner': {
      const winnerId =
        typeof roundInput.winner_id === 'string' ? roundInput.winner_id : null;
      if (winnerId && Object.prototype.hasOwnProperty.call(scores, winnerId)) {
        scores[winnerId] = 1;
      }
      return scores;
    }

    case 'hierarchy': {
      const playerCount = playerIds.length;
      for (const playerId of playerIds) {
        const rawRank = roundInput[playerId];
        scores[playerId] =
          typeof rawRank === 'number' &&
          Number.isInteger(rawRank) &&
          rawRank >= 1 &&
          rawRank <= playerCount
            ? playerCount - rawRank
            : 0;
      }
      return scores;
    }

    case 'criteria':
      return computeCriteriaRoundScores(game, playerIds, roundInput);

    default: {
      const exhaustiveCheck: never = kind;
      throw new Error(`Mode de comptage non supporté : "${String(exhaustiveCheck)}".`);
    }
  }
}

/**
 * Recalcule les scores cumulés de chaque participant depuis `match.rounds`.
 */
export function computeTotals(
  game: Game,
  match: Pick<Match, 'rounds' | 'participants'>,
): RoundScoreMap {
  const playerIds = match.participants.map((participant) => participant.player_id);
  const totals: RoundScoreMap = {};
  for (const playerId of playerIds) {
    totals[playerId] = 0;
  }

  const rounds: readonly Round[] = Array.isArray(match.rounds) ? match.rounds : [];
  const orderedRounds = [...rounds].sort((a, b) => a.position - b.position);

  for (const round of orderedRounds) {
    const roundScores = computeRoundScores(game, playerIds, round.input);
    for (const playerId of playerIds) {
      totals[playerId] = toFiniteNumber(
        (totals[playerId] ?? 0) + (roundScores[playerId] ?? 0),
        0,
      );
    }
  }

  return totals;
}

/**
 * Formate un libellé de rang neutre à partir d'une position (1, 2, 3...).
 */
export function resolveRankLabel(rank: number): string {
  if (!Number.isInteger(rank) || rank <= 0) {
    return '-';
  }
  return rank === 1 ? '1er' : `${rank}e`;
}

/**
 * Détermine si la partie est terminée selon la configuration du jeu.
 */
export function isGameOver(
  game: Game,
  totals: Readonly<RoundScoreMap>,
  roundsCount = 0,
  plannedRounds: number | null = null,
): boolean {
  const values = Object.values(totals).filter((value) => Number.isFinite(value));
  if (values.length === 0) {
    return false;
  }

  switch (game.end_condition) {
    case 'manual':
    case 'last_active_player':
      // Ces fins dépendent de l'état complet de la partie (statut, participants)
      // et sont traitées par `isMatchOver`.
      return false;

    case 'rounds': {
      const chosenRounds =
        plannedRounds !== null &&
        Number.isInteger(plannedRounds) &&
        plannedRounds > 0
          ? plannedRounds
          : null;
      const expectedRounds =
        chosenRounds ?? getExpectedRoundsCount(game, values.length);

      return expectedRounds !== null && roundsCount >= expectedRounds;
    }

    case 'target_score': {
      // La cible n'est prise en compte que si le jeu termine sur ce critère.
      if (game.target_score === null || roundsCount <= 0) {
        return false;
      }

      const targetReached =
        game.winning_direction === 'highest'
          ? values.some((score) => score >= game.target_score!)
          : values.some((score) => score <= game.target_score!);

      if (!targetReached) {
        return false;
      }

      const bestScore =
        game.winning_direction === 'highest'
          ? Math.max(...values)
          : Math.min(...values);

      return values.filter((score) => score === bestScore).length === 1;
    }

    default: {
      const exhaustiveCheck: never = game.end_condition;
      return exhaustiveCheck;
    }
  }
}

/**
 * Détermine si une partie est terminée à partir de son état complet.
 * Gère les fins manuelles, les manches choisies et les jeux par élimination.
 */
export function isMatchOver(
  game: Game,
  match: Pick<
    Match,
    'status' | 'planned_rounds' | 'rounds' | 'participants'
  >,
): boolean {
  if (match.status === 'finished' || match.status === 'abandoned') {
    return true;
  }

  if (game.end_condition === 'manual') {
    return false;
  }

  if (game.end_condition === 'last_active_player') {
    return match.participants.filter((participant) => participant.active !== false)
      .length <= 1;
  }

  const totals = computeTotals(game, match);
  const plannedRounds =
    game.end_condition === 'rounds' ? match.planned_rounds ?? null : null;

  return isGameOver(game, totals, match.rounds.length, plannedRounds);
}

/**
 * Calcule le classement trié selon le sens de victoire, en gérant les égalités.
 */
export function computeRanking(
  game: Game,
  totals: Readonly<RoundScoreMap>,
): Standing[] {
  const entries = Object.entries(totals)
    .map(([player_id, score]) => ({
      player_id,
      score: toFiniteNumber(score, 0),
    }))
    .sort((a, b) => {
      const scoreDifference =
        game.winning_direction === 'lowest'
          ? a.score - b.score
          : b.score - a.score;

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      return a.player_id < b.player_id ? -1 : a.player_id > b.player_id ? 1 : 0;
    });

  const standings: Standing[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const current = entries[index];
    const previous = index > 0 ? entries[index - 1] : null;
    const next = index < entries.length - 1 ? entries[index + 1] : null;

    const sameAsPrevious = previous !== null && previous.score === current.score;
    const sameAsNext = next !== null && next.score === current.score;
    const tied = sameAsPrevious || sameAsNext;

    const rank =
      index === 0
        ? 1
        : sameAsPrevious
          ? standings[index - 1].rank
          : index + 1;

    standings.push({
      player_id: current.player_id,
      score: current.score,
      rank,
      tied,
      is_winner: rank === 1,
    });
  }

  return standings;
}

/**
 * Calcule le classement d'une partie selon son mode de classement :
 * - `score` : classement par points (comportement historique) ;
 * - `elimination` : les joueurs encore actifs devant, puis les éliminés
 *   du dernier éliminé au premier.
 */
export function computeMatchRanking(
  game: Game,
  match: Pick<Match, 'rounds' | 'participants'>,
): Standing[] {
  const totals = computeTotals(game, match);

  if (game.ranking_mode !== 'elimination') {
    return computeRanking(game, totals);
  }

  const activeParticipants = match.participants.filter(
    (participant) => participant.active !== false,
  );
  const eliminatedParticipants = match.participants
    .filter((participant) => participant.active === false)
    .sort(
      (a, b) =>
        (b.elimination_order ?? -1) - (a.elimination_order ?? -1),
    );

  const activeTotals: RoundScoreMap = {};
  for (const participant of activeParticipants) {
    activeTotals[participant.player_id] = totals[participant.player_id] ?? 0;
  }

  const activeStandings = computeRanking(game, activeTotals);
  const lastActiveRank = activeStandings.at(-1)?.rank ?? 0;

  const eliminatedStandings: Standing[] = eliminatedParticipants.map(
    (participant, index) => ({
      player_id: participant.player_id,
      score: totals[participant.player_id] ?? 0,
      rank: lastActiveRank + index + 1,
      tied: false,
      is_winner: false,
    }),
  );

  return [...activeStandings, ...eliminatedStandings];
}
