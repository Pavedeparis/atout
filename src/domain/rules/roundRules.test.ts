import { describe, it, expect } from 'vitest'; // Jest : supprimer cette ligne
import type { Entry, FieldValue, Game, Match, MatchStatus, Round } from '../entities';
import { validateRound, updateRound } from './roundRules';

// ─── Fiche et partie de test ─────────────────────────────────────────

const game: Game = {
  id: 'g',
  name: 'Jeu de test',
  participants: { mode: 'individual', min: 2, max: 4 },
  params: [{ kind: 'number', id: 'maxPoints', label: 'Maximum', default: 50 }],
  roundPlan: { mode: 'rounds' },
  tracks: [],
  fields: [
    { id: 'points', label: 'Points', kind: 'number', scope: 'player', min: 0, max: { param: 'maxPoints' } },
    { id: 'bonus', label: 'Bonus', kind: 'number', scope: 'player', optional: true },
    { id: 'pot', label: 'Pot', kind: 'number', scope: 'round' },
    { id: 'annonce', label: 'Annonce', kind: 'boolean', scope: 'player' },
    { id: 'gagnant', label: 'Gagnant', kind: 'exclusive' },
    { id: 'capot', label: 'Capot', kind: 'exclusive', optional: true },
    { id: 'rang', label: 'Rang', kind: 'rank', allowTies: false },
    { id: 'memo', label: 'Mémo', kind: 'note', scope: 'round', optional: true },
  ],
  scoring: { kind: 'none' },
  end: [],
  finalFields: [],
  ranking: { kind: 'manual' },
};

const validEntries: Entry[] = [
  { fieldId: 'points', targetId: 'p1', value: 10 },
  { fieldId: 'points', targetId: 'p2', value: 0 },
  { fieldId: 'pot', value: 5 },
  { fieldId: 'annonce', targetId: 'p1', value: true },
  { fieldId: 'annonce', targetId: 'p2', value: false },
  { fieldId: 'gagnant', value: 'p1' },
  { fieldId: 'rang', targetId: 'p1', value: 1 },
  { fieldId: 'rang', targetId: 'p2', value: 2 },
];

const makeRound = (entries: Entry[] = validEntries, n = 1): Round => ({
  n,
  entries: structuredClone(entries),
});

const makeMatch = (overrides: Partial<Match> = {}): Match => ({
  id: 'm',
  schemaVersion: 1,
  gameId: 'g',
  gameSnapshot: structuredClone(game),
  params: { maxPoints: 20 }, // volontairement différent du défaut (50)
  players: [
    { id: 'p1', name: 'A' },
    { id: 'p2', name: 'B' },
  ],
  rounds: [],
  events: [],
  finalEntries: [],
  status: 'playing',
  startedAt: '2026-01-01T10:00:00Z',
  ...overrides,
});

const NOW = '2026-01-01T11:00:00Z';

// ─── Helpers : une seule modification par rapport à la manche valide ──

const same = (e: Entry, fieldId: string, targetId?: string) =>
  e.fieldId === fieldId && e.targetId === targetId;

const without = (fieldId: string, targetId?: string) =>
  validEntries.filter((e) => !same(e, fieldId, targetId));

const withValue = (fieldId: string, targetId: string | undefined, value: FieldValue) =>
  validEntries.map((e) => (same(e, fieldId, targetId) ? { ...e, value } : e));

const adding = (...entries: Entry[]) => [...validEntries, ...entries];

const errorsFor = (entries: Entry[], n = 1) =>
  validateRound(makeMatch(), makeRound(entries, n));

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

// ─── validateRound : cas valides ─────────────────────────────────────

describe('validateRound : cas valides', () => {
  it('accepte une manche complète sans les champs facultatifs', () => {
    expect(errorsFor(validEntries)).toEqual([]);
  });

  it('accepte les champs facultatifs remplis', () => {
    expect(
      errorsFor(
        adding(
          { fieldId: 'bonus', targetId: 'p1', value: 3 },
          { fieldId: 'capot', value: null },
          { fieldId: 'memo', value: 'belle manche' },
        ),
      ),
    ).toEqual([]);
  });

  it.each([0, 20])('accepte la borne %d (incluse)', (value) => {
    expect(errorsFor(withValue('points', 'p1', value))).toEqual([]);
  });

  it.each([2, 12])('accepte le numéro de manche %d', (n) => {
    expect(errorsFor(validEntries, n)).toEqual([]);
  });

  it('accepte les ex aequo si allowTies vaut true', () => {
    const ties: Game = {
      ...game,
      fields: game.fields.map((f) => (f.kind === 'rank' ? { ...f, allowTies: true } : f)),
    };
    const round = makeRound(withValue('rang', 'p2', 1));
    expect(validateRound(makeMatch({ gameSnapshot: structuredClone(ties) }), round)).toEqual([]);
  });
});

// ─── validateRound : erreurs ─────────────────────────────────────────

