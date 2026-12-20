import type {
  ComputedState,
  Entry,
  Field,
  FieldValue,
  Game,
  ID,
  Match,
  Ranking,
  Round,
  ScoreSource,
} from '../entities';
import { findEntry, resolveNumOrParam } from './ruleUtils';

type Totals = Record<ID, Record<ID, number>>;
type History = Record<ID, Record<ID, number[]>>;

export function computeMatchState(match: Match): ComputedState {
  const game = match.gameSnapshot;
  const { totals, history } = computeTotalsAndHistory(game, match);
  const eliminated = computeEliminated(match);

  return {
    totals,
    history,
    eliminated,
    ranking: computeRanking(game, match, totals, eliminated),
  };
}

export function isEndConditionReached(match: Match): boolean {
  const game = match.gameSnapshot;
  const totals = computeTotals(game, match);
  const eliminated = computeEliminated(match);
  return evaluateEnd(game, match, totals, eliminated);
}

function getSortedRounds(match: Match): Round[] {
  return [...match.rounds].sort((a, b) => a.n - b.n);
}

function computeInitialTotals(game: Game, match: Match): Totals {
  const totals: Totals = {};

  for (const player of match.players) {
    const playerTotals: Record<ID, number> = {};
    for (const track of game.tracks) {
      playerTotals[track.id] = resolveNumOrParam(track.initial, match.params);
    }
    totals[player.id] = playerTotals;
  }

  return totals;
}

function cloneTotals(totals: Totals, match: Match): Totals {
  const next: Totals = {};

  for (const player of match.players) {
    next[player.id] = { ...(totals[player.id] ?? {}) };
  }

  return next;
}

function computeTotals(game: Game, match: Match): Totals {
  let totals = computeInitialTotals(game, match);

  for (const round of getSortedRounds(match)) {
    totals = applyRoundScoring(game, match, round, totals);
  }

  return totals;
}

function computeTotalsAndHistory(
  game: Game,
  match: Match,
): { totals: Totals; history: History } {
  let totals = computeInitialTotals(game, match);
  const history: History = {};

  for (const player of match.players) {
    const playerHistory: Record<ID, number[]> = {};
    for (const track of game.tracks) {
      playerHistory[track.id] = [];
    }
    history[player.id] = playerHistory;
  }

  for (const round of getSortedRounds(match)) {
    totals = applyRoundScoring(game, match, round, totals);

    for (const player of match.players) {
      for (const track of game.tracks) {
        history[player.id][track.id].push(
          totals[player.id]?.[track.id] ?? 0,
        );
      }
    }
  }

  return { totals, history };
}

function applyRoundScoring(
  game: Game,
  match: Match,
  round: Round,
  current: Totals,
): Totals {
  const next = cloneTotals(current, match);

  if (game.scoring.kind === 'rules') {
    for (const rule of game.scoring.rules) {
      const track = game.tracks.find(
        (candidate) => candidate.id === rule.track,
      );

      if (!track) {
        throw new Error(
          `Compteur inconnu dans le calcul du score : "${rule.track}".`,
        );
      }

      for (const player of match.players) {
        const value = computeSourceValue(
          game,
          match,
          round,
          rule.from,
          player.id,
        );

        if (value === undefined) {
          continue;
        }

        if (rule.op === 'add') {
          next[player.id][track.id] =
            (next[player.id][track.id] ?? 0) + value;
        } else {
          next[player.id][track.id] = value;
        }
      }
    }
  }

  return clampTracks(game, match, next);
}

function clampTracks(game: Game, match: Match, totals: Totals): Totals {
  for (const track of game.tracks) {
    const min =
      track.min === undefined
        ? undefined
        : resolveNumOrParam(track.min, match.params);
    const max =
      track.max === undefined
        ? undefined
        : resolveNumOrParam(track.max, match.params);

    if (min === undefined && max === undefined) {
      continue;
    }

    for (const player of match.players) {
      const values = totals[player.id];
      let value = values[track.id] ?? 0;

      if (min !== undefined && value < min) {
        value = min;
      }
      if (max !== undefined && value > max) {
        value = max;
      }

      values[track.id] = value;
    }
  }

  return totals;
}

