import type { Player } from '../../domain/entities';
import type { PlayerRepository } from '../../domain/ports/PlayerRepository';
import type { StorageLike } from './StorageLike';
import {
  STORAGE_KEYS,
  createStorageClient,
  resolveStorage,
} from './storageClient';
import type { StorageClient } from './storageClient';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPlayer(value: unknown): value is Player {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string'
  );
}

/**
 * Persiste les joueurs locaux dans localStorage.
 * `save` et `update` partagent le même comportement : upsert par id.
 */
export class LocalStoragePlayerRepository implements PlayerRepository {
  private readonly client: StorageClient;

  constructor(store: StorageLike = resolveStorage()) {
    this.client = createStorageClient(store);
  }

  private readAll(): Player[] {
    const raw = this.client.readJson<unknown[]>(
      STORAGE_KEYS.players,
      [],
      (value): value is unknown[] => Array.isArray(value),
    );

    return raw.filter(isPlayer);
  }

  private upsert(player: Player): void {
    const players = this.readAll();
    const index = players.findIndex((candidate) => candidate.id === player.id);

    if (index === -1) {
      players.push(player);
    } else {
      players[index] = player;
    }

    this.client.writeJson(STORAGE_KEYS.players, players);
  }

  save(player: Player): void {
    this.upsert(player);
  }

  update(player: Player): void {
    this.upsert(player);
  }

  findById(id: string): Player | null {
    return this.readAll().find((player) => player.id === id) ?? null;
  }

  findAll(): Player[] {
    return this.readAll();
  }
}
