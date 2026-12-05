import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { Game } from '../../domain/entities';
import { createContainer } from '../../container';
import { createMemoryStorage } from '../../infrastructure/storage/storageClient';
import { createMatch } from '../../domain/rules/matchRules';
import { useInProgressMatches } from './useInProgressMatches';

const customGame: Game = {
  id: 'custom',
  source: 'custom',
  name: 'Jeu personnalisé',
  players_min: 2,
  players_max: 4,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
};

function setup() {
  const container = createContainer(createMemoryStorage());
  const render = () =>
    renderHook(() =>
      useInProgressMatches({
        matchRepository: container.matchRepository,
        gameRepository: container.gameRepository,
      }),
    );

  return { container, render };
}

describe('useInProgressMatches', () => {
  it('renvoie les parties en cours de la plus récente à la plus ancienne avec leur jeu', () => {
    const { container, render } = setup();
    const papayoo = container.gameRepository.findById('papayoo');
    const president = container.gameRepository.findById('president');

    expect(papayoo).not.toBeNull();
    expect(president).not.toBeNull();

    const older = createMatch({
      id: 'older',
      game: papayoo!,
      playerIds: ['p1', 'p2', 'p3'],
      startedAt: '2026-01-01T10:00:00.000Z',
    });
    const recent = createMatch({
      id: 'recent',
      game: president!,
      playerIds: ['p1', 'p2', 'p3'],
      startedAt: '2026-01-01T12:00:00.000Z',
      plannedRounds: 2,
    });

    container.matchRepository.save(older);
    container.matchRepository.save(recent);
    container.matchRepository.save({
      ...recent,
      id: 'finished',
      status: 'finished',
      updated_at: '2026-01-01T13:00:00.000Z',
    });

    const hook = render();

    expect(hook.result.current.map((entry) => entry.match.id)).toEqual([
      'recent',
      'older',
    ]);
    expect(hook.result.current[0].game.name).toBe('Président');
  });

  it('reprend une partie dont le jeu n’est plus disponible grâce à sa copie des règles', () => {
    const { container, render } = setup();
    const orphan = createMatch({
      id: 'orphan',
      game: customGame,
      playerIds: ['p1', 'p2'],
      startedAt: '2026-01-01T10:00:00.000Z',
    });

    container.matchRepository.save(orphan);

    const hook = render();

    expect(hook.result.current).toHaveLength(1);
    expect(hook.result.current[0].match.id).toBe('orphan');
    expect(hook.result.current[0].game).toEqual(customGame);
  });

  it('ignore une ancienne partie sans copie des règles dont le jeu est introuvable', () => {
    const { container, render } = setup();
    const orphan = createMatch({
      id: 'orphan',
      game: customGame,
      playerIds: ['p1', 'p2'],
      startedAt: '2026-01-01T10:00:00.000Z',
    });
    const legacy = { ...orphan };
    delete legacy.game_snapshot;

    container.matchRepository.save(legacy);

    const hook = render();

    expect(hook.result.current).toEqual([]);
  });
});
