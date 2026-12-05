import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Match } from '../../domain/entities';
import { createContainer } from '../../container';
import { createMemoryStorage } from '../../infrastructure/storage/storageClient';
import { useStartMatch } from './useStartMatch';

function createClock() {
  let tick = 0;
  return () => `2026-01-01T00:00:${String(tick++).padStart(2, '0')}.000Z`;
}

function createIdGenerator() {
  let id = 0;
  return () => `m${(id += 1)}`;
}

describe('useStartMatch', () => {
  it('crée et persiste une partie avec une copie des règles', () => {
    const container = createContainer(createMemoryStorage());
    const hook = renderHook(() =>
      useStartMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now: createClock(),
        newId: createIdGenerator(),
      }),
    );
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).not.toBeNull();
    expect(created!.game_snapshot?.id).toBe('papayoo');
    expect(container.matchRepository.findById(created!.id)).not.toBeNull();
    expect(hook.result.current.error).toBeNull();
  });

  it('signale un échec de sauvegarde sans renvoyer de partie', () => {
    const store = createMemoryStorage();
    const failingStore = {
      getItem: (key: string) => store.getItem(key),
      setItem: () => {
        throw new Error('Stockage plein');
      },
    };
    const container = createContainer(failingStore);
    const hook = renderHook(() =>
      useStartMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now: createClock(),
        newId: createIdGenerator(),
      }),
    );
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).toBeNull();
    expect(hook.result.current.error ?? '').toContain('sauvegardée');
  });
});
