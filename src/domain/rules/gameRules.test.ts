import { describe, expect, it } from 'vitest';
import type { Game } from '../entities';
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
  winner: 'highest',
  target_score: null,
  initial_lives: null,
  ...overrides,
});

describe('gameRules', () => {
  describe('normalizeText', () => {
    it('met en minuscule et supprime les accents et diacritiques', () => {
      const res = normalizeText('Éléphant');
      console.log('normalized:', res);

      expect(typeof res).toBe('string');
      expect(res).toBe('elephant');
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

      const resEmpty = filterGames(games, '');
      const resSpaces = filterGames(games, '    ');

      console.log('filtered count (empty query):', resEmpty.length);

      expect(Array.isArray(resEmpty)).toBe(true);
      expect(resEmpty).toHaveLength(4);
      expect(resSpaces).toHaveLength(4);
      expect(resEmpty).not.toBe(games);
      expect(games).toEqual(snapshot);
    });

    it('filtre sans tenir compte de la casse, des accents ni des espaces superflus', () => {
      const snapshot = structuredClone(games);

      const byAccentless = filterGames(games, '  president  ');
      const byUppercase = filterGames(games, 'BATAILLE');
      const byPartial = filterGames(games, 'pAy');

      console.log('filtered count (president):', byAccentless.length, byAccentless);

      expect(byAccentless.map((g) => g.id)).toEqual(['president']);
      expect(byUppercase.map((g) => g.id)).toEqual(['bataille_corse']);
      expect(byPartial.map((g) => g.id)).toEqual(['papayoo']);
      expect(games).toEqual(snapshot);
    });

    it('retourne un tableau vide lorsqu’aucun jeu ne correspond', () => {
      const result = filterGames(games, 'jeu-introuvable');
      expect(result).toEqual([]);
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
      const minCheck = canStartMatch(game, 3);
      const midCheck = canStartMatch(game, 4);
      const maxCheck = canStartMatch(game, 6);

      console.log('canStartMatch valid output:', minCheck);

      expect(minCheck).toEqual({ valid: true });
      expect(midCheck).toEqual({ valid: true });
      expect(maxCheck).toEqual({ valid: true });
    });

    it('rejette un nombre de joueurs inférieur à players_min ou supérieur à players_max avec une reason claire', () => {
      const tooFew = canStartMatch(game, 2);
      const tooMany = canStartMatch(game, 7);

      console.log('canStartMatch invalid output:', tooFew, tooMany);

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
    it('retourne null lorsqu’aucune limite fixe de manches n’est configurée sur le jeu', () => {
      const standardGame = createSampleGame({ rules: null });
      const count = getExpectedRoundsCount(standardGame, 4);

      console.log('expected rounds (standard):', count);
      expect(count).toBeNull();
    });

    it('calcule le nombre de manches prévu lorsque la configuration du jeu le définit (ex. rounds_per_player ou fixed_rounds)', () => {
      const gamePerPlayer = createSampleGame({
        rules: { rounds_per_player: 1 },
      });
      const gameFixed = createSampleGame({
        rules: { fixed_rounds: 5 },
      });

      const countPerPlayer = getExpectedRoundsCount(gamePerPlayer, 4);
      const countFixed = getExpectedRoundsCount(gameFixed, 4);

      console.log('expected rounds (configured):', { countPerPlayer, countFixed });

      expect(countPerPlayer).toBe(4);
      expect(Number.isInteger(countPerPlayer)).toBe(true);
      expect(countPerPlayer!).toBeGreaterThan(0);

      expect(countFixed).toBe(5);
    });

    it('retourne null si playerCount est invalide (0, négatif ou non entier)', () => {
      const configuredGame = createSampleGame({
        rules: { rounds_per_player: 1 },
      });

      expect(getExpectedRoundsCount(configuredGame, 0)).toBeNull();
      expect(getExpectedRoundsCount(configuredGame, -2)).toBeNull();
      expect(getExpectedRoundsCount(configuredGame, 3.5)).toBeNull();
    });
  });
});