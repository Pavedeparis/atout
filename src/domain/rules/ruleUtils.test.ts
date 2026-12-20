import { describe, expect, it } from 'vitest';
import type { Entry, ID, NumOrParam, ParamValue, Round } from '../entities';
import { findEntry, resolveNumOrParam } from './ruleUtils';

type Params = Record<ID, ParamValue>;

// ─── Helpers de test ─────────────────────────────────────────────────

function makeRound(entries: Entry[], n = 1): Round {
  return { n, entries };
}

/** Gèle récursivement : toute tentative de mutation lève un TypeError (modules ES = mode strict). */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value as object).forEach((child) => deepFreeze(child));
  }
  return value;
}

/** Point unique à modifier si findEntry renvoie `null` (ou lève) plutôt que `undefined`. */
function expectNoEntry(result: unknown): void {
  expect(result).toBeUndefined();
}

// ═════════════════════════════════════════════════════════════════════
// resolveNumOrParam
// ═════════════════════════════════════════════════════════════════════

describe('resolveNumOrParam', () => {
  describe('cas normaux : nombre direct', () => {
    it.each([
      ['entier positif', 5],
      ['zéro', 0],
      ['entier négatif', -3],
      ['décimal', 2.5],
      ['grand entier sûr', Number.MAX_SAFE_INTEGER],
    ])('retourne le nombre tel quel (%s)', (_label, value) => {
      expect(resolveNumOrParam(value, {})).toBe(value);
    });

    it('ignore les paramètres fournis quand la valeur est un nombre direct', () => {
      expect(resolveNumOrParam(7, { target: 100 })).toBe(7);
    });
  });

  describe('cas normaux : référence à un paramètre', () => {
    it('retourne la valeur numérique du paramètre référencé', () => {
      expect(resolveNumOrParam({ param: 'target' }, { target: 100 })).toBe(100);
    });

    it.each([
      ['zéro (valeur falsy mais valide)', 0],
      ['négatif', -5],
      ['décimal', 1.5],
    ])('accepte un paramètre valant : %s', (_label, paramValue) => {
      expect(resolveNumOrParam({ param: 'p' }, { p: paramValue })).toBe(paramValue);
    });

    it('choisit le bon paramètre parmi plusieurs, de types mélangés', () => {
      const params: Params = { deck: 'standard', hasJoker: true, target: 50, rounds: 10 };
      expect(resolveNumOrParam({ param: 'rounds' }, params)).toBe(10);
      expect(resolveNumOrParam({ param: 'target' }, params)).toBe(50);
    });
  });

  describe('erreurs : nombre direct non fini', () => {
    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ['-Infinity', Number.NEGATIVE_INFINITY],
    ])('lève une erreur pour %s', (_label, value) => {
      expect(() => resolveNumOrParam(value, {})).toThrow(Error);
    });
  });

  describe('erreurs : paramètre absent', () => {
    it('lève une erreur si params est vide', () => {
      expect(() => resolveNumOrParam({ param: 'target' }, {})).toThrow(Error);
    });

    it("lève une erreur si params contient d'autres clés mais pas celle demandée", () => {
      expect(() => resolveNumOrParam({ param: 'target' }, { rounds: 10 })).toThrow(Error);
    });

    it("est sensible à la casse de l'identifiant", () => {
      expect(() => resolveNumOrParam({ param: 'Target' }, { target: 100 })).toThrow(Error);
    });

    it.each(['toString', 'constructor', 'hasOwnProperty', '__proto__'])(
      "ne résout pas la clé héritée d'Object.prototype « %s »",
      (key) => {
        expect(() => resolveNumOrParam({ param: key }, {})).toThrow(Error);
      },
    );
  });

  describe('erreurs : paramètre non numérique', () => {
    it.each<[string, unknown]>([
      ['chaîne non numérique', 'abc'],
      ['chaîne vide', ''],
      ["chaîne numérique (pas de coercition : '10')", '10'],
      ['booléen true (pas de coercition vers 1)', true],
      ['booléen false (pas de coercition vers 0)', false],
      ['undefined explicite', undefined],
      ['null', null],
    ])('lève une erreur pour : %s', (_label, bad) => {
      const params = { p: bad } as unknown as Params;
      expect(() => resolveNumOrParam({ param: 'p' }, params)).toThrow(Error);
    });
  });

  describe('erreurs : paramètre numérique mais non fini', () => {
    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ['-Infinity', Number.NEGATIVE_INFINITY],
    ])('lève une erreur quand le paramètre vaut %s', (_label, paramValue) => {
      expect(() => resolveNumOrParam({ param: 'p' }, { p: paramValue })).toThrow(Error);
    });
  });

  // Hors contrat TypeScript : ces cas ne sont pas décrits dans contenuV2.md.
  // À supprimer si l'implémentation ne protège pas contre des entrées mal typées.
  describe("erreurs : entrées invalides à l'exécution (hors typage)", () => {
    it.each<[string, unknown]>([
      ['chaîne', '5'],
      ['null', null],
      ['undefined', undefined],
      ['objet sans clé param', {}],
      ['booléen', true],
    ])('lève une erreur si value est : %s', (_label, bad) => {
      expect(() => resolveNumOrParam(bad as NumOrParam, { target: 100 })).toThrow(Error);
    });
  });

  describe('absence de mutation', () => {
    it('ne modifie ni la valeur ni les params (cas nominal)', () => {
      const value: NumOrParam = { param: 'target' };
      const params: Params = { target: 100, deck: 'standard', hasJoker: false };
      const valueBefore = structuredClone(value);
      const paramsBefore = structuredClone(params);
      deepFreeze(value);
      deepFreeze(params);

      expect(resolveNumOrParam(value, params)).toBe(100);
      expect(value).toStrictEqual(valueBefore);
      expect(params).toStrictEqual(paramsBefore);
    });

    it('ne modifie ni la valeur ni les params (chemin en erreur)', () => {
      const value: NumOrParam = { param: 'missing' };
      const params: Params = { target: 100 };
      const valueBefore = structuredClone(value);
      const paramsBefore = structuredClone(params);
      deepFreeze(value);
      deepFreeze(params);

      expect(() => resolveNumOrParam(value, params)).toThrow(Error);
      expect(value).toStrictEqual(valueBefore);
      expect(params).toStrictEqual(paramsBefore);
    });

    it('est pure : mêmes entrées, même sortie, sans effet de bord entre deux appels', () => {
      const params = deepFreeze<Params>({ target: 42 });
      const first = resolveNumOrParam({ param: 'target' }, params);
      const second = resolveNumOrParam({ param: 'target' }, params);
      expect(first).toBe(42);
      expect(second).toBe(first);
      expect(params).toStrictEqual({ target: 42 });
    });
  });
});

