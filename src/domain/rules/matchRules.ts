import type {
  Game,
  ID,
  Match,
  Param,
  ParamValue,
  Player,
} from '../entities';
import { validateGame } from './gameRules';
import { resolveNumOrParam } from './ruleUtils';
import { isEndConditionReached } from './scoringRules';

export function canStartMatch(game: Game, playerCount: number): boolean {
  const { min, max } = game.participants;

  if (
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < 1 ||
    min > max
  ) {
    return false;
  }

  return (
    Number.isInteger(playerCount) &&
    playerCount >= min &&
    playerCount <= max
  );
}

export function createMatch(input: {
  id: ID;
  game: Game;
  players: Player[];
  params?: Record<ID, ParamValue>;
  startedAt: string;
}): Match {
  if (typeof input.id !== 'string' || input.id.trim() === '') {
    throw new Error("L'identifiant de la partie doit être non vide.");
  }

  if (typeof input.startedAt !== 'string' || input.startedAt.trim() === '') {
    throw new Error('La date de début de la partie doit être non vide.');
  }

  const gameErrors = validateGame(input.game);
  if (gameErrors.length > 0) {
    throw new Error(gameErrors.join(' '));
  }

  const params = mergeParams(input.game, input.params);
  assertGameRanges(input.game, params);
  assertPlayers(input.game, input.players);

  return {
    id: input.id,
    schemaVersion: 1,
    gameId: input.game.id,
    gameSnapshot: structuredClone(input.game),
    params,
    players: input.players.map((player) => ({ ...player })),
    rounds: [],
    events: [],
    finalEntries: [],
    status: 'playing',
    startedAt: input.startedAt,
    updatedAt: input.startedAt,
  };
}

export function pauseMatch(match: Match, updatedAt: string): Match {
  assertUpdatedAt(updatedAt);
  if (match.status !== 'playing') {
    throw new Error('Seule une partie en cours peut être mise en pause.');
  }

  return { ...match, status: 'paused', updatedAt };
}

export function resumeMatch(match: Match, updatedAt: string): Match {
  assertUpdatedAt(updatedAt);
  if (match.status !== 'paused') {
    throw new Error('Seule une partie en pause peut être reprise.');
  }

  return { ...match, status: 'playing', updatedAt };
}

export function finishMatch(match: Match, updatedAt: string): Match {
  assertUpdatedAt(updatedAt);
  if (match.status !== 'playing' && match.status !== 'paused') {
    throw new Error('Seule une partie en cours ou en pause peut être terminée.');
  }

  return {
    ...match,
    status: 'finished',
    endReason: 'manual',
    updatedAt,
  };
}

export function finishMatchIfOver(match: Match, updatedAt: string): Match {
  assertUpdatedAt(updatedAt);

  if (match.status === 'finished' || match.status === 'abandoned') {
    return match;
  }

  if (!isEndConditionReached(match)) {
    return match;
  }

  return {
    ...match,
    status: 'finished',
    endReason: 'auto',
    updatedAt,
  };
}

export function abandonMatch(match: Match, updatedAt: string): Match {
  assertUpdatedAt(updatedAt);
  if (match.status !== 'playing' && match.status !== 'paused') {
    throw new Error(
      'Seule une partie en cours ou en pause peut être abandonnée.',
    );
  }

  return { ...match, status: 'abandoned', updatedAt };
}

function assertUpdatedAt(updatedAt: string): void {
  if (typeof updatedAt !== 'string' || updatedAt.trim() === '') {
    throw new Error('La date de mise à jour doit être non vide.');
  }
}

function mergeParams(
  game: Game,
  provided: Record<ID, ParamValue> | undefined,
): Record<ID, ParamValue> {
  const params: Record<ID, ParamValue> = {};

  for (const param of game.params) {
    validateParamValue(param, param.default);
    params[param.id] = param.default;
  }

  if (provided) {
    for (const [id, value] of Object.entries(provided)) {
      const param = game.params.find((candidate) => candidate.id === id);
      if (!param) {
        throw new Error(`Paramètre inconnu : "${id}".`);
      }
      validateParamValue(param, value);
      params[id] = value;
    }
  }

  return params;
}

