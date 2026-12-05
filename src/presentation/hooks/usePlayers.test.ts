import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Player } from '../../domain/entities';
import { createContainer } from '../../container';
import { createMemoryStorage } from '../../infrastructure/storage/storageClient';
import { usePlayers } from './usePlayers';

function setup() {
  const container = createContainer(createMemoryStorage());
  let nextId = 0;
  const newId = () => `p${(nextId += 1)}`;

  const hook = renderHook(() =>
    usePlayers({
      playerRepository: container.playerRepository,
      newId,
    }),
  );

  return { container, hook };
}

describe('usePlayers', () => {
  it('charge les joueurs existants et ajoute un joueur', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.addPlayer(' Ada ');
    });

    expect(hook.result.current.players).toEqual([{ id: 'p1', name: 'Ada' }]);
    expect(container.playerRepository.findAll()).toEqual([
      { id: 'p1', name: 'Ada' },
    ]);
  });

  it('ignore les noms vides', () => {
    const { hook } = setup();
    let added: Player | null = null;

    act(() => {
      added = hook.result.current.addPlayer('   ');
    });

    expect(added).toBeNull();
    expect(hook.result.current.players).toEqual([]);
  });

  it('renvoie le joueur existant sans créer de doublon', () => {
    const { container, hook } = setup();
    let firstId = '';
    let duplicateId = '';

    act(() => {
      firstId = hook.result.current.addPlayer('Élodie')?.id ?? '';
    });

    act(() => {
      duplicateId = hook.result.current.addPlayer(' elodie ')?.id ?? '';
    });

    expect(duplicateId).toBe(firstId);
    expect(hook.result.current.players).toHaveLength(1);
    expect(container.playerRepository.findAll()).toHaveLength(1);
  });

  it('persiste plusieurs joueurs distincts', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.addPlayer('Ada');
    });
    act(() => {
      hook.result.current.addPlayer('Grace');
    });

    expect(hook.result.current.players.map((player) => player.name)).toEqual([
      'Ada',
      'Grace',
    ]);
    expect(container.playerRepository.findAll()).toHaveLength(2);
  });

  it('signale un échec de sauvegarde sans ajouter le joueur', () => {
    const store = createMemoryStorage();
    const failingStore = {
      getItem: (key: string) => store.getItem(key),
      setItem: () => {
        throw new Error('Stockage plein');
      },
    };
    const container = createContainer(failingStore);
    const hook = renderHook(() =>
      usePlayers({
        playerRepository: container.playerRepository,
        newId: () => 'p1',
      }),
    );
    let added: Player | null = null;

    act(() => {
      added = hook.result.current.addPlayer('Ada');
    });

    expect(added).toBeNull();
    expect(hook.result.current.players).toEqual([]);
    expect(hook.result.current.error ?? '').toContain('sauvegardé');
  });
});
