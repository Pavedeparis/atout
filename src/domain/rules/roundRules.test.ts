import { describe, expect, it } from 'vitest';
import type { Criterion, Game, RoundInput } from '../entities';
import { validateRoundInput } from './roundRules';

const createGame = (overrides: Partial<Game> = {}): Game => ({
  id: 'generic-game',
  name: 'Jeu Générique',
  players_min: 2,
  players_max: 6,
  rules: null,
  scoring_kind: 'points',
  winner: 'highest',
  target_score: null,
  initial_lives: null,
  ...overrides,
});

describe('roundRules — validateRoundInput (V5)', () => {
  const playerIds = ['p1', 'p2', 'p3'];

  describe('mode points', () => {
    const pointsGame = createGame({ scoring_kind: 'points' });

    it('accepte une saisie numérique valide pour chaque participant (positif, zéro, négatif)', () => {
      const input: RoundInput = { p1: 15, p2: 0, p3: -5 };
      const res = validateRoundInput(pointsGame, playerIds, input);

      expect(res).toEqual({ valid: true });
      expect(typeof res.valid).toBe('boolean');
    });

    it('rejette les valeurs NaN, Infinity, non numériques ou un joueur manquant', () => {
      const invalidInputs: unknown[] = [
        { p1: Number.NaN, p2: 10, p3: 5 },
        { p1: Number.POSITIVE_INFINITY, p2: 10, p3: 5 },
        { p1: '10', p2: 10, p3: 5 },
        { p1: 10, p2: 5 }, // p3 manquant
        { p1: 10, p2: 5, p3: 0, p99: 12 }, // joueur inconnu
      ];

      for (const badInput of invalidInputs) {
        const res = validateRoundInput(pointsGame, playerIds, badInput);
        console.log('validation result:', res);

        expect(res.valid).toBe(false);
        expect(typeof res.reason).toBe('string');
        expect(res.reason!.trim().length).toBeGreaterThan(0);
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
      ];

      for (const badInput of invalidInputs) {
        const res = validateRoundInput(hierarchyGame, playerIds, badInput);
        console.log('validation result:', res);

        expect(res.valid).toBe(false);
        expect(typeof res.reason).toBe('string');
        expect(res.reason!.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('mode criteria', () => {
    const criteria: Criterion[] = [
      { id: 'c-majorite', game_id: 'generic-game', label: 'Majorité', points: 1, attribution: 'most' },
      { id: 'c-bonus', game_id: 'generic-game', label: 'Bonus unique', points: 1, attribution: 'each' },
      { id: 'c-unites', game_id: 'generic-game', label: 'Unités', points: 1, attribution: 'per_unit' },
    ];
    const criteriaGame = createGame({ scoring_kind: 'criteria', criteria });

    it('accepte des valeurs booléennes ou numériques finies sur tous les critères pour chaque joueur', () => {
      const input: RoundInput = {
        p1: { 'c-majorite': true, 'c-bonus': false, 'c-unites': 2 },
        p2: { 'c-majorite': false, 'c-bonus': true, 'c-unites': 0 },
        p3: { 'c-majorite': false, 'c-bonus': false, 'c-unites': 1 },
      };

      const res = validateRoundInput(criteriaGame, playerIds, input);
      expect(res).toEqual({ valid: true });
    });

    it('rejette un critère manquant, NaN, null ou un participant absent', () => {
      const invalidInputs: unknown[] = [
        {
          p1: { 'c-majorite': true, 'c-bonus': false }, // 'c-unites' manquant
          p2: { 'c-majorite': false, 'c-bonus': true, 'c-unites': 0 },
          p3: { 'c-majorite': false, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          p1: { 'c-majorite': true, 'c-bonus': false, 'c-unites': Number.NaN },
          p2: { 'c-majorite': false, 'c-bonus': true, 'c-unites': 0 },
          p3: { 'c-majorite': false, 'c-bonus': false, 'c-unites': 1 },
        },
        {
          p1: { 'c-majorite': true, 'c-bonus': false, 'c-unites': 1 },
          p2: { 'c-majorite': false, 'c-bonus': true, 'c-unites': 0 },
          // p3 manquant
        },
      ];

      for (const badInput of invalidInputs) {
        const res = validateRoundInput(criteriaGame, playerIds, badInput);
        console.log('validation result:', res);

        expect(res.valid).toBe(false);
        expect(typeof res.reason).toBe('string');
        expect(res.reason!.trim().length).toBeGreaterThan(0);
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

    it('rejette un winner_id absent des participants, vide ou non textuel', () => {
      const invalidInputs: unknown[] = [
        { winner_id: 'joueur-inconnu' },
        { winner_id: '' },
        { winner_id: '   ' },
        { winner_id: null },
        {},
      ];

      for (const badInput of invalidInputs) {
        const res = validateRoundInput(winnerGame, playerIds, badInput);
        console.log('validation result:', res);

        expect(res.valid).toBe(false);
        expect(typeof res.reason).toBe('string');
        expect(res.reason!.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('garde-fous transversaux et immutabilité', () => {
    const pointsGame = createGame({ scoring_kind: 'points' });

    it('rejette null, undefined, les tableaux, primitives et listes de joueurs invalides', () => {
      const nonObjectInputs: unknown[] = [null, undefined, [], 'texte', 42, true];

      for (const badInput of nonObjectInputs) {
        const res = validateRoundInput(pointsGame, playerIds, badInput);
        console.log('validation result:', res);

        expect(res.valid).toBe(false);
        expect(res.reason).toBeTruthy();
      }

      const emptyPlayersRes = validateRoundInput(pointsGame, [], { p1: 10 });
      console.log('validation result:', emptyPlayersRes);
      expect(emptyPlayersRes.valid).toBe(false);
      expect(emptyPlayersRes.reason).toBeTruthy();

      const invalidPlayerIdRes = validateRoundInput(pointsGame, ['p1', ''], { p1: 10, '': 5 });
      console.log('validation result:', invalidPlayerIdRes);
      expect(invalidPlayerIdRes.valid).toBe(false);
      expect(invalidPlayerIdRes.reason).toBeTruthy();
    });

    it('ne mute ni playerIds ni input', () => {
      const frozenPlayers = Object.freeze(['p1', 'p2']) as unknown as string[];
      const frozenInput = Object.freeze({ p1: 10, p2: 20 });

      const res = validateRoundInput(pointsGame, frozenPlayers, frozenInput);
      expect(res).toEqual({ valid: true });
    });
  });
});