import { describe, expect, it } from 'vitest';
import { LocalStoragePlayerRepository } from './LocalStoragePlayerRepository';
import {
  STORAGE_KEYS,
  STORAGE_PREFIX,
  createMemoryStorage,
} from './storageClient';

describe('LocalStoragePlayerRepository', () => {
  it('sauvegarde, relit et met à jour sans doublon', () => {
    const repo = new LocalStoragePlayerRepository(createMemoryStorage());

    repo.save({ id: 'p1', name: 'Ada' });
    repo.save({ id: 'p1', name: 'Ada Lovelace' });

    expect(repo.findAll()).toEqual([{ id: 'p1', name: 'Ada Lovelace' }]);
    expect(repo.findById('p1')).toEqual({
      id: 'p1',
      name: 'Ada Lovelace',
    });
    expect(repo.findById('inconnu')).toBeNull();
  });

  it('renvoie une liste vide quand le stockage est vide', () => {
    const repo = new LocalStoragePlayerRepository(createMemoryStorage());

    expect(repo.findAll()).toEqual([]);
  });

  it('ignore les joueurs sans identifiant ou dont le nom est vide', () => {
    const store = createMemoryStorage();
    store.setItem(
      `${STORAGE_PREFIX}${STORAGE_KEYS.players}`,
      JSON.stringify([
        { id: 'p1', name: 'Ada' },
        { id: 'p2', name: '   ' },
        { id: '', name: 'Sans identifiant' },
      ]),
    );

    const repo = new LocalStoragePlayerRepository(store);

    expect(repo.findAll()).toEqual([{ id: 'p1', name: 'Ada' }]);
  });
});