// ═════════════════════════════════════════════════════════════════════
// findEntry
// ═════════════════════════════════════════════════════════════════════

describe('findEntry', () => {
  /** Fabrique fraîche à chaque appel pour éviter tout partage d'état entre tests. */
  const buildEntries = (): Entry[] => [
    { fieldId: 'tricks', targetId: 'p1', value: 3 },
    { fieldId: 'tricks', targetId: 'p2', value: 1 },
    { fieldId: 'bet', targetId: 'p1', value: 2 },
    { fieldId: 'dutch', targetId: 'p2', value: true },
    { fieldId: 'roundWinner', value: 'p1' }, // exclusive : pas de targetId
    { fieldId: 'comment', value: 'bonne manche' }, // scope round : pas de targetId
  ];

  describe('cas normaux', () => {
    it("trouve une entrée de scope « round » (sans targetId) par son fieldId", () => {
      const round = makeRound(buildEntries());
      expect(findEntry(round, 'roundWinner')).toEqual({ fieldId: 'roundWinner', value: 'p1' });
    });

    it('trouve une entrée de scope « player » par fieldId + targetId', () => {
      const round = makeRound(buildEntries());
      expect(findEntry(round, 'tricks', 'p2')).toEqual({
        fieldId: 'tricks',
        targetId: 'p2',
        value: 1,
      });
    });

    it('distingue deux joueurs pour un même champ', () => {
      const round = makeRound(buildEntries());
      expect(findEntry(round, 'tricks', 'p1')?.value).toBe(3);
      expect(findEntry(round, 'tricks', 'p2')?.value).toBe(1);
    });

    it('distingue deux champs pour un même joueur', () => {
      const round = makeRound(buildEntries());
      expect(findEntry(round, 'tricks', 'p1')?.value).toBe(3);
      expect(findEntry(round, 'bet', 'p1')?.value).toBe(2);
    });

    it("ne dépend pas de l'ordre des entrées", () => {
      const round = makeRound(buildEntries().reverse());
      expect(findEntry(round, 'tricks', 'p1')?.value).toBe(3);
      expect(findEntry(round, 'roundWinner')?.value).toBe('p1');
    });

    it.each<[string, Entry['value']]>([
      ['zéro', 0],
      ['false', false],
      ['chaîne vide', ''],
      ['null (exclusive sans vainqueur)', null],
      ['tableau de chaînes', ['a', 'b']],
      ['texte', 'texte libre'],
    ])('retourne bien l\'entrée même si sa valeur est falsy ou spéciale : %s', (_label, value) => {
      const round = makeRound([{ fieldId: 'f', targetId: 'p1', value }]);
      const result = findEntry(round, 'f', 'p1');
      expect(result).toBeDefined();
      expect(result?.value).toStrictEqual(value);
    });

    it('traite targetId = undefined comme un targetId omis', () => {
      const round = makeRound(buildEntries());
      expect(findEntry(round, 'roundWinner', undefined)).toEqual({
        fieldId: 'roundWinner',
        value: 'p1',
      });
    });
  });

  describe('cas limites : entrée introuvable', () => {
    it('retourne « rien » si le fieldId est inconnu', () => {
      expectNoEntry(findEntry(makeRound(buildEntries()), 'unknown'));
      expectNoEntry(findEntry(makeRound(buildEntries()), 'unknown', 'p1'));
    });

    it('retourne « rien » si le champ existe mais pas pour ce targetId', () => {
      expectNoEntry(findEntry(makeRound(buildEntries()), 'tricks', 'p3'));
    });

    it('retourne « rien » si la manche ne contient aucune entrée', () => {
      expectNoEntry(findEntry(makeRound([]), 'tricks', 'p1'));
      expectNoEntry(findEntry(makeRound([]), 'roundWinner'));
    });

    it("retourne « rien » pour un champ par joueur cherché sans targetId (correspondance stricte)", () => {
      expectNoEntry(findEntry(makeRound(buildEntries()), 'tricks'));
    });

    it('retourne « rien » pour un champ de scope round cherché avec un targetId', () => {
      expectNoEntry(findEntry(makeRound(buildEntries()), 'roundWinner', 'p1'));
    });

    it('est sensible à la casse du fieldId et du targetId', () => {
      const round = makeRound(buildEntries());
      expectNoEntry(findEntry(round, 'Tricks', 'p1'));
      expectNoEntry(findEntry(round, 'tricks', 'P1'));
    });

    it('ne confond pas fieldId et targetId', () => {
      const round = makeRound([{ fieldId: 'tricks', targetId: 'p1', value: 3 }]);
      expectNoEntry(findEntry(round, 'p1', 'tricks'));
      expectNoEntry(findEntry(round, 'p1'));
    });
  });

  describe('cas limites : doublons', () => {
    it('ne lève pas d\'erreur et retourne la première occurrence (la détection des doublons relève de validateRound)', () => {
      const round = makeRound([
        { fieldId: 'tricks', targetId: 'p1', value: 3 },
        { fieldId: 'tricks', targetId: 'p1', value: 99 },
      ]);
      expect(findEntry(round, 'tricks', 'p1')?.value).toBe(3);
    });
  });

  describe('absence de mutation', () => {
    it('ne modifie ni la manche, ni le tableau entries, ni les valeurs (entrée trouvée)', () => {
      const round = makeRound([
        ...buildEntries(),
        { fieldId: 'hand', targetId: 'p1', value: ['7H', 'KS'] },
      ]);
      const before = structuredClone(round);
      deepFreeze(round);

      expect(findEntry(round, 'tricks', 'p2')?.value).toBe(1);
      expect(findEntry(round, 'roundWinner')?.value).toBe('p1');
      expect(findEntry(round, 'hand', 'p1')?.value).toStrictEqual(['7H', 'KS']);
      expect(round).toStrictEqual(before);
    });

    it('ne modifie pas la manche quand rien n\'est trouvé', () => {
      const round = makeRound(buildEntries());
      const before = structuredClone(round);
      deepFreeze(round);

      expectNoEntry(findEntry(round, 'unknown', 'p1'));
      expect(round).toStrictEqual(before);
    });

    it("préserve l'ordre des entrées (pas de tri sur place)", () => {
      const round = makeRound(buildEntries());
      const orderBefore = round.entries.map((e) => `${e.fieldId}/${e.targetId ?? ''}`);
      deepFreeze(round);

      findEntry(round, 'comment');
      findEntry(round, 'dutch', 'p2');

      expect(round.entries.map((e) => `${e.fieldId}/${e.targetId ?? ''}`)).toStrictEqual(
        orderBefore,
      );
    });

    it("n'ajoute pas de propriété targetId: undefined aux entrées sans targetId", () => {
      const round = makeRound([{ fieldId: 'roundWinner', value: 'p1' }]);
      deepFreeze(round);

      findEntry(round, 'roundWinner');

      expect(Object.keys(round.entries[0]!)).toStrictEqual(['fieldId', 'value']);
    });

    it('est pure : appels répétés, mêmes résultats', () => {
      const round = deepFreeze(makeRound(buildEntries()));
      const first = findEntry(round, 'tricks', 'p1');
      const second = findEntry(round, 'tricks', 'p1');
      expect(second).toEqual(first);
    });
  });
});