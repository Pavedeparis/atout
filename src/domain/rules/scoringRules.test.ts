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
  source: 'builtin',
  name: 'Jeu Générique',
  players_min: 2,
  players_max: 8,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'highest',
  target_score: null,
  ...overrides,
});

const makeMatch = (playerIds: string[], rounds: Round[] = []): Match => ({
  id: 'match-1',
  game_id: 'generic-game',
  status: 'in_progress',
  started_at: '2026-12-01T19:00:00.000Z',
  updated_at: '2026-12-01T19:00:00.000Z',
  participants: playerIds.map((player_id, index) => ({
    player_id,
    seat: index + 1,
  })),
  rounds,
});

const makeRound = (position: number, input: Round['input']): Round => ({
  position,
  input,
});

describe('scoringRules', () => {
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
      const game = makeGame({ scoring_kind: 'points', winning_direction: 'lowest' });
      const frozenPlayers = Object.freeze([...players]) as unknown as string[];
      const frozenInput = Object.freeze({ p1: 12, p2: 0, p3: Number.NaN });

      const scores = computeRoundScores(game, frozenPlayers, frozenInput);

      expect(scores).toEqual({ p1: 12, p2: 0, p3: 0 });
      for (const playerId of players) {
        expect(Number.isFinite(scores[playerId])).toBe(true);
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

      expect(scores).toEqual({ p1: 2, p2: 1, p3: 0 });
    });

    it('calcule les scores en mode criteria (each, per_unit, most partagé)', () => {
      const criteria: Criterion[] = [
        { id: 'c-each', label: 'Bonus', points: 2, attribution: 'each' },
        { id: 'c-unit', label: 'Unités', points: 3, attribution: 'per_unit' },
        {
          id: 'c-most',
          label: 'Majorité',
          points: 4,
          attribution: 'most',
          tie_policy: 'shared',
        },
      ];
      const game = makeGame({ scoring_kind: 'criteria', criteria });

      const scores = computeRoundScores(game, players, {
        p1: { 'c-each': true, 'c-unit': 2, 'c-most': 5 },
        p2: { 'c-each': false, 'c-unit': 1, 'c-most': 5 },
        p3: { 'c-each': false, 'c-unit': 0, 'c-most': 1 },
      });

      // p1: 2 + (2 * 3) + 4 = 12 ; p2: 0 + (1 * 3) + 4 = 7 ; p3: 0
      expect(scores).toEqual({ p1: 12, p2: 7, p3: 0 });
    });

    it('n’attribue aucun point à une égalité `most` quand tie_policy vaut `none`', () => {
      const criteria: Criterion[] = [
        { id: 'c-most', label: 'Majorité', points: 4, attribution: 'most' },
      ];
      const game = makeGame({ scoring_kind: 'criteria', criteria });

      const scores = computeRoundScores(game, players, {
        p1: { 'c-most': 5 },
        p2: { 'c-most': 5 },
        p3: { 'c-most': 1 },
      });

      expect(scores).toEqual({ p1: 0, p2: 0, p3: 0 });
    });

    it('attribue le point `most` au leader unique et ignore une valeur maximale nulle', () => {
      const criteria: Criterion[] = [
        { id: 'c-most', label: 'Majorité', points: 4, attribution: 'most' },
      ];
      const game = makeGame({ scoring_kind: 'criteria', criteria });

      expect(
        computeRoundScores(game, players, {
          p1: { 'c-most': 1 },
          p2: { 'c-most': 5 },
          p3: { 'c-most': 3 },
        }),
      ).toEqual({ p1: 0, p2: 4, p3: 0 });

      expect(
        computeRoundScores(game, players, {
          p1: { 'c-most': 0 },
          p2: { 'c-most': 0 },
          p3: { 'c-most': 0 },
        }),
      ).toEqual({ p1: 0, p2: 0, p3: 0 });
    });
  });

  describe('computeTotals(game, match)', () => {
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

      expect(totals).toEqual({ p1: 15, p2: 6, p3: 5 });
      expect(match).toEqual(snapshot);
    });

    it('se base uniquement sur match.participants, même si une manche contient un joueur étranger', () => {
      const game = makeGame({ scoring_kind: 'points' });
      const match = makeMatch(['p1', 'p2'], [makeRound(1, { p1: 10, p2: 5, p99: 100 })]);

      expect(computeTotals(game, match)).toEqual({ p1: 10, p2: 5 });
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

  describe('isGameOver(game, totals, roundsCount)', () => {
    it('détecte l’atteinte de target_score dans le sens highest avec un leader unique', () => {
      const game = makeGame({ winning_direction: 'highest', target_score: 50 });

      expect(isGameOver(game, { p1: 50, p2: 20 }, 1)).toBe(true);
      expect(isGameOver(game, { p1: 49, p2: 20 }, 1)).toBe(false);
      expect(isGameOver(game, { p1: 50, p2: 50 }, 1)).toBe(false);
    });

    it('détecte l’atteinte de target_score dans le sens lowest avec un leader unique', () => {
      const game = makeGame({ winning_direction: 'lowest', target_score: 10 });

      expect(isGameOver(game, { p1: 10, p2: 40 }, 1)).toBe(true);
      expect(isGameOver(game, { p1: 11, p2: 40 }, 1)).toBe(false);
      expect(isGameOver(game, { p1: 10, p2: 10 }, 1)).toBe(false);
    });

    it('ne termine pas une partie à cible avant la première manche', () => {
      const game = makeGame({ winning_direction: 'lowest', target_score: 10 });

      expect(isGameOver(game, { p1: 10, p2: 40 }, 0)).toBe(false);
    });

    it('termine la partie lorsque la limite de manches est atteinte', () => {
      const fixedGame = makeGame({ rules: { round_limit: { type: 'fixed', rounds: 3 } } });
      expect(isGameOver(fixedGame, { p1: 5, p2: 5 }, 2)).toBe(false);
      expect(isGameOver(fixedGame, { p1: 5, p2: 5 }, 3)).toBe(true);

      const perPlayerGame = makeGame({
        rules: { round_limit: { type: 'per_player', rounds: 1 } },
      });
      expect(isGameOver(perPlayerGame, { p1: 5, p2: 5 }, 1)).toBe(false);
      expect(isGameOver(perPlayerGame, { p1: 5, p2: 5 }, 2)).toBe(true);
    });
  });

  describe('computeRanking(game, totals)', () => {
    it('trie selon winning_direction et marque tied, rank et is_winner en cas d’égalité', () => {
      const highestGame = makeGame({ winning_direction: 'highest' });
      const highRanking = computeRanking(highestGame, { p1: 30, p2: 30, p3: 10 });

      expect(highRanking).toEqual([
        { player_id: 'p1', score: 30, rank: 1, tied: true, is_winner: true },
        { player_id: 'p2', score: 30, rank: 1, tied: true, is_winner: true },
        { player_id: 'p3', score: 10, rank: 3, tied: false, is_winner: false },
      ]);

      const lowestGame = makeGame({ winning_direction: 'lowest' });
      const lowRanking = computeRanking(lowestGame, { p1: 45, p2: 12, p3: 25 });

      expect(lowRanking).toEqual([
        { player_id: 'p2', score: 12, rank: 1, tied: false, is_winner: true },
        { player_id: 'p3', score: 25, rank: 2, tied: false, is_winner: false },
        { player_id: 'p1', score: 45, rank: 3, tied: false, is_winner: false },
      ]);
    });

    it('départage les égalités par player_id de façon déterministe', () => {
      const game = makeGame({ winning_direction: 'highest' });
      const ranking = computeRanking(game, { p3: 20, p1: 20, p2: 20 });

      expect(ranking.map((standing) => standing.player_id)).toEqual(['p1', 'p2', 'p3']);
      expect(ranking.every((standing) => standing.rank === 1 && standing.tied)).toBe(true);
    });
  });
});
