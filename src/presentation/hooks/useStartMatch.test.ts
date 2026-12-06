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

function setup(store = createMemoryStorage()) {
  const container = createContainer(store);
  const hook = renderHook(() =>
    useStartMatch({
      gameRepository: container.gameRepository,
      matchRepository: container.matchRepository,
      now: createClock(),
      newId: createIdGenerator(),
    }),
  );

  return { container, hook };
}

describe('useStartMatch', () => {
  it('crée et persiste une partie', () => {
    const { container, hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).not.toBeNull();
    expect(container.matchRepository.findById(created!.id)).not.toBeNull();
    expect(hook.result.current.error).toBeNull();
  });

  it('refuse un nombre de joueurs invalide sans sauvegarder', () => {
    const { container, hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2'],
      });
    });

    expect(created).toBeNull();
    expect(hook.result.current.error ?? '').toContain('minimum');
    expect(container.matchRepository.findAll()).toHaveLength(0);
  });

  it('signale un jeu inconnu', () => {
    const { hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'jeu-inconnu',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).toBeNull();
    expect(hook.result.current.error ?? '').toContain('Jeu introuvable');
  });

  it('refuse plannedRounds pour un jeu qui ne le permet pas', () => {
    const { container, hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
        plannedRounds: 2,
      });
    });

    expect(created).toBeNull();
    expect(hook.result.current.error ?? '').toContain("n'autorise pas");
    expect(container.matchRepository.findAll()).toHaveLength(0);
  });

  it('accepte un nombre de manches choisi', () => {
    const { hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'president',
        playerIds: ['p1', 'p2', 'p3'],
        plannedRounds: 2,
      });
    });

    expect((created as Match | null)?.planned_rounds).toBe(2);
  });

  it('signale un échec de sauvegarde sans renvoyer de partie', () => {
    const store = createMemoryStorage();
    const failingStore = {
      getItem: (key: string) => store.getItem(key),
      setItem: () => {
        throw new Error('Stockage plein');
      },
    };
    const { container, hook } = setup(failingStore);
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).toBeNull();
    expect(hook.result.current.error ?? '').toContain('sauvegardée');
    expect(container.matchRepository.findAll()).toHaveLength(0);
  });
});