function computeSourceValue(
  game: Game,
  match: Match,
  round: Round,
  source: ScoreSource,
  playerId: ID,
): number | undefined {
  switch (source.kind) {
    case 'field': {
      const field = game.fields.find(
        (candidate) => candidate.id === source.field,
      );

      if (!field) {
        throw new Error(
          `Champ inconnu dans le calcul du score : "${source.field}".`,
        );
      }

      const entry = getEntryForPlayer(round, field, playerId);
      const value = numericValue(entry?.value);

      if (value === undefined) {
        return undefined;
      }

      return value * (source.multiplier ?? 1);
    }
    case 'rankTable': {
      const entry = findEntry(round, source.field, playerId);

      if (
        !entry ||
        typeof entry.value !== 'number' ||
        !Number.isInteger(entry.value)
      ) {
        return undefined;
      }

      const points = source.points[entry.value - 1];
      if (points === undefined) {
        return undefined;
      }

      return resolveNumOrParam(points, match.params);
    }
    case 'exclusiveBonus': {
      const entry = findEntry(round, source.field);

      if (!entry || typeof entry.value !== 'string') {
        return 0;
      }
      if (entry.value !== playerId) {
        return 0;
      }

      return resolveNumOrParam(source.points, match.params);
    }
    case 'maxField': {
      getSourceField(game, source.field, 'maxField');
      return uniqueMaxWinner(match, playerId, (id) =>
        readNumberField(round, id, source.field),
      );
    }
    case 'booleanBonus': {
      getSourceField(game, source.field, 'booleanBonus');
      return booleanWinner(match, playerId, (id) =>
        readBooleanField(round, id, source.field),
      );
    }
  }
}

function getSourceField(game: Game, fieldId: ID, kind: ScoreSource['kind']): Field {
  const field = game.fields.find((candidate) => candidate.id === fieldId);

  if (!field) {
    throw new Error(
      `Champ inconnu dans le calcul du score : "${fieldId}".`,
    );
  }

  if (kind === 'maxField' && field.kind !== 'number') {
    throw new Error(
      `Le champ "${fieldId}" doit être de type number pour la source "maxField".`,
    );
  }

  if (kind === 'booleanBonus' && field.kind !== 'boolean') {
    throw new Error(
      `Le champ "${fieldId}" doit être de type boolean pour la source "booleanBonus".`,
    );
  }

  return field;
}

function getEntryForPlayer(
  round: Round,
  field: Field,
  playerId: ID,
): Entry | undefined {
  switch (field.kind) {
    case 'number':
    case 'note':
      return field.scope === 'round'
        ? findEntry(round, field.id)
        : findEntry(round, field.id, playerId);
    case 'exclusive':
      return findEntry(round, field.id);
    case 'boolean':
    case 'rank':
      return findEntry(round, field.id, playerId);
  }
}

function numericValue(value: FieldValue | undefined): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return undefined;
}

function readNumberField(
  round: Round,
  playerId: ID,
  fieldId: ID,
): number | undefined {
  const entry = findEntry(round, fieldId, playerId);

  if (typeof entry?.value !== 'number' || !Number.isFinite(entry.value)) {
    return undefined;
  }

  return entry.value;
}

function readBooleanField(
  round: Round,
  playerId: ID,
  fieldId: ID,
): boolean | undefined {
  const entry = findEntry(round, fieldId, playerId);
  return typeof entry?.value === 'boolean' ? entry.value : undefined;
}

