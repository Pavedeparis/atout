import { describe, expect, it } from 'vitest';
import type {
  ComputedState,
  EndCondition,
  Entry,
  Field,
  FieldValue,
  Game,
  GameEvent,
  ID,
  Match,
  MatchStatus,
  NumOrParam,
  Player,
  Ranking,
  Round,
  ScoreRule,
} from '../entities';
import { computeMatchState, isEndConditionReached } from './scoringRules';

// ─── Fixtures ────────────────────────────────────────────────────────

const PLAYER_IDS: ID[] = ['p1', 'p2', 'p3'];
const STATUSES: MatchStatus[] = ['playing', 'paused', 'finished', 'abandoned'];

const numberField = (id: ID): Field => ({ id, label: id, kind: 'number', scope: 'player' });
const rankField = (id: ID): Field => ({ id, label: id, kind: 'rank', allowTies: true });
const exclusiveField = (id: ID): Field => ({ id, label: id, kind: 'exclusive' });

const addField = (track: ID, field: ID, multiplier?: number): ScoreRule => ({
  track,
  op: 'add',
  from: multiplier === undefined ? { kind: 'field', field } : { kind: 'field', field, multiplier },
});

/** Jeu minimal : un compteur « points » alimenté par un champ numérique « pts » par joueur. */
function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 'g1',
    name: 'Jeu de test',
    participants: { mode: 'individual', min: 2, max: 6 },
    params: [],
    roundPlan: { mode: 'rounds' },
    tracks: [{ id: 'points', label: 'Points', initial: 0 }],
    fields: [numberField('pts')],
    scoring: { kind: 'rules', rules: [addField('points', 'pts')] },
    end: [],
    finalFields: [],
    ranking: { kind: 'track', track: 'points', order: 'desc' },
    ...overrides,
  };
}

function makeMatch(overrides: Partial<Match> = {}): Match {
  const players: Player[] = PLAYER_IDS.map((id, i) => ({ id, name: `Joueur ${i + 1}` }));
  return {
    id: 'm1',
    schemaVersion: 1,
    gameId: 'g1',
    gameSnapshot: makeGame(),
    params: {},
    players,
    rounds: [],
    events: [],
    finalEntries: [],
    status: 'playing',
    startedAt: '2026-12-16T10:00:00.000Z',
    ...overrides,
  };
}

/** Une entrée par joueur pour un champ donné. */
const perPlayer = (fieldId: ID, values: Record<ID, FieldValue>): Entry[] =>
  Object.entries(values).map(([targetId, value]) => ({ fieldId, targetId, value }));

const roundOf = (n: number, ...groups: Entry[][]): Round => ({ n, entries: groups.flat() });

const ptsRound = (n: number, values: Record<ID, number>): Round =>
  roundOf(n, perPlayer('pts', values));

/** `count` manches identiques où chaque joueur marque les points donnés. */
const scoredRounds = (count: number, values: Record<ID, number>): Round[] =>
  Array.from({ length: count }, (_, i) => ptsRound(i + 1, values));

const eliminated = (playerId: ID, i: number): GameEvent => ({
  id: `e${i}`,
  at: `2026-12-16T10:0${i}:00.000Z`,
  kind: 'eliminated',
  playerId,
});

const returned = (playerId: ID, i: number): GameEvent => ({
  id: `e${i}`,
  at: `2026-12-16T10:0${i}:00.000Z`,
  kind: 'returned',
  playerId,
});

const total = (state: ComputedState, player: ID, track: ID) => state.totals[player]?.[track];
const hist = (state: ComputedState, player: ID, track: ID) => state.history[player]?.[track];

const positionsOf = (state: ComputedState): Record<ID, number> =>
  Object.fromEntries(state.ranking.map((r) => [r.targetId, r.position]));

/** Chaque joueur apparaît une fois, positions croissantes, la première position vaut 1. */
function expectWellFormedRanking(state: ComputedState, playerIds: ID[] = PLAYER_IDS): void {
  expect(state.ranking.map((r) => r.targetId).sort()).toStrictEqual([...playerIds].sort());
  const positions = state.ranking.map((r) => r.position);
  expect(positions[0]).toBe(1);
  expect(positions).toStrictEqual([...positions].sort((a, b) => a - b));
}

/** Gèle récursivement : toute mutation lève un TypeError (modules ES = mode strict). */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value as object).forEach((child) => deepFreeze(child));
  }
  return value;
}

// ═════════════════════════════════════════════════════════════════════
// computeMatchState
// ═════════════════════════════════════════════════════════════════════

