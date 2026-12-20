import type {
  EndCondition,
  Field,
  Game,
  ID,
  Param,
  Ranking,
  ScoreSource,
  Track,
} from '../entities';

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function collectIds<T extends { id: ID }>(
  items: readonly T[],
  label: string,
  errors: string[],
): Map<ID, T> {
  const byId = new Map<ID, T>();

  for (const item of items) {
    if (!isNonEmptyString(item.id)) {
      errors.push(`${label} : identifiant manquant ou vide.`);
      continue;
    }
    if (byId.has(item.id)) {
      errors.push(`${label} : identifiant en double "${item.id}".`);
    } else {
      byId.set(item.id, item);
    }
  }

  return byId;
}

function validateParam(param: Param, errors: string[]): void {
  const label = param.label || param.id;

  switch (param.kind) {
    case 'number': {
      if (!isFiniteNumber(param.default)) {
        errors.push(`Paramètre "${label}" : valeur par défaut invalide.`);
      }
      if (param.min !== undefined && !isFiniteNumber(param.min)) {
        errors.push(`Paramètre "${label}" : minimum invalide.`);
      }
      if (param.max !== undefined && !isFiniteNumber(param.max)) {
        errors.push(`Paramètre "${label}" : maximum invalide.`);
      }
      if (
        param.min !== undefined &&
        param.max !== undefined &&
        isFiniteNumber(param.min) &&
        isFiniteNumber(param.max) &&
        param.min > param.max
      ) {
        errors.push(`Paramètre "${label}" : min > max.`);
      }
      if (isFiniteNumber(param.default)) {
        if (
          param.min !== undefined &&
          isFiniteNumber(param.min) &&
          param.default < param.min
        ) {
          errors.push(
            `Paramètre "${label}" : la valeur par défaut est inférieure au minimum.`,
          );
        }
        if (
          param.max !== undefined &&
          isFiniteNumber(param.max) &&
          param.default > param.max
        ) {
          errors.push(
            `Paramètre "${label}" : la valeur par défaut est supérieure au maximum.`,
          );
        }
      }
      break;
    }
    case 'boolean': {
      if (typeof param.default !== 'boolean') {
        errors.push(`Paramètre "${label}" : la valeur par défaut doit être un booléen.`);
      }
      break;
    }
    case 'choice': {
      if (typeof param.default !== 'string') {
        errors.push(`Paramètre "${label}" : la valeur par défaut doit être un texte.`);
      } else if (
        !Array.isArray(param.options) ||
        !param.options.some((option) => option.value === param.default)
      ) {
        errors.push(
          `Paramètre "${label}" : la valeur par défaut doit être l'une des options proposées.`,
        );
      }
      break;
    }
    default: {
      errors.push(`Paramètre "${label}" : type inconnu.`);
    }
  }
}

function validateNumOrParam(
  value: unknown,
  context: string,
  params: Map<ID, Param>,
  errors: string[],
): void {
  if (isFiniteNumber(value)) {
    return;
  }

  if (value !== null && typeof value === 'object' && 'param' in value) {
    const paramId = (value as { param?: unknown }).param;
    if (!isNonEmptyString(paramId)) {
      errors.push(`${context} : référence de paramètre invalide.`);
      return;
    }
    const param = params.get(paramId);
    if (!param) {
      errors.push(`${context} : paramètre inconnu "${paramId}".`);
      return;
    }
    if (param.kind !== 'number') {
      errors.push(`${context} : le paramètre "${paramId}" doit être numérique.`);
    }
    return;
  }

  errors.push(`${context} : valeur numérique ou référence de paramètre attendue.`);
}

