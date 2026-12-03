import { describe, expect, it } from 'vitest';
import type { StorageLike } from './StorageLike';
import {
  STORAGE_KEYS,
  STORAGE_PREFIX,
  createMemoryStorage,
  createStorageClient,
} from './storageClient';

describe('storageClient', () => {
  it('préfixe la clé et fait un aller-retour JSON', () => {
    const store = createMemoryStorage();
    const client = createStorageClient(store);

    expect(
      client.writeJson(STORAGE_KEYS.players, [{ id: 'p1', name: 'Ada' }]),
    ).toBe(true);

    expect(store.getItem(`${STORAGE_PREFIX}${STORAGE_KEYS.players}`)).toBe(
      '[{"id":"p1","name":"Ada"}]',
    );

    expect(client.readJson(STORAGE_KEYS.players, [])).toEqual([
      { id: 'p1', name: 'Ada' },
    ]);
  });

  it('retourne le fallback si la clé est absente ou corrompue', () => {
    const store = createMemoryStorage();
    const client = createStorageClient(store);

    expect(client.readJson(STORAGE_KEYS.matches, [])).toEqual([]);

    store.setItem(`${STORAGE_PREFIX}${STORAGE_KEYS.matches}`, '{');
    expect(client.readJson(STORAGE_KEYS.matches, [])).toEqual([]);
  });

  it('retourne le fallback si la garde rejette la valeur', () => {
    const store = createMemoryStorage();
    const client = createStorageClient(store);

    store.setItem(
      `${STORAGE_PREFIX}${STORAGE_KEYS.players}`,
      JSON.stringify(['ok', 42]),
    );

    const isStringArray = (value: unknown): value is string[] =>
      Array.isArray(value) && value.every((item) => typeof item === 'string');

    expect(
      client.readJson(STORAGE_KEYS.players, [] as string[], isStringArray),
    ).toEqual([]);
  });

  it('ne lève jamais si le stockage échoue', () => {
    const failingStore: StorageLike = {
      getItem() {
        throw new Error('lecture interdite');
      },
      setItem() {
        throw new Error('quota dépassé');
      },
    };
    const client = createStorageClient(failingStore);

    expect(client.readJson(STORAGE_KEYS.players, [])).toEqual([]);
    expect(client.writeJson(STORAGE_KEYS.players, [])).toBe(false);
  });
});
