import { describe, expect, it } from 'vitest';
import type { Match } from '../../domain/entities';
import { LocalStorageMatchRepository } from './LocalStorageMatchRepository';
import {
  STORAGE_KEYS,
  STORAGE_PREFIX,
  createMemoryStorage,
} from './storageClient';

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    game_id: 'test-game',
    status: 'in_progress',
    started_at: '2026-01-01T10:00:00.000Z',
    updated_at: '2026-01-01T10:00:00.000Z',
    planned_rounds: null,
    participants: [
      { player_id: 'p1', seat: 1, active: true, elimination_order: null },
    ],
    rounds: [],
    ...overrides,
  };
}

describe('LocalStorageMatchRepository', () => {
  it('sauvegarde puis relit une partie', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());
    const match = makeMatch();

    repo.save(match);

    expect(repo.findById('m1')).toEqual(match);
    expect(repo.findById('inconnue')).toBeNull();
    expect(repo.findAll()).toHaveLength(1);
  });

  it('met à jour sur place sans créer de doublon', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());
    const first = makeMatch();
    const second = makeMatch({
      status: 'finished',
      updated_at: '2026-01-01T11:00:00.000Z',
    });

    repo.save(first);
    repo.save(second);

    expect(repo.findAll()).toHaveLength(1);
    expect(repo.findById('m1')).toEqual(second);
  });

  it('findInProgress retient la plus récente et ignore les autres statuts', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());

    repo.save(makeMatch({ id: 'old', updated_at: '2026-01-01T10:00:00.000Z' }));
    repo.save(makeMatch({ id: 'new', updated_at: '2026-01-01T12:00:00.000Z' }));
    repo.save(
      makeMatch({
        id: 'finished',
        status: 'finished',
        updated_at: '2026-01-01T13:00:00.000Z',
      }),
    );

    expect(repo.findInProgress()?.id).toBe('new');
  });

  it('départage les dates égales par identifiant', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());

    repo.save(makeMatch({ id: 'b', updated_at: '2026-01-01T10:00:00.000Z' }));
    repo.save(makeMatch({ id: 'a', updated_at: '2026-01-01T10:00:00.000Z' }));

    expect(repo.findInProgress()?.id).toBe('a');
  });

  it('findAllInProgress renvoie les parties en cours de la plus récente à la plus ancienne', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());

    repo.save(makeMatch({ id: 'old', updated_at: '2026-01-01T09:00:00.000Z' }));
    repo.save(makeMatch({ id: 'new', updated_at: '2026-01-01T12:00:00.000Z' }));
    repo.save(makeMatch({ id: 'b', updated_at: '2026-01-01T10:00:00.000Z' }));
    repo.save(makeMatch({ id: 'a', updated_at: '2026-01-01T10:00:00.000Z' }));
    repo.save(
      makeMatch({
        id: 'finished',
        status: 'finished',
        updated_at: '2026-01-01T13:00:00.000Z',
      }),
    );

    expect(repo.findAllInProgress().map((match) => match.id)).toEqual([
      'new',
      'a',
      'b',
      'old',
    ]);
  });

  it('findAllResumable inclut les parties en pause et exclut les parties closes', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());

    repo.save(makeMatch({ id: 'old', updated_at: '2026-01-01T09:00:00.000Z' }));
    repo.save(
      makeMatch({
        id: 'paused',
        status: 'paused',
        updated_at: '2026-01-01T12:00:00.000Z',
      }),
    );
    repo.save(makeMatch({ id: 'active', updated_at: '2026-01-01T11:00:00.000Z' }));
    repo.save(
      makeMatch({
        id: 'finished',
        status: 'finished',
        updated_at: '2026-01-01T13:00:00.000Z',
      }),
    );
    repo.save(
      makeMatch({
        id: 'abandoned',
        status: 'abandoned',
        updated_at: '2026-01-01T14:00:00.000Z',
      }),
    );

    expect(repo.findAllResumable().map((match) => match.id)).toEqual([
      'paused',
      'active',
      'old',
    ]);
    expect(repo.findById('paused')?.status).toBe('paused');
  });

  it('ignore les entrées corrompues sans perdre les autres', () => {
    const store = createMemoryStorage();
    store.setItem(
      `${STORAGE_PREFIX}${STORAGE_KEYS.matches}`,
      JSON.stringify([makeMatch(), { id: 42 }]),
    );

    const repo = new LocalStorageMatchRepository(store);

    expect(repo.findAll()).toHaveLength(1);
    expect(repo.findAll()[0].id).toBe('m1');
  });

  it('rejette les participants vides, sièges dupliqués, manches incohérentes et dates invalides', () => {
    const store = createMemoryStorage();
    const valid = makeMatch();
    const invalid = [
      { ...valid, id: 'no-participants', participants: [] },
      { ...valid, id: 'negative-rounds', planned_rounds: -1 },
      {
        ...valid,
        id: 'duplicate-seats',
        participants: [
          { player_id: 'p1', seat: 1, active: true, elimination_order: null },
          { player_id: 'p2', seat: 1, active: true, elimination_order: null },
        ],
      },
      {
        ...valid,
        id: 'non-continuous-seats',
        participants: [
          { player_id: 'p1', seat: 1, active: true, elimination_order: null },
          { player_id: 'p2', seat: 3, active: true, elimination_order: null },
        ],
      },
      { ...valid, id: 'invalid-date', started_at: 'pas-une-date' },
      {
        ...valid,
        id: 'bad-positions',
        rounds: [
          { position: 1, input: { p1: 1 } },
          { position: 3, input: { p1: 2 } },
        ],
      },
    ];

    store.setItem(
      `${STORAGE_PREFIX}${STORAGE_KEYS.matches}`,
      JSON.stringify([valid, ...invalid]),
    );

    const repo = new LocalStorageMatchRepository(store);

    expect(repo.findAll().map((match) => match.id)).toEqual(['m1']);
  });

  it('ne dépend pas des mutations ultérieures de l’objet sauvegardé', () => {
    const repo = new LocalStorageMatchRepository(createMemoryStorage());
    const match = makeMatch();

    repo.save(match);
    match.status = 'finished';

    expect(repo.findById('m1')?.status).toBe('in_progress');
  });
});
