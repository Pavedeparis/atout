import { describe, expect, it } from 'vitest';
import { LocalStoragePlayerRepository } from './LocalStoragePlayerRepository';
import { createMemoryStorage } from './storageClient';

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
});