describe('computeMatchState', () => {
  describe('structure du résultat', () => {
    it('expose exactement les champs de ComputedState', () => {
      const state = computeMatchState({ ...makeMatch(), gameSnapshot: makeGame() });
      expect(Object.keys(state).sort()).toStrictEqual([
        'eliminated',
        'history',
        'ranking',
        'totals',
      ]);
    });

    it('contient chaque joueur dans totals et history, avec un compteur par track', () => {
      const game = makeGame({
        tracks: [
          { id: 'points', label: 'Points', initial: 0 },
          { id: 'lives', label: 'Vies', initial: 3 },
        ],
      });
      const state = computeMatchState({ ...makeMatch({ rounds: scoredRounds(1, { p1: 1, p2: 1, p3: 1 }) }), gameSnapshot: game });

      expect(Object.keys(state.totals).sort()).toStrictEqual(PLAYER_IDS);
      expect(Object.keys(state.history).sort()).toStrictEqual(PLAYER_IDS);
      for (const id of PLAYER_IDS) {
        expect(Object.keys(state.totals[id] ?? {}).sort()).toStrictEqual(['lives', 'points']);
        expect(Object.keys(state.history[id] ?? {}).sort()).toStrictEqual(['lives', 'points']);
      }
    });
  });

  describe('aucune manche', () => {
    const game = makeGame({
      tracks: [
        { id: 'points', label: 'Points', initial: 0 },
        { id: 'lives', label: 'Vies', initial: 20 },
      ],
      end: [{ kind: 'roundCount', n: 3 }],
    });
    const state = computeMatchState({ ...makeMatch(), gameSnapshot: game });

    it('totals = valeurs initiales des compteurs', () => {
      for (const id of PLAYER_IDS) {
        expect(total(state, id, 'points')).toBe(0);
        expect(total(state, id, 'lives')).toBe(20);
      }
    });

    it('history = tableaux vides', () => {
      for (const id of PLAYER_IDS) {
        expect(hist(state, id, 'points')).toStrictEqual([]);
        expect(hist(state, id, 'lives')).toStrictEqual([]);
      }
    });

    it('aucun éliminé', () => {
      expect(state.eliminated).toStrictEqual([]);
    });

    it('classement : égalité totale, tous en position 1', () => {
      expectWellFormedRanking(state);
      expect(positionsOf(state)).toStrictEqual({ p1: 1, p2: 1, p3: 1 });
    });
  });

  describe('valeur initiale des compteurs', () => {
    it('utilise la valeur initiale fixe', () => {
      const game = makeGame({ tracks: [{ id: 'points', label: 'Points', initial: 100 }] });
      const state = computeMatchState({ ...makeMatch(), gameSnapshot: game });
      expect(total(state, 'p1', 'points')).toBe(100);
    });

    it('résout une valeur initiale donnée par un paramètre via match.params', () => {
      const game = makeGame({
        params: [{ kind: 'number', id: 'start', label: 'Départ', default: 501 }],
        tracks: [{ id: 'points', label: 'Points', initial: { param: 'start' } }],
      });
      const state = computeMatchState({ ...makeMatch({ params: { start: 301 } }), gameSnapshot: game });
      expect(total(state, 'p1', 'points')).toBe(301);
    });

    it('ajoute les points à la valeur initiale', () => {
      const game = makeGame({ tracks: [{ id: 'points', label: 'Points', initial: 100 }] });
      const state = computeMatchState({ ...makeMatch({ rounds: [ptsRound(1, { p1: 5, p2: 0, p3: -5 })] }), gameSnapshot: game });
      expect(total(state, 'p1', 'points')).toBe(105);
      expect(total(state, 'p3', 'points')).toBe(95);
      expect(hist(state, 'p1', 'points')).toStrictEqual([105]);
    });
  });

  describe('scoring « field »', () => {
    it('additionne les saisies manche après manche (totals + history cumulée)', () => {
      const match = makeMatch({
        rounds: [ptsRound(1, { p1: 10, p2: 5, p3: 0 }), ptsRound(2, { p1: 5, p2: 20, p3: 3 })],
      });
      const state = computeMatchState({ ...match, gameSnapshot: makeGame() });

      expect(total(state, 'p1', 'points')).toBe(15);
      expect(total(state, 'p2', 'points')).toBe(25);
      expect(total(state, 'p3', 'points')).toBe(3);
      expect(hist(state, 'p1', 'points')).toStrictEqual([10, 15]);
      expect(hist(state, 'p2', 'points')).toStrictEqual([5, 25]);
      expect(hist(state, 'p3', 'points')).toStrictEqual([0, 3]);
    });

    it('la longueur de history égale le nombre de manches', () => {
      const state = computeMatchState({ ...makeMatch({ rounds: scoredRounds(5, { p1: 1, p2: 1, p3: 1 }) }), gameSnapshot: makeGame() });
      for (const id of PLAYER_IDS) expect(hist(state, id, 'points')).toHaveLength(5);
    });

    it('accepte des saisies négatives et décimales', () => {
      const match = makeMatch({
        rounds: [ptsRound(1, { p1: -5, p2: 0, p3: 0 }), ptsRound(2, { p1: 2.5, p2: 0, p3: 0 })],
      });
      const state = computeMatchState({ ...match, gameSnapshot: makeGame() });
      expect(total(state, 'p1', 'points')).toBe(-2.5);
      expect(hist(state, 'p1', 'points')).toStrictEqual([-5, -2.5]);
    });

    it('applique le multiplicateur (positif, puis négatif pour retirer des vies)', () => {
      const game = makeGame({
        tracks: [
          { id: 'points', label: 'Points', initial: 0 },
          { id: 'lives', label: 'Vies', initial: 20 },
        ],
        fields: [numberField('pts'), numberField('lost')],
        scoring: {
          kind: 'rules',
          rules: [addField('points', 'pts', 2), addField('lives', 'lost', -1)],
        },
      });
      const match = makeMatch({
        rounds: [
          roundOf(1, perPlayer('pts', { p1: 10, p2: 0, p3: 0 }), perPlayer('lost', { p1: 3, p2: 0, p3: 0 })),
          roundOf(2, perPlayer('pts', { p1: 1, p2: 0, p3: 0 }), perPlayer('lost', { p1: 2, p2: 0, p3: 0 })),
        ],
      });
      const state = computeMatchState({ ...match, gameSnapshot: game });

      expect(total(state, 'p1', 'points')).toBe(22);
      expect(hist(state, 'p1', 'points')).toStrictEqual([20, 22]);
      expect(total(state, 'p1', 'lives')).toBe(15);
      expect(hist(state, 'p1', 'lives')).toStrictEqual([17, 15]);
      expect(total(state, 'p2', 'lives')).toBe(20);
    });

    it('cumule plusieurs règles sur le même compteur', () => {
      const game = makeGame({
        fields: [numberField('pts'), numberField('bon')],
        scoring: { kind: 'rules', rules: [addField('points', 'pts'), addField('points', 'bon')] },
      });
      const match = makeMatch({
        rounds: [roundOf(1, perPlayer('pts', { p1: 10, p2: 4, p3: 0 }), perPlayer('bon', { p1: 3, p2: 0, p3: 1 }))],
      });
      const state = computeMatchState({ ...match, gameSnapshot: game });
      expect(total(state, 'p1', 'points')).toBe(13);
      expect(total(state, 'p2', 'points')).toBe(4);
      expect(total(state, 'p3', 'points')).toBe(1);
    });

    it("une entrée absente (champ optionnel non rempli) compte pour 0", () => {
      const game = makeGame({ fields: [{ ...numberField('pts'), optional: true }] });
      const match = makeMatch({ rounds: [roundOf(1, perPlayer('pts', { p1: 4, p2: 6 }))] });
      const state = computeMatchState({ ...match, gameSnapshot: game });
      expect(total(state, 'p3', 'points')).toBe(0);
      expect(hist(state, 'p3', 'points')).toStrictEqual([0]);
      expect(total(state, 'p1', 'points')).toBe(4);
    });
  });

  describe('scoring « set »', () => {
    it('remplace la valeur du compteur à chaque manche', () => {
      const game = makeGame({
        tracks: [{ id: 'last', label: 'Dernier score', initial: 0 }],
        scoring: { kind: 'rules', rules: [{ track: 'last', op: 'set', from: { kind: 'field', field: 'pts' } }] },
        ranking: { kind: 'track', track: 'last', order: 'desc' },
      });
      const match = makeMatch({
        rounds: [ptsRound(1, { p1: 4, p2: 7, p3: 1 }), ptsRound(2, { p1: 9, p2: 2, p3: 1 })],
      });
      const state = computeMatchState({ ...match, gameSnapshot: game });

      expect(total(state, 'p1', 'last')).toBe(9);
      expect(hist(state, 'p1', 'last')).toStrictEqual([4, 9]);
      expect(total(state, 'p2', 'last')).toBe(2);
      expect(hist(state, 'p2', 'last')).toStrictEqual([7, 2]);
    });
  });

  describe('scoring « none »', () => {
    it('conserve les saisies mais ne fait pas bouger les compteurs', () => {
      const game = makeGame({
        tracks: [{ id: 'points', label: 'Points', initial: 5 }],
        scoring: { kind: 'none' },
      });
      const match = makeMatch({ rounds: scoredRounds(2, { p1: 10, p2: 10, p3: 10 }) });
      const state = computeMatchState({ ...match, gameSnapshot: game });

      expect(total(state, 'p1', 'points')).toBe(5);
      expect(hist(state, 'p1', 'points')).toStrictEqual([5, 5]);
    });
  });

  describe('scoring « rankTable »', () => {
    const rankGame = (points: NumOrParam[]): Game =>
      makeGame({
        fields: [rankField('place')],
        scoring: { kind: 'rules', rules: [{ track: 'points', op: 'add', from: { kind: 'rankTable', field: 'place', points } }] },
      });

    it('attribue les points de la table selon le rang obtenu (rang 1 = première case)', () => {
      const match = makeMatch({
        rounds: [
          roundOf(1, perPlayer('place', { p1: 2, p2: 1, p3: 3 })),
          roundOf(2, perPlayer('place', { p1: 1, p2: 2, p3: 3 })),
        ],
      });
      const state = computeMatchState({ ...match, gameSnapshot: rankGame([3, 2, 1]) });

      expect(hist(state, 'p1', 'points')).toStrictEqual([2, 5]);
      expect(hist(state, 'p2', 'points')).toStrictEqual([3, 5]);
      expect(hist(state, 'p3', 'points')).toStrictEqual([1, 2]);
    });

    it('résout les points de la table donnés par un paramètre', () => {
      const match = makeMatch({
        params: { win: 5 },
        rounds: [roundOf(1, perPlayer('place', { p1: 1, p2: 2, p3: 3 }))],
      });
      const state = computeMatchState({ ...match, gameSnapshot: rankGame([{ param: 'win' }, 1, 0]) });

      expect(total(state, 'p1', 'points')).toBe(5);
      expect(total(state, 'p2', 'points')).toBe(1);
      expect(total(state, 'p3', 'points')).toBe(0);
    });

    it('égalité de rang : les joueurs ex æquo reçoivent les mêmes points', () => {
      const match = makeMatch({ rounds: [roundOf(1, perPlayer('place', { p1: 1, p2: 1, p3: 3 }))] });
      const state = computeMatchState({ ...match, gameSnapshot: rankGame([3, 2, 1]) });

      expect(total(state, 'p1', 'points')).toBe(3);
      expect(total(state, 'p2', 'points')).toBe(3);
      expect(total(state, 'p3', 'points')).toBe(1);
    });

    it('rang au-delà de la table : 0 point', () => {
      const match = makeMatch({ rounds: [roundOf(1, perPlayer('place', { p1: 1, p2: 2, p3: 3 }))] });
      const state = computeMatchState({ ...match, gameSnapshot: rankGame([3, 2]) });

      expect(total(state, 'p3', 'points')).toBe(0);
    });
  });

  describe('scoring « exclusiveBonus »', () => {
    const bonusGame = (points: NumOrParam): Game =>
      makeGame({
        fields: [exclusiveField('winner')],
        scoring: { kind: 'rules', rules: [{ track: 'points', op: 'add', from: { kind: 'exclusiveBonus', field: 'winner', points } }] },
      });
    const winnerRound = (n: number, winner: string | null): Round =>
      roundOf(n, [{ fieldId: 'winner', value: winner }]);

    it('donne le bonus uniquement au joueur désigné, rien si personne (null)', () => {
      const match = makeMatch({
        rounds: [winnerRound(1, 'p2'), winnerRound(2, 'p2'), winnerRound(3, null), winnerRound(4, 'p1')],
      });
      const state = computeMatchState({ ...match, gameSnapshot: bonusGame(10) });

      expect(hist(state, 'p2', 'points')).toStrictEqual([10, 20, 20, 20]);
      expect(hist(state, 'p1', 'points')).toStrictEqual([0, 0, 0, 10]);
      expect(total(state, 'p3', 'points')).toBe(0);
    });

    it('résout le bonus donné par un paramètre', () => {
      const match = makeMatch({ params: { bonus: 7 }, rounds: [winnerRound(1, 'p3')] });
      const state = computeMatchState({ ...match, gameSnapshot: bonusGame({ param: 'bonus' }) });

      expect(total(state, 'p3', 'points')).toBe(7);
      expect(total(state, 'p1', 'points')).toBe(0);
    });

    it('se combine avec une règle « field » sur le même compteur', () => {
      const game = makeGame({
        fields: [numberField('pts'), exclusiveField('winner')],
        scoring: {
          kind: 'rules',
          rules: [addField('points', 'pts'), { track: 'points', op: 'add', from: { kind: 'exclusiveBonus', field: 'winner', points: 5 } }],
        },
      });
      const match = makeMatch({
        rounds: [roundOf(1, perPlayer('pts', { p1: 10, p2: 8, p3: 0 }), [{ fieldId: 'winner', value: 'p2' }])],
      });
      const state = computeMatchState({ ...match, gameSnapshot: game });

      expect(total(state, 'p1', 'points')).toBe(10);
      expect(total(state, 'p2', 'points')).toBe(13);
    });
  });

  describe('classement (ranking)', () => {
    describe("kind « track »", () => {
      const match = makeMatch({
        rounds: [ptsRound(1, { p1: 10, p2: 5, p3: 0 }), ptsRound(2, { p1: 5, p2: 20, p3: 3 })],
      }); // totaux : p1 15, p2 25, p3 3

      it("order 'desc' : le plus grand total est premier", () => {
        const state = computeMatchState({ ...match, gameSnapshot: makeGame() });
        expectWellFormedRanking(state);
        expect(positionsOf(state)).toStrictEqual({ p2: 1, p1: 2, p3: 3 });
      });

      it("order 'asc' : le plus petit total est premier", () => {
        const game = makeGame({ ranking: { kind: 'track', track: 'points', order: 'asc' } });
        const state = computeMatchState({ ...match, gameSnapshot: game });
        expectWellFormedRanking(state);
        expect(positionsOf(state)).toStrictEqual({ p3: 1, p1: 2, p2: 3 });
      });

      it("liste les joueurs dans l'ordre des positions", () => {
        const state = computeMatchState({ ...match, gameSnapshot: makeGame() });
        expect(state.ranking.map((r) => r.targetId)).toStrictEqual(['p2', 'p1', 'p3']);
      });

      it('égalité en tête : mêmes positions pour les ex æquo, le suivant est derrière', () => {
        const state = computeMatchState({ ...makeMatch({ rounds: [ptsRound(1, { p1: 10, p2: 10, p3: 5 })] }), gameSnapshot: makeGame() });
        const pos = positionsOf(state);
        expectWellFormedRanking(state);
        expect(pos.p1).toBe(1);
        expect(pos.p2).toBe(1);
        expect(pos.p3).toBeGreaterThan(1);
      });

      it('égalité en queue : le premier est seul, les ex æquo partagent la même position', () => {
        const state = computeMatchState({ ...makeMatch({ rounds: [ptsRound(1, { p1: 10, p2: 5, p3: 5 })] }), gameSnapshot: makeGame() });
        const pos = positionsOf(state);
        expect(pos.p1).toBe(1);
        expect(pos.p2).toBe(pos.p3);
        expect(pos.p2).toBeGreaterThan(1);
      });

      it('égalité totale : tout le monde en position 1', () => {
        const state = computeMatchState({ ...makeMatch({ rounds: [ptsRound(1, { p1: 7, p2: 7, p3: 7 })] }), gameSnapshot: makeGame() });
        expect(positionsOf(state)).toStrictEqual({ p1: 1, p2: 1, p3: 1 });
      });
    });

    describe('tieBreak', () => {
      const twoTrackGame = (ranking: Ranking): Game =>
        makeGame({
          tracks: [
            { id: 'points', label: 'Points', initial: 0 },
            { id: 'bonus', label: 'Bonus', initial: 0 },
          ],
          fields: [numberField('pts'), numberField('bon')],
          scoring: { kind: 'rules', rules: [addField('points', 'pts'), addField('bonus', 'bon')] },
          ranking,
        });
      const tiedOnPoints = (bonus: Record<ID, number>) =>
        makeMatch({
          rounds: [roundOf(1, perPlayer('pts', { p1: 10, p2: 10, p3: 3 }), perPlayer('bon', bonus))],
        });

      it('départage les ex æquo avec le second critère (desc)', () => {
        const game = twoTrackGame({
          kind: 'track', track: 'points', order: 'desc',
          tieBreak: { kind: 'track', track: 'bonus', order: 'desc' },
        });
        const state = computeMatchState({ ...tiedOnPoints({ p1: 2, p2: 5, p3: 0 }), gameSnapshot: game });
        expect(positionsOf(state)).toStrictEqual({ p2: 1, p1: 2, p3: 3 });
      });

      it("utilise l'ordre propre au tieBreak, pas celui du critère principal", () => {
        const game = twoTrackGame({
          kind: 'track', track: 'points', order: 'desc',
          tieBreak: { kind: 'track', track: 'bonus', order: 'asc' },
        });
        const state = computeMatchState({ ...tiedOnPoints({ p1: 2, p2: 5, p3: 0 }), gameSnapshot: game });
        expect(positionsOf(state)).toStrictEqual({ p1: 1, p2: 2, p3: 3 });
      });

      it('laisse les joueurs ex æquo si le tieBreak ne les départage pas', () => {
        const game = twoTrackGame({
          kind: 'track', track: 'points', order: 'desc',
          tieBreak: { kind: 'track', track: 'bonus', order: 'desc' },
        });
        const pos = positionsOf(computeMatchState({ ...tiedOnPoints({ p1: 5, p2: 5, p3: 0 }), gameSnapshot: game }));
        expect(pos.p1).toBe(1);
        expect(pos.p2).toBe(1);
        expect(pos.p3).toBeGreaterThan(1);
      });

      it("n'applique pas le tieBreak quand le critère principal suffit", () => {
        const game = twoTrackGame({
          kind: 'track', track: 'points', order: 'desc',
          tieBreak: { kind: 'track', track: 'bonus', order: 'desc' },
        });
        const match = makeMatch({
          rounds: [roundOf(1, perPlayer('pts', { p1: 20, p2: 10, p3: 3 }), perPlayer('bon', { p1: 0, p2: 99, p3: 99 }))],
        });
        expect(positionsOf(computeMatchState({ ...match, gameSnapshot: game }))).toStrictEqual({ p1: 1, p2: 2, p3: 3 });
      });
    });

    describe("kind « countExclusive » (nombre de victoires de manche)", () => {
      const game = (tieBreak?: Ranking): Game =>
        makeGame({
          fields: [numberField('pts'), exclusiveField('winner')],
          ranking: tieBreak
            ? { kind: 'countExclusive', field: 'winner', tieBreak }
            : { kind: 'countExclusive', field: 'winner' },
        });
      const winnerRound = (n: number, winner: string | null, pts: Record<ID, number> = { p1: 0, p2: 0, p3: 0 }) =>
        roundOf(n, perPlayer('pts', pts), [{ fieldId: 'winner', value: winner }]);

      it('classe selon le nombre de manches gagnées', () => {
        const match = makeMatch({
          rounds: [winnerRound(1, 'p1'), winnerRound(2, 'p2'), winnerRound(3, 'p1'), winnerRound(4, null)],
        });
        const state = computeMatchState({ ...match, gameSnapshot: game() });
        expect(positionsOf(state)).toStrictEqual({ p1: 1, p2: 2, p3: 3 });
      });

      it('départage les ex æquo avec le tieBreak', () => {
        const match = makeMatch({
          rounds: [winnerRound(1, 'p1', { p1: 3, p2: 9, p3: 0 }), winnerRound(2, 'p2')],
        });
        const state = computeMatchState({ ...match, gameSnapshot: game({ kind: 'track', track: 'points', order: 'desc' }) });
        expect(positionsOf(state)).toStrictEqual({ p2: 1, p1: 2, p3: 3 });
      });

      it('sans tieBreak, les ex æquo partagent la position', () => {
        const match = makeMatch({ rounds: [winnerRound(1, 'p1'), winnerRound(2, 'p2')] });
        const pos = positionsOf(computeMatchState({ ...match, gameSnapshot: game() }));
        expect(pos.p1).toBe(1);
        expect(pos.p2).toBe(1);
        expect(pos.p3).toBeGreaterThan(1);
      });
    });

    describe("kind « countRank » (nombre de fois où un rang est obtenu)", () => {
      const rankedRounds = [
        roundOf(1, perPlayer('place', { p1: 2, p2: 1, p3: 3 })),
        roundOf(2, perPlayer('place', { p1: 2, p2: 1, p3: 3 })),
        roundOf(3, perPlayer('place', { p1: 3, p2: 2, p3: 1 })),
      ]; // rang 1 : p2 ×2, p3 ×1, p1 ×0 — rang 2 : p1 ×2, p2 ×1, p3 ×0
      const rankGame = (rank: number): Game =>
        makeGame({
          fields: [rankField('place')],
          scoring: { kind: 'none' },
          ranking: { kind: 'countRank', field: 'place', rank },
        });

      it('compte les premières places (rank = 1)', () => {
        const state = computeMatchState({ ...makeMatch({ rounds: rankedRounds }), gameSnapshot: rankGame(1) });
        expect(positionsOf(state)).toStrictEqual({ p2: 1, p3: 2, p1: 3 });
      });

      it('compte le rang demandé, pas toujours le premier (rank = 2)', () => {
        const state = computeMatchState({ ...makeMatch({ rounds: rankedRounds }), gameSnapshot: rankGame(2) });
        expect(positionsOf(state)).toStrictEqual({ p1: 1, p2: 2, p3: 3 });
      });
    });

    describe("kind « finalField »", () => {
      const game = (order: 'desc' | 'asc'): Game =>
        makeGame({
          finalFields: [numberField('finalScore')],
          ranking: { kind: 'finalField', field: 'finalScore', order },
        });
      const match = makeMatch({
        finalEntries: perPlayer('finalScore', { p1: 12, p2: 30, p3: 7 }),
      });

      it("order 'desc' : la plus grande saisie finale est première", () => {
        expect(positionsOf(computeMatchState({ ...match, gameSnapshot: game('desc') }))).toStrictEqual({ p2: 1, p1: 2, p3: 3 });
      });

      it("order 'asc' : la plus petite saisie finale est première", () => {
        expect(positionsOf(computeMatchState({ ...match, gameSnapshot: game('asc') }))).toStrictEqual({ p3: 1, p1: 2, p2: 3 });
      });
    });

    describe("kind « lastStanding »", () => {
      const lastStandingGame = (fallback?: Ranking): Game =>
        makeGame({
          end: [{ kind: 'lastStanding' }],
          ranking: fallback ? { kind: 'lastStanding', fallback } : { kind: 'lastStanding' },
        });

      it('le dernier joueur non éliminé est premier', () => {
        const match = makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2)] });
        const pos = positionsOf(computeMatchState({ ...match, gameSnapshot: lastStandingGame() }));
        expect(pos.p1).toBe(1);
        expect(pos.p2).toBeGreaterThan(1);
        expect(pos.p3).toBeGreaterThan(1);
      });

      it("les éliminés sont classés dans l'ordre inverse de leur élimination", () => {
        const match = makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2)] });
        const pos = positionsOf(computeMatchState({ ...match, gameSnapshot: lastStandingGame() }));
        expect(pos.p3).toBeLessThan(pos.p2 ?? 0);
      });

      it("utilise le fallback si plusieurs joueurs sont encore en lice", () => {
        const match = makeMatch({
          rounds: [ptsRound(1, { p1: 5, p2: 9, p3: 0 })],
          events: [eliminated('p3', 1)],
        });
        const state = computeMatchState({ ...match, gameSnapshot: lastStandingGame({ kind: 'track', track: 'points', order: 'desc' }) });
        const pos = positionsOf(state);
        expect(pos.p2).toBe(1);
        expect(pos.p1).toBe(2);
      });
    });
  });

  describe('éliminés (eliminated)', () => {
    it("liste les joueurs éliminés dans l'ordre des événements", () => {
      const match = makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2)] });
      expect(computeMatchState({ ...match, gameSnapshot: makeGame() }).eliminated).toStrictEqual(['p2', 'p3']);
    });

    it('retire un joueur revenu en jeu (« returned »)', () => {
      const match = makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2), returned('p2', 3)] });
      expect(computeMatchState({ ...match, gameSnapshot: makeGame() }).eliminated).toStrictEqual(['p3']);
    });

    it('ignore les événements « note » et gère une ré-élimination', () => {
      const note: GameEvent = { id: 'e9', at: '2026-12-16T10:09:00.000Z', kind: 'note', text: 'pause café' };
      const match = makeMatch({
        events: [eliminated('p2', 1), note, returned('p2', 3), eliminated('p3', 4), eliminated('p2', 5)],
      });
      expect(computeMatchState({ ...match, gameSnapshot: makeGame() }).eliminated).toStrictEqual(['p3', 'p2']);
    });

    it('aucun éliminé sans événement', () => {
      expect(computeMatchState({ ...makeMatch(), gameSnapshot: makeGame() }).eliminated).toStrictEqual([]);
    });
  });

  describe('indépendance vis-à-vis du statut de la partie', () => {
    it.each(STATUSES)("produit le même état quel que soit le statut (%s)", (status) => {
      const game = makeGame({ end: [{ kind: 'roundCount', n: 2 }] });
      const rounds = scoredRounds(2, { p1: 3, p2: 2, p3: 1 });
      const reference = computeMatchState({ ...makeMatch({ rounds, status: 'playing' }), gameSnapshot: game });

      expect(computeMatchState({ ...makeMatch({ rounds, status }), gameSnapshot: game })).toStrictEqual(reference);
    });
  });

  describe('erreurs', () => {
    it('lève une Error si une valeur initiale référence un paramètre absent de match.params', () => {
      const game = makeGame({ tracks: [{ id: 'points', label: 'Points', initial: { param: 'start' } }] });
      expect(() => computeMatchState({ ...makeMatch({ params: {} }), gameSnapshot: game })).toThrow(Error);
    });

    it('lève une Error si un bonus référence un paramètre absent de match.params', () => {
      const game = makeGame({
        fields: [exclusiveField('winner')],
        scoring: {
          kind: 'rules',
          rules: [{ track: 'points', op: 'add', from: { kind: 'exclusiveBonus', field: 'winner', points: { param: 'bonus' } } }],
        },
      });
      const match = makeMatch({ rounds: [roundOf(1, [{ fieldId: 'winner', value: 'p1' }])] });
      expect(() => computeMatchState({ ...match, gameSnapshot: game })).toThrow(Error);
    });
  });
});

