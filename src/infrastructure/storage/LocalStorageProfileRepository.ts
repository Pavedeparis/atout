import type { CardSuit, Profile } from '../../domain/entities';
import { CARD_SUITS, DEFAULT_CARD_SUIT } from '../../domain/entities';
import type { ProfileRepository } from '../../domain/ports/ProfileRepository';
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

function isCardSuit(value: unknown): value is CardSuit {
  return (
    typeof value === 'string' &&
    (CARD_SUITS as readonly string[]).includes(value)
  );
}

/**
 * Lit un profil stocké. Les profils enregistrés avant l'ajout des familles de
 * cartes retombent sur la famille par défaut.
 */
function readProfile(value: unknown): Profile | null {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.pseudo !== 'string' || value.pseudo.trim().length === 0) {
    return null;
  }

  return {
    pseudo: value.pseudo,
    suit: isCardSuit(value.suit) ? value.suit : DEFAULT_CARD_SUIT,
  };
}

/**
 * Persiste le profil local dans localStorage.
 */
export class LocalStorageProfileRepository implements ProfileRepository {
  private readonly client: StorageClient;

  constructor(store: StorageLike = resolveStorage()) {
    this.client = createStorageClient(store);
  }

  get(): Profile | null {
    const raw = this.client.readJson<unknown>(STORAGE_KEYS.profile, null);
    return readProfile(raw);
  }

  save(profile: Profile): boolean {
    return this.client.writeJson(STORAGE_KEYS.profile, profile);
  }
}
