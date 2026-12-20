import type {
  Entry,
  Field,
  ID,
  Match,
  NumOrParam,
  ParamValue,
  Round,
} from '../entities';
import { findEntry, resolveNumOrParam } from './ruleUtils';

export function validateRound(match: Match, round: Round): string[] {
  const game = match.gameSnapshot;
  const errors: string[] = [];
  const fieldsById = new Map<ID, Field>();

  for (const field of game.fields) {
    fieldsById.set(field.id, field);
  }

  const playerIds = new Set(match.players.map((player) => player.id));
  const seenEntries = new Set<string>();

  if (!Number.isInteger(round.n) || round.n < 1) {
    errors.push('Le numéro de manche doit être un entier positif.');
  }

  for (const entry of round.entries) {
    const field = fieldsById.get(entry.fieldId);

    if (!field) {
      errors.push(`Champ inconnu : "${entry.fieldId}".`);
      continue;
    }

    const entryKey = `${entry.fieldId}\u0000${
      entry.targetId === undefined ? '::round::' : entry.targetId
    }`;

    if (seenEntries.has(entryKey)) {
      errors.push(
        `Entrée en double pour le champ "${field.label}"${
          entry.targetId === undefined
            ? ''
            : ` et le joueur "${entry.targetId}"`
        }.`,
      );
    } else {
      seenEntries.add(entryKey);
    }

    validateEntry(field, entry, playerIds, match.params, errors);
  }

  validateCompleteness(game, match, round, errors);
  validateRankOrdering(game, round, errors);

  return errors;
}

export function updateRound(
  match: Match,
  round: Round,
  updatedAt: string,
): Match {
  assertMatchEditable(match);
  assertUpdatedAt(updatedAt);

  if (!match.rounds.some((candidate) => candidate.n === round.n)) {
    throw new Error(`La manche ${round.n} n'existe pas dans cette partie.`);
  }

  const errors = validateRound(match, round);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const nextRound = cloneRound(round);
  const rounds = match.rounds
    .map((candidate) => (candidate.n === nextRound.n ? nextRound : candidate))
    .sort((a, b) => a.n - b.n);

  return { ...match, rounds, updatedAt };
}

export function addRound(
  match: Match,
  round: Round,
  updatedAt: string,
): Match {
  assertMatchEditable(match);
  assertUpdatedAt(updatedAt);

  const nextNumber = match.rounds.length + 1;
  if (match.rounds.some((candidate) => candidate.n === nextNumber)) {
    throw new Error(`Le numéro de manche ${nextNumber} est déjà utilisé.`);
  }

  const nextRound: Round = { ...cloneRound(round), n: nextNumber };
  const errors = validateRound(match, nextRound);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const rounds = [...match.rounds, nextRound].sort((a, b) => a.n - b.n);

  return { ...match, rounds, updatedAt };
}

function cloneRound(round: Round): Round {
  return {
    ...round,
    entries: round.entries.map((entry) => ({ ...entry })),
  };
}

function assertMatchEditable(match: Match): void {
  if (match.status !== 'playing' && match.status !== 'paused') {
    throw new Error(
      'Seule une partie en cours ou en pause peut être modifiée.',
    );
  }
}

function assertUpdatedAt(updatedAt: string): void {
  if (typeof updatedAt !== 'string' || updatedAt.trim() === '') {
    throw new Error('La date de mise à jour doit être non vide.');
  }
}

function validateEntry(
  field: Field,
  entry: Entry,
  playerIds: Set<ID>,
  params: Record<ID, ParamValue>,
  errors: string[],
): void {
  switch (field.kind) {
    case 'number': {
      validateScope(field.scope, entry, playerIds, field.label, errors);

      if (typeof entry.value !== 'number' || !Number.isFinite(entry.value)) {
        errors.push(`Le champ "${field.label}" doit contenir un nombre fini.`);
        return;
      }

      const min =
        field.min === undefined
          ? 0
          : resolveBound(field.min, params, field.label, errors);
      const max = resolveBound(field.max, params, field.label, errors);

      if (min !== undefined && max !== undefined && min > max) {
        errors.push(`Le champ "${field.label}" : min > max.`);
      }
      if (min !== undefined && entry.value < min) {
        errors.push(
          `Le champ "${field.label}" doit être supérieur ou égal à ${min}.`,
        );
      }
      if (max !== undefined && entry.value > max) {
        errors.push(
          `Le champ "${field.label}" doit être inférieur ou égal à ${max}.`,
        );
      }
      break;
    }
    case 'boolean': {
      validateTargetPlayer(entry, playerIds, field.label, errors);

      if (typeof entry.value !== 'boolean') {
        errors.push(`Le champ "${field.label}" doit être un booléen.`);
      }
      break;
    }
    case 'exclusive': {
      if (entry.targetId !== undefined) {
        errors.push(
          `Le champ "${field.label}" ne doit pas cibler un joueur dans targetId.`,
        );
      }

      if (entry.value === null) {
        if (field.optional !== true) {
          errors.push(`Le champ "${field.label}" doit désigner un joueur.`);
        }
        break;
      }

      if (typeof entry.value !== 'string' || entry.value.trim() === '') {
        errors.push(
          `Le champ "${field.label}" doit contenir un identifiant de joueur ou null.`,
        );
        break;
      }

      if (!playerIds.has(entry.value)) {
        errors.push(
          `Joueur inconnu pour le champ "${field.label}" : "${entry.value}".`,
        );
      }
      break;
    }
    case 'rank': {
      validateTargetPlayer(entry, playerIds, field.label, errors);

      if (
        typeof entry.value !== 'number' ||
        !Number.isInteger(entry.value) ||
        entry.value < 1 ||
        entry.value > playerIds.size
      ) {
        errors.push(
          `Le champ "${field.label}" doit contenir un rang entier entre 1 et ${playerIds.size}.`,
        );
      }
      break;
    }
    case 'note': {
      validateScope(field.scope, entry, playerIds, field.label, errors);

      if (typeof entry.value !== 'string') {
        errors.push(`Le champ "${field.label}" doit contenir un texte.`);
      }
      break;
    }
  }
}

