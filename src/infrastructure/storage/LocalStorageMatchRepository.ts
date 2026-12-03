import type { Match, MatchStatus } from '../../domain/entities';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import type { StorageLike } from './StorageLike';
import {
  STORAGE_KEYS,
  createStorageClient,
  resolveStorage,
} from './storageClient';
import type { StorageClient } from './storageClient';

const MATCH_STATUSES: ReadonlySet<MatchStatus> = new Set([
  'in_progress',
  'paused',
  'finished',
  'abandoned',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMatchStatus(value: unknown): value is MatchStatus {
  return typeof value === 'string' && MATCH_STATUSES.has(value as MatchStatus);
}

function isParticipant(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.player_id === 'string' &&
    typeof value.seat === 'number' &&
    Number.isInteger(value.seat) &&
    typeof value.active === 'boolean' &&
    (value.elimination_order === null ||
      (typeof value.elimination_order === 'number' &&
        Number.isInteger(value.elimination_order)))
  );
}

function isRound(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.position === 'number' &&
    Number.isInteger(value.position) &&
    (value.input === null || isRecord(value.input))
  );
}

function isMatch(value: unknown): value is Match {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.game_id === 'string' &&
    isMatchStatus(value.status) &&
    typeof value.started_at === 'string' &&
    typeof value.updated_at === 'string' &&
    (value.planned_rounds === null ||
      (typeof value.planned_rounds === 'number' &&
        Number.isInteger(value.planned_rounds))) &&
    Array.isArray(value.participants) &&
    value.participants.every(isParticipant) &&
    Array.isArray(value.rounds) &&
    value.rounds.every(isRound)
  );
}

/**
 * Persiste les parties dans localStorage.
 * Aucun calcul de score, aucune connaissance d'un jeu particulier.
 */
export class LocalStorageMatchRepository implements MatchRepository {
  private readonly client: StorageClient;

  constructor(store: StorageLike = resolveStorage()) {
    this.client = createStorageClient(store);
  }

  private readAll(): Match[] {
    const raw = this.client.readJson<unknown[]>(
      STORAGE_KEYS.matches,
      [],
      (value): value is unknown[] => Array.isArray(value),
    );

    return raw.filter(isMatch);
  }

  save(match: Match): void {
    const matches = this.readAll();
    const index = matches.findIndex((candidate) => candidate.id === match.id);

    if (index === -1) {
      matches.push(match);
    } else {
      matches[index] = match;
    }

    this.client.writeJson(STORAGE_KEYS.matches, matches);
  }

  findById(id: string): Match | null {
    return this.readAll().find((match) => match.id === id) ?? null;
  }

  findInProgress(): Match | null {
    const candidates = this.readAll().filter(
      (match) => match.status === 'in_progress',
    );

    if (candidates.length === 0) {
      return null;
    }

    return candidates.reduce((latest, candidate) => {
      if (candidate.updated_at > latest.updated_at) {
        return candidate;
      }

      if (candidate.updated_at < latest.updated_at) {
        return latest;
      }

      return candidate.id < latest.id ? candidate : latest;
    });
  }

  findAll(): Match[] {
    return this.readAll();
  }
}
