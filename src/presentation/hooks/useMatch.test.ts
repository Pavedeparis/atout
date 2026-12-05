import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Game, Match } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import { createContainer } from '../../container';
import { createMemoryStorage } from '../../infrastructure/storage/storageClient';
import { createMatch } from '../../domain/rules/matchRules';
import { useMatch } from './useMatch';

const manualGame: Game = {
  id: 'manual',
  source: 'custom',
  name: 'Partie manuelle',
  players_min: 2,
  players_max: 4,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
};

const targetGame: Game = {
  id: 'target',
  source: 'custom',
  name: 'Partie à cible',
  players_min: 2,
  players_max: 2,
  rules: null,
  scoring_kind: 'winner',
  winning_direction: 'highest',
  target_score: 1,
  end_condition: 'target_score',
  ranking_mode: 'score',
};

function createGameRepository(games: Game[]): GameRepository {
  return {
    findAll: () => games,
    findById: (id) => games.find((game) => game.id === id) ?? null,
  };
}

function createClock() {
  let tick = 0;
  return () => `2026-01-01T00:00:${String(tick++).padStart(2, '0')}.000Z`;
}

function createIdGenerator() {
  let id = 0;
  return () => `m${(id += 1)}`;
}

function setup(options?: {
  gameRepository?: GameRepository;
  matchId?: string;
}) {
  const container = createContainer(createMemoryStorage());
  const now = createClock();
  const newId = createIdGenerator();

  const hook = renderHook(() =>
    useMatch({
      gameRepository: options?.gameRepository ?? container.gameRepository,
      matchRepository: container.matchRepository,
      now,
      newId,
      matchId: options?.matchId,
    }),
  );

  return { container, hook, now, newId };
}

