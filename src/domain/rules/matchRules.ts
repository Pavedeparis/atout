import type {
  Game,
  Match,
  Participant,
  Round,
  RoundInput,
} from '../entities';
import { canStartMatch } from './gameRules';
import { validateRoundInput } from './roundRules';

export interface CreateMatchParams {
  id: string;
  game: Game;
  playerIds: readonly string[];
  startedAt: string;
  plannedRounds?: number | null;
}

function assertMatchIsEditable(match: Match): void {
  if (match.status === 'in_progress') {
    return;
  }

  if (match.status === 'paused') {
    throw new Error(`La partie "${match.id}" est en pause.`);
  }

  if (match.status === 'finished') {
    throw new Error(`La partie "${match.id}" est déjà terminée.`);
  }

  throw new Error(`La partie "${match.id}" est abandonnée.`);
}

function assertGameMatches(match: Match, game: Game): void {
  if (match.game_id !== game.id) {
    throw new Error(
      `Le jeu "${game.id}" ne correspond pas à la partie "${match.id}".`,
    );
  }
}

function assertContinuousPositions(match: Match): void {
  for (let index = 0; index < match.rounds.length; index += 1) {
    if (match.rounds[index].position !== index + 1) {
      throw new Error(
        `Les positions de manches doivent être continues (1, 2, 3...).`,
      );
    }
  }
}

function resolvePlannedRounds(
  game: Game,
  plannedRounds: number | null | undefined,
): number | null {
  const value = plannedRounds ?? null;
  const roundLimit = game.rules?.round_limit;

  if (roundLimit?.type !== 'chosen') {
    if (value !== null) {
      throw new Error(
        `Le jeu "${game.id}" n'autorise pas le choix du nombre de manches.`,
      );
    }
    return null;
  }

  if (value === null) {
    return null;
  }

  const min = roundLimit.min ?? 1;
  if (!Number.isInteger(value) || value < min) {
    throw new Error(
      `Le nombre de manches choisi doit être un entier supérieur ou égal à ${min}.`,
    );
  }

  if (roundLimit.max !== undefined && value > roundLimit.max) {
    throw new Error(
      `Le nombre de manches choisi ne peut pas dépasser ${roundLimit.max}.`,
    );
  }

  return value;
}

function assertUniquePlayerIds(playerIds: readonly string[]): void {
  const seen = new Set<string>();

  for (const playerId of playerIds) {
    if (typeof playerId !== 'string' || playerId.trim().length === 0) {
      throw new Error('Un ou plusieurs identifiants de joueurs sont invalides.');
    }

    if (seen.has(playerId)) {
      throw new Error(`Le joueur "${playerId}" est présent plusieurs fois.`);
    }

    seen.add(playerId);
  }
}

function getPlayerIds(match: Match): string[] {
  return match.participants.map((participant) => participant.player_id);
}

function hasSamePlayerSet(
  match: Match,
  playerIds: readonly string[],
): boolean {
  if (match.participants.length !== playerIds.length) {
    return false;
  }

  const expected = new Set(playerIds);
  if (expected.size !== playerIds.length) {
    return false;
  }

  return match.participants.every((participant) =>
    expected.has(participant.player_id),
  );
}

/**
 * Cherche une partie reprenable identique à une configuration de lancement :
 * même jeu et même ensemble de joueurs, quel que soit l'ordre des sièges.
 * Une partie en pause reste reprenable et compte donc comme un doublon.
 * Les parties fournies sont parcourues dans l'ordre reçu ; avec une liste
 * triée de la plus récente à la plus ancienne, la partie la plus récente gagne.
 */
export function findResumableDuplicate(
  matches: readonly Match[],
  gameId: string,
  playerIds: readonly string[],
): Match | null {
  return (
    matches.find(
      (match) =>
        (match.status === 'in_progress' || match.status === 'paused') &&
        match.game_id === gameId &&
        hasSamePlayerSet(match, playerIds),
    ) ?? null
  );
}

/**
 * Crée une partie dans son état initial.
 */
export function createMatch(params: CreateMatchParams): Match {
  const { id, game, playerIds, startedAt, plannedRounds } = params;

  const playerCountCheck = canStartMatch(game, playerIds.length);
  if (!playerCountCheck.valid) {
    throw new Error(
      playerCountCheck.reason ?? 'Le nombre de joueurs est invalide.',
    );
  }

  assertUniquePlayerIds(playerIds);
  const resolvedPlannedRounds = resolvePlannedRounds(game, plannedRounds);

  return {
    id,
    game_id: game.id,
    status: 'in_progress',
    started_at: startedAt,
    updated_at: startedAt,
    planned_rounds: resolvedPlannedRounds,
    participants: playerIds.map((player_id, index) => ({
      player_id,
      seat: index + 1,
      active: true,
      elimination_order: null,
    })),
    rounds: [],
  };
}