function uniqueMaxWinner(
  match: Match,
  playerId: ID,
  getValue: (candidateId: ID) => number | undefined,
): number {
  const values = match.players
    .map((player) => ({ id: player.id, value: getValue(player.id) }))
    .filter(
      (candidate): candidate is { id: ID; value: number } =>
        candidate.value !== undefined,
    );

  if (values.length === 0) {
    return 0;
  }

  const maximum = Math.max(...values.map((candidate) => candidate.value));
  const winners = values.filter((candidate) => candidate.value === maximum);

  return winners.length === 1 && winners[0].id === playerId ? 1 : 0;
}

function booleanWinner(
  match: Match,
  playerId: ID,
  getValue: (candidateId: ID) => boolean | undefined,
): number {
  const winners = match.players.filter(
    (player) => getValue(player.id) === true,
  );

  return winners.length === 1 && winners[0].id === playerId ? 1 : 0;
}

function computeEliminated(match: Match): ID[] {
  const eliminated: ID[] = [];
  const knownPlayers = new Set(match.players.map((player) => player.id));

  for (const event of match.events) {
    if (event.kind === 'eliminated') {
      if (!knownPlayers.has(event.playerId)) {
        continue;
      }
      const existingIndex = eliminated.indexOf(event.playerId);
      if (existingIndex !== -1) {
        eliminated.splice(existingIndex, 1);
      }
      eliminated.push(event.playerId);
    } else if (event.kind === 'returned') {
      const existingIndex = eliminated.indexOf(event.playerId);
      if (existingIndex !== -1) {
        eliminated.splice(existingIndex, 1);
      }
    }
  }

  return eliminated;
}

function evaluateEnd(
  game: Game,
  match: Match,
  totals: Totals,
  eliminated: ID[],
): boolean {
  for (const condition of game.end) {
    switch (condition.kind) {
      case 'roundCount': {
        let rounds: number;

        if (typeof condition.n === 'number') {
          rounds = condition.n;
        } else if ('perPlayer' in condition.n) {
          rounds = condition.n.perPlayer * match.players.length;
        } else {
          rounds = resolveNumOrParam(condition.n, match.params);
        }

        if (match.rounds.length >= rounds) {
          return true;
        }
        break;
      }
      case 'trackThreshold': {
        const threshold = resolveNumOrParam(
          condition.value,
          match.params,
        );
        const values = match.players.map(
          (player) => totals[player.id]?.[condition.track] ?? 0,
        );

        if (values.length === 0) {
          break;
        }

        const results = values.map((value) =>
          condition.when === 'atLeast'
            ? value >= threshold
            : value <= threshold,
        );
        const isReached =
          condition.scope === 'any'
            ? results.some(Boolean)
            : results.every(Boolean);

        if (isReached) {
          return true;
        }
        break;
      }
      case 'lastStanding': {
        const alive = match.players.filter(
          (player) => !eliminated.includes(player.id),
        );

        if (alive.length <= 1) { // s'arrête dès qu'il reste 1 joueur ou 0 
          return true;
        }
        break;
      }
    }
  }

  return false;
}

function computeRanking(
  game: Game,
  match: Match,
  totals: Totals,
  eliminated: ID[],
): ComputedState['ranking'] {
  if (game.ranking.kind === 'manual') {
    return [];
  }

  const players = [...match.players];
  const initialOrder = new Map(
    players.map((player, index) => [player.id, index]),
  );

  players.sort((a, b) => {
    const comparison = comparePlayers(
      game,
      match,
      totals,
      eliminated,
      game.ranking,
      a.id,
      b.id,
    );

    if (comparison !== 0) {
      return comparison;
    }

    return (
      (initialOrder.get(a.id) ?? 0) - (initialOrder.get(b.id) ?? 0)
    );
  });

  const ranking: ComputedState['ranking'] = [];
  let position = 1;

  for (let index = 0; index < players.length; index += 1) {
    if (index > 0) {
      const previous = players[index - 1];
      const current = players[index];
      const comparison = comparePlayers(
        game,
        match,
        totals,
        eliminated,
        game.ranking,
        previous.id,
        current.id,
      );

      if (comparison !== 0) {
        position = index + 1;
      }
    }

    ranking.push({ targetId: players[index].id, position });
  }

  return ranking;
}

