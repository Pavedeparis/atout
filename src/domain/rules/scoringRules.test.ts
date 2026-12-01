import { describe, expect, it } from 'vitest';
import type { Criterion, Game, Match, Round } from '../entities';
import {
  computeRanking,
  computeRoundScores,
  computeTotals,
  isGameOver,
  resolveRankLabel,
} from './scoringRules';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
  id: 'generic-game',
  name: 'Jeu Générique',
  players_min: 2,
  players_max: 8,
  rules: null,
  scoring_kind: 'points',
  winner: 'highest',
  target_score: null,
  initial_lives: null,
  ...overrides,
});

const makeMatch = (
  playerIds: string[],
  rounds: Round[] = [],
  overrides: Partial<Match> = {},
): Match => ({
  id: 'match-1',
  game_id: 'generic-game',
  scoring: null,
  status: 'in_progress',
  started_at: '2026-12-01T19:00:00.000Z',
  updated_at: '2026-12-01T19:00:00.000Z',
  participants: playerIds.map((player_id, index) => ({
    match_id: overrides.id ?? 'match-1',
    player_id,
    seat: index + 1,
  })),
  rounds,
  ...overrides,
});

const makeRound = (position: number, input: Round['input'], matchId = 'match-1'): Round => ({
  match_id: matchId,
  position,
  input,
});