function validateFieldList(
  fields: readonly Field[],
  kindLabel: string,
  params: Map<ID, Param>,
  errors: string[],
): Map<ID, Field> {
  const fieldsById = collectIds(fields, kindLabel, errors);

  for (const field of fields) {
    const label = `${kindLabel} "${field.id || field.label}"`;

    switch (field.kind) {
      case 'number': {
        if (field.scope !== 'player' && field.scope !== 'round') {
          errors.push(`${label} : scope invalide.`);
        }
        if (field.min !== undefined) {
          validateNumOrParam(field.min, `${label} min`, params, errors);
        }
        if (field.max !== undefined) {
          validateNumOrParam(field.max, `${label} max`, params, errors);
        }
        if (field.default !== undefined && !isFiniteNumber(field.default)) {
          errors.push(`${label} : valeur par défaut invalide.`);
        }
        if (
          isFiniteNumber(field.min) &&
          isFiniteNumber(field.max) &&
          field.min > field.max
        ) {
          errors.push(`${label} : min > max.`);
        }
        if (
          field.min === undefined &&
          isFiniteNumber(field.max) &&
          field.max < 0
        ) {
          errors.push(`${label} : min > max.`);
        }
        if (isFiniteNumber(field.default)) {
          if (
            field.min === undefined &&
            field.default < 0
          ) {
            errors.push(
              `${label} : la valeur par défaut est inférieure au minimum (0).`,
            );
          }
          if (
            isFiniteNumber(field.min) &&
            field.default < field.min
          ) {
            errors.push(
              `${label} : la valeur par défaut est inférieure au minimum.`,
            );
          }
          if (
            isFiniteNumber(field.max) &&
            field.default > field.max
          ) {
            errors.push(
              `${label} : la valeur par défaut est supérieure au maximum.`,
            );
          }
        }
        break;
      }
      case 'boolean': {
        if (field.scope !== 'player') {
          errors.push(`${label} : scope doit valoir "player".`);
        }
        break;
      }
      case 'exclusive': {
        break;
      }
      case 'rank': {
        if (field.allowTies !== undefined && typeof field.allowTies !== 'boolean') {
          errors.push(`${label} : allowTies doit être un booléen.`);
        }
        break;
      }
      case 'note': {
        if (field.scope !== 'player' && field.scope !== 'round') {
          errors.push(`${label} : scope invalide.`);
        }
        break;
      }
      default: {
        errors.push(`${label} : type de champ inconnu.`);
      }
    }
  }

  return fieldsById;
}

function validateScoreSource(
  source: ScoreSource,
  context: string,
  params: Map<ID, Param>,
  fieldsById: Map<ID, Field>,
  errors: string[],
): void {
  switch (source.kind) {
    case 'field': {
      const field = fieldsById.get(source.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${source.field}".`);
      } else if (field.kind !== 'number' && field.kind !== 'boolean') {
        errors.push(
          `${context} : le champ "${source.field}" doit être de type number ou boolean.`,
        );
      }
      if (source.multiplier !== undefined && !isFiniteNumber(source.multiplier)) {
        errors.push(`${context} : multiplicateur invalide.`);
      }
      break;
    }
    case 'rankTable': {
      const field = fieldsById.get(source.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${source.field}".`);
      } else if (field.kind !== 'rank') {
        errors.push(`${context} : le champ "${source.field}" doit être de type rank.`);
      }
      if (!Array.isArray(source.points)) {
        errors.push(`${context} : la table de points doit être une liste.`);
        break;
      }
      source.points.forEach((point, index) => {
        validateNumOrParam(point, `${context} points[${index}]`, params, errors);
      });
      break;
    }
    case 'exclusiveBonus': {
      const field = fieldsById.get(source.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${source.field}".`);
      } else if (field.kind !== 'exclusive') {
        errors.push(
          `${context} : le champ "${source.field}" doit être de type exclusive.`,
        );
      }
      validateNumOrParam(source.points, `${context} points`, params, errors);
      break;
    }
    case 'maxField': {
      const field = fieldsById.get(source.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${source.field}".`);
      } else if (field.kind !== 'number') {
        errors.push(`${context} : le champ "${source.field}" doit être de type number.`);
      }
      break;
    }
    case 'booleanBonus': {
      const field = fieldsById.get(source.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${source.field}".`);
      } else if (field.kind !== 'boolean') {
        errors.push(`${context} : le champ "${source.field}" doit être de type boolean.`);
      }
      break;
    }
    default: {
      errors.push(`${context} : source de score inconnue.`);
    }
  }
}

