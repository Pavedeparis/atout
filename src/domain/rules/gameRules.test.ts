import { describe, it, expect } from 'vitest'; // Jest : supprimer cette ligne
import type { Game } from '../entities';
import { normalizeText, filterGames } from './gameRules';
// contenuV2.md place canStartMatch dans matchRules.ts : adapter ce chemin si besoin
import { canStartMatch } from './matchRules';

// ─── Helpers de test ─────────────────────────────────────────────────

function makeGame(id: string, name: string, min = 2, max = 6): Game {
  return {
    id,
    name,
    participants: { mode: 'individual', min, max },
    params: [],
    roundPlan: { mode: 'rounds' },
    tracks: [],
    fields: [],
    scoring: { kind: 'none' },
    end: [],
    finalFields: [],
    ranking: { kind: 'manual' },
  };
}

/** Gèle récursivement : toute tentative de mutation lève une TypeError. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

// ─── normalizeText ───────────────────────────────────────────────────

describe('normalizeText', () => {
  it.each([
    ['PRÉSIDENT', 'president'],
    ['PaPaYoO', 'papayoo'],
  ])('ignore la casse : %j → %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it.each([
    ['éèêë', 'eeee'],
    ['àâä îï ôö ùûü', 'aaa ii oo uuu'],
    ['Ça', 'ca'],
  ])('retire les accents : %j → %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it('traite de la même façon un accent composé ou décomposé', () => {
    expect(normalizeText('e\u0301cope')).toBe(normalizeText('\u00e9cope'));
  });

  // tirets et apostrophes sont remplacés par une espace
  it.each([
    ['Tarot-Africain', 'tarot africain'],
    ["L'as", 'l as'],
    ['L’as', 'l as'],
  ])('neutralise tirets et apostrophes : %j → %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it.each([
    ['skull    king', 'skull king'],
    ['skull\t\nking', 'skull king'],
    ['skull - king', 'skull king'],
  ])('réduit les séparateurs successifs à une espace : %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  // les espaces de début et de fin sont supprimées
  it('supprime les espaces en début et fin', () => {
    expect(normalizeText('  uno  ')).toBe('uno');
  });

  it.each(['', '   '])('renvoie une chaîne vide pour %j', (input) => {
    expect(normalizeText(input)).toBe('');
  });

  it('est idempotente', () => {
    const once = normalizeText("  L'Été -  Indien ");
    expect(normalizeText(once)).toBe(once);
  });
});

// ─── filterGames ─────────────────────────────────────────────────────

describe('filterGames', () => {
  // recherche par sous-chaîne sur le nom uniquement
  const games = deepFreeze([
    makeGame('president', 'Président'),
    makeGame('tarot', 'Tarot africain'),
    makeGame('skull', 'Skull King'),
    makeGame('bataille', 'Bataille-corse'),
    makeGame('des', '12:30'),
  ]);

  const ids = (query: string) => filterGames(games, { search: query }).map((g) => g.id);

  it.each([
    ['PRESIDENT', 'president'],
    ['présid', 'president'],
    ['african', undefined],
    ['africain', 'tarot'],
    ['bataille corse', 'bataille'],
    ['tarot-africain', 'tarot'],
    ['  skull    king  ', 'skull'],
    ['12:30', 'des'],
  ])('recherche %j', (query, expectedId) => {
    expect(ids(query)).toEqual(expectedId ? [expectedId] : []);
  });

  it.each(['', '   '])('renvoie tout le catalogue pour la requête %j', (query) => {
    expect(filterGames(games, { search: query })).toEqual(games);
  });

  it('renvoie tout le catalogue sans critère', () => {
    expect(filterGames(games, {})).toEqual(games);
  });

  it('conserve l’ordre du catalogue', () => {
    // "ta" : Tarot africain, Bataille-corse
    expect(ids('ta')).toEqual(['tarot', 'bataille']);
  });

  it('renvoie un tableau vide si rien ne correspond', () => {
    expect(filterGames(games, { search: 'échecs' })).toEqual([]);
  });

  it('renvoie un tableau vide pour un catalogue vide', () => {
    expect(filterGames([], { search: 'uno' })).toEqual([]);
  });
});

// min et max inclus, et les deux critères se cumulent
describe('filterGames par nombre de joueurs', () => {
  const games = deepFreeze([
    makeGame('duel', 'Tarot duel', 2, 2),
    makeGame('moyen', 'Tarot', 3, 5),
    makeGame('grand', 'Président', 4, 8),
  ]);

  const ids = (query: Parameters<typeof filterGames>[1]) =>
    filterGames(games, query).map((g) => g.id);

  it.each<[number, string[]]>([
    [2, ['duel']],
    [3, ['moyen']],
    [5, ['moyen', 'grand']],
    [8, ['grand']],
    [9, []],
  ])('%d joueurs', (playerCount, expected) => {
    expect(ids({ playerCount })).toEqual(expected);
  });

  it('combine la recherche et le nombre de joueurs', () => {
    expect(ids({ search: 'tarot', playerCount: 4 })).toEqual(['moyen']);
  });

  it('renvoie un tableau vide si un seul des deux critères correspond', () => {
    expect(ids({ search: 'président', playerCount: 2 })).toEqual([]);
  });
});

// ─── canStartMatch ───────────────────────────────────────────────────

describe('canStartMatch', () => {
  const game = deepFreeze(makeGame('g', 'Jeu', 3, 6));

  it.each([3, 4, 6])('accepte %d joueurs (bornes incluses)', (count) => {
    expect(canStartMatch(game, count)).toBe(true);
  });

  it.each([2, 7, 1000])('refuse %d joueurs (hors bornes)', (count) => {
    expect(canStartMatch(game, count)).toBe(false);
  });

  it.each([0, -1, -3])('refuse un nombre nul ou négatif : %d', (count) => {
    expect(canStartMatch(game, count)).toBe(false);
  });

  // une saisie invalide renvoie false, sans lever d'erreur
  it.each([3.5, 5.999, NaN, Infinity, -Infinity])('refuse un non-entier : %s', (count) => {
    expect(canStartMatch(game, count)).toBe(false);
  });

  it('accepte uniquement la valeur exacte quand min = max', () => {
    const duel = makeGame('duel', 'Duel', 2, 2);
    expect([1, 2, 3].map((n) => canStartMatch(duel, n))).toEqual([false, true, false]);
  });

  // une fiche incohérente (min > max) n'autorise aucune partie
  it('refuse tout si min > max', () => {
    const broken = makeGame('x', 'Incohérent', 5, 2);
    expect([2, 3, 5].map((n) => canStartMatch(broken, n))).toEqual([false, false, false]);
  });
});

// ─── Non-mutation ────────────────────────────────────────────────────

describe('non-mutation des entrées', () => {
  // Ordre volontairement non alphabétique, pour détecter un tri en place
  const makeCatalogue = () => [makeGame('z', 'Uno'), makeGame('a', 'Président')];

  it.each(['', 'president', 'introuvable'])('filterGames avec la requête %j', (query) => {
    const games = deepFreeze(makeCatalogue());
    const before = structuredClone(games);
    const criteria = deepFreeze({ search: query, playerCount: 3 });

    expect(() => filterGames(games, criteria)).not.toThrow();
    expect(games).toEqual(before);
  });

  it('canStartMatch ne modifie pas la fiche', () => {
    const game = deepFreeze(makeGame('g', 'Jeu'));
    const before = structuredClone(game);

    expect(() => canStartMatch(game, 3)).not.toThrow();
    expect(game).toEqual(before);
  });
});