function comparePlayers(
  game: Game,
  match: Match,
  totals: Totals,
  eliminated: ID[],
  ranking: Ranking,
  firstId: ID,
  secondId: ID,
): number {
  let comparison = 0;

  switch (ranking.kind) {
    case 'track':
      comparison = compareNumbers(
        getTrackValue(totals, firstId, ranking.track),
        getTrackValue(totals, secondId, ranking.track),
        ranking.order,
      );
      break;
    case 'countExclusive':
      comparison = compareNumbers(
        countExclusive(match, ranking.field, firstId),
        countExclusive(match, ranking.field, secondId),
        'desc',
      );
      break;
    case 'countRank':
      comparison = compareNumbers(
        countRank(match, ranking.field, ranking.rank, firstId),
        countRank(match, ranking.field, ranking.rank, secondId),
        'desc',
      );
      break;
    case 'lastStanding': {
      const firstIndex = eliminated.indexOf(firstId);
      const secondIndex = eliminated.indexOf(secondId);

      if (firstIndex === -1 && secondIndex === -1) {
        if (ranking.fallback) {
          comparison = comparePlayers(
            game,
            match,
            totals,
            eliminated,
            ranking.fallback,
            firstId,
            secondId,
          );
        }
      } else if (firstIndex === -1) {
        comparison = -1;
      } else if (secondIndex === -1) {
        comparison = 1;
      } else {
        comparison = secondIndex - firstIndex;
      }
      break;
    }
    case 'finalField':
      comparison = compareNumbers(
        getFinalFieldValue(game, match, ranking.field, firstId),
        getFinalFieldValue(game, match, ranking.field, secondId),
        ranking.order,
      );
      break;
    case 'manual':
      comparison = 0;
      break;
  }

  if (
    comparison === 0 &&
    'tieBreak' in ranking &&
    ranking.tieBreak !== undefined
  ) {
    return comparePlayers(
      game,
      match,
      totals,
      eliminated,
      ranking.tieBreak,
      firstId,
      secondId,
    );
  }

  return comparison;
}

function compareNumbers(
  first: number,
  second: number,
  order: 'asc' | 'desc',
): number {
  if (first === second) {
    return 0;
  }

  if (order === 'desc') {
    return first > second ? -1 : 1;
  }

  return first < second ? -1 : 1;
}

function getTrackValue(
  totals: Totals,
  playerId: ID,
  trackId: ID,
): number {
  return totals[playerId]?.[trackId] ?? 0;
}

function countExclusive(
  match: Match,
  fieldId: ID,
  playerId: ID,
): number {
  return match.rounds.reduce((count, round) => {
    const entry = findEntry(round, fieldId);
    return entry?.value === playerId ? count + 1 : count;
  }, 0);
}

function countRank(
  match: Match,
  fieldId: ID,
  rank: number,
  playerId: ID,
): number {
  return match.rounds.reduce((count, round) => {
    const entry = findEntry(round, fieldId, playerId);
    return entry?.value === rank ? count + 1 : count;
  }, 0);
}

function getFinalFieldValue(
  game: Game,
  match: Match,
  fieldId: ID,
  playerId: ID,
): number {
  const field = game.finalFields.find(
    (candidate) => candidate.id === fieldId,
  );

  if (!field) {
    return 0;
  }

  let targetId: ID | undefined;

  switch (field.kind) {
    case 'number':
    case 'note':
      targetId = field.scope === 'round' ? undefined : playerId;
      break;
    case 'exclusive':
      targetId = undefined;
      break;
    case 'boolean':
    case 'rank':
      targetId = playerId;
      break;
  }

  const entry = match.finalEntries.find(
    (candidate) =>
      candidate.fieldId === fieldId && candidate.targetId === targetId,
  );

  return numericValue(entry?.value) ?? 0;
}