// ═════════════════════════════════════════════════════════════════════
// isEndConditionReached
// ═════════════════════════════════════════════════════════════════════

describe('isEndConditionReached', () => {
  const unit = { p1: 1, p2: 1, p3: 1 };

  describe('aucune condition de fin', () => {
    it('retourne false quel que soit le nombre de manches (fin manuelle uniquement)', () => {
      expect(isEndConditionReached({ ...makeMatch(), gameSnapshot: makeGame({ end: [] }) })).toBe(false);
      expect(isEndConditionReached({ ...makeMatch({ rounds: scoredRounds(20, unit) }), gameSnapshot: makeGame({ end: [] }) })).toBe(false);
    });
  });

  describe('roundCount', () => {
    const game = makeGame({ end: [{ kind: 'roundCount', n: 3 }] });

    it.each<[number, boolean]>([
      [0, false],
      [1, false],
      [2, false],
      [3, true],
      [4, true],
    ])('%i manche(s) jouée(s) avec n = 3 → %s', (count, expected) => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: scoredRounds(count, unit) }), gameSnapshot: game })).toBe(expected);
    });

    it('résout n depuis match.params quand c\'est un paramètre', () => {
      const paramGame = makeGame({
        params: [{ kind: 'number', id: 'rounds', label: 'Manches', default: 5 }],
        end: [{ kind: 'roundCount', n: { param: 'rounds' } }],
      });
      const match = (count: number) => makeMatch({ params: { rounds: 2 }, rounds: scoredRounds(count, unit) });

      expect(isEndConditionReached({ ...match(1), gameSnapshot: paramGame })).toBe(false);
      expect(isEndConditionReached({ ...match(2), gameSnapshot: paramGame })).toBe(true);
    });

    it.each<[number, boolean]>([
      [5, false],
      [6, true],
      [7, true],
    ])('perPlayer = 2 avec 3 joueurs : %i manche(s) → %s', (count, expected) => {
      const perPlayerGame = makeGame({ end: [{ kind: 'roundCount', n: { perPlayer: 2 } }] });
      expect(isEndConditionReached({ ...makeMatch({ rounds: scoredRounds(count, unit) }), gameSnapshot: perPlayerGame })).toBe(expected);
    });

    it('perPlayer dépend du nombre de joueurs de la partie', () => {
      const perPlayerGame = makeGame({ end: [{ kind: 'roundCount', n: { perPlayer: 2 } }] });
      const twoPlayers: Player[] = [
        { id: 'p1', name: 'Alice' },
        { id: 'p2', name: 'Bob' },
      ];
      const values = { p1: 1, p2: 1 };

      expect(isEndConditionReached({ ...makeMatch({ players: twoPlayers, rounds: scoredRounds(3, values) }), gameSnapshot: perPlayerGame })).toBe(false);
      expect(isEndConditionReached({ ...makeMatch({ players: twoPlayers, rounds: scoredRounds(4, values) }), gameSnapshot: perPlayerGame })).toBe(true);
    });
  });

  describe('trackThreshold', () => {
    const thresholdGame = (when: 'atLeast' | 'atMost', scope: 'any' | 'all', value: NumOrParam): Game =>
      makeGame({ end: [{ kind: 'trackThreshold', track: 'points', when, value, scope }] });
    const oneRound = (values: Record<ID, number>) => makeMatch({ rounds: [ptsRound(1, values)] });

    describe("atLeast / scope 'any'", () => {
      const game = thresholdGame('atLeast', 'any', 50);

      it.each<[number, boolean]>([
        [49, false],
        [50, true],
        [51, true],
      ])('le meilleur joueur a %i (seuil 50) → %s', (best, expected) => {
        expect(isEndConditionReached({ ...oneRound({ p1: best, p2: 10, p3: 0 }), gameSnapshot: game })).toBe(expected);
      });

      it("suffit qu'un seul joueur franchisse le seuil, quel qu'il soit", () => {
        expect(isEndConditionReached({ ...oneRound({ p1: 0, p2: 0, p3: 80 }), gameSnapshot: game })).toBe(true);
      });

      it('cumule les manches avant de comparer au seuil', () => {
        const match = makeMatch({ rounds: [ptsRound(1, { p1: 30, p2: 0, p3: 0 }), ptsRound(2, { p1: 20, p2: 0, p3: 0 })] });
        expect(isEndConditionReached({ ...match, gameSnapshot: game })).toBe(true);
      });

      it('retourne false sans manche tant que la valeur initiale ne franchit pas le seuil', () => {
        expect(isEndConditionReached({ ...makeMatch(), gameSnapshot: game })).toBe(false);
      });
    });

    describe("atLeast / scope 'all'", () => {
      const game = thresholdGame('atLeast', 'all', 50);

      it('false tant que tous les joueurs ne sont pas au seuil', () => {
        expect(isEndConditionReached({ ...oneRound({ p1: 60, p2: 50, p3: 49 }), gameSnapshot: game })).toBe(false);
      });

      it('true quand tous les joueurs ont atteint le seuil', () => {
        expect(isEndConditionReached({ ...oneRound({ p1: 60, p2: 50, p3: 50 }), gameSnapshot: game })).toBe(true);
      });
    });

    describe('atMost (compteur qui descend, ex. vies)', () => {
      const livesGame = (scope: 'any' | 'all'): Game =>
        makeGame({
          tracks: [{ id: 'lives', label: 'Vies', initial: 3 }],
          fields: [numberField('lost')],
          scoring: { kind: 'rules', rules: [addField('lives', 'lost', -1)] },
          end: [{ kind: 'trackThreshold', track: 'lives', when: 'atMost', value: 0, scope }],
          ranking: { kind: 'track', track: 'lives', order: 'desc' },
        });
      const lostRound = (values: Record<ID, number>) =>
        makeMatch({ rounds: [roundOf(1, perPlayer('lost', values))] });

      it("any : false tant que personne n'est à 0 ou moins", () => {
        expect(isEndConditionReached({ ...lostRound({ p1: 2, p2: 1, p3: 0 }), gameSnapshot: livesGame('any') })).toBe(false);
      });

      it('any : true dès qu\'un joueur atteint exactement 0', () => {
        expect(isEndConditionReached({ ...lostRound({ p1: 3, p2: 0, p3: 0 }), gameSnapshot: livesGame('any') })).toBe(true);
      });

      it('any : true quand un joueur passe sous le seuil', () => {
        expect(isEndConditionReached({ ...lostRound({ p1: 4, p2: 0, p3: 0 }), gameSnapshot: livesGame('any') })).toBe(true);
      });

      it("all : false si un seul joueur n'est pas encore au seuil", () => {
        expect(isEndConditionReached({ ...lostRound({ p1: 3, p2: 3, p3: 2 }), gameSnapshot: livesGame('all') })).toBe(false);
      });

      it('all : true quand tous les joueurs sont au seuil', () => {
        expect(isEndConditionReached({ ...lostRound({ p1: 3, p2: 3, p3: 3 }), gameSnapshot: livesGame('all') })).toBe(true);
      });
    });

    describe('seuil donné par un paramètre', () => {
      const game = makeGame({
        params: [{ kind: 'number', id: 'target', label: 'Score cible', default: 100 }],
        end: [{ kind: 'trackThreshold', track: 'points', when: 'atLeast', value: { param: 'target' }, scope: 'any' }],
      });

      it('utilise la valeur de match.params, pas le défaut du jeu', () => {
        const at = (best: number) => makeMatch({ params: { target: 30 }, rounds: [ptsRound(1, { p1: best, p2: 0, p3: 0 })] });
        expect(isEndConditionReached({ ...at(29), gameSnapshot: game })).toBe(false);
        expect(isEndConditionReached({ ...at(30), gameSnapshot: game })).toBe(true);
      });
    });
  });

  describe('lastStanding', () => {
    const game = makeGame({ end: [{ kind: 'lastStanding' }] });

    it('false sans élimination', () => {
      expect(isEndConditionReached({ ...makeMatch(), gameSnapshot: game })).toBe(false);
    });

    it('false tant que plusieurs joueurs restent en jeu', () => {
      expect(isEndConditionReached({ ...makeMatch({ events: [eliminated('p2', 1)] }), gameSnapshot: game })).toBe(false);
    });

    it("true quand il ne reste qu'un joueur non éliminé", () => {
      expect(isEndConditionReached({ ...makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2)] }), gameSnapshot: game })).toBe(true);
    });

    it('redevient false si un joueur éliminé revient en jeu', () => {
      const match = makeMatch({ events: [eliminated('p2', 1), eliminated('p3', 2), returned('p3', 3)] });
      expect(isEndConditionReached({ ...match, gameSnapshot: game })).toBe(false);
    });
  });

  describe('conditions multiples', () => {
    const end: EndCondition[] = [
      { kind: 'roundCount', n: 10 },
      { kind: 'trackThreshold', track: 'points', when: 'atLeast', value: 100, scope: 'any' },
    ];
    const game = makeGame({ end });

    it('true si seule la première condition est remplie', () => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: scoredRounds(10, unit) }), gameSnapshot: game })).toBe(true);
    });

    it('true si seule la seconde condition est remplie', () => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: [ptsRound(1, { p1: 100, p2: 0, p3: 0 })] }), gameSnapshot: game })).toBe(true);
    });

    it('false si aucune condition n\'est remplie', () => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: scoredRounds(3, unit) }), gameSnapshot: game })).toBe(false);
    });
  });

  describe('indépendance vis-à-vis du statut de la partie', () => {
    const game = makeGame({ end: [{ kind: 'roundCount', n: 3 }] });
    const reached = scoredRounds(3, unit);
    const notReached = scoredRounds(1, unit);

    it.each(STATUSES)('condition atteinte → true, même avec le statut « %s »', (status) => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: reached, status }), gameSnapshot: game })).toBe(true);
    });

    it.each(STATUSES)('condition non atteinte → false, même avec le statut « %s »', (status) => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: notReached, status }), gameSnapshot: game })).toBe(false);
    });

    it("ignore endReason : une partie « finished » (fin manuelle) sans condition atteinte reste false", () => {
      expect(isEndConditionReached({ ...makeMatch({ rounds: notReached, status: 'finished', endReason: 'manual' }), gameSnapshot: game })).toBe(false);
    });
  });

  describe('erreurs', () => {
    it('lève une Error si un paramètre de condition de fin est absent de match.params', () => {
      const game = makeGame({ end: [{ kind: 'roundCount', n: { param: 'rounds' } }] });
      expect(() => isEndConditionReached({ ...makeMatch({ params: {} }), gameSnapshot: game })).toThrow(Error);
    });
  });
});

