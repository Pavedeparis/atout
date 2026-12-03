import { describe, expect, it } from 'vitest';
import { createContainer } from './container';
import { createMemoryStorage } from './infrastructure/storage/storageClient';

describe('container', () => {
  it('instancie les trois repositories autour du même stockage', () => {
    const store = createMemoryStorage();
    const container = createContainer(store);

    expect(container.gameRepository.findAll()).toHaveLength(4);

    container.playerRepository.save({ id: 'p1', name: 'Ada' });

    expect(container.playerRepository.findById('p1')).toEqual({
      id: 'p1',
      name: 'Ada',
    });
    expect(store.getItem('atout:v1:players')).not.toBeNull();
  });
});
