import type {
  CriteriaRoundInput,
  Criterion,
  Game,
  HierarchyRoundInput,
  PointsRoundInput,
  WinnerRoundInput,
} from '../entities';

export interface RoundValidationResult {
  valid: boolean;
  reason?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getGameCriteria(game: Game): Criterion[] {
  return game.criteria ?? [];
}

function validatePointsInput(
  playerIds: readonly string[],
  input: unknown,
): RoundValidationResult {
  if (!isPlainObject(input)) {
    return {
      valid: false,
      reason: 'La saisie des points doit être un objet associant chaque joueur à un score.',
    };
  }

  const typedInput = input as PointsRoundInput;

  for (const playerId of playerIds) {
    const score = typedInput[playerId];
    if (typeof score !== 'number' || !Number.isFinite(score)) {
      return {
        valid: false,
        reason: `Score manquant ou invalide pour le joueur "${playerId}".`,
      };
    }
  }

  for (const key of Object.keys(typedInput)) {
    if (!playerIds.includes(key)) {
      return {
        valid: false,
        reason: `Joueur inconnu dans la saisie : "${key}".`,
      };
    }
  }

  return { valid: true };
}

function validateHierarchyInput(
  playerIds: readonly string[],
  input: unknown,
): RoundValidationResult {
  if (!isPlainObject(input)) {
    return {
      valid: false,
      reason: 'La saisie hiérarchique doit être un objet associant chaque joueur à un rang.',
    };
  }

  const typedInput = input as HierarchyRoundInput;
  const playerCount = playerIds.length;
  const seenRanks = new Set<number>();

  for (const playerId of playerIds) {
    const rank = typedInput[playerId];
    if (typeof rank !== 'number' || !Number.isInteger(rank)) {
      return {
        valid: false,
        reason: `Rang invalide pour le joueur "${playerId}" (entier attendu).`,
      };
    }

    if (rank < 1 || rank > playerCount) {
      return {
        valid: false,
        reason: `Rang hors plage (1..${playerCount}) pour le joueur "${playerId}".`,
      };
    }

    if (seenRanks.has(rank)) {
      return {
        valid: false,
        reason: `Rang dupliqué (${rank}) dans la manche.`,
      };
    }

    seenRanks.add(rank);
  }

  for (const key of Object.keys(typedInput)) {
    if (!playerIds.includes(key)) {
      return {
        valid: false,
        reason: `Joueur inconnu dans la saisie : "${key}".`,
      };
    }
  }

  return { valid: true };
}

function validateCriterionValue(criterion: Criterion, value: unknown): string | null {
  switch (criterion.attribution) {
    case 'each':
      return typeof value === 'boolean' ? null : 'valeur booléenne attendue.';
    case 'per_unit':
    case 'most':
      return typeof value === 'number' && Number.isInteger(value) && value >= 0
        ? null
        : 'entier positif ou nul attendu.';
    default: {
      const exhaustiveCheck: never = criterion.attribution;
      return `Attribution non supportée : "${String(exhaustiveCheck)}".`;
    }
  }
}

function validateCriteriaInput(
  game: Game,
  playerIds: readonly string[],
  input: unknown,
): RoundValidationResult {
  if (!isPlainObject(input)) {
    return {
      valid: false,
      reason: 'La saisie par critères doit être un objet associant chaque joueur à ses valeurs.',
    };
  }

  const typedInput = input as CriteriaRoundInput;
  const criteria = getGameCriteria(game);
  const criterionIds = new Set(criteria.map((criterion) => criterion.id));

  for (const playerId of playerIds) {
    const playerValues = typedInput[playerId];
    if (!isPlainObject(playerValues)) {
      return {
        valid: false,
        reason: `Valeurs de critères manquantes ou invalides pour le joueur "${playerId}".`,
      };
    }

    for (const criterion of criteria) {
      const error = validateCriterionValue(criterion, playerValues[criterion.id]);
      if (error) {
        return {
          valid: false,
          reason: `Critère "${criterion.id}" du joueur "${playerId}" : ${error}`,
        };
      }
    }

    for (const key of Object.keys(playerValues)) {
      if (!criterionIds.has(key)) {
        return {
          valid: false,
          reason: `Critère inconnu dans la saisie : "${key}".`,
        };
      }
    }
  }

  for (const key of Object.keys(typedInput)) {
    if (!playerIds.includes(key)) {
      return {
        valid: false,
        reason: `Joueur inconnu dans la saisie : "${key}".`,
      };
    }
  }

  return { valid: true };
}

function validateWinnerInput(
  playerIds: readonly string[],
  input: unknown,
): RoundValidationResult {
  if (!isPlainObject(input)) {
    return {
      valid: false,
      reason: 'La saisie du vainqueur doit être un objet.',
    };
  }

  for (const key of Object.keys(input)) {
    if (key !== 'winner_id') {
      return {
        valid: false,
        reason: `Champ inconnu dans la saisie : "${key}".`,
      };
    }
  }

  const { winner_id } = input as Partial<WinnerRoundInput>;
  if (typeof winner_id !== 'string' || winner_id.trim().length === 0) {
    return {
      valid: false,
      reason: 'Identifiant du vainqueur manquant ou invalide.',
    };
  }

  if (!playerIds.includes(winner_id)) {
    return {
      valid: false,
      reason: `Le vainqueur "${winner_id}" ne fait pas partie des participants de la partie.`,
    };
  }

  return { valid: true };
}

export function validateRoundInput(
  game: Game,
  playerIds: readonly string[],
  input: unknown,
): RoundValidationResult {
  if (!Array.isArray(playerIds) || playerIds.length === 0) {
    return {
      valid: false,
      reason: 'La liste des joueurs de la partie est vide.',
    };
  }

  const uniquePlayerIds = new Set(playerIds);
  if (uniquePlayerIds.size !== playerIds.length) {
    return {
      valid: false,
      reason: 'La liste des joueurs contient des identifiants en doublon.',
    };
  }

  if (playerIds.some((id) => typeof id !== 'string' || id.trim().length === 0)) {
    return {
      valid: false,
      reason: 'Un ou plusieurs identifiants de joueurs sont invalides.',
    };
  }

  if (input === null || input === undefined || !isPlainObject(input)) {
    return {
      valid: false,
      reason: 'La saisie de la manche est nulle ou mal formée.',
    };
  }

  switch (game.scoring_kind) {
    case 'points':
      return validatePointsInput(playerIds, input);
    case 'hierarchy':
      return validateHierarchyInput(playerIds, input);
    case 'criteria':
      return validateCriteriaInput(game, playerIds, input);
    case 'winner':
      return validateWinnerInput(playerIds, input);
    default: {
      const exhaustiveCheck: never = game.scoring_kind;
      return {
        valid: false,
        reason: `Mode de comptage non supporté : "${String(exhaustiveCheck)}".`,
      };
    }
  }
}
