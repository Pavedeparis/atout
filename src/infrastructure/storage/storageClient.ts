import type { StorageLike } from './StorageLike';

export const STORAGE_PREFIX = 'atout:v1:';

export const STORAGE_KEYS = {
  matches: 'matches',
  players: 'players',
  profile: 'profile',
} as const;

export interface StorageClient {
  readJson<T>(
    key: string,
    fallback: T,
    guard?: (value: unknown) => value is T,
  ): T;

  writeJson<T>(key: string, value: T): boolean;
}

/**
 * Stockage mémoire de secours : SSR, tests, ou localStorage indisponible.
 */
export function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();

  return {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

let memoryFallback: StorageLike | null = null;

/**
 * Retourne localStorage s'il est accessible, sinon un stockage mémoire.
 * L'accès est protégé car certains navigateurs lèvent une exception.
 */
export function resolveStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Mode privé, stockage désactivé, contexte sans DOM...
  }

  memoryFallback ??= createMemoryStorage();
  return memoryFallback;
}

/**
 * Fabrique un client lié à un stockage donné.
 * C'est ce qui rend les repositories injectables et testables sans navigateur.
 */
export function createStorageClient(
  store: StorageLike = resolveStorage(),
): StorageClient {
  return {
    readJson<T>(
      key: string,
      fallback: T,
      guard?: (value: unknown) => value is T,
    ): T {
      try {
        const raw = store.getItem(`${STORAGE_PREFIX}${key}`);
        if (raw === null) {
          return fallback;
        }

        const parsed: unknown = JSON.parse(raw);
        if (guard && !guard(parsed)) {
          return fallback;
        }

        return parsed as T;
      } catch {
        return fallback;
      }
    },

    writeJson<T>(key: string, value: T): boolean {
      try {
        const serialized = JSON.stringify(value);
        if (serialized === undefined) {
          return false;
        }

        store.setItem(`${STORAGE_PREFIX}${key}`, serialized);
        return true;
      } catch {
        return false;
      }
    },
  };
}