describe('useMatch', () => {
  it('démarre une partie, la sauvegarde et l’expose', () => {
    const { container, hook } = setup();
    let created: Match | null = null;

    act(() => {
      created = hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    expect(created).toMatchObject({ id: 'm1' });
    expect(hook.result.current.match?.id).toBe('m1');
    expect(
      hook.result.current.match?.participants.map((participant) => participant.seat),
    ).toEqual([1, 2, 3]);
    expect(container.matchRepository.findById('m1')).not.toBeNull();
    expect(hook.result.current.inProgressMatch?.id).toBe('m1');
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
    expect(hook.result.current.match).toBeNull();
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

  it('met à jour les totaux et termine automatiquement après les manches prévues', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });

    expect(hook.result.current.match?.status).toBe('in_progress');

    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });

    expect(hook.result.current.match?.rounds).toHaveLength(3);
    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.totals).toEqual({ p1: 30, p2: 60, p3: 90 });
    expect(hook.result.current.matchOver).toBe(true);
    expect(hook.result.current.inProgressMatch).toBeNull();
    expect(container.matchRepository.findById('m1')?.status).toBe('finished');
  });

  it('corrige une manche et recalcule les totaux', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 1, p2: 2, p3: 3 });
    });

    let edited = false;
    act(() => {
      edited = hook.result.current.editRound(1, {
        p1: 100,
        p2: 200,
        p3: 300,
      });
    });

    expect(edited).toBe(true);
    expect(hook.result.current.match?.rounds[0].input).toEqual({
      p1: 100,
      p2: 200,
      p3: 300,
    });
    expect(hook.result.current.totals).toEqual({
      p1: 101,
      p2: 202,
      p3: 303,
    });
    expect(container.matchRepository.findById('m1')?.rounds[0].input).toEqual({
      p1: 100,
      p2: 200,
      p3: 300,
    });
  });

  it('refuse une manche inexistante', () => {
    const { hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });

    let edited = true;
    act(() => {
      edited = hook.result.current.editRound(99, {
        p1: 1,
        p2: 2,
        p3: 3,
      });
    });

    expect(edited).toBe(false);
    expect(hook.result.current.error ?? '').toContain("n'existe pas");
    expect(hook.result.current.match?.rounds).toHaveLength(1);
  });

  it('capture une saisie invalide sans modifier la partie', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });

    let submitted = true;
    act(() => {
      submitted = hook.result.current.submitRound({ p1: 1 });
    });

    expect(submitted).toBe(false);
    expect(hook.result.current.error ?? '').toContain('Score manquant');
    expect(hook.result.current.match?.rounds).toHaveLength(0);
    expect(container.matchRepository.findById('m1')?.rounds).toHaveLength(0);
  });

  it('termine manuellement une partie dont la fin est manuelle', () => {
    const { container, hook } = setup({
      gameRepository: createGameRepository([manualGame]),
    });

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'manual',
        playerIds: ['p1', 'p2'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 5, p2: 1 });
    });

    expect(hook.result.current.match?.status).toBe('in_progress');
    expect(hook.result.current.matchOver).toBe(false);

    let ended = false;
    act(() => {
      ended = hook.result.current.endMatchManually();
    });

    expect(ended).toBe(true);
    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.matchOver).toBe(true);
    expect(container.matchRepository.findById('m1')?.status).toBe('finished');
  });

  it('termine une partie quand le score cible est atteint avec un leader unique', () => {
    const { hook } = setup({ gameRepository: createGameRepository([targetGame]) });

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'target',
        playerIds: ['p1', 'p2'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ winner_id: 'p1' });
    });

    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.totals).toEqual({ p1: 1, p2: 0 });
    expect(hook.result.current.matchOver).toBe(true);
  });

  it('élimine un joueur et termine la partie quand il ne reste qu’un actif', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'bataille-corse',
        playerIds: ['p1', 'p2'],
      });
    });

    let eliminated = false;
    act(() => {
      eliminated = hook.result.current.eliminatePlayer('p2');
    });

    expect(eliminated).toBe(true);
    expect(
      hook.result.current.match?.participants.find(
        (participant) => participant.player_id === 'p2',
      ),
    ).toMatchObject({ active: false, elimination_order: 1 });
    expect(hook.result.current.match?.status).toBe('finished');
    expect(
      hook.result.current.standings.map((standing) => standing.player_id),
    ).toEqual(['p1', 'p2']);
    expect(container.matchRepository.findById('m1')?.status).toBe('finished');
  });

  it('refuse d’éliminer le dernier joueur actif', () => {
    const { hook } = setup({ gameRepository: createGameRepository([manualGame]) });

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'manual',
        playerIds: ['p1', 'p2'],
      });
    });
    act(() => {
      hook.result.current.eliminatePlayer('p1');
    });

    let eliminated = true;
    act(() => {
      eliminated = hook.result.current.eliminatePlayer('p2');
    });

    expect(eliminated).toBe(false);
    expect(hook.result.current.error ?? '').toContain('dernier joueur actif');
  });

  it('termine une partie à manches choisies quand plannedRounds est atteint', () => {
    const { hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'president',
        playerIds: ['p1', 'p2', 'p3'],
        plannedRounds: 2,
      });
    });

    act(() => {
      hook.result.current.submitRound({ p1: 1, p2: 2, p3: 3 });
    });

    expect(hook.result.current.match?.status).toBe('in_progress');

    act(() => {
      hook.result.current.submitRound({ p1: 1, p2: 2, p3: 3 });
    });

    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.totals).toEqual({ p1: 4, p2: 2, p3: 0 });
  });

  it('laisse une partie à manches choisies sans plannedRounds se terminer manuellement', () => {
    const { hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'president',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 1, p2: 2, p3: 3 });
    });

    expect(hook.result.current.match?.status).toBe('in_progress');
    expect(hook.result.current.matchOver).toBe(false);

    act(() => {
      hook.result.current.endMatchManually();
    });

    expect(hook.result.current.match?.status).toBe('finished');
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

  it('reprend une partie par matchId', () => {
    const container = createContainer(createMemoryStorage());
    const now = createClock();
    const newId = createIdGenerator();
    const first = renderHook(() =>
      useMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now,
        newId,
      }),
    );

    act(() => {
      first.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    first.unmount();

    const second = renderHook(() =>
      useMatch({
        matchId: 'm1',
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now,
        newId,
      }),
    );

    expect(second.result.current.match?.id).toBe('m1');
    expect(second.result.current.inProgressMatch?.id).toBe('m1');
  });

  it('ne reprend pas automatiquement une partie quand matchId est absent', () => {
    const container = createContainer(createMemoryStorage());
    const now = createClock();
    const newId = createIdGenerator();
    const first = renderHook(() =>
      useMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now,
        newId,
      }),
    );

    act(() => {
      first.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    first.unmount();

    const second = renderHook(() =>
      useMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
      }),
    );

    expect(second.result.current.match).toBeNull();
    expect(second.result.current.inProgressMatch?.id).toBe('m1');
  });

  it('signale une partie introuvable', () => {
    const { hook } = setup({ matchId: 'inconnue' });

    expect(hook.result.current.match).toBeNull();
    expect(hook.result.current.error ?? '').toContain('Partie introuvable');
  });

  it('permet plusieurs parties en cours et expose la plus récente', () => {
    const { container, hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'president',
        playerIds: ['p1', 'p2', 'p3'],
        plannedRounds: 2,
      });
    });

    expect(container.matchRepository.findAll()).toHaveLength(2);
    expect(hook.result.current.inProgressMatch?.id).toBe('m2');
  });

  it('refuse de modifier une partie terminée', () => {
    const { hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'papayoo',
        playerIds: ['p1', 'p2', 'p3'],
      });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });
    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });

    let edited = true;
    act(() => {
      edited = hook.result.current.editRound(1, {
        p1: 1,
        p2: 2,
        p3: 3,
      });
    });

    expect(edited).toBe(false);
    expect(hook.result.current.error ?? '').toContain('déjà terminée');
  });

  it('termine une partie de Scopa quand les critères font atteindre la cible', () => {
    const { hook } = setup();

    act(() => {
      hook.result.current.startNewMatch({
        gameId: 'scopa',
        playerIds: ['p1', 'p2'],
      });
    });

    const roundInput = {
      p1: {
        'scopa-carte': 10,
        'scopa-denari': 6,
        'scopa-settebello': true,
        'scopa-primiera': 10,
        'scopa-scope': 0,
      },
      p2: {
        'scopa-carte': 5,
        'scopa-denari': 2,
        'scopa-settebello': false,
        'scopa-primiera': 4,
        'scopa-scope': 0,
      },
    };

    act(() => {
      hook.result.current.submitRound(roundInput);
    });
    act(() => {
      hook.result.current.submitRound(roundInput);
    });

    expect(hook.result.current.totals).toEqual({ p1: 8, p2: 0 });
    expect(hook.result.current.match?.status).toBe('in_progress');

    act(() => {
      hook.result.current.submitRound(roundInput);
    });

    expect(hook.result.current.totals).toEqual({ p1: 12, p2: 0 });
    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.matchOver).toBe(true);
  });

  it('signale un échec de sauvegarde sans considérer la partie comme créée', () => {
    const store = createMemoryStorage();
    const failingStore = {
      getItem: (key: string) => store.getItem(key),
      setItem: () => {
        throw new Error('Stockage plein');
      },
    };
    const container = createContainer(failingStore);
    const now = createClock();
    const newId = createIdGenerator();
    const hook = renderHook(() =>
      useMatch({
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
        now,
        newId,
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
    expect(hook.result.current.match).toBeNull();
    expect(hook.result.current.error ?? '').toContain('sauvegardée');
    expect(container.matchRepository.findAll()).toHaveLength(0);
  });

  it('utilise la copie des règles embarquée quand le jeu a disparu du catalogue', () => {
    const container = createContainer(createMemoryStorage());
    const disappeared: Game = {
      ...manualGame,
      id: 'disparu',
      name: 'Jeu disparu',
    };
    const match = createMatch({
      id: 'm1',
      game: disappeared,
      playerIds: ['p1', 'p2'],
      startedAt: '2026-01-01T00:00:00.000Z',
    });
    container.matchRepository.save(match);

    const hook = renderHook(() =>
      useMatch({
        matchId: 'm1',
        gameRepository: container.gameRepository,
        matchRepository: container.matchRepository,
      }),
    );

    expect(hook.result.current.match?.id).toBe('m1');
    expect(hook.result.current.game?.name).toBe('Jeu disparu');
    expect(hook.result.current.error).toBeNull();
  });
});
