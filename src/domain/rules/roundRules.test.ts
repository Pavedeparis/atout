import { describe, expect, it } from 'vitest';
import type { Criterion, Game, RoundInput } from '../entities';
import { validateRoundInput } from './roundRules';

const createGame = (overrides: Partial<Game> = {}): Game => ({
  id: 'generic-game',
  source: 'builtin',
  name: 'Jeu Générique',
  players_min: 2,
  players_max: 6,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
  ...overrides,
});

const expectInvalid = (result: { valid: boolean; reason?: string }): void => {
  expect(result.valid).toBe(false);
  expect(typeof result.reason).toBe('string');
  expect(result.reason!.trim().length).toBeGreaterThan(0);
};

describe('roundRules — validateRoundInput (V5)', () => {
  const playerIds = ['p1', 'p2', 'p3'];

  describe('mode points', () => {
    const pointsGame = createGame({ scoring_kind: 'points' });

    it('accepte une saisie numérique valide pour chaque participant (positif, zéro, négatif)', () => {
      const input: RoundInput = { p1: 15, p2: 0, p3: -5 };
      const res = validateRoundInput(pointsGame, playerIds, input);

      expect(res).toEqual({ valid: true });
    });

    it('rejette les valeurs NaN, Infinity, non numériques, un joueur manquant ou inconnu', () => {
      const invalidInputs: unknown[] = [
        { p1: Number.NaN, p2: 10, p3: 5 },
        { p1: Number.POSITIVE_INFINITY, p2: 10, p3: 5 },
        { p1: '10', p2: 10, p3: 5 },
        { p1: 10, p2: 5 }, // p3 manquant
        { p1: 10, p2: 5, p3: 0, p99: 12 }, // joueur inconnu
      ];

      for (const badInput of invalidInputs) {
        expectInvalid(validateRoundInput(pointsGame, playerIds, badInput));
      }
    });
  });

  describe('mode hierarchy', () => {
    const hierarchyGame = createGame({ scoring_kind: 'hierarchy' });

    it('accepte des rangs uniques compris entre 1 et N', () => {
      const input: RoundInput = { p1: 2, p2: 1, p3: 3 };
      const res = validateRoundInput(hierarchyGame, playerIds, input);

      expect(res).toEqual({ valid: true });
    });

    it('rejette les rangs dupliqués, hors plage 1..N, non entiers ou manquants', () => {
      const invalidInputs: unknown[] = [
        { p1: 1, p2: 1, p3: 3 }, // doublon
        { p1: 0, p2: 2, p3: 3 }, // hors plage (< 1)
        { p1: 1, p2: 2, p3: 4 }, // hors plage (> N)
        { p1: 1.5, p2: 2, p3: 3 }, // non entier
        { p1: Number.NaN, p2: 2, p3: 3 }, // NaN
        { p1: 1, p2: 2 }, // rang manquant
        { p1: 1, p2: 2, p3: 3, p99: 4 }, // joueur inconnu
      ];

      for (const badInput of invalidInputs) {
        expectInvalid(validateRoundInput(hierarchyGame, playerIds, badInput));
      }
    });
  });

  describe('mode criteria', () => {
    const criteria: Criterion[] = [
      { id: 'c-majorite', label: 'Majorité', points: 1, attribution: 'most' },
      { id: 'c-bonus', label: 'Bonus unique', points: 1, attribution: 'each' },
      { id: 'c-unites', label: 'Unités', points: 1, attribution: 'per_unit' },
    ];
    const criteriaGame = createGame({ scoring_kind: 'criteria', criteria });

    it('accepte les types attendus par attribution : entier pour most/per_unit, booléen pour each', () => {
      const input: RoundInput = {
        p1: { 'c-majorite': 3, 'c-bonus': true, 'c-unites': 2 },
        p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
        p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
      };

      expect(validateRoundInput(criteriaGame, playerIds, input)).toEqual({ valid: true });
    });

    it('rejette un type incohérent avec l’attribution du critère', () => {
      const invalidInputs: unknown[] = [
        {
          // `each` attend un booléen, pas un nombre
          p1: { 'c-majorite': 3, 'c-bonus': 1, 'c-unites': 2 },
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          // `most` attend un entier, pas un booléen
          p1: { 'c-majorite': true, 'c-bonus': true, 'c-unites': 2 },
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          // `per_unit` attend un entier positif ou nul
          p1: { 'c-majorite': 3, 'c-bonus': true, 'c-unites': -1 },
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
      ];

      for (const badInput of invalidInputs) {
        expectInvalid(validateRoundInput(criteriaGame, playerIds, badInput));
      }
    });

    it('rejette un critère manquant, non entier, un critère inconnu ou un participant absent', () => {
      const invalidInputs: unknown[] = [
        {
          p1: { 'c-majorite': 3, 'c-bonus': true }, // 'c-unites' manquant
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          p1: { 'c-majorite': 3.5, 'c-bonus': true, 'c-unites': 2 }, // non entier
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          p1: { 'c-majorite': 3, 'c-bonus': true, 'c-unites': 2, 'c-inconnu': 1 },
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          p3: { 'c-majorite': 0, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          p1: { 'c-majorite': 3, 'c-bonus': true, 'c-unites': 2 },
          p2: { 'c-majorite': 1, 'c-bonus': false, 'c-unites': 0 },
          // p3 manquant
        },
      ];

      for (const badInput of invalidInputs) {
        expectInvalid(validateRoundInput(criteriaGame, playerIds, badInput));
      }
    });
  });

  describe('mode winner', () => {
    const winnerGame = createGame({ scoring_kind: 'winner' });

    it('accepte un winner_id appartenant aux participants de la partie', () => {
      const input: RoundInput = { winner_id: 'p2' };
      const res = validateRoundInput(winnerGame, playerIds, input);

      expect(res).toEqual({ valid: true });
    });

    it('rejette un winner_id absent des participants, vide, non textuel ou un champ inconnu', () => {
      const invalidInputs: unknown[] = [
        { winner_id: 'joueur-inconnu' },
        { winner_id: '' },
        { winner_id: '   ' },
        { winner_id: null },
        {},
        { winner_id: 'p2', extra: true }, // champ inconnu
      ];

      for (const badInput of invalidInputs) {
        expectInvalid(validateRoundInput(winnerGame, playerIds, badInput));
      }
    });
  });

  describe('garde-fous transversaux et immutabilité', () => {
    const pointsGame = createGame({ scoring_kind: 'points' });

    it('rejette null, undefined, les tableaux, primitives et listes de joueurs invalides', () => {
      const nonObjectInputs: unknown[] = [null, undefined, [], 'texte', 42, true];

      for (const badInput of nonObjectInputs) {
        expectInvalid(validateRoundInput(pointsGame, playerIds, badInput));
      }

      expectInvalid(validateRoundInput(pointsGame, [], { p1: 10 }));
      expectInvalid(validateRoundInput(pointsGame, ['p1', 'p1'], { p1: 10 }));
      expectInvalid(validateRoundInput(pointsGame, ['p1', ''], { p1: 10, '': 5 }));
    });

    it('ne mute ni playerIds ni input', () => {
      const frozenPlayers = Object.freeze(['p1', 'p2']) as unknown as string[];
      const frozenInput = Object.freeze({ p1: 10, p2: 20 });

      const res = validateRoundInput(pointsGame, frozenPlayers, frozenInput);
      expect(res).toEqual({ valid: true });
    });
  });
});