describe('scoringRules.ts — Tests alignés sur l’implémentation exacte', () => {
  const players = ['p1', 'p2', 'p3'];

  describe('computeRoundScores(game, playerIds, roundInput)', () => {
    it('retourne 0 pour chaque joueur si playerIds est vide ou roundInput n’est pas un objet', () => {
      const game = makeGame({ scoring_kind: 'points' });

      expect(computeRoundScores(game, [], { p1: 10 })).toEqual({});
      expect(computeRoundScores(game, players, null)).toEqual({ p1: 0, p2: 0, p3: 0 });
      expect(computeRoundScores(game, players, undefined)).toEqual({ p1: 0, p2: 0, p3: 0 });
      expect(computeRoundScores(game, players, ['p1'])).toEqual({ p1: 0, p2: 0, p3: 0 });
    });

    it('calcule les scores en mode points (et remplace les valeurs non finies par 0)', () => {
      const game = makeGame({ scoring_kind: 'points', winner: 'lowest' });
      const frozenPlayers = Object.freeze([...players]) as unknown as string[];
      const frozenInput = Object.freeze({ p1: 12, p2: 0, p3: Number.NaN });

      const scores = computeRoundScores(game, frozenPlayers, frozenInput);
      console.log('round scores (points):', scores);

      expect(scores).toEqual({ p1: 12, p2: 0, p3: 0 });
      for (const pid of players) {
        expect(Number.isFinite(scores[pid])).toBe(true);
      }
    });

    it('calcule les scores en mode winner (+1 au winner_id valide)', () => {
      const game = makeGame({ scoring_kind: 'winner' });

      expect(computeRoundScores(game, players, { winner_id: 'p2' })).toEqual({
        p1: 0,
        p2: 1,
        p3: 0,
      });

      expect(computeRoundScores(game, players, { winner_id: 'joueur-inconnu' })).toEqual({
        p1: 0,
        p2: 0,
        p3: 0,
      });
    });

    it('calcule les scores en mode hierarchy selon N - rang', () => {
      const game = makeGame({ scoring_kind: 'hierarchy' });
      // N = 3 -> rang 1: 2, rang 2: 1, rang 3: 0
      const scores = computeRoundScores(game, players, { p1: 1, p2: 2, p3: 3 });
      console.log('round scores (hierarchy):', scores);

      expect(scores).toEqual({ p1: 2, p2: 1, p3: 0 });
    });

    it('calcule les scores en mode criteria (each, per_unit, most)', () => {
      const criteria: Criterion[] = [
        { id: 'c-each', game_id: 'g1', label: 'Bonus', points: 2, attribution: 'each' },
        { id: 'c-unit', game_id: 'g1', label: 'Unités', points: 3, attribution: 'per_unit' },
        { id: 'c-most', game_id: 'g1', label: 'Majorité', points: 4, attribution: 'most' },
      ];
      const game = makeGame({ scoring_kind: 'criteria', criteria });

      const scores = computeRoundScores(game, players, {
        p1: { 'c-each': true, 'c-unit': 2, 'c-most': 5 },
        p2: { 'c-each': false, 'c-unit': 1, 'c-most': 5 },
        p3: { 'c-each': false, 'c-unit': 0, 'c-most': 1 },
      });
      console.log('round scores (criteria):', scores);

      // p1: 2 + (2 * 3) + 4 = 12 ; p2: 0 + (1 * 3) + 4 = 7 ; p3: 0
      expect(scores).toEqual({ p1: 12, p2: 7, p3: 0 });
    });
  });

  describe('computeTotals(game, match, playerIds?)', () => {
    it('retourne 0 pour chaque participant quand match.rounds est vide et cumule les manches triées par position', () => {
      const game = makeGame({ scoring_kind: 'points' });

      const emptyMatch = makeMatch(players, []);
      expect(computeTotals(game, emptyMatch)).toEqual({ p1: 0, p2: 0, p3: 0 });

      const match = makeMatch(players, [
        makeRound(2, { p1: 5, p2: -2, p3: 4 }),
        makeRound(1, { p1: 10, p2: 8, p3: 1 }),
      ]);
      const snapshot = structuredClone(match);

      const totals = computeTotals(game, match);
      console.log('totals:', totals);

      expect(totals).toEqual({ p1: 15, p2: 6, p3: 5 });
      expect(match).toEqual(snapshot);
    });
  });

  describe('resolveRankLabel(rank)', () => {
    it('formate 1er, Ne et retourne "-" pour les valeurs non positives ou non entières', () => {
      expect(resolveRankLabel(1)).toBe('1er');
      expect(resolveRankLabel(2)).toBe('2e');
      expect(resolveRankLabel(4)).toBe('4e');
      expect(resolveRankLabel(0)).toBe('-');
      expect(resolveRankLabel(-1)).toBe('-');
      expect(resolveRankLabel(1.5)).toBe('-');
    });
  });

  describe('isGameOver(game, totals, roundsCount?)', () => {
    it('détecte l’atteinte de target_score selon game.winner ou max_rounds dans rules', () => {
      const highestTargetGame = makeGame({ winner: 'highest', target_score: 50 });
      expect(isGameOver(highestTargetGame, { p1: 50, p2: 20 })).toBe(true);
      expect(isGameOver(highestTargetGame, { p1: 49, p2: 20 })).toBe(false);

      const lowestTargetGame = makeGame({ winner: 'lowest', target_score: 10 });
      expect(isGameOver(lowestTargetGame, { p1: 10, p2: 40 })).toBe(true);
      expect(isGameOver(lowestTargetGame, { p1: 11, p2: 40 })).toBe(false);

      const maxRoundsGame = makeGame({ rules: { max_rounds: 3 } });
      expect(isGameOver(maxRoundsGame, { p1: 5, p2: 5 }, 2)).toBe(false);
      expect(isGameOver(maxRoundsGame, { p1: 5, p2: 5 }, 3)).toBe(true);
    });
  });

  describe('computeRanking(game, totals)', () => {
    it('trie selon game.winner (highest / lowest) et marque tied et rank partagé en cas d’égalité', () => {
      const highestGame = makeGame({ winner: 'highest' });
      const highRanking = computeRanking(highestGame, { p1: 30, p2: 30, p3: 10 });
      console.log('ranking (highest):', JSON.stringify(highRanking));

      expect(highRanking).toEqual([
        { player_id: 'p1', score: 30, rank: 1, tied: true },
        { player_id: 'p2', score: 30, rank: 1, tied: true },
        { player_id: 'p3', score: 10, rank: 3, tied: false },
      ]);

      const lowestGame = makeGame({ winner: 'lowest' });
      const lowRanking = computeRanking(lowestGame, { p1: 45, p2: 12, p3: 25 });
      console.log('ranking (lowest):', JSON.stringify(lowRanking));

      expect(lowRanking).toEqual([
        { player_id: 'p2', score: 12, rank: 1, tied: false },
        { player_id: 'p3', score: 25, rank: 2, tied: false },
        { player_id: 'p1', score: 45, rank: 3, tied: false },
      ]);
    });
  });
});