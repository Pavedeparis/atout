import type {
  Criterion,
  Game,
  Match,
  Round,
  ScoringKind,
  Standing,
} from '../entities';

export type RoundScoreMap = Record<string, number>;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toFiniteNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const getCriteriaList = (game: Game): Criterion[] =>
  Array.isArray(game.criteria) ? game.criteria : [];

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

  const kind: ScoringKind = game.scoring_kind ?? 'points';

  if (kind === 'points') {
    for (const playerId of playerIds) {
      scores[playerId] = toFiniteNumber(roundInput[playerId], 0);
    }
    return scores;
  }

  if (kind === 'winner') {
    const winnerId =
      typeof roundInput.winner_id === 'string' ? roundInput.winner_id : null;
    if (winnerId && Object.prototype.hasOwnProperty.call(scores, winnerId)) {
      scores[winnerId] = 1;
    }
    return scores;
  }

  if (kind === 'hierarchy') {
    const n = playerIds.length;
    for (const playerId of playerIds) {
      const rawRank = roundInput[playerId];
      if (typeof rawRank === 'number' && Number.isInteger(rawRank) && rawRank >= 1 && rawRank <= n) {
        scores[playerId] = n - rawRank;
      } else {
        scores[playerId] = 0;
      }
    }
    return scores;
  }

  // kind === 'criteria'
  const criteria = getCriteriaList(game);

  // Pré-calcul des totaux pour les critères en attribution 'most' (gestion des égalités)
  const mostTotalsByCriterion = new Map<string, Map<string, number>>();
  for (const criterion of criteria) {
    if (criterion.attribution !== 'most') continue;

    const perPlayerValues = new Map<string, number>();
    let maxVal = Number.NEGATIVE_INFINITY;

    for (const playerId of playerIds) {
      const playerEntry = isPlainObject(roundInput[playerId])
        ? (roundInput[playerId] as Record<string, unknown>)
        : {};
      const rawVal = playerEntry[criterion.id];
      const numericVal =
        typeof rawVal === 'boolean'
          ? rawVal
            ? 1
            : 0
          : toFiniteNumber(rawVal, 0);

      perPlayerValues.set(playerId, numericVal);
      if (numericVal > maxVal) {
        maxVal = numericVal;
      }
    }

    const winners = new Map<string, number>();
    if (Number.isFinite(maxVal) && maxVal > 0) {
      for (const [playerId, val] of perPlayerValues.entries()) {
        if (val === maxVal) {
          winners.set(playerId, toFiniteNumber(criterion.points, 0));
        }
      }
    }
    mostTotalsByCriterion.set(criterion.id, winners);
  }

  for (const playerId of playerIds) {
    const playerEntry = isPlainObject(roundInput[playerId])
      ? (roundInput[playerId] as Record<string, unknown>)
      : {};
    let totalForRound = 0;

    for (const criterion of criteria) {
      const rawVal = playerEntry[criterion.id];
      const pts = toFiniteNumber(criterion.points, 0);
      const attribution = criterion.attribution ?? 'each';

      if (attribution === 'each') {
        if (rawVal === true) {
          totalForRound += pts;
        } else if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal > 0) {
          totalForRound += pts;
        }
      } else if (attribution === 'per_unit') {
        const units =
          typeof rawVal === 'boolean'
            ? rawVal
              ? 1
              : 0
            : Math.max(0, toFiniteNumber(rawVal, 0));
        totalForRound += units * pts;
      } else if (attribution === 'most') {
        const mostAward = mostTotalsByCriterion.get(criterion.id)?.get(playerId) ?? 0;
        totalForRound += mostAward;
      }
    }

    scores[playerId] = toFiniteNumber(totalForRound, 0);
  }

  return scores;
}

/**
 * Recalcule les scores cumulés de chaque joueur depuis l'ensemble des manches (`match.rounds`).
 */
export function computeTotals(
  game: Game,
  match: Pick<Match, 'rounds' | 'participants'>,
  playerIds?: readonly string[],
): RoundScoreMap {
  const resolvedPlayerIds =
    playerIds && playerIds.length > 0
      ? [...playerIds]
      : (match.participants ?? []).map((p) => p.player_id);

  const totals: RoundScoreMap = {};
  for (const id of resolvedPlayerIds) {
    totals[id] = 0;
  }

  const rounds: readonly Round[] = Array.isArray(match.rounds) ? match.rounds : [];
  const orderedRounds = [...rounds].sort((a, b) => a.position - b.position);

  for (const round of orderedRounds) {
    const roundScores = computeRoundScores(game, resolvedPlayerIds, round.input);
    for (const id of resolvedPlayerIds) {
      totals[id] = toFiniteNumber((totals[id] ?? 0) + (roundScores[id] ?? 0), 0);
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
 * Détermine si la partie est terminée selon les règles génériques configurées sur le jeu.
 */
export function isGameOver(
  game: Game,
  totals: Readonly<RoundScoreMap>,
  roundsCount = 0,
): boolean {
  const values = Object.values(totals).filter((v) => Number.isFinite(v));

  if (
    typeof game.target_score === 'number' &&
    Number.isFinite(game.target_score) &&
    values.length > 0
  ) {
    const direction = game.winner === 'lowest' ? 'lowest' : 'highest';
    if (direction === 'highest') {
      return values.some((score) => score >= game.target_score!);
    }
    return values.some((score) => score <= game.target_score!);
  }

  if (game.rules && typeof game.rules === 'object' && !Array.isArray(game.rules)) {
    const record = game.rules as Record<string, unknown>;
    if (
      typeof record.max_rounds === 'number' &&
      Number.isInteger(record.max_rounds) &&
      record.max_rounds > 0
    ) {
      return roundsCount >= record.max_rounds;
    }
  }

  return false;
}

/**
 * Calcule le classement trié selon le sens de victoire (`highest` par défaut, ou `lowest`),
 * en gérant les égalités (`tied` et rang partagé).
 */
export function computeRanking(
  game: Game,
  totals: Readonly<RoundScoreMap>,
): Standing[] {
  const direction = game.winner === 'lowest' ? 'lowest' : 'highest';

  const entries = Object.entries(totals).map(([player_id, score]) => ({
    player_id,
    score: toFiniteNumber(score, 0),
  }));

  entries.sort((a, b) =>
    direction === 'lowest' ? a.score - b.score : b.score - a.score,
  );

  const standings: Standing[] = [];
  for (let i = 0; i < entries.length; i += 1) {
    const current = entries[i];
    const prev = i > 0 ? entries[i - 1] : null;
    const next = i < entries.length - 1 ? entries[i + 1] : null;

    const sameAsPrev = prev !== null && prev.score === current.score;
    const sameAsNext = next !== null && next.score === current.score;
    const tied = sameAsPrev || sameAsNext;

    const rank =
      i === 0
        ? 1
        : sameAsPrev && standings.length > 0
          ? standings[i - 1].rank
          : i + 1;

    standings.push({
      player_id: current.player_id,
      score: current.score,
      rank,
      tied,
    });
  }

  return standings;
}