function validateParamValue(param: Param, value: ParamValue): void {
  switch (param.kind) {
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(
          `Le paramètre "${param.label}" doit être un nombre fini.`,
        );
      }
      if (param.min !== undefined && value < param.min) {
        throw new Error(
          `Le paramètre "${param.label}" doit être supérieur ou égal à ${param.min}.`,
        );
      }
      if (param.max !== undefined && value > param.max) {
        throw new Error(
          `Le paramètre "${param.label}" doit être inférieur ou égal à ${param.max}.`,
        );
      }
      break;
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        throw new Error(`Le paramètre "${param.label}" doit être un booléen.`);
      }
      break;
    }
    case 'choice': {
      if (
        typeof value !== 'string' ||
        !param.options.some((option) => option.value === value)
      ) {
        throw new Error(
          `Le paramètre "${param.label}" doit être l'une des valeurs proposées.`,
        );
      }
      break;
    }
  }
}

function assertPlayers(game: Game, players: Player[]): void {
  if (!canStartMatch(game, players.length)) {
    throw new Error(
      `Nombre de joueurs invalide : attendu un entier entre ${game.participants.min} et ${game.participants.max}.`,
    );
  }

  const ids = new Set<ID>();

  for (const player of players) {
    if (typeof player.id !== 'string' || player.id.trim() === '') {
      throw new Error('Chaque joueur doit avoir un identifiant non vide.');
    }
    if (ids.has(player.id)) {
      throw new Error(`Identifiant de joueur en double : "${player.id}".`);
    }
    ids.add(player.id);

    if (typeof player.name !== 'string' || player.name.trim() === '') {
      throw new Error('Chaque joueur doit avoir un nom non vide.');
    }
  }
}

function assertGameRanges(
  game: Game,
  params: Record<ID, ParamValue>,
): void {
  const { min, max } = game.participants;

  if (
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < 1 ||
    min > max
  ) {
    throw new Error(
      `Participants : bornes invalides (min=${min}, max=${max}).`,
    );
  }

  for (const param of game.params) {
    if (param.kind !== 'number') {
      continue;
    }
    if (param.min !== undefined && !Number.isFinite(param.min)) {
      throw new Error(`Paramètre "${param.label}" : minimum invalide.`);
    }
    if (param.max !== undefined && !Number.isFinite(param.max)) {
      throw new Error(`Paramètre "${param.label}" : maximum invalide.`);
    }
    if (
      param.min !== undefined &&
      param.max !== undefined &&
      param.min > param.max
    ) {
      throw new Error(`Paramètre "${param.label}" : min > max.`);
    }
  }

  for (const track of game.tracks) {
    const initial = resolveNumOrParam(track.initial, params);
    const trackMin =
      track.min === undefined
        ? undefined
        : resolveNumOrParam(track.min, params);
    const trackMax =
      track.max === undefined
        ? undefined
        : resolveNumOrParam(track.max, params);

    if (
      trackMin !== undefined &&
      trackMax !== undefined &&
      trackMin > trackMax
    ) {
      throw new Error(`Compteur "${track.label}" : min > max.`);
    }
    if (trackMin !== undefined && initial < trackMin) {
      throw new Error(
        `Compteur "${track.label}" : la valeur initiale est inférieure au minimum.`,
      );
    }
    if (trackMax !== undefined && initial > trackMax) {
      throw new Error(
        `Compteur "${track.label}" : la valeur initiale est supérieure au maximum.`,
      );
    }
  }

  for (const field of [...game.fields, ...game.finalFields]) {
    if (field.kind !== 'number') {
      continue;
    }

    const fieldMin =
      field.min === undefined
        ? 0
        : resolveNumOrParam(field.min, params);
    const fieldMax =
      field.max === undefined
        ? undefined
        : resolveNumOrParam(field.max, params);

    if (
      fieldMax !== undefined &&
      fieldMin > fieldMax
    ) {
      throw new Error(`Champ "${field.label}" : min > max.`);
    }

    if (field.default !== undefined) {
      if (!Number.isFinite(field.default)) {
        throw new Error(`Champ "${field.label}" : valeur par défaut invalide.`);
      }
      if (field.default < fieldMin) {
        throw new Error(
          `Champ "${field.label}" : la valeur par défaut est inférieure au minimum.`,
        );
      }
      if (fieldMax !== undefined && field.default > fieldMax) {
        throw new Error(
          `Champ "${field.label}" : la valeur par défaut est supérieure au maximum.`,
        );
      }
    }
  }

  for (const condition of game.end) {
    if (condition.kind !== 'roundCount') {
      continue;
    }

    let rounds: number;
    if (typeof condition.n === 'number') {
      rounds = condition.n;
    } else if ('perPlayer' in condition.n) {
      rounds = condition.n.perPlayer;
    } else {
      rounds = resolveNumOrParam(condition.n, params);
    }

    if (!Number.isInteger(rounds) || rounds < 1) {
      throw new Error(
        'Condition de fin "roundCount" : le nombre de manches doit être un entier positif.',
      );
    }
  }
}
