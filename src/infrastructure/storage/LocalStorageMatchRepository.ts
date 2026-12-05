import type {
  Match,
  MatchStatus,
  Participant,
  Round,
} from '../../domain/entities';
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

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isParticipant(value: unknown): value is Participant {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.player_id === 'string' &&
    value.player_id.trim().length > 0 &&
    typeof value.seat === 'number' &&
    Number.isInteger(value.seat) &&
    value.seat >= 1 &&
    typeof value.active === 'boolean' &&
    (value.elimination_order === null ||
      (typeof value.elimination_order === 'number' &&
        Number.isInteger(value.elimination_order) &&
        value.elimination_order >= 1))
  );
}

function isRound(value: unknown): value is Round {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.position === 'number' &&
    Number.isInteger(value.position) &&
    value.position >= 1 &&
    (value.input === null || isRecord(value.input))
  );
}

function isMatch(value: unknown): value is Match {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.id !== 'string' ||
    value.id.trim().length === 0 ||
    typeof value.game_id !== 'string' ||
    value.game_id.trim().length === 0 ||
    !isMatchStatus(value.status) ||
    !isIsoDate(value.started_at) ||
    !isIsoDate(value.updated_at) ||
    (value.planned_rounds !== null &&
      (typeof value.planned_rounds !== 'number' ||
        !Number.isInteger(value.planned_rounds) ||
        value.planned_rounds < 1)) ||
    !Array.isArray(value.participants) ||
    value.participants.length === 0 ||
    !value.participants.every(isParticipant) ||
    !Array.isArray(value.rounds) ||
    !value.rounds.every(isRound)
  ) {
    return false;
  }

  // La copie des règles est optionnelle (compatibilité avec les anciennes
  // parties) mais, si elle est présente, elle doit rester un objet.
  if (value.game_snapshot !== undefined && !isRecord(value.game_snapshot)) {
    return false;
  }

  const participants = value.participants as Participant[];
  const seats = new Set<number>();
  const playerIds = new Set<string>();

  for (const participant of participants) {
    if (seats.has(participant.seat) || playerIds.has(participant.player_id)) {
      return false;
    }
    seats.add(participant.seat);
    playerIds.add(participant.player_id);
  }

  const orderedSeats = [...seats].sort((a, b) => a - b);
  if (orderedSeats.some((seat, index) => seat !== index + 1)) {
    return false;
  }

  const rounds = value.rounds as Round[];
  const positions = rounds.map((round) => round.position).sort((a, b) => a - b);

  return positions.every((position, index) => position === index + 1);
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

  save(match: Match): boolean {
    const matches = this.readAll();
    const index = matches.findIndex((candidate) => candidate.id === match.id);

    if (index === -1) {
      matches.push(match);
    } else {
      matches[index] = match;
    }

    return this.client.writeJson(STORAGE_KEYS.matches, matches);
  }

  findById(id: string): Match | null {
    return this.readAll().find((match) => match.id === id) ?? null;
  }

  findAllInProgress(): Match[] {
    return this.readAll()
      .filter((match) => match.status === 'in_progress')
      .sort((a, b) => {
        const difference =
          Date.parse(b.updated_at) - Date.parse(a.updated_at);

        if (difference !== 0) {
          return difference;
        }

        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  }

  findInProgress(): Match | null {
    return this.findAllInProgress()[0] ?? null;
  }

  findAll(): Match[] {
    return this.readAll();
  }
}
