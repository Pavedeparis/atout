import { describe, it, expect } from 'vitest';
import type { Game, Match, MatchStatus, ParamValue, Player } from '../entities';
import {
  canStartMatch,
  createMatch,
  pauseMatch,
  resumeMatch,
  finishMatch,
  abandonMatch,
} from './matchRules';

// ─── Données de test ─────────────────────────────────────────────────

const game: Game = {
  id: 'g',
  name: 'Jeu de test',
  participants: { mode: 'individual', min: 2, max: 4 },
  params: [
    { kind: 'number', id: 'manches', label: 'Manches', default: 10, min: 1, max: 20 },
    { kind: 'boolean', id: 'variante', label: 'Variante', default: false },
    {
      kind: 'choice',
      id: 'paquet',
      label: 'Paquet',
      default: '52',
      options: [
        { value: '32', label: '32 cartes' },
        { value: '52', label: '52 cartes' },
      ],
    },
  ],
  roundPlan: { mode: 'rounds' },
  tracks: [],
  fields: [],
  scoring: { kind: 'none' },
  end: [],
  finalFields: [],
  ranking: { kind: 'manual' },
};

const defaults = { manches: 10, variante: false, paquet: '52' };

const players = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Joueur ${i + 1}` }));

const START = '2026-01-01T10:00:00Z';
const NOW = '2026-01-01T11:00:00Z';

/** Entrée valide de createMatch, dont chaque test remplace ce qu’il veut vérifier. */
const create = (overrides: Partial<Parameters<typeof createMatch>[0]> = {}) =>
  createMatch({ id: 'm', game, players: players(2), startedAt: START, ...overrides });

const matchIn = (status: MatchStatus): Match => ({
  id: 'm',
  schemaVersion: 1,
  gameId: 'g',
  gameSnapshot: structuredClone(game),
  params: { ...defaults },
  players: players(2),
  rounds: [{ n: 1, entries: [] }],
  events: [],
  finalEntries: [],
  status,
  startedAt: START,
});

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

// ─── canStartMatch ───────────────────────────────────────────────────

describe('canStartMatch', () => {
  it.each([2, 3, 4])('accepte %d joueurs (bornes incluses)', (n) => {
    expect(canStartMatch(game, n)).toBe(true);
  });

  it.each([1, 5, 0, -1, 2.5, NaN, Infinity])('refuse %s', (n) => {
    expect(canStartMatch(game, n)).toBe(false);
  });
});

// ─── createMatch ─────────────────────────────────────────────────────

describe('createMatch', () => {
  it('crée une partie en cours, vide, avec les paramètres par défaut', () => {
    const match = create();

    expect(match).toMatchObject({
      id: 'm',
      gameId: 'g',
      params: defaults,
      players: players(2),
      rounds: [],
      events: [],
      finalEntries: [],
      status: 'playing',
      startedAt: START,
    });
    expect(match.endReason).toBeUndefined();
  });

  it('remplace seulement les paramètres fournis', () => {
    expect(create({ params: { manches: 5 } }).params).toEqual({ ...defaults, manches: 5 });
  });

  it.each([1, 20])('accepte la borne %d du paramètre', (manches) => {
    expect(create({ params: { manches } }).params.manches).toBe(manches);
  });

  it('refuse un identifiant vide', () => {
    expect(() => create({ id: '' })).toThrow();
  });

  it('refuse une date de début vide', () => {
    expect(() => create({ startedAt: '' })).toThrow();
  });

  it('refuse un paramètre inconnu', () => {
    expect(() => create({ params: { inconnu: 1 } })).toThrow();
  });

  // type, bornes et options des paramètres sont contrôlés
  it.each<[string, Record<string, ParamValue>]>([
    ['sous le min', { manches: 0 }],
    ['au-dessus du max', { manches: 21 }],
    ['NaN', { manches: NaN }],
    ['texte au lieu d’un nombre', { manches: '5' }],
    ['nombre au lieu d’un booléen', { variante: 1 }],
    ['option absente de la liste', { paquet: '78' }],
  ])('refuse un paramètre invalide : %s', (_label, params) => {
    expect(() => create({ params })).toThrow();
  });

  // createMatch applique canStartMatch et refuse les joueurs en double
  it.each([0, 1, 5])('refuse %d joueur(s)', (n) => {
    expect(() => create({ players: players(n) })).toThrow();
  });

  it('refuse deux joueurs avec le même id', () => {
    const twice = [players(1)[0], players(1)[0]];
    expect(() => create({ players: twice })).toThrow();
  });

  it('ne modifie pas ses entrées et copie les tableaux et objets reçus', () => {
    const frozenGame = deepFreeze(structuredClone(game));
    const frozenPlayers = deepFreeze(players(2));
    const params = deepFreeze({ manches: 5 });
    const input = deepFreeze({
      id: 'm',
      game: frozenGame,
      players: frozenPlayers,
      params,
      startedAt: START,
    });

    const match = createMatch(input);

    expect(frozenGame).toEqual(game);
    expect(frozenPlayers).toEqual(players(2));
    expect(params).toEqual({ manches: 5 });
    expect(match.players).not.toBe(frozenPlayers);
    expect(match.params).not.toBe(params);
  });
});

// ─── Transitions ─────────────────────────────────────────────────────

const transitions = {
  pauseMatch: { run: pauseMatch, from: ['playing'], to: 'paused' },
  resumeMatch: { run: resumeMatch, from: ['paused'], to: 'playing' },
  finishMatch: { run: finishMatch, from: ['playing', 'paused'], to: 'finished' },
  abandonMatch: { run: abandonMatch, from: ['playing', 'paused'], to: 'abandoned' },
} as const;

const statuses: MatchStatus[] = ['playing', 'paused', 'finished', 'abandoned'];

const cases = Object.entries(transitions).flatMap(([name, t]) =>
  statuses.map((status) => ({
    name,
    status,
    run: t.run as (m: Match, updatedAt: string) => Match,
    to: t.to,
    allowed: (t.from as readonly MatchStatus[]).includes(status),
  })),
);

describe('transitions autorisées', () => {
  it.each(cases.filter((c) => c.allowed))(
    '$name depuis $status donne $to, sans muter l’ancienne partie',
    ({ run, status, to }) => {
      const before = deepFreeze(matchIn(status));
      const snapshot = structuredClone(before);

      const after = run(before, NOW);

      expect(after).not.toBe(before);
      expect(before).toEqual(snapshot);
      expect(after).toMatchObject({ status: to, updatedAt: NOW });
      expect(after.startedAt).toBe(START);
      expect(after.rounds).toEqual(snapshot.rounds);
      expect(after.players).toEqual(snapshot.players);
    },
  );

  it('enchaîne pause, reprise puis fin', () => {
    const paused = pauseMatch(create(), NOW);
    const resumed = resumeMatch(paused, NOW);
    expect(finishMatch(resumed, NOW).status).toBe('finished');
  });
});

describe('transitions interdites', () => {
  it.each(cases.filter((c) => !c.allowed))(
    '$name depuis $status lève une erreur',
    ({ run, status }) => {
      const before = deepFreeze(matchIn(status));
      const snapshot = structuredClone(before);

      expect(() => run(before, NOW)).toThrow();
      expect(before).toEqual(snapshot);
    },
  );
});

// une date de mise à jour vide est refusée
describe('date de mise à jour vide', () => {
  it.each(cases.filter((c) => c.allowed))('$name depuis $status', ({ run, status }) => {
    expect(() => run(matchIn(status), '')).toThrow();
  });
});

// ─── endReason ───────────────────────────────────────────────────────

describe('finishMatch : endReason', () => {
  it('vaut manual par défaut', () => {
    expect(finishMatch(matchIn('playing'), NOW).endReason).toBe('manual');
  });
});