/**
 * Ajoute une manche validée en fin de partie.
 */
export function addRound(
  match: Match,
  game: Game,
  input: RoundInput,
  updatedAt: string,
): Match {
  assertMatchIsEditable(match);
  assertGameMatches(match, game);
  assertContinuousPositions(match);

  const validation = validateRoundInput(game, getPlayerIds(match), input);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'La saisie de la manche est invalide.');
  }

  const round: Round = {
    position: match.rounds.length + 1,
    input: structuredClone(input),
  };

  return {
    ...match,
    updated_at: updatedAt,
    rounds: [...match.rounds, round],
  };
}

/**
 * Remplace une manche existante sans modifier les autres.
 */
export function updateRound(
  match: Match,
  game: Game,
  position: number,
  input: RoundInput,
  updatedAt: string,
): Match {
  assertMatchIsEditable(match);
  assertGameMatches(match, game);
  assertContinuousPositions(match);

  if (
    !Number.isInteger(position) ||
    position < 1 ||
    position > match.rounds.length
  ) {
    throw new Error(`La manche ${position} n'existe pas dans cette partie.`);
  }

  const validation = validateRoundInput(game, getPlayerIds(match), input);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'La saisie de la manche est invalide.');
  }

  const rounds = match.rounds.map((round) =>
    round.position === position
      ? { ...round, input: structuredClone(input) }
      : round,
  );

  return {
    ...match,
    updated_at: updatedAt,
    rounds,
  };
}

/**
 * Clôture manuellement une partie.
 */
export function finishMatch(match: Match, updatedAt: string): Match {
  if (match.status === 'finished') {
    return match;
  }

  if (match.status === 'abandoned') {
    throw new Error(`La partie "${match.id}" est abandonnée.`);
  }

  return {
    ...match,
    status: 'finished',
    updated_at: updatedAt,
  };
}

/**
 * Met une partie en cours en pause sans perdre ses manches ni ses participants.
 * Une partie déjà en pause reste inchangée.
 */
export function pauseMatch(match: Match, updatedAt: string): Match {
  if (match.status === 'paused') {
    return match;
  }

  if (match.status === 'finished') {
    throw new Error(`La partie "${match.id}" est déjà terminée.`);
  }

  if (match.status === 'abandoned') {
    throw new Error(`La partie "${match.id}" est abandonnée.`);
  }

  return {
    ...match,
    status: 'paused',
    updated_at: updatedAt,
  };
}

/**
 * Reprend une partie en pause en la rendant de nouveau active.
 * Une partie déjà active reste inchangée.
 */
export function resumeMatch(match: Match, updatedAt: string): Match {
  if (match.status === 'in_progress') {
    return match;
  }

  if (match.status === 'finished') {
    throw new Error(`La partie "${match.id}" est déjà terminée.`);
  }

  if (match.status === 'abandoned') {
    throw new Error(`La partie "${match.id}" est abandonnée.`);
  }

  return {
    ...match,
    status: 'in_progress',
    updated_at: updatedAt,
  };
}

/**
 * Clôture une partie avant sa fin prévue, en conservant ses manches.
 * Une partie déjà abandonnée reste inchangée.
 */
export function abandonMatch(match: Match, updatedAt: string): Match {
  if (match.status === 'abandoned') {
    return match;
  }

  if (match.status === 'finished') {
    throw new Error(`La partie "${match.id}" est déjà terminée.`);
  }

  return {
    ...match,
    status: 'abandoned',
    updated_at: updatedAt,
  };
}

/**
 * Marque un participant comme éliminé (il n'a plus de cartes).
 */
export function eliminateParticipant(
  match: Match,
  playerId: string,
  updatedAt: string,
): Match {
  assertMatchIsEditable(match);

  const participantIndex = match.participants.findIndex(
    (participant) => participant.player_id === playerId,
  );

  if (participantIndex === -1) {
    throw new Error(`Le joueur "${playerId}" ne participe pas à cette partie.`);
  }

  const participant = match.participants[participantIndex];
  if (participant.active === false) {
    return match;
  }

  const activeCount = match.participants.filter(
    (candidate) => candidate.active !== false,
  ).length;

  if (activeCount <= 1) {
    throw new Error('Impossible d’éliminer le dernier joueur actif.');
  }

  const nextEliminationOrder =
    match.participants.reduce(
      (maxOrder, candidate) =>
        Math.max(maxOrder, candidate.elimination_order ?? 0),
      0,
    ) + 1;

  const participants: Participant[] = match.participants.map(
    (candidate, index) =>
      index === participantIndex
        ? {
            ...candidate,
            active: false,
            elimination_order: nextEliminationOrder,
          }
        : candidate,
  );

  return {
    ...match,
    updated_at: updatedAt,
    participants,
  };
}
