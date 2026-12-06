import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Game, Match } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { Container } from '../../container';
import { createContainer } from '../../container';
import { createMemoryStorage } from '../../infrastructure/storage/storageClient';
import { createMatch } from '../../domain/rules/matchRules';
import { useMatch } from './useMatch';

const manualGame: Game = {
  id: 'manual',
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

function seedMatch(
  container: Container,
  game: Game,
  options: {
    id?: string;
    playerIds?: string[];
    startedAt?: string;
    plannedRounds?: number | null;
  } = {},
): Match {
  const match = createMatch({
    id: options.id ?? 'm1',
    game,
    playerIds: options.playerIds ?? ['p1', 'p2', 'p3'],
    startedAt: options.startedAt ?? '2026-01-01T00:00:00.000Z',
    plannedRounds: options.plannedRounds ?? null,
  });

  container.matchRepository.save(match);
  return match;
}

function setup(options: {
  container: Container;
  matchId?: string;
  gameRepository?: GameRepository;
}) {
  const now = createClock();

  return renderHook(() =>
    useMatch({
      matchId: options.matchId,
      gameRepository: options.gameRepository ?? options.container.gameRepository,
      matchRepository: options.container.matchRepository,
      now,
    }),
  );
}

describe('useMatch', () => {
  it('charge une partie existante et ses participants', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

    expect(hook.result.current.match?.id).toBe('m1');
    expect(
      hook.result.current.match?.participants.map(
        (participant) => participant.seat,
      ),
    ).toEqual([1, 2, 3]);
    expect(hook.result.current.game?.name).toBe('Papayoo');
    expect(hook.result.current.inProgressMatch?.id).toBe('m1');
  });

  it('met à jour les totaux et termine automatiquement après les manches prévues', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const gameRepository = createGameRepository([manualGame]);
    seedMatch(container, manualGame, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1', gameRepository });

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
    const container = createContainer(createMemoryStorage());
    const gameRepository = createGameRepository([targetGame]);
    seedMatch(container, targetGame, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1', gameRepository });

    act(() => {
      hook.result.current.submitRound({ winner_id: 'p1' });
    });

    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.totals).toEqual({ p1: 1, p2: 0 });
    expect(hook.result.current.matchOver).toBe(true);
  });

  it('élimine un joueur et termine la partie quand il ne reste qu’un actif', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('bataille-corse')!;
    seedMatch(container, game, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const gameRepository = createGameRepository([manualGame]);
    seedMatch(container, manualGame, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1', gameRepository });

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
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('president')!;
    seedMatch(container, game, { plannedRounds: 2 });

    const hook = setup({ container, matchId: 'm1' });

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
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('president')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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

  it('ne charge pas de partie quand matchId est absent mais expose la partie en cours', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container });

    expect(hook.result.current.match).toBeNull();
    expect(hook.result.current.inProgressMatch?.id).toBe('m1');
  });

  it('signale une partie introuvable', () => {
    const container = createContainer(createMemoryStorage());
    const hook = setup({ container, matchId: 'inconnue' });

    expect(hook.result.current.match).toBeNull();
    expect(hook.result.current.error ?? '').toContain('Partie introuvable');
  });

  it('permet plusieurs parties en cours et expose la plus récente', () => {
    const container = createContainer(createMemoryStorage());
    const papayoo = container.gameRepository.findById('papayoo')!;
    const president = container.gameRepository.findById('president')!;

    seedMatch(container, papayoo, {
      id: 'm1',
      startedAt: '2026-01-01T00:00:00.000Z',
    });
    seedMatch(container, president, {
      id: 'm2',
      startedAt: '2026-01-01T00:01:00.000Z',
      plannedRounds: 2,
    });

    const hook = setup({ container, matchId: 'm1' });

    expect(container.matchRepository.findAll()).toHaveLength(2);
    expect(hook.result.current.inProgressMatch?.id).toBe('m2');
  });

  it('refuse de modifier une partie terminée', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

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

  it('met une partie en pause puis la reprend', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

    let paused = false;
    act(() => {
      paused = hook.result.current.pauseMatch();
    });

    expect(paused).toBe(true);
    expect(hook.result.current.match?.status).toBe('paused');
    expect(hook.result.current.inProgressMatch).toBeNull();
    expect(container.matchRepository.findById('m1')?.status).toBe('paused');

    let resumed = false;
    act(() => {
      resumed = hook.result.current.resumeMatch();
    });

    expect(resumed).toBe(true);
    expect(hook.result.current.match?.status).toBe('in_progress');
    expect(hook.result.current.inProgressMatch?.id).toBe('m1');
    expect(container.matchRepository.findById('m1')?.status).toBe('in_progress');
  });

  it('refuse de mettre en pause une partie dont la condition de fin est déjà remplie', () => {
    const container = createContainer(createMemoryStorage());
    const gameRepository = createGameRepository([targetGame]);
    const match = createMatch({
      id: 'm1',
      game: targetGame,
      playerIds: ['p1', 'p2'],
      startedAt: '2026-01-01T00:00:00.000Z',
    });

    container.matchRepository.save({
      ...match,
      rounds: [{ position: 1, input: { winner_id: 'p1' } }],
    });

    const hook = setup({ container, matchId: 'm1', gameRepository });

    let paused = true;
    act(() => {
      paused = hook.result.current.pauseMatch();
    });

    expect(paused).toBe(false);
    expect(hook.result.current.error ?? '').toContain('déjà terminée');
    expect(hook.result.current.match?.status).toBe('in_progress');
    expect(container.matchRepository.findById('m1')?.status).toBe('in_progress');
  });

  it('reprend une partie en pause et la termine si sa condition est déjà remplie', () => {
    const container = createContainer(createMemoryStorage());
    const gameRepository = createGameRepository([targetGame]);
    const match = createMatch({
      id: 'm1',
      game: targetGame,
      playerIds: ['p1', 'p2'],
      startedAt: '2026-01-01T00:00:00.000Z',
    });

    container.matchRepository.save({
      ...match,
      status: 'paused',
      rounds: [{ position: 1, input: { winner_id: 'p1' } }],
    });

    const hook = setup({ container, matchId: 'm1', gameRepository });

    let resumed = false;
    act(() => {
      resumed = hook.result.current.resumeMatch();
    });

    expect(resumed).toBe(true);
    expect(hook.result.current.match?.status).toBe('finished');
    expect(hook.result.current.matchOver).toBe(true);
    expect(container.matchRepository.findById('m1')?.status).toBe('finished');
  });

  it('abandonne une partie en pause sans la supprimer', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

    act(() => {
      hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
      hook.result.current.pauseMatch();
    });

    let abandoned = false;
    act(() => {
      abandoned = hook.result.current.abandonMatch();
    });

    expect(abandoned).toBe(true);
    expect(hook.result.current.match?.id).toBe('m1');
    expect(hook.result.current.match?.status).toBe('abandoned');
    expect(hook.result.current.match?.rounds).toHaveLength(1);
    expect(container.matchRepository.findById('m1')?.status).toBe('abandoned');
  });

  it('refuse les actions incompatibles avec une partie en pause ou terminée', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    seedMatch(container, game);

    const hook = setup({ container, matchId: 'm1' });

    act(() => {
      hook.result.current.pauseMatch();
    });

    let submitted = true;
    act(() => {
      submitted = hook.result.current.submitRound({ p1: 10, p2: 20, p3: 30 });
    });

    expect(submitted).toBe(false);
    expect(hook.result.current.error ?? '').toContain('en pause');
    expect(hook.result.current.match?.rounds).toHaveLength(0);

    act(() => {
      hook.result.current.resumeMatch();
      hook.result.current.endMatchManually();
    });

    let paused = true;
    act(() => {
      paused = hook.result.current.pauseMatch();
    });

    expect(paused).toBe(false);
    expect(hook.result.current.error ?? '').toContain('déjà terminée');

    let abandoned = true;
    act(() => {
      abandoned = hook.result.current.abandonMatch();
    });

    expect(abandoned).toBe(false);
    expect(hook.result.current.error ?? '').toContain('déjà terminée');
  });

  it('termine une partie de Scopa quand les critères font atteindre la cible', () => {
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('scopa')!;
    seedMatch(container, game, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1' });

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

  it('signale un jeu introuvable sans bloquer la lecture de la partie', () => {
    const container = createContainer(createMemoryStorage());
    seedMatch(container, manualGame, { playerIds: ['p1', 'p2'] });

    const hook = setup({ container, matchId: 'm1' });

    expect(hook.result.current.match?.id).toBe('m1');
    expect(hook.result.current.game).toBeNull();
    expect(hook.result.current.error ?? '').toContain('Jeu introuvable');
  });
});