function validateEndCondition(
  condition: EndCondition,
  params: Map<ID, Param>,
  tracksById: Map<ID, Track>,
  errors: string[],
): void {
  switch (condition.kind) {
    case 'roundCount': {
      const n = condition.n;
      if (typeof n === 'number') {
        if (!Number.isInteger(n) || n < 1) {
          errors.push(
            'Condition de fin "roundCount" : le nombre de manches doit être un entier positif.',
          );
        }
      } else if (n !== null && typeof n === 'object' && 'perPlayer' in n) {
        if (!Number.isInteger(n.perPlayer) || n.perPlayer < 1) {
          errors.push(
            'Condition de fin "roundCount" : le nombre de manches par joueur doit être un entier positif.',
          );
        }
      } else {
        validateNumOrParam(n, 'Condition de fin "roundCount"', params, errors);
      }
      break;
    }
    case 'trackThreshold': {
      if (!tracksById.has(condition.track)) {
        errors.push(
          `Condition de fin "trackThreshold" : compteur inconnu "${condition.track}".`,
        );
      }
      if (condition.when !== 'atLeast' && condition.when !== 'atMost') {
        errors.push('Condition de fin "trackThreshold" : comparateur invalide.');
      }
      if (condition.scope !== 'any' && condition.scope !== 'all') {
        errors.push('Condition de fin "trackThreshold" : portée invalide.');
      }
      validateNumOrParam(condition.value, 'Condition de fin "trackThreshold"', params, errors);
      break;
    }
    case 'lastStanding': {
      break;
    }
    default: {
      errors.push('Condition de fin inconnue.');
    }
  }
}

function validateRanking(
  ranking: Ranking,
  context: string,
  tracksById: Map<ID, Track>,
  fieldsById: Map<ID, Field>,
  finalFieldsById: Map<ID, Field>,
  errors: string[],
): void {
  switch (ranking.kind) {
    case 'track': {
      if (!tracksById.has(ranking.track)) {
        errors.push(`${context} : compteur inconnu "${ranking.track}".`);
      }
      if (ranking.order !== 'desc' && ranking.order !== 'asc') {
        errors.push(`${context} : ordre invalide.`);
      }
      if (ranking.tieBreak) {
        validateRanking(ranking.tieBreak, `${context} (départage)`, tracksById, fieldsById, finalFieldsById, errors);
      }
      break;
    }
    case 'countExclusive': {
      const field = fieldsById.get(ranking.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${ranking.field}".`);
      } else if (field.kind !== 'exclusive') {
        errors.push(
          `${context} : le champ "${ranking.field}" doit être de type exclusive.`,
        );
      }
      if (ranking.tieBreak) {
        validateRanking(ranking.tieBreak, `${context} (départage)`, tracksById, fieldsById, finalFieldsById, errors);
      }
      break;
    }
    case 'countRank': {
      const field = fieldsById.get(ranking.field);
      if (!field) {
        errors.push(`${context} : champ inconnu "${ranking.field}".`);
      } else if (field.kind !== 'rank') {
        errors.push(`${context} : le champ "${ranking.field}" doit être de type rank.`);
      }
      if (!Number.isInteger(ranking.rank) || ranking.rank < 1) {
        errors.push(`${context} : le rang doit être un entier positif.`);
      }
      if (ranking.tieBreak) {
        validateRanking(ranking.tieBreak, `${context} (départage)`, tracksById, fieldsById, finalFieldsById, errors);
      }
      break;
    }
    case 'lastStanding': {
      if (ranking.fallback) {
        validateRanking(ranking.fallback, `${context} (fallback)`, tracksById, fieldsById, finalFieldsById, errors);
      }
      break;
    }
    case 'finalField': {
      const field = finalFieldsById.get(ranking.field);
      if (!field) {
        errors.push(`${context} : champ de fin inconnu "${ranking.field}".`);
      } else if (
        field.kind !== 'number' &&
        field.kind !== 'boolean' &&
        field.kind !== 'rank'
      ) {
        errors.push(
          `${context} : le champ de fin "${ranking.field}" doit être de type number, boolean ou rank.`,
        );
      }
      if (ranking.order !== 'desc' && ranking.order !== 'asc') {
        errors.push(`${context} : ordre invalide.`);
      }
      break;
    }
    case 'manual': {
      break;
    }
    default: {
      errors.push(`${context} : mode de classement inconnu.`);
    }
  }
}

/**
 * Vérifie la cohérence structurelle d'une fiche de jeu : identifiants uniques
 * et non vides, références existantes et compatibilité entre sources de score
 * et types de champs. Retourne la liste des erreurs (vide si la fiche est valide).
 */
