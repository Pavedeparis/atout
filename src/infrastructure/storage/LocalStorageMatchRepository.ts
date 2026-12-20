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
  'playing',
  'paused',
  'finished',
  'abandoned',
]);

const MATCH_SCHEMA_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMatchStatus(value: unknown): value is MatchStatus {
  return typeof value === 'string' && MATCH_STATUSES.has(value as MatchStatus);
}

/**
 * Garde minimale d'une partie stockée : id, statut, version de schéma et
 * snapshot de la fiche. Le reste relève du domaine.
 */
function isStoredMatch(value: unknown): value is Match {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isMatchStatus(value.status) &&
    value.schemaVersion === MATCH_SCHEMA_VERSION &&
    isRecord(value.gameSnapshot)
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

    return raw.filter(isStoredMatch);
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

  findPlaying(): Match[] {
    return this.readAll().filter((match) => match.status === 'playing');
  }

  findPaused(): Match[] {
    return this.readAll().filter((match) => match.status === 'paused');
  }

  findFinished(): Match[] {
    return this.readAll().filter((match) => match.status === 'finished');
  }

  findAll(): Match[] {
    return this.readAll().filter((match) => match.status !== 'abandoned');
  }
}