describe('validateRound : erreurs', () => {
  it.each([0, -1, 1.5, NaN, Infinity])('refuse le numéro de manche %s', (n) => {
    expect(errorsFor(validEntries, n)).not.toHaveLength(0);
  });

  it.each([
    ['nombre par joueur', without('points', 'p2')],
    ['nombre par manche', without('pot')],
    ['case à cocher', without('annonce', 'p2')],
    ['choix exclusif requis', without('gagnant')],
    ['rang', without('rang', 'p2')],
    ['toutes les saisies', []],
  ])('refuse un champ manquant : %s', (_label, entries) => {
    expect(errorsFor(entries)).not.toHaveLength(0);
  });

  it('refuse un champ inconnu', () => {
    expect(errorsFor(adding({ fieldId: 'inconnu', targetId: 'p1', value: 1 }))).not.toHaveLength(0);
  });

  it.each<[string, Entry]>([
    ['par joueur', { fieldId: 'points', targetId: 'p1', value: 10 }],
    ['par manche', { fieldId: 'pot', value: 7 }],
    ['exclusif', { fieldId: 'gagnant', value: 'p2' }],
  ])('refuse un doublon %s', (_label, duplicate) => {
    expect(errorsFor(adding(duplicate))).not.toHaveLength(0);
  });

  it.each([
    ['points négatifs', withValue('points', 'p1', -1)],
    ['négatif sur un champ sans min', adding({ fieldId: 'bonus', targetId: 'p1', value: -5 })],
    ['au-dessus du paramètre de la partie', withValue('points', 'p1', 21)],
    ['NaN', withValue('points', 'p1', NaN)],
    ['Infinity', withValue('pot', undefined, Infinity)],
    ['texte à la place d’un nombre', withValue('points', 'p1', '10')],
    ['null sur un nombre requis', withValue('points', 'p1', null)],
    ['nombre à la place d’un booléen', withValue('annonce', 'p1', 1)],
    ['gagnant inconnu', withValue('gagnant', undefined, 'p9')],
    ['aucun gagnant alors qu’il est requis', withValue('gagnant', undefined, null)],
    ['rang 0', withValue('rang', 'p1', 0)],
    ['rang non entier', withValue('rang', 'p1', 1.5)],
    ['rang supérieur au nombre de joueurs', withValue('rang', 'p2', 3)],
    ['ex aequo interdits', withValue('rang', 'p2', 1)],
    ['nombre à la place d’une note', adding({ fieldId: 'memo', value: 4 })],
  ])('refuse une valeur invalide : %s', (_label, entries) => {
    expect(errorsFor(entries)).not.toHaveLength(0);
  });

  it.each([
    ['joueur inconnu', adding({ fieldId: 'bonus', targetId: 'p9', value: 1 })],
    ['cible absente sur un champ par joueur', adding({ fieldId: 'bonus', value: 1 })],
    ['cible présente sur un champ par manche', adding({ fieldId: 'memo', targetId: 'p1', value: 'x' })],
    ['cible présente sur un champ exclusif', adding({ fieldId: 'capot', targetId: 'p1', value: 'p1' })],
  ])('refuse un mauvais targetId : %s', (_label, entries) => {
    expect(errorsFor(entries)).not.toHaveLength(0);
  });
});

// ─── updateRound ─────────────────────────────────────────────────────

describe('updateRound', () => {
  const modified = () => makeRound(withValue('points', 'p1', 15));
  const matchWithRounds = (status: MatchStatus = 'playing') =>
    makeMatch({ status, rounds: [makeRound(), makeRound(validEntries, 2)] });

  it.each<MatchStatus>(['playing', 'paused'])('remplace la manche si la partie est %s', (status) => {
    const result = updateRound(matchWithRounds(status), modified(), NOW);

    expect(result.rounds).toEqual([modified(), makeRound(validEntries, 2)]);
    expect(result.status).toBe(status);
    expect(result.updatedAt).toBe(NOW);
  });

  // en cas de refus, updateRound lève une erreur
  it.each<MatchStatus>(['finished', 'abandoned'])('refuse une partie %s', (status) => {
    expect(() => updateRound(matchWithRounds(status), modified(), NOW)).toThrow();
  });

  it.each([
    ['valeur au-dessus du paramètre', makeRound(withValue('points', 'p1', 21))],
    ['champ manquant', makeRound(without('pot'))],
    ['numéro invalide', makeRound(validEntries, 0)],
  ])('refuse une manche invalide : %s', (_label, round) => {
    expect(() => updateRound(matchWithRounds(), round, NOW)).toThrow();
  });
});

// ─── Non-mutation ────────────────────────────────────────────────────

describe('non-mutation des entrées', () => {
  const inputs = (entries: Entry[], status: MatchStatus = 'playing') => ({
    match: deepFreeze(makeMatch({ status, rounds: [makeRound()] })),
    round: deepFreeze(makeRound(entries)),
  });

  it.each([
    ['valide', validEntries],
    ['invalide', withValue('points', 'p1', -1)],
  ])('validateRound, manche %s', (_label, entries) => {
    const args = inputs(entries);
    const before = structuredClone(args);

    expect(() => validateRound(args.match, args.round)).not.toThrow();
    expect(args).toEqual(before);
  });

  it('updateRound renvoie une nouvelle partie', () => {
    const args = inputs(withValue('points', 'p1', 15));
    const before = structuredClone(args);
    const result = updateRound(args.match, args.round, NOW);

    expect(result).not.toBe(args.match);
    expect(result.rounds).not.toBe(args.match.rounds);
    expect(args).toEqual(before);
  });

  it('updateRound refusé ne modifie rien', () => {
    const args = inputs(validEntries, 'finished');
    const before = structuredClone(args);

    expect(() => updateRound(args.match, args.round, NOW)).toThrow();
    expect(args).toEqual(before);
  });
});