import { describe, expect, it } from 'vitest';
import type { Game, Match } from '../entities';
import {
  abandonMatch,
  addRound,
  createMatch,
  eliminateParticipant,
  findResumableDuplicate,
  finishMatch,
  pauseMatch,
  resumeMatch,
  updateRound,
} from './matchRules';
import {
  computeMatchRanking,
  isMatchOver,
} from './scoringRules';

const playerIds = ['p1', 'p2', 'p3'];
const startedAt = '2026-12-01T20:00:00.000Z';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
  id: 'generic-game',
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

const makeMatch = (
  game: Game = makeGame(),
  plannedRounds: number | null = null,
): Match =>
  createMatch({
    id: 'match-1',
    game,
    playerIds,
    startedAt,
    plannedRounds,
  });

describe('matchRules', () => {
  describe('createMatch', () => {
    it('crée une partie initiale avec sièges, participants actifs et nombre de manches choisi', () => {
      const game = makeGame({
        end_condition: 'rounds',
        rules: { round_limit: { type: 'chosen', min: 2, max: 4 } },
      });

      const match = makeMatch(game, 3);

      expect(match.status).toBe('in_progress');
      expect(match.started_at).toBe(startedAt);
      expect(match.updated_at).toBe(startedAt);
      expect(match.planned_rounds).toBe(3);
      expect(match.rounds).toEqual([]);
      expect(match.participants).toEqual([
        { player_id: 'p1', seat: 1, active: true, elimination_order: null },
        { player_id: 'p2', seat: 2, active: true, elimination_order: null },
        { player_id: 'p3', seat: 3, active: true, elimination_order: null },
      ]);
    });

    it('accepte une fin manuelle quand le jeu autorise le choix du nombre de manches', () => {
      const game = makeGame({
        end_condition: 'rounds',
        rules: { round_limit: { type: 'chosen', min: 1 } },
      });

      expect(makeMatch(game, null).planned_rounds).toBeNull();
    });

    it('refuse un nombre de joueurs hors bornes', () => {
      const game = makeGame({ players_min: 3, players_max: 4 });

      expect(() =>
        createMatch({
          id: 'too-few',
          game,
          playerIds: ['p1', 'p2'],
          startedAt,
        }),
      ).toThrow(/minimum/);

      expect(() =>
        createMatch({
          id: 'too-many',
          game,
          playerIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
          startedAt,
        }),
      ).toThrow(/maximum/);
    });

    it('refuse les identifiants vides ou dupliqués', () => {
      const game = makeGame();

      expect(() =>
        createMatch({
          id: 'duplicate',
          game,
          playerIds: ['p1', 'p1', 'p2'],
          startedAt,
        }),
      ).toThrow(/plusieurs fois/);

      expect(() =>
        createMatch({
          id: 'empty',
          game,
          playerIds: ['p1', ' ', 'p2'],
          startedAt,
        }),
      ).toThrow(/invalides/);
    });

    it('refuse un nombre de manches choisi invalide', () => {
      const game = makeGame({
        end_condition: 'rounds',
        rules: { round_limit: { type: 'chosen', min: 2, max: 4 } },
      });

      for (const invalid of [0, 1, 5, 2.5]) {
        expect(() => makeMatch(game, invalid)).toThrow();
      }
    });

    it('refuse un nombre de manches non nul quand le jeu ne le permet pas', () => {
      const game = makeGame({
        end_condition: 'rounds',
        rules: { round_limit: { type: 'fixed', rounds: 5 } },
      });

      expect(() => makeMatch(game, 3)).toThrow(/n'autorise pas/);
      expect(makeMatch(game, null).planned_rounds).toBeNull();
    });
  });

  describe('addRound', () => {
    it('ajoute une manche à la position suivante sans muter le match d’origine', () => {
      const game = makeGame();
      const match = makeMatch();
      const snapshot = structuredClone(match);
      const input = { p1: 10, p2: 0, p3: 5 };

      const next = addRound(match, game, input, '2026-12-01T20:05:00.000Z');

      expect(next).not.toBe(match);
      expect(next.rounds).not.toBe(match.rounds);
      expect(next.rounds).toHaveLength(1);
      expect(next.rounds[0]).toEqual({ position: 1, input });
      expect(next.rounds[0].input).not.toBe(input);
      expect(next.updated_at).toBe('2026-12-01T20:05:00.000Z');
      expect(match).toEqual(snapshot);
    });

    it('numérote les manches de façon continue', () => {
      const game = makeGame();
      let match = makeMatch();

      match = addRound(match, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:01:00.000Z');
      match = addRound(match, game, { p1: 4, p2: 5, p3: 6 }, '2026-12-01T20:02:00.000Z');

      expect(match.rounds.map((round) => round.position)).toEqual([1, 2]);
    });

    it('refuse une saisie invalide sans modifier le match', () => {
      const game = makeGame();
      const match = makeMatch();
      const snapshot = structuredClone(match);

      expect(() =>
        addRound(
          match,
          game,
          { p1: 10, p2: Number.NaN, p3: 5 },
          '2026-12-01T20:05:00.000Z',
        ),
      ).toThrow(/invalide/);

      expect(match).toEqual(snapshot);
    });

    it('refuse un jeu incohérent avec le match', () => {
      const match = makeMatch();

      expect(() =>
        addRound(
          match,
          makeGame({ id: 'other-game' }),
          { p1: 1, p2: 2, p3: 3 },
          '2026-12-01T20:05:00.000Z',
        ),
      ).toThrow(/ne correspond pas/);
    });

    it('refuse une partie en pause, terminée ou abandonnée', () => {
      const game = makeGame();
      const match = makeMatch();
      const paused = pauseMatch(match, '2026-12-01T20:04:00.000Z');
      const finished = finishMatch(match, '2026-12-01T20:05:00.000Z');
      const abandoned: Match = { ...match, status: 'abandoned' };

      expect(() =>
        addRound(paused, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:06:00.000Z'),
      ).toThrow(/en pause/);

      expect(() =>
        addRound(finished, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:06:00.000Z'),
      ).toThrow(/terminée/);

      expect(() =>
        addRound(abandoned, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:06:00.000Z'),
      ).toThrow(/abandonnée/);
    });

    it('refuse des positions de manches non continues', () => {
      const game = makeGame();
      const match = makeMatch();
      const corrupted: Match = {
        ...match,
        rounds: [{ position: 2, input: { p1: 1, p2: 2, p3: 3 } }],
      };

      expect(() =>
        addRound(corrupted, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:05:00.000Z'),
      ).toThrow(/continues/);
    });
  });

  describe('updateRound', () => {
    const makeThreeRoundMatch = (): { game: Game; match: Match } => {
      const game = makeGame();
      let match = makeMatch();

      match = addRound(match, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:01:00.000Z');
      match = addRound(match, game, { p1: 4, p2: 5, p3: 6 }, '2026-12-01T20:02:00.000Z');
      match = addRound(match, game, { p1: 7, p2: 8, p3: 9 }, '2026-12-01T20:03:00.000Z');

      return { game, match };
    };

    it('remplace uniquement la manche ciblée et conserve les autres références', () => {
      const { game, match } = makeThreeRoundMatch();
      const snapshot = structuredClone(match);
      const input = { p1: 10, p2: 11, p3: 12 };

      const next = updateRound(
        match,
        game,
        2,
        input,
        '2026-12-01T20:10:00.000Z',
      );

      expect(next).not.toBe(match);
      expect(next.rounds).not.toBe(match.rounds);
      expect(next.rounds[0]).toBe(match.rounds[0]);
      expect(next.rounds[1]).not.toBe(match.rounds[1]);
      expect(next.rounds[2]).toBe(match.rounds[2]);
      expect(next.rounds[1]).toEqual({ position: 2, input });
      expect(next.rounds.map((round) => round.position)).toEqual([1, 2, 3]);
      expect(next.updated_at).toBe('2026-12-01T20:10:00.000Z');
      expect(match).toEqual(snapshot);
    });

    it('refuse une position inexistante ou non entière', () => {
      const { game, match } = makeThreeRoundMatch();

      for (const position of [0, 4, 1.5]) {
        expect(() =>
          updateRound(
            match,
            game,
            position,
            { p1: 1, p2: 2, p3: 3 },
            '2026-12-01T20:10:00.000Z',
          ),
        ).toThrow(/n'existe pas/);
      }
    });

    it('refuse une saisie invalide sans modifier le match', () => {
      const { game, match } = makeThreeRoundMatch();
      const snapshot = structuredClone(match);

      expect(() =>
        updateRound(
          match,
          game,
          2,
          { p1: 1, p2: 2 },
          '2026-12-01T20:10:00.000Z',
        ),
      ).toThrow(/invalide/);

      expect(match).toEqual(snapshot);
    });

    it('refuse une partie en pause ou terminée et un jeu incohérent', () => {
      const { game, match } = makeThreeRoundMatch();
      const paused = pauseMatch(match, '2026-12-01T20:09:00.000Z');
      const finished = finishMatch(match, '2026-12-01T20:10:00.000Z');

      expect(() =>
        updateRound(
          paused,
          game,
          1,
          { p1: 1, p2: 2, p3: 3 },
          '2026-12-01T20:11:00.000Z',
        ),
      ).toThrow(/en pause/);

      expect(() =>
        updateRound(
          finished,
          game,
          1,
          { p1: 1, p2: 2, p3: 3 },
          '2026-12-01T20:11:00.000Z',
        ),
      ).toThrow(/terminée/);

      expect(() =>
        updateRound(
          match,
          makeGame({ id: 'other-game' }),
          1,
          { p1: 1, p2: 2, p3: 3 },
          '2026-12-01T20:11:00.000Z',
        ),
      ).toThrow(/ne correspond pas/);
    });
  });

  describe('finishMatch', () => {
    it('passe la partie en terminé sans modifier les manches ni les participants', () => {
      const game = makeGame();
      const match = addRound(
        makeMatch(),
        game,
        { p1: 1, p2: 2, p3: 3 },
        '2026-12-01T20:01:00.000Z',
      );
      const snapshot = structuredClone(match);

      const finished = finishMatch(match, '2026-12-01T20:20:00.000Z');

      expect(finished).not.toBe(match);
      expect(finished.status).toBe('finished');
      expect(finished.updated_at).toBe('2026-12-01T20:20:00.000Z');
      expect(finished.rounds).toBe(match.rounds);
      expect(finished.participants).toBe(match.participants);
      expect(match).toEqual(snapshot);
    });

    it('est idempotent sur une partie déjà terminée', () => {
      const match = makeMatch();
      const finished = finishMatch(match, '2026-12-01T20:20:00.000Z');

      expect(finishMatch(finished, '2026-12-01T20:30:00.000Z')).toBe(finished);
    });

    it('refuse une partie abandonnée', () => {
      const match = makeMatch();
      const abandoned: Match = { ...match, status: 'abandoned' };

      expect(() =>
        finishMatch(abandoned, '2026-12-01T20:20:00.000Z'),
      ).toThrow(/abandonnée/);
    });
  });

  describe('eliminateParticipant', () => {
    it('élimine un joueur avec un ordre croissant sans muter le match', () => {
      const match = makeMatch();
      const snapshot = structuredClone(match);

      const next = eliminateParticipant(
        match,
        'p3',
        '2026-12-01T20:10:00.000Z',
      );

      expect(next).not.toBe(match);
      expect(next.participants).not.toBe(match.participants);
      expect(next.participants[0]).toBe(match.participants[0]);
      expect(next.participants[1]).toBe(match.participants[1]);
      expect(next.participants[2]).toEqual({
        player_id: 'p3',
        seat: 3,
        active: false,
        elimination_order: 1,
      });
      expect(next.updated_at).toBe('2026-12-01T20:10:00.000Z');
      expect(match).toEqual(snapshot);
    });

    it('attribue les ordres d’élimination successifs', () => {
      const first = eliminateParticipant(
        makeMatch(),
        'p3',
        '2026-12-01T20:10:00.000Z',
      );
      const second = eliminateParticipant(
        first,
        'p2',
        '2026-12-01T20:11:00.000Z',
      );

      expect(second.participants.map((participant) => participant.elimination_order)).toEqual([
        null,
        2,
        1,
      ]);
    });

    it('est idempotent si le joueur est déjà éliminé', () => {
      const first = eliminateParticipant(
        makeMatch(),
        'p3',
        '2026-12-01T20:10:00.000Z',
      );

      expect(
        eliminateParticipant(first, 'p3', '2026-12-01T20:11:00.000Z'),
      ).toBe(first);
    });

    it('refuse un joueur inconnu et le dernier joueur actif', () => {
      const match = makeMatch();

      expect(() =>
        eliminateParticipant(match, 'unknown', '2026-12-01T20:10:00.000Z'),
      ).toThrow(/ne participe pas/);

      const oneActive = eliminateParticipant(
        eliminateParticipant(
          match,
          'p3',
          '2026-12-01T20:10:00.000Z',
        ),
        'p2',
        '2026-12-01T20:11:00.000Z',
      );

      expect(() =>
        eliminateParticipant(oneActive, 'p1', '2026-12-01T20:12:00.000Z'),
      ).toThrow(/dernier joueur actif/);
    });

    it('refuse une partie en pause, terminée ou abandonnée', () => {
      const match = makeMatch();
      const paused = pauseMatch(match, '2026-12-01T20:09:00.000Z');
      const finished = finishMatch(match, '2026-12-01T20:10:00.000Z');
      const abandoned: Match = { ...match, status: 'abandoned' };

      expect(() =>
        eliminateParticipant(paused, 'p3', '2026-12-01T20:11:00.000Z'),
      ).toThrow(/en pause/);

      expect(() =>
        eliminateParticipant(finished, 'p3', '2026-12-01T20:11:00.000Z'),
      ).toThrow(/terminée/);

      expect(() =>
        eliminateParticipant(abandoned, 'p3', '2026-12-01T20:11:00.000Z'),
      ).toThrow(/abandonnée/);
    });
  });

  describe('findResumableDuplicate', () => {
    it('détecte le même jeu avec le même ensemble de joueurs, quel que soit l’ordre', () => {
      const game = makeGame();
      const match = makeMatch(game);
      const paused = pauseMatch(match, '2026-12-01T20:05:00.000Z');

      expect(
        findResumableDuplicate([match], game.id, ['p3', 'p1', 'p2']),
      ).toBe(match);
      expect(
        findResumableDuplicate([paused], game.id, ['p3', 'p1', 'p2']),
      ).toBe(paused);
    });

    it('ignore un autre jeu, un autre ensemble de joueurs ou une partie non reprenable', () => {
      const game = makeGame();
      const match = makeMatch(game);
      const finished = finishMatch(match, '2026-12-01T20:10:00.000Z');
      const abandoned = abandonMatch(match, '2026-12-01T20:11:00.000Z');

      expect(
        findResumableDuplicate([match], 'other-game', ['p1', 'p2', 'p3']),
      ).toBeNull();
      expect(
        findResumableDuplicate([match], game.id, ['p1', 'p2']),
      ).toBeNull();
      expect(
        findResumableDuplicate([finished], game.id, ['p1', 'p2', 'p3']),
      ).toBeNull();
      expect(
        findResumableDuplicate([abandoned], game.id, ['p1', 'p2', 'p3']),
      ).toBeNull();
    });

    it('retient la première partie correspondante de la liste reçue', () => {
      const game = makeGame();
      const older: Match = {
        ...makeMatch(game),
        id: 'older',
        updated_at: '2026-12-01T20:00:00.000Z',
      };
      const recent: Match = {
        ...makeMatch(game),
        id: 'recent',
        updated_at: '2026-12-01T21:00:00.000Z',
      };

      expect(
        findResumableDuplicate(
          [recent, older],
          game.id,
          ['p1', 'p2', 'p3'],
        )?.id,
      ).toBe('recent');
    });
  });

  describe('transitions pause, reprise et abandon', () => {
    const transitionAt = '2026-12-01T20:15:00.000Z';

    it('met en pause sans modifier les manches ni les participants', () => {
      const game = makeGame();
      const match = addRound(
        makeMatch(),
        game,
        { p1: 1, p2: 2, p3: 3 },
        '2026-12-01T20:01:00.000Z',
      );
      const snapshot = structuredClone(match);

      const paused = pauseMatch(match, transitionAt);

      expect(paused).not.toBe(match);
      expect(paused.status).toBe('paused');
      expect(paused.updated_at).toBe(transitionAt);
      expect(paused.rounds).toBe(match.rounds);
      expect(paused.participants).toBe(match.participants);
      expect(match).toEqual(snapshot);
    });

    it('est idempotent sur une partie déjà dans le statut cible', () => {
      const match = makeMatch();
      const paused = pauseMatch(match, transitionAt);
      const abandoned = abandonMatch(match, transitionAt);

      expect(pauseMatch(paused, '2026-12-01T20:16:00.000Z')).toBe(paused);
      expect(resumeMatch(match, '2026-12-01T20:16:00.000Z')).toBe(match);
      expect(
        abandonMatch(abandoned, '2026-12-01T20:16:00.000Z'),
      ).toBe(abandoned);
    });

    it('reprend une partie en pause en la rendant de nouveau active', () => {
      const match = makeMatch();
      const paused = pauseMatch(match, transitionAt);

      const resumed = resumeMatch(paused, '2026-12-01T20:16:00.000Z');

      expect(resumed).not.toBe(paused);
      expect(resumed.status).toBe('in_progress');
      expect(resumed.updated_at).toBe('2026-12-01T20:16:00.000Z');
      expect(resumed.rounds).toBe(paused.rounds);
      expect(resumed.participants).toBe(paused.participants);
    });

    it('abandonne une partie en cours ou en pause en conservant son historique', () => {
      const match = makeMatch();
      const paused = pauseMatch(match, transitionAt);

      const abandoned = abandonMatch(paused, '2026-12-01T20:16:00.000Z');

      expect(abandoned).not.toBe(paused);
      expect(abandoned.status).toBe('abandoned');
      expect(abandoned.updated_at).toBe('2026-12-01T20:16:00.000Z');
      expect(abandoned.rounds).toBe(paused.rounds);
      expect(abandoned.participants).toBe(paused.participants);
    });

    it('refuse la pause, la reprise et l’abandon après la fin', () => {
      const finished = finishMatch(makeMatch(), transitionAt);

      expect(() =>
        pauseMatch(finished, '2026-12-01T20:16:00.000Z'),
      ).toThrow(/terminée/);
      expect(() =>
        resumeMatch(finished, '2026-12-01T20:16:00.000Z'),
      ).toThrow(/terminée/);
      expect(() =>
        abandonMatch(finished, '2026-12-01T20:16:00.000Z'),
      ).toThrow(/terminée/);
    });

    it('refuse la pause et la reprise après un abandon', () => {
      const abandoned = abandonMatch(makeMatch(), transitionAt);

      expect(() =>
        pauseMatch(abandoned, '2026-12-01T20:16:00.000Z'),
      ).toThrow(/abandonnée/);
      expect(() =>
        resumeMatch(abandoned, '2026-12-01T20:16:00.000Z'),
      ).toThrow(/abandonnée/);
    });

    it('permet de terminer une partie en pause sans la reprendre', () => {
      const paused = pauseMatch(makeMatch(), transitionAt);

      const finished = finishMatch(paused, '2026-12-01T20:16:00.000Z');

      expect(finished.status).toBe('finished');
      expect(finished.rounds).toBe(paused.rounds);
    });
  });

  describe('scénarios complets', () => {
    it('Président : créer, jouer 3 manches, corriger la 2e, terminer et classer', () => {
      const game = makeGame({
        id: 'president-test',
        scoring_kind: 'hierarchy',
        end_condition: 'rounds',
        rules: { round_limit: { type: 'chosen', min: 1, max: 5 } },
      });

      let match = createMatch({
        id: 'president-match',
        game,
        playerIds,
        startedAt,
        plannedRounds: 3,
      });

      match = addRound(match, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:01:00.000Z');
      match = addRound(match, game, { p1: 2, p2: 1, p3: 3 }, '2026-12-01T20:02:00.000Z');
      match = updateRound(
        match,
        game,
        2,
        { p1: 3, p2: 1, p3: 2 },
        '2026-12-01T20:03:00.000Z',
      );
      match = addRound(match, game, { p1: 1, p2: 3, p3: 2 }, '2026-12-01T20:04:00.000Z');

      expect(match.rounds.map((round) => round.position)).toEqual([1, 2, 3]);
      expect(isMatchOver(game, match)).toBe(true);

      match = finishMatch(match, '2026-12-01T20:30:00.000Z');

      expect(match.status).toBe('finished');
      expect(computeMatchRanking(game, match)).toEqual([
        { player_id: 'p1', score: 4, rank: 1, tied: false, is_winner: true },
        { player_id: 'p2', score: 3, rank: 2, tied: false, is_winner: false },
        { player_id: 'p3', score: 2, rank: 3, tied: false, is_winner: false },
      ]);
    });

    it('Bataille corse : éliminations successives, fin et classement par élimination', () => {
      const game = makeGame({
        id: 'bataille-test',
        scoring_kind: 'winner',
        end_condition: 'last_active_player',
        ranking_mode: 'elimination',
      });

      let match = createMatch({
        id: 'bataille-match',
        game,
        playerIds,
        startedAt,
      });

      match = addRound(match, game, { winner_id: 'p2' }, '2026-12-01T20:01:00.000Z');
      match = eliminateParticipant(match, 'p3', '2026-12-01T20:02:00.000Z');

      expect(isMatchOver(game, match)).toBe(false);

      match = eliminateParticipant(match, 'p2', '2026-12-01T20:03:00.000Z');

      expect(isMatchOver(game, match)).toBe(true);

      match = finishMatch(match, '2026-12-01T20:30:00.000Z');

      const ranking = computeMatchRanking(game, match);
      expect(ranking.map((standing) => standing.player_id)).toEqual([
        'p1',
        'p2',
        'p3',
      ]);
      expect(ranking.map((standing) => standing.rank)).toEqual([1, 2, 3]);
      expect(ranking[0].is_winner).toBe(true);
    });

    it('fin manuelle : la partie ne se termine pas seule mais peut être clôturée', () => {
      const game = makeGame({ end_condition: 'manual' });

      let match = createMatch({
        id: 'manual-match',
        game,
        playerIds,
        startedAt,
        plannedRounds: null,
      });

      match = addRound(match, game, { p1: 1, p2: 2, p3: 3 }, '2026-12-01T20:01:00.000Z');
      match = addRound(match, game, { p1: 3, p2: 2, p3: 1 }, '2026-12-01T20:02:00.000Z');

      expect(isMatchOver(game, match)).toBe(false);

      match = finishMatch(match, '2026-12-01T20:30:00.000Z');

      expect(isMatchOver(game, match)).toBe(true);
      expect(match.status).toBe('finished');
    });

    it('cible : la partie se termine quand la cible est atteinte', () => {
      const game = makeGame({
        end_condition: 'target_score',
        target_score: 11,
      });

      let match = createMatch({
        id: 'target-match',
        game,
        playerIds,
        startedAt,
      });

      match = addRound(match, game, { p1: 3, p2: 11, p3: 2 }, '2026-12-01T20:01:00.000Z');

      expect(isMatchOver(game, match)).toBe(true);
    });
  });
});
