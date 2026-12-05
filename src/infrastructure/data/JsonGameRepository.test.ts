import { describe, expect, it } from 'vitest';
import { JsonGameRepository } from './JsonGameRepository';

const validRawGame = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'test-game',
  name: 'Jeu Test',
  players_min: 2,
  players_max: 4,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
  rules: null,
  ...overrides,
});

describe('JsonGameRepository', () => {
  it('charge les 4 jeux modèles, tous marqués comme builtin', () => {
    const repo = new JsonGameRepository();
    const games = repo.findAll();

    expect(games).toHaveLength(4);
    expect(games.map((game) => game.id)).toEqual([
      'papayoo',
      'president',
      'scopa',
      'bataille-corse',
    ]);
    expect(games.every((game) => game.source === 'builtin')).toBe(true);
  });

  it('retourne null pour un identifiant inexistant et le jeu attendu sinon', () => {
    const repo = new JsonGameRepository();

    expect(repo.findById('inexistant')).toBeNull();

    const scopa = repo.findById('scopa');
    expect(scopa).not.toBeNull();
    expect(scopa!.winning_direction).toBe('highest');
    expect(scopa!.target_score).toBe(11);

    const mostCriteria = scopa!.criteria?.filter((criterion) => criterion.attribution === 'most') ?? [];
    expect(mostCriteria.length).toBeGreaterThan(0);
    expect(mostCriteria.every((criterion) => criterion.tie_policy === 'none')).toBe(true);
  });

  it('renvoie des copies profondes depuis findAll et findById', () => {
    const repo = new JsonGameRepository();

    const firstRead = repo.findAll();
    firstRead[0].name = 'Modifié';
    firstRead[0].rules!.objective = 'Modifié';

    const secondRead = repo.findAll();
    expect(secondRead[0].name).toBe('Papayoo');
    expect(secondRead[0].rules!.objective).not.toBe('Modifié');

    const game = repo.findById('papayoo');
    game!.rules!.objective = 'Modifié';
    expect(repo.findById('papayoo')!.rules!.objective).not.toBe('Modifié');
  });

  it('rejette un catalogue invalide en indiquant games.json', () => {
    expect(() => new JsonGameRepository([{ id: 'broken' }])).toThrow(/games\.json/);
  });

  it('rejette un identifiant de jeu dupliqué', () => {
    expect(
      () =>
        new JsonGameRepository([
          validRawGame({ id: 'duplicate' }),
          validRawGame({ id: 'duplicate' }),
        ]),
    ).toThrow(/games\.json/);
  });

  it('accepte un nombre de manches choisi au lancement de la partie', () => {
    const repo = new JsonGameRepository([
      validRawGame({
        end_condition: 'rounds',
        rules: { round_limit: { type: 'chosen', min: 1 } },
      }),
    ]);

    expect(repo.findById('test-game')?.rules?.round_limit).toEqual({
      type: 'chosen',
      min: 1,
    });
  });

  it('rejette une fin par manches sans round_limit et une fin par cible sans target_score', () => {
    expect(
      () =>
        new JsonGameRepository([
          validRawGame({ end_condition: 'rounds', rules: null }),
        ]),
    ).toThrow(/games\.json/);

    expect(
      () =>
        new JsonGameRepository([
          validRawGame({ end_condition: 'target_score', target_score: null }),
        ]),
    ).toThrow(/games\.json/);
  });

  it('accepte les trois politiques d’égalité sur un critère `most`', () => {
    for (const tie_policy of ['none', 'shared', 'split'] as const) {
      expect(
        () =>
          new JsonGameRepository([
            validRawGame({
              scoring_kind: 'criteria',
              criteria: [
                {
                  id: 'c1',
                  label: 'Critère',
                  points: 2,
                  attribution: 'most',
                  tie_policy,
                },
              ],
            }),
          ]),
      ).not.toThrow();
    }
  });

  it('rejette des critères sur un jeu dont le score ne repose pas sur eux', () => {
    expect(
      () =>
        new JsonGameRepository([
          validRawGame({
            scoring_kind: 'points',
            criteria: [
              { id: 'c1', label: 'Critère', points: 1, attribution: 'each' },
            ],
          }),
        ]),
    ).toThrow(/games\.json/);
  });

  it('rejette une limite by_player_count qui ne couvre pas toutes les tailles de table', () => {
    expect(
      () =>
        new JsonGameRepository([
          validRawGame({
            players_min: 2,
            players_max: 4,
            rules: {
              round_limit: {
                type: 'by_player_count',
                ranges: [{ min: 2, max: 2, rounds: 3 }],
              },
            },
          }),
        ]),
    ).toThrow(/games\.json/);
  });
});