function validateScope(
  scope: 'player' | 'round',
  entry: Entry,
  playerIds: Set<ID>,
  label: string,
  errors: string[],
): void {
  if (scope === 'round') {
    if (entry.targetId !== undefined) {
      errors.push(
        `Le champ "${label}" est un champ de manche : targetId doit être absent.`,
      );
    }
    return;
  }

  validateTargetPlayer(entry, playerIds, label, errors);
}

function validateTargetPlayer(
  entry: Entry,
  playerIds: Set<ID>,
  label: string,
  errors: string[],
): void {
  if (entry.targetId === undefined) {
    errors.push(`Le champ "${label}" doit cibler un joueur.`);
    return;
  }

  if (!playerIds.has(entry.targetId)) {
    errors.push(
      `Joueur inconnu pour le champ "${label}" : "${entry.targetId}".`,
    );
  }
}

function resolveBound(
  value: NumOrParam | undefined,
  params: Record<ID, ParamValue>,
  label: string,
  errors: string[],
): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  try {
    return resolveNumOrParam(value, params);
  } catch {
    errors.push(
      `Le champ "${label}" référence un paramètre numérique introuvable.`,
    );
    return undefined;
  }
}

function validateCompleteness(
  game: Match['gameSnapshot'],
  match: Match,
  round: Round,
  errors: string[],
): void {
  for (const field of game.fields) {
    const isOptional = field.optional === true;

    switch (field.kind) {
      case 'exclusive': {
        const entries = round.entries.filter(
          (entry) => entry.fieldId === field.id,
        );
        if (!isOptional && entries.length === 0) {
          errors.push(`Le champ "${field.label}" est obligatoire.`);
        }
        break;
      }
      case 'rank':
      case 'boolean': {
        for (const player of match.players) {
          if (!isOptional && !findEntry(round, field.id, player.id)) {
            errors.push(
              `Le champ "${field.label}" est obligatoire pour le joueur "${player.name}".`,
            );
          }
        }
        break;
      }
      case 'number':
      case 'note': {
        if (field.scope === 'round') {
          if (!isOptional && !findEntry(round, field.id)) {
            errors.push(`Le champ "${field.label}" est obligatoire.`);
          }
        } else {
          for (const player of match.players) {
            if (!isOptional && !findEntry(round, field.id, player.id)) {
              errors.push(
                `Le champ "${field.label}" est obligatoire pour le joueur "${player.name}".`,
              );
            }
          }
        }
        break;
      }
    }
  }
}

function validateRankOrdering(
  game: Match['gameSnapshot'],
  round: Round,
  errors: string[],
): void {
  for (const field of game.fields) {
    if (field.kind !== 'rank') {
      continue;
    }

    const values = round.entries
      .filter((entry) => entry.fieldId === field.id)
      .map((entry) => entry.value)
      .filter(
        (value): value is number =>
          typeof value === 'number' &&
          Number.isInteger(value) &&
          value >= 1,
      )
      .sort((a, b) => a - b);

    if (values.length === 0) {
      continue;
    }

    if (field.allowTies === true) {
      let expected = 1;
      let valid = true;
      let index = 0;

      while (index < values.length) {
        const rank = values[index];
        let end = index;
        while (end < values.length && values[end] === rank) {
          end += 1;
        }
        const count = end - index;

        if (rank !== expected) {
          valid = false;
          break;
        }

        expected = rank + count;
        index = end;
      }

      if (!valid) {
        errors.push(
          `Le champ "${field.label}" doit suivre un classement de compétition : si le rang r apparaît c fois, le rang suivant doit valoir r + c.`,
        );
      }
    } else if (
      values.some((value, index) => value !== index + 1)
    ) {
      errors.push(
        `Le champ "${field.label}" doit contenir exactement les rangs 1 à ${values.length}.`,
      );
    }
  }
}