export function validateGame(game: Game): string[] {
  const errors: string[] = [];

  if (typeof game !== 'object' || game === null) {
    return ['La fiche de jeu est invalide.'];
  }

  if (!isNonEmptyString(game.id)) {
    errors.push("L'identifiant du jeu doit être non vide.");
  }
  if (!isNonEmptyString(game.name)) {
    errors.push('Le nom du jeu doit être non vide.');
  }

  const participants = game.participants;
  if (
    !participants ||
    !Number.isInteger(participants.min) ||
    !Number.isInteger(participants.max) ||
    participants.min < 1 ||
    participants.min > participants.max
  ) {
    errors.push('Participants : bornes invalides.');
  }

  if (!game.roundPlan || game.roundPlan.mode !== 'rounds') {
    errors.push('Le plan de manches doit être en mode "rounds".');
  }

  const paramsList = Array.isArray(game.params) ? game.params : [];
  const params = collectIds(paramsList, 'Paramètre', errors);
  for (const param of paramsList) {
    validateParam(param, errors);
  }

  const tracksList = Array.isArray(game.tracks) ? game.tracks : [];
  const tracks = collectIds(tracksList, 'Compteur', errors);
  for (const track of tracksList) {
    const label = `Compteur "${track.id || track.label}"`;
    validateNumOrParam(track.initial, `${label} initial`, params, errors);
    if (track.min !== undefined) {
      validateNumOrParam(track.min, `${label} min`, params, errors);
    }
    if (track.max !== undefined) {
      validateNumOrParam(track.max, `${label} max`, params, errors);
    }
    if (
      isFiniteNumber(track.min) &&
      isFiniteNumber(track.max) &&
      track.min > track.max
    ) {
      errors.push(`${label} : min > max.`);
    }
    if (isFiniteNumber(track.initial)) {
      if (isFiniteNumber(track.min) && track.initial < track.min) {
        errors.push(`${label} : la valeur initiale est inférieure au minimum.`);
      }
      if (isFiniteNumber(track.max) && track.initial > track.max) {
        errors.push(`${label} : la valeur initiale est supérieure au maximum.`);
      }
    }
  }

  const fieldsList = Array.isArray(game.fields) ? game.fields : [];
  const fieldsById = validateFieldList(fieldsList, 'Champ', params, errors);

  const finalFieldsList = Array.isArray(game.finalFields) ? game.finalFields : [];
  const finalFieldsById = validateFieldList(
    finalFieldsList,
    'Champ de fin',
    params,
    errors,
  );

  if (!game.scoring || typeof game.scoring !== 'object') {
    errors.push('Le mode de calcul du score est manquant.');
  } else if (game.scoring.kind === 'rules') {
    if (!Array.isArray(game.scoring.rules)) {
      errors.push('Les règles de score doivent être une liste.');
    } else {
      game.scoring.rules.forEach((rule, index) => {
        const context = `Règle de score #${index + 1}`;
        if (!tracks.has(rule.track)) {
          errors.push(`${context} : compteur inconnu "${rule.track}".`);
        }
        if (rule.op !== 'add' && rule.op !== 'set') {
          errors.push(`${context} : opération inconnue.`);
        }
        validateScoreSource(rule.from, context, params, fieldsById, errors);
      });
    }
  } else if (game.scoring.kind !== 'none') {
    errors.push('Mode de calcul du score inconnu.');
  }

  if (!Array.isArray(game.end)) {
    errors.push('Les conditions de fin doivent être une liste.');
  } else {
    for (const condition of game.end) {
      validateEndCondition(condition, params, tracks, errors);
    }
  }

  if (!game.ranking || typeof game.ranking !== 'object') {
    errors.push('Le mode de classement est manquant.');
  } else {
    validateRanking(
      game.ranking,
      'Classement',
      tracks,
      fieldsById,
      finalFieldsById,
      errors,
    );
  }

  return errors;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘ʼ\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterGames(
  games: readonly Game[],
  query: { search?: string; playerCount?: number },
): Game[] {
  const search = normalizeText(query.search ?? '');

  if (
    query.playerCount !== undefined &&
    (!Number.isInteger(query.playerCount) || query.playerCount < 1)
  ) {
    return [];
  }

  return games.filter((game) => {
    if (search !== '' && !normalizeText(game.name).includes(search)) {
      return false;
    }

    if (
      query.playerCount !== undefined &&
      (query.playerCount < game.participants.min ||
        query.playerCount > game.participants.max)
    ) {
      return false;
    }

    return true;
  });
}
