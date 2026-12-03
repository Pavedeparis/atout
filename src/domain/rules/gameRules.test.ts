import { describe, expect, it } from 'vitest';
import type { Game, GameRules } from '../entities';
import {
  canStartMatch,
  filterGames,
  getExpectedRoundsCount,
  normalizeText,
} from './gameRules';

const createSampleGame = (overrides: Partial<Game> = {}): Game => ({
  id: 'sample-game',
  source: 'builtin',
  name: 'Jeu Test',
  players_min: 3,
  players_max: 6,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
  ...overrides,
});

const fixedRules = (rounds: number): GameRules => ({
  round_limit: { type: 'fixed', rounds },
});

const perPlayerRules = (rounds: number): GameRules => ({
  round_limit: { type: 'per_player', rounds },
});

const byPlayerCountRules = (): GameRules => ({
  round_limit: {
    type: 'by_player_count',
    ranges: [
      { min: 3, max: 4, rounds: 3 },
      { min: 5, max: 6, rounds: 2 },
    ],
  },
});

describe('gameRules', () => {
  describe('normalizeText', () => {
    it('met en minuscule et supprime les accents et diacritiques', () => {
      const result = normalizeText('Éléphant');

      expect(typeof result).toBe('string');
      expect(result).toBe('elephant');
      expect(normalizeText('PrÉsIdEnT à Çà')).toBe('president a ca');
    });

    it('nettoie les espaces superflus aux extrémités et entre les mots', () => {
      expect(normalizeText('   Bataille    corse  ')).toBe('bataille corse');
    });

    it('gère une chaîne vide sans lever d’erreur', () => {
      expect(normalizeText('')).toBe('');
      expect(normalizeText('   ')).toBe('');
    });
  });

  describe('filterGames', () => {
    const games: Game[] = [
      createSampleGame({ id: 'papayoo', name: 'Papayoo' }),
      createSampleGame({ id: 'president', name: 'Président' }),
      createSampleGame({ id: 'scopa', name: 'Scopa' }),
      createSampleGame({ id: 'bataille_corse', name: 'Bataille corse' }),
    ];

    it('retourne toute la liste (sans mutation) quand la requête est vide ou composée d’espaces', () => {
      const snapshot = structuredClone(games);

      const resultEmpty = filterGames(games, '');
      const resultSpaces = filterGames(games, '    ');

      expect(Array.isArray(resultEmpty)).toBe(true);
      expect(resultEmpty).toHaveLength(4);
      expect(resultSpaces).toHaveLength(4);
      expect(resultEmpty).not.toBe(games);
      expect(games).toEqual(snapshot);
    });

    it('filtre sans tenir compte de la casse, des accents ni des espaces superflus', () => {
      const snapshot = structuredClone(games);

      const byAccentless = filterGames(games, '  president  ');
      const byUppercase = filterGames(games, 'BATAILLE');
      const byPartial = filterGames(games, 'pAy');

      expect(byAccentless.map((game) => game.id)).toEqual(['president']);
      expect(byUppercase.map((game) => game.id)).toEqual(['bataille_corse']);
      expect(byPartial.map((game) => game.id)).toEqual(['papayoo']);
      expect(games).toEqual(snapshot);
    });

    it('retourne un tableau vide lorsqu’aucun jeu ne correspond', () => {
      expect(filterGames(games, 'jeu-introuvable')).toEqual([]);
    });

    const rangedGames: Game[] = [
      createSampleGame({
        id: 'papayoo',
        name: 'Papayoo',
        players_min: 3,
        players_max: 8,
      }),
      createSampleGame({
        id: 'president',
        name: 'Président',
        players_min: 3,
        players_max: 6,
      }),
      createSampleGame({
        id: 'scopa',
        name: 'Scopa',
        players_min: 2,
        players_max: 4,
      }),
    ];

    it('filtre selon le nombre de joueurs avec des bornes inclusives, sans mutation', () => {
      const snapshot = structuredClone(rangedGames);

      expect(filterGames(rangedGames, '', 3).map((game) => game.id)).toEqual([
        'papayoo',
        'president',
        'scopa',
      ]);
      expect(filterGames(rangedGames, '', 4).map((game) => game.id)).toEqual([
        'papayoo',
        'president',
        'scopa',
      ]);
      expect(filterGames(rangedGames, '', 7).map((game) => game.id)).toEqual([
        'papayoo',
      ]);
      expect(filterGames(rangedGames, '', 2).map((game) => game.id)).toEqual([
        'scopa',
      ]);
      expect(filterGames(rangedGames, '', null)).toHaveLength(3);
      expect(rangedGames).toEqual(snapshot);
    });

    it('combine la recherche textuelle et le filtre par nombre de joueurs', () => {
      expect(
        filterGames(rangedGames, 'presi', 3).map((game) => game.id),
      ).toEqual(['president']);
      expect(filterGames(rangedGames, 'presi', 7)).toEqual([]);
    });

    it('ignore un filtre de joueurs invalide', () => {
      expect(filterGames(rangedGames, '', 0)).toHaveLength(3);
      expect(filterGames(rangedGames, '', -1)).toHaveLength(3);
      expect(filterGames(rangedGames, '', 2.5)).toHaveLength(3);
    });
  });

  describe('canStartMatch', () => {
    const game = createSampleGame({
      id: 'test-game',
      name: 'Jeu 3-6',
      players_min: 3,
      players_max: 6,
    });

    it('accepte les bornes inclusives players_min et players_max ainsi que les valeurs intermédiaires', () => {
      expect(canStartMatch(game, 3)).toEqual({ valid: true });
      expect(canStartMatch(game, 4)).toEqual({ valid: true });
      expect(canStartMatch(game, 6)).toEqual({ valid: true });
    });

    it('rejette un nombre de joueurs inférieur à players_min ou supérieur à players_max avec une reason claire', () => {
      const tooFew = canStartMatch(game, 2);
      const tooMany = canStartMatch(game, 7);

      expect(tooFew.valid).toBe(false);
      expect(typeof tooFew.reason).toBe('string');
      expect(tooFew.reason!.length).toBeGreaterThan(0);
      expect(tooFew.reason).toContain('3');

      expect(tooMany.valid).toBe(false);
      expect(typeof tooMany.reason).toBe('string');
      expect(tooMany.reason!.length).toBeGreaterThan(0);
      expect(tooMany.reason).toContain('6');
    });

    it('rejette 0, les nombres négatifs et les valeurs non entières (NaN, décimaux, Infinity)', () => {
      const invalidCounts = [0, -1, -5, 3.5, Number.NaN, Number.POSITIVE_INFINITY];

      for (const count of invalidCounts) {
        const check = canStartMatch(game, count);
        expect(check.valid).toBe(false);
        expect(typeof check.reason).toBe('string');
        expect(check.reason!.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('getExpectedRoundsCount', () => {
    it('retourne null lorsqu’aucune limite de manches n’est configurée sur le jeu', () => {
      expect(getExpectedRoundsCount(createSampleGame({ rules: null }), 4)).toBeNull();
    });

    it('calcule le nombre de manches prévu pour les limites fixed et per_player', () => {
      const fixedGame = createSampleGame({ rules: fixedRules(5) });
      const perPlayerGame = createSampleGame({ rules: perPlayerRules(1) });

      expect(getExpectedRoundsCount(fixedGame, 4)).toBe(5);
      expect(getExpectedRoundsCount(perPlayerGame, 4)).toBe(4);
    });

    it('calcule le nombre de manches prévu pour une limite dépendant du nombre de joueurs', () => {
      const game = createSampleGame({ rules: byPlayerCountRules() });

      expect(getExpectedRoundsCount(game, 4)).toBe(3);
      expect(getExpectedRoundsCount(game, 5)).toBe(2);
      expect(getExpectedRoundsCount(game, 7)).toBeNull();
    });

    it('retourne null quand le nombre de manches est choisi dans la partie', () => {
      const game = createSampleGame({
        rules: { round_limit: { type: 'chosen', min: 1 } },
      });

      expect(getExpectedRoundsCount(game, 4)).toBeNull();
    });

    it('retourne null si playerCount est invalide (0, négatif ou non entier)', () => {
      const configuredGame = createSampleGame({ rules: perPlayerRules(1) });

      expect(getExpectedRoundsCount(configuredGame, 0)).toBeNull();
      expect(getExpectedRoundsCount(configuredGame, -2)).toBeNull();
      expect(getExpectedRoundsCount(configuredGame, 3.5)).toBeNull();
    });
  });
});