// ═════════════════════════════════════════════════════════════════════
// Absence de mutation
// ═════════════════════════════════════════════════════════════════════

describe('absence de mutation des objets reçus', () => {
  /** Jeu qui exerce toutes les branches : 4 sources de score, 2 compteurs, tieBreak, 3 types de fin. */
  function richGame(): Game {
    return makeGame({
      params: [
        { kind: 'number', id: 'target', label: 'Score cible', default: 50 },
        { kind: 'number', id: 'rounds', label: 'Manches', default: 10 },
      ],
      tracks: [
        { id: 'points', label: 'Points', initial: 0 },
        { id: 'lives', label: 'Vies', initial: { param: 'startLives' } },
      ],
      fields: [numberField('pts'), numberField('lost'), rankField('place'), exclusiveField('winner')],
      scoring: {
        kind: 'rules',
        rules: [
          addField('points', 'pts', 2),
          { track: 'points', op: 'add', from: { kind: 'rankTable', field: 'place', points: [3, { param: 'second' }, 1] } },
          { track: 'points', op: 'add', from: { kind: 'exclusiveBonus', field: 'winner', points: { param: 'bonus' } } },
          addField('lives', 'lost', -1),
        ],
      },
      end: [
        { kind: 'roundCount', n: { param: 'rounds' } },
        { kind: 'trackThreshold', track: 'points', when: 'atLeast', value: { param: 'target' }, scope: 'any' },
        { kind: 'lastStanding' },
      ],
      ranking: {
        kind: 'track', track: 'points', order: 'desc',
        tieBreak: { kind: 'countExclusive', field: 'winner' },
      },
    });
  }

  function richMatch(): Match {
    return makeMatch({
      params: { target: 50, rounds: 10, startLives: 5, second: 2, bonus: 4 },
      rounds: [
        roundOf(
          1,
          perPlayer('pts', { p1: 4, p2: 6, p3: 1 }),
          perPlayer('lost', { p1: 1, p2: 0, p3: 2 }),
          perPlayer('place', { p1: 2, p2: 1, p3: 3 }),
          [{ fieldId: 'winner', value: 'p2' }],
        ),
        roundOf(
          2,
          perPlayer('pts', { p1: 5, p2: 5, p3: 5 }),
          perPlayer('lost', { p1: 0, p2: 1, p3: 0 }),
          perPlayer('place', { p1: 1, p2: 1, p3: 3 }),
          [{ fieldId: 'winner', value: null }],
        ),
      ],
      events: [eliminated('p3', 1)],
      finalEntries: perPlayer('finalScore', { p1: 1, p2: 2, p3: 3 }),
    });
  }

  it('computeMatchState ne modifie ni le jeu ni la partie (objets gelés + comparaison à un clone)', () => {
    const game = richGame();
    const match = richMatch();
    const gameBefore = structuredClone(game);
    const matchBefore = structuredClone(match);
    deepFreeze(game);
    deepFreeze(match);

    expect(() => computeMatchState({ ...match, gameSnapshot: game })).not.toThrow();
    expect(game).toStrictEqual(gameBefore);
    expect(match).toStrictEqual(matchBefore);
  });

  it('isEndConditionReached ne modifie ni le jeu ni la partie (objets gelés + comparaison à un clone)', () => {
    const game = richGame();
    const match = richMatch();
    const gameBefore = structuredClone(game);
    const matchBefore = structuredClone(match);
    deepFreeze(game);
    deepFreeze(match);

    expect(() => isEndConditionReached({ ...match, gameSnapshot: game })).not.toThrow();
    expect(game).toStrictEqual(gameBefore);
    expect(match).toStrictEqual(matchBefore);
  });

  it("ne réordonne pas match.players, match.rounds ni match.events (pas de tri sur place)", () => {
    const game = makeGame();
    const match = makeMatch({
      rounds: [ptsRound(1, { p1: 1, p2: 9, p3: 5 }), ptsRound(2, { p1: 1, p2: 9, p3: 5 })],
      events: [eliminated('p3', 1), eliminated('p1', 2)],
    });
    const playersBefore = match.players.map((p) => p.id);
    const roundsBefore = match.rounds.map((r) => r.n);
    const eventsBefore = match.events.map((e) => e.id);

    computeMatchState({ ...match, gameSnapshot: game });
    isEndConditionReached({ ...match, gameSnapshot: game });

    expect(match.players.map((p) => p.id)).toStrictEqual(playersBefore);
    expect(match.rounds.map((r) => r.n)).toStrictEqual(roundsBefore);
    expect(match.events.map((e) => e.id)).toStrictEqual(eventsBefore);
  });

  it('computeMatchState est pure : deux appels donnent le même état', () => {
    const game = deepFreeze(richGame());
    const match = deepFreeze(richMatch());

    expect(computeMatchState({ ...match, gameSnapshot: game })).toStrictEqual(computeMatchState({ ...match, gameSnapshot: game }));
  });

  it("modifier l'état retourné n'affecte ni les entrées ni les calculs suivants", () => {
    const game = richGame();
    const match = richMatch();
    const matchBefore = structuredClone(match);
    const reference = computeMatchState({ ...match, gameSnapshot: game });

    const polluted = computeMatchState({ ...match, gameSnapshot: game });
    for (const playerId of Object.keys(polluted.totals)) {
      for (const trackId of Object.keys(polluted.totals[playerId] ?? {})) {
        (polluted.totals[playerId] as Record<ID, number>)[trackId] = 999;
        (polluted.history[playerId]?.[trackId] ?? []).push(999);
      }
    }
    polluted.eliminated.push('intrus');
    polluted.ranking.length = 0;

    expect(match).toStrictEqual(matchBefore);
    expect(computeMatchState({ ...match, gameSnapshot: game })).toStrictEqual(reference);
  });

  it('isEndConditionReached est pure : appels répétés, même résultat', () => {
    const game = deepFreeze(richGame());
    const match = deepFreeze(richMatch());

    expect(isEndConditionReached({ ...match, gameSnapshot: game })).toBe(isEndConditionReached({ ...match, gameSnapshot: game }));
  });
});