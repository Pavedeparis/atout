# V8 neutre et universelle

**Session ID:** ses_dc9ab5af0ffexzQHkoMafxowfa
**Created:** 02/12/2026 11:37:26
**Updated:** 02/12/2026 20:45:11

---

## User

explique moi la V8 en prenant en compte les fichiers md vresions et contenu  il faut que le code soit neutre (pas spécifique à un jeu particulier) et universel, explique l'utilité, comment le tester et donne un regarde critique dessus (sois concis dans ta réponse) 

---

## Assistant

## V8 — ce qu'elle est

**État actuel :** V1→V7 sont commités, V8 n'existe pas encore (pas de dossier `storage/`, pas de `container.ts`). Les deux docs la décrivent : `versions.md` §V8 (lignes 70-78) et `contenu.md` (lignes 219-242 et 386-392).

**But :** rendre les données **durables** en branchant les ports du domaine sur `localStorage`, sans que le domaine sache *où* ni *comment* c'est stocké.

- `storageClient.ts` : `readJson<T>(key, fallback)` / `writeJson<T>(key, value)`, préfixe `atout:v1:`, `try/catch` sur `JSON.parse` **et** sur l'accès au stockage → une clé absente/corrompue/quota plein renvoie le `fallback` sans crasher.
- `LocalStorageMatchRepository` : `save` (upsert par `id`), `findById`, `findInProgress`, `findAll`.
- `LocalStoragePlayerRepository` : `findAll`, `findById`, `save` (upsert, pas de doublon).
- `container.ts` : instancie `gameRepository` (JSON), `matchRepository`, `playerRepository` en un point unique.

## Neutralité / universalité

La V8 doit rester **agnostique du jeu** — c'est sa seule vraie contrainte de conception :

- Aucune référence à Papayoo/Président/Scopa : pas d'`if (game.id === ...)`, pas de score, pas de `scoring_kind`.
- Elle ne manipule que `Match` et `Player`, qui sont déjà génériques (avec `planned_rounds`, `participants.active`, `elimination_order`… que `versions.md` ne mentionne pas : **c'est `types.ts` qui fait foi**, pas le doc, qui a pris du retard).
- Persistance par **sérialisation passive** : sauvegarder/relire, jamais recalculer. Les totaux et classements restent recalculés par le domaine depuis `match.rounds`.
- **Injection du stockage** : constructeur acceptant un `Storage`-like, avec `window.localStorage` par défaut. C'est ce qui rend le code universel (navigateur, tests, futur adaptateur API/IndexedDB) et testable sans jsdom.
- **Clés génériques** (`atout:v1:matches`, `atout:v1:players`), versionnées pour permettre un futur `v2`.
- Copie profonde en lecture (`structuredClone`) comme le fait déjà `JsonGameRepository`, pour éviter les mutations externes.

## Comment tester

`versions.md` demande : clé corrompue → `fallback` sans exception, puis `save` → `findById` OK. En pratique :

1. **`storageClient.test.ts`** avec un faux `Storage` en mémoire : round-trip, préfixe appliqué, JSON invalide → fallback, `setItem` qui throw → pas d'exception, clé absente → fallback.
2. **Repositories** avec le même faux stockage : `save` puis `findById` ; deux `save` même `id` = un seul élément et données à jour ; `findAll` renvoie des copies ; `findInProgress` ne retient que `in_progress` et, s'il y en a plusieurs, **la plus récente** (`updated_at`) ; `null` sinon ; joueurs : liste vide → `[]`, pas de doublon.
3. **`container.test.ts`** : les 3 repositories sont instanciés et partagent bien le stockage injecté.
4. **Commandes** : `npx vitest run`, `npx tsc -b --noEmit`, `npm run lint`.
5. **Manuel navigateur** : DevTools → Application → Local Storage, vérifier les clés `atout:v1:*`, recharger et reprendre une partie, puis corrompre une valeur à la main et vérifier que l'app ne casse pas.

⚠️ Vitest tourne ici en environnement **node** (pas de `test.environment: 'jsdom'` dans `vite.config.ts`) : `window`/`localStorage` sont absents → confirme que l'injection du stockage n'est pas un luxe, c'est une nécessité de testabilité.

## Regard critique

- **Lecture non validée** : contrairement à `JsonGameRepository` qui normalise tout, `readJson<T>` fait un cast. Un JSON valide mais mal formé (champ manquant) passe et casse plus tard dans le domaine. Risque faible (on n'écrit que via le domaine) mais réel après corruption manuelle.
- **Versionnage grossier** : `atout:v1:` sert de namespace, pas de migration. Passer en `v2` = perte silencieuse des données (fallback). Acceptable MVP, à documenter.
- **`findInProgress` ambigu** : le port ne dit pas quoi faire s'il y a plusieurs parties en cours ; sans règle « plus récente », le comportement n'est pas déterministe. À trancher explicitement.
- **localStorage** : synchrone, ~5 Mo, mono-onglet (last-write-wins), effacé avec les données navigateur, pas d'export. OK pour un MVP local, pas pour du multi-appareils.
- **Écriture de tout le tableau** à chaque manche : O(n), négligeable ici mais à savoir.
- **`container.ts` en singleton de module** (comme le suggère `contenu.md`) : pratique, mais complique les tests ; une factory `createContainer(storage?)` est plus propre et reste compatible avec l'esprit du doc.
- **Dérive documentaire** : `contenu.md` parle de `scoring.ts` alors que le fichier est `scoringRules.ts`, et `versions.md` ignore les champs ajoutés en V4-V7. La V8 doit se caler sur le code, pas sur le doc.

Si tu veux, je peux te détailler le **plan d'implémentation fichier par fichier** (signatures, cas de test exacts) — dis-moi juste si tu préfères `container.ts` en singleton ou en factory. Pour l'écriture réelle, il faudra basculer sur l'agent d'implémentation.

---

## User

donne moi ta recommandation si tu avais carte blanche sur cette V8

---

## Assistant

## Ma recommandation si j'avais carte blanche

**Principe directeur :** la V8 est un simple **adaptateur de sérialisation**. Elle ne connaît que `Match`, `Player` et des clés. Zéro import de `domain/rules`, zéro `game.id`, zéro score. Toute la valeur ajoutée est dans la robustesse et la testabilité, pas dans la fonctionnalité.

### Les 6 décisions que je prendrais

1. **Factory plutôt que singleton** : `createContainer(store?)` qui retourne les 3 repositories, *plus* un export `container` par défaut pour l'app. Avantage : tests triviaux, et la résolution de `localStorage` est **paresseuse** (jamais évaluée à l'import → pas de crash SSR/node).
2. **Stockage injecté** : un mini-type `StorageLike` (`getItem`/`setItem`) dans `infrastructure/storage`, jamais dans `domain`. Les repos le reçoivent au constructeur, avec `window.localStorage` en défaut. C'est ce qui rend le code universel et testable sans jsdom.
3. **Deux clés de collection**, pas une clé par entité : `atout:v1:matches` et `atout:v1:players`. Upsert = lire → remplacer/ajouter → réécrire. Une clé par match exigerait un index à maintenir : complexité inutile pour un MVP mono-utilisateur.
4. **Validation légère en lecture** : j'ajoute un garde optionnel à `readJson` — `readJson<T>(key, fallback, guard?)` — et les repos passent un `isMatch`/`isPlayer` minimal. Ça ferme le trou « JSON valide mais objet malformé » repéré dans ma critique, sans écrire un schéma complet.
5. **`writeJson` retourne un booléen** (au lieu de `void`) : un quota plein devient observable. Les méthodes `save` restent `void` pour respecter les ports ; l'échec est best-effort, pas de throw (philosophie « ne jamais crasher »).
6. **`findInProgress` déterministe** : la partie `in_progress` la plus récente selon `updated_at`, départage par `id` en cas d'égalité. Ça comble l'ambiguïté du port sans le modifier.

### Arborescence et signatures cibles

```
src/infrastructure/storage/
  StorageLike.ts                  // interface getItem/setItem
  storageClient.ts
  storageClient.test.ts
  LocalStorageMatchRepository.ts  (+ .test.ts)
  LocalStoragePlayerRepository.ts (+ .test.ts)
src/container.ts                  (+ container.test.ts)
```

```ts
export const STORAGE_PREFIX = 'atout:v1:';
export const STORAGE_KEYS = { matches: 'matches', players: 'players' } as const;

readJson<T>(key: string, fallback: T, guard?: (v: unknown) => v is T): T
writeJson<T>(key: string, value: T): boolean
```

```ts
new LocalStorageMatchRepository(store: StorageLike = resolveLocalStorage())
new LocalStoragePlayerRepository(store: StorageLike = resolveLocalStorage())
createContainer(store?: StorageLike): { gameRepository; matchRepository; playerRepository }
```

Pas besoin de `structuredClone` en lecture : le `JSON.parse` produit déjà des objets neufs. En écriture, `JSON.stringify` fige l'état au moment du `save` — donc pas de mutation a posteriori possible. C'est plus simple que ce que fait `JsonGameRepository`, et justifié.

### Les tests que j'écrirais (dans cet ordre)

1. **`storageClient`** : round-trip ; préfixe systématique ; JSON invalide → fallback ; `getItem` qui throw → fallback ; `setItem` qui throw → `false` sans exception ; garde qui rejette → fallback.
2. **Repositories** avec un faux `StorageLike` en mémoire (avec injection de panne) : `save`→`findById` ; deux `save` même `id` = un seul élément mis à jour (et ordre d'insertion préservé) ; `findAll` vide → `[]` ; `findInProgress` ignore `finished`/`paused`/`abandoned` et choisit la plus récente ; entrée corrompue filtrée sans crash ; le repo ne mute jamais l'objet reçu.
3. **Container** : les 3 repos sont câblés, partagent le même store, `gameRepository.findAll()` renvoie toujours 4 jeux.
4. **Garde d'architecture** (bonus, un seul test) : `infrastructure/storage/*` n'importe pas `domain/rules`. C'est la traduction mécanique de « neutre et universel », et ça coûte 5 lignes.
5. Puis `npx vitest run`, `npx tsc -b --noEmit`, `npm run lint`.

### Ce que je refuserais de faire

- Passer les ports en `async` : `localStorage` est synchrone ; promisifier contaminerait hooks et domaine sans bénéfice. À reporter au jour où un backend réseau arrive.
- Ajouter IndexedDB, du chiffrement, de la synchro multi-onglets ou un système de migration : hors périmètre MVP, et la V8 doit rester petite.
- Stocker un `schemaVersion` dans une enveloppe JSON : le préfixe suffit ; la migration sera de toute façon écrite à la main le jour venu.
- Toucher au domaine : si la V8 a besoin d'une règle métier, c'est que la conception est fausse.

### Docs

`versions.md` §V8 et `contenu.md` sont en retard sur `types.ts` (pas de `planned_rounds`, `active`, `elimination_order` ; `scoring.ts` au lieu de `scoringRules.ts`). Je recommande de corriger ces deux passages dans le même commit que la V8, sinon la prochaine version repartira sur une spec fausse.

Si tu valides ces choix (notamment factory + garde optionnel + `writeJson` booléen), je peux te le figer en plan d'implémentation détaillé — et il faudra basculer sur l'agent d'implémentation pour écrire les fichiers.

---

## User

proposes une nouvelle version de contenu.md et mets à jour versions.md en fonction des modifications

---

## Assistant

Je suis en mode Plan : je ne peux pas écrire dans le dépôt. Voici donc les deux contenus exacts à appliquer — bascule sur l'agent Build pour que je les enregistre.

---

# 1. `docs/contenu.md` — nouvelle version

````markdown
# Atout — Architecture et contenu du projet

> **État au commit V7 :** domaine terminé (V1–V7), présentation vide, V8 (persistance) = version courante, V9+ = à venir.
> **Règle fondatrice :** le code est générique. Aucun comportement ne dépend d'un jeu nommé ; tout jeu est une donnée (`games.json`) interprétée par le domaine.

## 1. Principes d'organisation

Architecture en couches TypeScript :

* **`domain/`** : cœur métier pur. Aucune dépendance à React, `localStorage`, `Date` ou `crypto`.
* **`infrastructure/`** : données statiques (`games.json`) et persistance concrète (`localStorage`).
* **`presentation/`** : hooks, composants, pages. **Vide à ce stade.**
* **`src/container.ts`** : assemblage des dépendances concrètes.
* **`src/App.tsx`** : navigation (encore le template Vite, à remplacer en V10).

Règle de dépendance : `presentation → domain ← infrastructure`. `infrastructure/storage` n'importe jamais `domain/rules`.

Convention de test (ADR03) : tests **colocalisés** avec le fichier testé, nommés `*.test.ts(x)`.

## 2. Arborescence réelle

```text
src/
├── domain/
│   ├── entities/{types.ts, index.ts}                         ✅ V2
│   ├── ports/{GameRepository, PlayerRepository, MatchRepository}.ts  ✅ V3
│   └── rules/
│       ├── gameRules.ts        (+ test)                      ✅ V4
│       ├── roundRules.ts       (+ test)                      ✅ V5
│       ├── scoringRules.ts     (+ test)                      ✅ V6
│       └── matchRules.ts       (+ test)                      ✅ V7
├── infrastructure/
│   ├── data/{games.json, JsonGameRepository.ts} (+ test)     ✅ V3
│   └── storage/                                              🚧 V8
│       ├── StorageLike.ts
│       ├── storageClient.ts              (+ test)
│       ├── LocalStorageMatchRepository.ts (+ test)
│       └── LocalStoragePlayerRepository.ts (+ test)
├── presentation/
│   ├── hooks/useGames.jsx                                    ⏳ placeholder vide (V9)
│   ├── components/Button.jsx                                 ⏳ placeholder vide (V10)
│   └── pages/GamePage.tsx                                    ⏳ placeholder vide (V10)
├── container.ts                                              🚧 V8
├── setupTests.ts                                             ✅ présent, à brancher (V9)
└── App.tsx                                                   ✅ template Vite
```

## 3. `domain/entities/types.ts`

Vocabulaire figé, sans logique.

* `ScoringKind = 'winner' | 'hierarchy' | 'criteria' | 'points'`
* `MatchStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned'`
* `CriterionAttribution = 'most' | 'each' | 'per_unit'`
* `CriterionTiePolicy = 'none' | 'shared'` (défaut : `none`)
* `WinningDirection = 'highest' | 'lowest'`
* `GameSource = 'builtin' | 'custom'`
* `EndCondition = 'rounds' | 'target_score' | 'last_active_player' | 'manual'`
* `RankingMode = 'score' | 'elimination'`
* `JsonValue` / `JsonObject` : types des règles descriptives libres.

Entités :

| Type | Champs |
|---|---|
| `Game` | `id`, `source`, `name`, `players_min`, `players_max`, `rules: GameRules \| null`, `scoring_kind`, `winning_direction`, `target_score: number \| null`, `end_condition`, `ranking_mode`, `criteria?: Criterion[]` |
| `GameRules` | `round_limit?: RoundLimit` + clés descriptives `JsonValue` |
| `Criterion` | `id`, `label`, `points`, `attribution`, `tie_policy?` |
| `RoundLimit` | `fixed {rounds}` \| `per_player {rounds}` \| `by_player_count {ranges}` \| `chosen {min?, max?}` |
| `Match` | `id`, `game_id`, `status`, `started_at`, `updated_at`, `planned_rounds: number \| null`, `participants`, `rounds` |
| `Participant` | `player_id`, `seat`, `active`, `elimination_order: number \| null` |
| `Round` | `position`, `input: RoundInput \| null` |
| `Player` | `id`, `name` |
| `Standing` | `player_id`, `score`, `rank`, `tied`, `is_winner` |

Saisies : `PointsRoundInput = Record<string, number>`, `HierarchyRoundInput = Record<string, number>`, `CriteriaRoundInput = Record<string, Record<string, number | boolean>>`, `WinnerRoundInput = { winner_id: string }`, `RoundInput` = union des quatre.

**Vérification :** `npx tsc -b --noEmit` ; un `Match` incomplet est rejeté par le compilateur.

## 4. `domain/ports/`

Interfaces pures, sans implémentation ni dépendance technologique.

```ts
interface GameRepository   { findAll(): Game[]; findById(id: string): Game | null }
interface PlayerRepository { findAll(): Player[]; findById(id: string): Player | null; save(player: Player): void }
interface MatchRepository  { save(match: Match): void; findById(id: string): Match | null;
                             findInProgress(): Match | null; findAll(): Match[] }
```

**Contrainte :** les ports sont synchrones (choix assumé, `localStorage` l'est aussi). Le passage en asynchrone est reporté à l'arrivée d'un backend réseau.

## 5. `domain/rules/`

Fonctions pures, génériques, pilotées par `Game`, sans mutation des entrées.

### `gameRules.ts`
* `normalizeText(value: string): string` — NFD, suppression des diacritiques, minuscules, espaces compactés.
* `filterGames(games: readonly Game[], query: string): Game[]` — recherche sur `name` **et** `id`, insensible casse/accents, retourne une copie.
* `canStartMatch(game: Game, playerCount: number): { valid, reason? }` — bornes inclusives, entier positif.
* `getExpectedRoundsCount(game: Game, playerCount: number): number | null` — `fixed`, `per_player` (× joueurs), `by_player_count` ; `chosen` renvoie `null` (le nombre vit dans `Match.planned_rounds`).

### `roundRules.ts`
* `validateRoundInput(game, playerIds: readonly string[], input: unknown): { valid, reason? }`
  * `points` : score fini pour chaque joueur, aucun joueur inconnu.
  * `hierarchy` : rangs entiers uniques de `1..N`.
  * `criteria` : `each` → booléen ; `per_unit`/`most` → entier ≥ 0 ; critères exactement ceux du jeu.
  * `winner` : `winner_id` seul champ, participant existant.
  * Rejette `null`, tableaux, doublons de joueurs, identifiants vides.

### `scoringRules.ts`
* `computeRoundScores(game, playerIds, roundInput): Record<string, number>` — un score fini par joueur.
  * `points` : valeurs telles quelles ; `winner` : `1` au vainqueur ;
  * `hierarchy` : `N − rang` ; `criteria` : `each` (booléen), `per_unit` (quantité × points), `most` (maximum strict > 0, `tie_policy` `none`/`shared`).
* `computeTotals(game, match): Record<string, number>` — recalcul depuis `match.rounds` triées par `position`.
* `resolveRankLabel(rank: number): string` — libellé **neutre** (`1er`, `2e`…), sans titre propre à un jeu.
* `isGameOver(game, totals, roundsCount, plannedRounds): boolean` — manches prévues ou cible atteinte par un **leader unique**.
* `isMatchOver(game, match): boolean` — `finished`/`abandoned`, `manual`, `last_active_player`, `rounds`, `target_score`.
* `computeRanking(game, totals): Standing[]` — tri selon `winning_direction`, ex æquo au même rang, `is_winner` pour le rang 1, départage stable par `player_id`.
* `computeMatchRanking(game, match): Standing[]` — mode `elimination` : actifs d'abord, puis éliminés du dernier au premier.

### `matchRules.ts`
* `createMatch({ id, game, playerIds, startedAt, plannedRounds? }): Match` — vérifie les bornes, l'unicité des joueurs, valide `plannedRounds` uniquement si `round_limit.type === 'chosen'`, sièges `1..N`, `active: true`.
* `addRound(match, game, input, updatedAt): Match` — valide, ajoute en fin, positions continues, immuable.
* `updateRound(match, game, position, input, updatedAt): Match` — remplace la seule manche ciblée.
* `finishMatch(match, updatedAt): Match` — idempotent si déjà `finished`, refuse `abandoned`.
* `eliminateParticipant(match, playerId, updatedAt): Match` — `active: false`, `elimination_order` croissant, refuse d'éliminer le dernier actif.

**Neutralité :** aucune de ces fonctions ne teste `game.id`. Ajouter un jeu = ajouter une entrée JSON, sans toucher au domaine.

## 6. `infrastructure/data/`

* `games.json` : 4 jeux `builtin` illustrant les 4 modes.
  * `papayoo` — `points`, `lowest`, `rounds` + `by_player_count`.
  * `president` — `hierarchy`, `highest`, `rounds` + `chosen`.
  * `scopa` — `criteria`, `highest`, `target_score: 11`, critères `most`/`each`/`per_unit`.
  * `bataille-corse` — `winner`, `last_active_player`, `ranking_mode: elimination`.
* `JsonGameRepository` : normalise et valide le JSON au chargement (`[games.json] ...` en cas d'erreur), force `source: 'builtin'`, vérifie les doublons d'`id`, la couverture des plages `by_player_count`, la cohérence `end_condition`/`target_score`, `criteria` obligatoire pour le mode `criteria`. Renvoie des copies profondes.

## 7. `infrastructure/storage/` — cible V8

Adaptateur de **sérialisation passive** : lire/écrire, jamais calculer.

```ts
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
```

* `STORAGE_PREFIX = 'atout:v1:'`, clés `matches` et `players` (une clé par collection, pas une clé par entité).
* `readJson<T>(key, fallback, guard?: (v: unknown) => v is T): T` — `try/catch` sur l'accès et sur `JSON.parse`, garde optionnelle, repli silencieux sur `fallback`.
* `writeJson<T>(key, value): boolean` — `try/catch` (quota, mode privé) ; `false` en cas d'échec, jamais d'exception.
* `LocalStorageMatchRepository(store)` / `LocalStoragePlayerRepository(store)` : `save` = upsert par `id` (ordre d'insertion préservé), `findAll` vide → `[]`, copies obtenues par le cycle JSON.
* `findInProgress()` : uniquement `status === 'in_progress'`, la plus récente par `updated_at`, départage par `id`.

**Invariants de neutralité :** aucun import de `domain/rules`, aucune référence à un jeu, aucun appel à `computeTotals`/`computeRanking`, seulement `Match` et `Player`.

**Stockage injecté :** `constructor(store: StorageLike = resolveStorage())`. `resolveStorage()` retourne `localStorage` s'il est accessible, sinon un stockage mémoire (mode SSR/test), pour ne jamais crasher.

## 8. `container.ts` — cible V8

```ts
function createContainer(store?: StorageLike): {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
};

function getContainer(): Container; // singleton paresseux pour l'app
```

Point unique d'assemblage : `JsonGameRepository` + les deux repositories `localStorage`. Aucune logique métier. La factory est utilisée par les tests avec un faux `StorageLike`.

## 9. `presentation/` — cible V9+

**Aucun écran n'est implémenté.** Les fichiers `useGames.jsx`, `Button.jsx` et `GamePage.tsx` sont des placeholders vides à remplacer.

* Hooks : `useGames` (filtrage via `filterGames`), `usePlayers` (anti-doublon via `normalizeText`), `useMatch` (transitions du domaine, `isMatchOver`, sauvegarde à chaque évolution).
* Composants : `GameCard`, `RulesModal`, `PlayerSelector`, `RoundInput`, `ScoreTable`, `RankingPodium`, `ResumeMatchBanner`.
* Pages : `LibraryPage`, `GameDetailPage`, `MatchSetupPage`, `MatchPage`, `ResultPage`.

Toute la logique reste dans `domain/rules` ; les composants ne font que présenter et déléguer.

## 10. Vérifications

```bash
npx tsc -b --noEmit
npx vitest run
npm run lint
```

* Domaine et infrastructure : environnement node, aucun DOM requis.
* React (V9+) : ajouter `test.environment`/`setupFiles` dans `vite.config.ts` (ou `// @vitest-environment jsdom` par fichier) — `setupTests.ts` existe mais n'est pas encore branché.

## 11. Limites connues

* `localStorage` : synchrone, ~5 Mo, mono-onglet (last-write-wins), perdu avec les données navigateur.
* Le préfixe `atout:v1:` sert de namespace, pas de migration : un passage en `v2` repart du `fallback`.
* La lecture des parties/joueurs n'est validée que par une garde de forme minimale (contrairement à `games.json`).
* L'échec d'écriture (`writeJson → false`) est best-effort et silencieux pour l'utilisateur.
* `presentation/` et `App.tsx` sont encore au stade du socle.
````

---

# 2. `docs/versions.md` — sections à remplacer

Les sections **V1**, **V10 à V13** restent inchangées (hors correction du titre). Remplacer V2 à V9 et la checklist V14 par ce qui suit.

### V2 — Vocabulaire métier (`domain/entities`)

```markdown
## V2 — Vocabulaire métier (`domain/entities`)

**Objectif :** figer les types avant d'écrire la moindre logique.

- `types.ts` : `Game`, `GameRules`, `RoundLimit` (`fixed`, `per_player`, `by_player_count`, `chosen`), `Match`, `Round`, `Participant`, `Player`, `Criterion`, `Standing`, `JsonValue`.
- Unions : `ScoringKind`, `MatchStatus`, `CriterionAttribution`, `CriterionTiePolicy`, `WinningDirection`, `GameSource`, `EndCondition`, `RankingMode`.
- 4 `RoundInput` : `PointsRoundInput`, `HierarchyRoundInput`, `CriteriaRoundInput`, `WinnerRoundInput`.
- `index.ts` : `export * from './types'`.

**Vérification :** `tsc --noEmit` passe, et un objet `Match` sans champ obligatoire est rejeté par le compilateur.
```

### V3 — Contrats et catalogue (`domain/ports` + `infrastructure/data`)

```markdown
## V3 — Contrats et catalogue (`domain/ports` + `infrastructure/data`)

**Objectif :** définir ce que l'app attend du stockage, et fournir les jeux.

- `GameRepository.ts`, `PlayerRepository.ts`, `MatchRepository.ts` (interfaces seulement, synchrones).
- `games.json` avec les 4 jeux modèles : Papayoo (`points`), Président (`hierarchy`), Scopa (`criteria`), Bataille corse (`winner`).
- `JsonGameRepository.ts` : normalisation + validation complète du JSON (`[games.json] ...`), `source: 'builtin'`, copies profondes.

**Vérification :** `findAll()` renvoie 4 jeux, `findById('inexistant')` renvoie `null`, un catalogue invalide lève une erreur explicite.
```

### V4 — Règles de catalogue et de démarrage

```markdown
## V4 — Règles de catalogue et de démarrage (`gameRules.ts`)

**Objectif :** première logique pure, avec ses tests.

- `normalizeText`, `filterGames` (nom **et** id), `canStartMatch`, `getExpectedRoundsCount`.
- `getExpectedRoundsCount` gère `fixed`, `per_player` (× effectif), `by_player_count` ; `chosen` renvoie `null`.
- `gameRules.test.ts` couvre accents, casse, espaces, bornes inclusives, valeurs négatives/non entières et plages non couvertes.

**Vérification :** les tests passent et aucun tableau d'entrée n'est muté.
```

### V5 — Validation d'une manche

```markdown
## V5 — Validation de saisie d'une manche (`roundRules.ts`)

**Objectif :** ne jamais laisser entrer une manche invalide.

- `validateRoundInput` pour les 4 modes : `points` (scores finis), `hierarchy` (rangs uniques `1..N`), `criteria` (`each` booléen, `per_unit`/`most` entier ≥ 0, critères exacts), `winner` (`winner_id` participant).
- Rejet des `NaN`, rangs dupliqués/hors plage, joueurs ou critères inconnus, `null`, doublons de joueurs.

**Vérification :** le retour est toujours `{ valid, reason? }`, avec une `reason` non vide quand `valid` est faux.
```

### V6 — Moteur de score

```markdown
## V6 — Moteur de score (`scoringRules.ts`)

**Objectif :** calcul des scores, fin de partie et classement.

- `computeRoundScores(game, playerIds, input)` : `points`, `winner`, `hierarchy` (`N − rang`), `criteria` (`each`, `per_unit`, `most` avec `tie_policy` `none`/`shared`).
- `computeTotals(game, match)` : recalcul depuis `match.rounds`.
- `resolveRankLabel(rank)` : libellé neutre (`1er`, `2e`…).
- `isGameOver(game, totals, roundsCount, plannedRounds)` et `isMatchOver(game, match)` : seuil cible, manches prévues, `manual`, `last_active_player`, statuts clos.
- `computeRanking(game, totals)` : ex æquo, `is_winner`, sens de victoire.
- `computeMatchRanking(game, match)` : mode `elimination` (actifs puis éliminés).
- Tests à chaque sous-étape, un jeu de référence par mode.

**Vérification :** chaque `playerId` figure dans le résultat avec un nombre fini, et les totaux sont recalculés depuis `match.rounds`.
```

### V7 — Cycle de vie d'une partie

```markdown
## V7 — Cycle de vie d'une partie (`matchRules.ts`)

**Objectif :** des transitions d'état immuables.

- `createMatch` (id/date reçus, `seat` de 1 à N, `plannedRounds` validé si `chosen`).
- `addRound`, `updateRound` (validation, positions continues, immuabilité).
- `finishMatch` (idempotent), `eliminateParticipant` (`active`, `elimination_order`, dernier actif protégé).
- Tests : `nextMatch !== match`, positions continues, seule la manche ciblée change, scénario complet.

**Vérification :** créer → ajouter 3 manches → corriger la 2e → terminer passe en test unitaire, et l'élimination produit le classement attendu. **Le domaine est alors terminé.**
```

### V8 — Persistance

```markdown
## V8 — Persistance (`infrastructure/storage` + `container.ts`)

**Objectif :** que les données survivent au rechargement, sans que le domaine connaisse `localStorage`.

- `StorageLike` (`getItem`/`setItem`) injecté dans les repositories ; `resolveStorage()` bascule sur un stockage mémoire si `localStorage` est indisponible.
- `storageClient.ts` : préfixe `atout:v1:`, `readJson(key, fallback, guard?)`, `writeJson` retournant un booléen, `try/catch` sur l'accès et sur `JSON.parse`, repli sur `fallback`.
- `LocalStoragePlayerRepository.ts` et `LocalStorageMatchRepository.ts` : upsert par `id`, aucun calcul de score, aucune référence à un jeu, aucun import de `domain/rules`.
- `findInProgress()` : `in_progress` uniquement, la plus récente par `updated_at` puis `id`.
- `container.ts` : `createContainer(store?)` + `getContainer()` paresseux, instanciant `gameRepository`, `matchRepository`, `playerRepository`.

**Vérification :** une clé corrompue renvoie le `fallback` sans exception, un `setItem` qui échoue ne casse rien, `save` puis `findById` fonctionne, deux `save` de même `id` ne créent pas de doublon, et `findInProgress()` est déterministe.
```

### V9 — Hooks

```markdown
## V9 — Hooks (`presentation/hooks`)

**Objectif :** relier React au domaine, sans encore d'écran complet.

- Brancher `setupTests.ts` et l'environnement jsdom dans `vite.config.ts` (ou par fichier de test React).
- `useGames` (filtrage via `filterGames` + `useMemo`), `usePlayers` (anti-doublon via `normalizeText`), `useMatch` (`startNewMatch`, `submitRound`, `editRound`, `endMatchManually`, fin automatique via `isMatchOver` puis `finishMatch`, classement via `computeMatchRanking`).
- Remplacer les placeholders `useGames.jsx` vides par des fichiers `.ts` réellement implémentés.

**Vérification :** `filteredGames` réagit à la recherche ; après `submitRound`, les `totals` sont à jour et la partie est sauvegardée ; une partie reprise se recharge depuis le stockage.
```

### Checklist V14 (remplacer la liste)

```markdown
**Checklist de sortie :**

- [ ] `tsc -b --noEmit` sans erreur
- [ ] `vitest run` entièrement vert
- [ ] les 4 modes de comptage joués de bout en bout
- [ ] reprise après fermeture OK (via `findInProgress`)
- [ ] clé `localStorage` corrompue → `fallback`, aucune exception
- [ ] `infrastructure/storage` n'importe pas `domain/rules`
- [ ] aucune logique métier dans `App.tsx` ni dans les composants
```

---

Deux points à noter : `versions.md` annonçait « le domaine est terminé » dès V7 alors que la V8 n'existait pas encore — c'est cohérent, la V8 est de l'infrastructure, pas du domaine. Et `contenu.md` décrivait `scoring.ts` alors que le fichier réel est `scoringRules.ts` : la nouvelle version corrige ce décalage. Dis-moi si tu veux que j'applique ces deux fichiers (agent Build).

---

## User

il faut que ce soit technique (contenu.md) mais surtout du français, si je parlais et que j'expliquais le pronet à voix haute, vraiment bien le spécifier comme il faut en informatique mais aussi en français classique 

---

## Assistant

Je suis en mode Plan : je ne peux pas enregistrer le fichier. Voici le contenu à écrire dans `docs/contenu.md`, rédigé comme une explication technique à voix haute — français soutenu, vocabulaire informatique précis.

---

# Atout — Architecture, vocabulaire et règles du projet

Ce document décrit l'état réel du projet, et non l'état souhaité. Il se lit comme l'explication qu'on donnerait à un développeur qui arrive : d'abord l'idée générale, ensuite le vocabulaire, puis les contrats, puis les règles, et enfin la manière dont tout cela est rangé, testé et vérifié.

## 1. L'idée directrice

Atout est une application de suivi de scores pour les jeux de cartes et de société. Sa particularité tient en une phrase : **le moteur ne connaît aucun jeu en particulier**. Il ne sait pas ce qu'est le Papayoo, le Président ou la Scopa. Il sait seulement interpréter une description de jeu, écrite sous forme de données, et appliquer des règles génériques de comptage.

Autrement dit, ajouter un jeu ne consiste pas à écrire du code, mais à ajouter une entrée dans un fichier JSON. Le jour où l'on voudra proposer des jeux personnalisés, il suffira de produire ces mêmes données depuis l'interface, sans toucher au cœur du système. C'est cette contrainte qui rend le projet universel : toute la connaissance des jeux est reléguée dans la donnée, et toute la mécanique reste neutre.

## 2. L'architecture en couches

Le projet suit une architecture en couches, inspirée de l'architecture hexagonale. On distingue quatre zones.

Le **domaine** (`src/domain/`) est le noyau. Il contient le vocabulaire métier, les contrats d'accès aux données et les règles de calcul. Il est pur : aucune dépendance à React, à `localStorage`, à `Date` ou à `crypto`. C'est la partie qui doit rester vraie même si l'on change d'interface ou de moyen de stockage.

L'**infrastructure** (`src/infrastructure/`) est la périphérie technique. Elle fournit les données statiques (`games.json`) et la persistance concrète (`localStorage`). Elle dépend du domaine, jamais l'inverse.

La **présentation** (`src/presentation/`) est la surface visible : hooks React, composants, pages. Elle dépend du domaine pour les calculs et les transitions, et de rien d'autre pour la logique.

Enfin, le **conteneur** (`src/container.ts`) est le point d'assemblage. C'est le seul endroit où l'on décide quelle implémentation concrète sera branchée sur quel contrat. Cette séparation permet de remplacer `localStorage` par une API distante sans modifier ni le domaine ni les écrans.

La règle de dépendance s'énonce ainsi : `presentation → domain ← infrastructure`. Une flèche qui remonterait du domaine vers l'infrastructure serait une faute d'architecture. De la même manière, `infrastructure/storage` n'a le droit d'importer que les entités et les ports, jamais les règles : persister n'est pas calculer.

## 3. Le vocabulaire métier

Le fichier `src/domain/entities/types.ts` fige le vocabulaire avant toute logique. On y trouve les entités, les unions de valeurs autorisées et les formats de saisie.

Le type `Game` décrit un jeu. Il porte son identifiant, son nom, ses bornes de joueurs (`players_min`, `players_max`), son mode de comptage (`scoring_kind`), le sens de la victoire (`winning_direction`, `highest` ou `lowest`), un éventuel score cible, sa condition de fin (`end_condition`), son mode de classement (`ranking_mode`) et, le cas échéant, ses critères. Le champ `source` distingue les jeux fournis avec l'application (`builtin`) des jeux créés par l'utilisateur (`custom`). Le champ `rules` contient les éléments descriptifs libres, ainsi qu'une éventuelle limite de manches.

Cette limite de manches mérite une explication, car elle est plus riche qu'elle n'en a l'air. Le type `RoundLimit` autorise quatre formes : un nombre fixe (`fixed`), un nombre calculé par joueur (`per_player`), une table de correspondance selon l'effectif (`by_player_count`), ou un nombre choisi au lancement de la partie (`chosen`). Dans ce dernier cas, la valeur ne vit pas dans le jeu mais dans la partie, au champ `planned_rounds`. C'est une distinction importante : le jeu décrit une possibilité, la partie fixe une décision.

Le type `Match` représente une partie. Il contient son identifiant, le jeu auquel elle se rattache (`game_id`), son statut (`in_progress`, `paused`, `finished`, `abandoned`), ses dates, le nombre de manches prévu, ses participants et ses manches. Chaque `Participant` possède un numéro de place (`seat`), un indicateur d'activité (`active`) et un ordre d'élimination (`elimination_order`). Ces deux derniers champs existent pour les jeux où l'on sort du jeu : la Bataille corse en est l'illustration, mais le domaine, lui, ne le sait pas.

Chaque `Round` porte une position et une saisie (`input`). Cette saisie est l'une des quatre formes prévues : des points par joueur, des rangs par joueur, des valeurs par critère et par joueur, ou simplement l'identifiant du vainqueur. Le type `RoundInput` est l'union de ces quatre formes. C'est le point de rencontre entre ce que l'utilisateur saisit et ce que le moteur sait interpréter.

Le type `Criterion` décrit une façon d'attribuer des points : `each` accorde des points si le critère est validé, `per_unit` multiplie les points par une quantité, `most` les accorde à celui qui détient la valeur maximale. Le champ `tie_policy`, optionnel et valant `none` par défaut, indique si une égalité sur un critère `most` partage les points (`shared`) ou ne les accorde à personne (`none`). Le type `Standing` représente une ligne de classement : identifiant du joueur, score, rang, indicateur d'ex æquo et indicateur de victoire.

Enfin, `JsonValue` et `JsonObject` décrivent les valeurs autorisées dans les règles descriptives. Ce choix évite le `any` tout en laissant le champ `rules` ouvert à des informations propres à chaque jeu.

## 4. Les contrats d'accès aux données

Le dossier `src/domain/ports/` contient trois interfaces. En architecture hexagonale, on les appelle des **ports** : ils expriment ce que le domaine attend de l'extérieur, sans dire comment l'extérieur le fournit.

```ts
interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}

interface PlayerRepository {
  findAll(): Player[];
  findById(id: string): Player | null;
  save(player: Player): void;
}

interface MatchRepository {
  save(match: Match): void;
  findById(id: string): Match | null;
  findInProgress(): Match | null;
  findAll(): Match[];
}
```

Ces contrats sont volontairement synchrones. Ce n'est pas un oubli : `localStorage` est lui-même synchrone, et promettre ces méthodes contaminerait les hooks et le domaine sans bénéfice immédiat. Le passage à l'asynchrone sera justifié le jour où une source distante apparaîtra, et il se fera alors de manière explicite.

La méthode `findInProgress` mérite une précision. Le contrat demande « la partie en cours », au singulier, alors que le stockage peut en contenir plusieurs. Le choix retenu, et qui devra être respecté par toute implémentation, est de renvoyer la plus récente selon `updated_at`, avec départage par identifiant. Sans cette règle, le comportement ne serait pas déterministe.

## 5. Les règles du domaine

Le dossier `src/domain/rules/` contient les fonctions pures. « Pure » signifie deux choses : le résultat ne dépend que des arguments, et la fonction ne modifie jamais les objets qu'elle reçoit. On ne transforme pas une partie en place ; on en construit une nouvelle. Cette discipline rend les tests simples et les raisonnements fiables.

### 5.1 Règles de catalogue et de démarrage

`gameRules.ts` remplit quatre fonctions.

`normalizeText` prépare une chaîne pour la comparaison : décomposition Unicode, suppression des diacritiques, passage en minuscules, nettoyage des espaces. C'est ce qui permet de trouver « Éléphant » en tapant « elephant ».

`filterGames` s'appuie sur cette normalisation pour filtrer le catalogue, à la fois sur le nom et sur l'identifiant. Elle retourne toujours un nouveau tableau, même lorsque la requête est vide.

`canStartMatch` vérifie que le nombre de joueurs est un entier positif et qu'il tombe dans les bornes inclusives du jeu. Elle retourne un objet `{ valid, reason? }`, avec une raison explicite lorsque le démarrage est refusé.

`getExpectedRoundsCount` traduit la limite de manches en nombre concret. Une limite fixe se lit telle quelle, une limite par joueur se multiplie par l'effectif, une table par effectif sélectionne la plage correspondante. Une limite de type `chosen` renvoie `null`, puisque le nombre est porté par la partie et non par le jeu.

### 5.2 Validation d'une manche

`roundRules.ts` expose une fonction unique, `validateRoundInput(game, playerIds, input)`, qui aiguille vers le contrôle adapté au mode de comptage.

En mode `points`, chaque participant doit avoir un score numérique fini, et aucun joueur inconnu ne doit apparaître. En mode `hierarchy`, chaque participant doit recevoir un rang entier, unique, compris entre 1 et le nombre de joueurs. En mode `criteria`, chaque critère du jeu doit être renseigné : un booléen pour `each`, un entier positif ou nul pour `per_unit` et `most` ; tout critère inconnu est refusé. En mode `winner`, seul le champ `winner_id` est accepté, et il doit désigner un participant de la partie.

La fonction rejette également les saisies nulles ou mal formées, les listes de joueurs vides, les doublons d'identifiants et les identifiants vides. Elle ne lève pas d'exception : elle retourne un verdict. Ce choix permet à l'interface d'afficher un message sans interrompre le programme, et aux règles de transition de décider quoi faire de ce verdict.

### 5.3 Moteur de score

`scoringRules.ts` est le cœur du calcul. La fonction `computeRoundScores` transforme une saisie de manche en un score par joueur. En mode `points`, elle reprend les valeurs saisies. En mode `winner`, elle attribue un point au vainqueur et zéro aux autres. En mode `hierarchy`, elle convertit le rang en points selon la formule `N − rang` : le premier reçoit `N − 1`, le dernier zéro. En mode `criteria`, elle additionne les points de chaque critère, en traitant `each`, `per_unit` et `most`, ce dernier avec la politique d'égalité prévue.

`computeTotals` recalcule le cumul depuis les manches de la partie, triées par position. Elle ne stocke aucun total : elle les déduit. C'est ce qui garantit qu'une correction de manche se répercute immédiatement, sans risque d'incohérence entre un cache et l'historique.

`resolveRankLabel` produit un libellé de rang neutre, `1er`, `2e`, et ainsi de suite. Aucun titre propre à un jeu n'est codé en dur : si un jeu souhaite des libellés particuliers, cela relèvera de ses données, pas du moteur.

`isGameOver` détermine si la partie est terminée au vu des totaux, du nombre de manches jouées et du nombre de manches prévu. Une partie s'arrête lorsque le nombre de manches prévu est atteint, ou lorsqu'un score cible est franchi par un leader unique. En cas d'égalité en tête, la partie continue : c'est une décision explicite, justifiée par le fait qu'un seuil atteint par deux joueurs ne désigne pas de vainqueur.

`isMatchOver` complète cette évaluation à partir de l'état complet de la partie : une partie déjà terminée ou abandonnée est close, une partie en fin manuelle ne l'est pas automatiquement, une partie en fin par dernier joueur actif s'arrête lorsqu'il n'en reste qu'un, et les autres cas délèguent à `isGameOver`.

`computeRanking` produit le classement selon le sens de la victoire. Les joueurs à égalité partagent le même rang, et le vainqueur est celui qui occupe le rang 1. Le tri est stable, avec départage par identifiant pour garantir un ordre reproductible. `computeMatchRanking` ajoute le mode `elimination` : les joueurs encore actifs sont classés en premier selon leurs scores, puis les éliminés, du dernier sorti au premier.

### 5.4 Cycle de vie d'une partie

`matchRules.ts` décrit les transitions d'état, toujours de manière immuable.

`createMatch` construit une partie neuve : elle vérifie les bornes de joueurs, l'unicité des identifiants, valide le nombre de manches choisi lorsque le jeu l'autorise, attribue les places de 1 à N et initialise chaque participant comme actif. L'identifiant et la date sont reçus en paramètres, jamais produits à l'intérieur de la fonction : c'est ce qui rend la fonction déterministe et testable.

`addRound` valide la saisie, vérifie que la partie est encore modifiable, que le jeu correspond bien et que les positions sont continues, puis ajoute une manche en fin de liste. `updateRound` suit la même logique, mais remplace uniquement la manche ciblée. Dans les deux cas, la partie d'origine n'est pas modifiée : une nouvelle instance est retournée.

`finishMatch` clôt la partie. Elle est idempotente : terminer une partie déjà terminée ne change rien. En revanche, elle refuse d'agir sur une partie abandonnée. `eliminateParticipant` marque un joueur comme sorti, lui attribue l'ordre d'élimination suivant et refuse d'éliminer le dernier joueur actif, ce qui garantirait l'absurdité d'une partie sans vainqueur possible.

Le point commun de toutes ces fonctions est le même : aucune ne teste l'identifiant d'un jeu. Elles ne connaissent que la configuration générique reçue en argument.

## 6. Les données de jeu

`src/infrastructure/data/games.json` contient quatre jeux fournis avec l'application, choisis pour couvrir les quatre modes de comptage.

Papayoo illustre le mode `points` avec un sens de victoire inversé (`lowest`) et une limite de manches qui dépend de l'effectif (`by_player_count`). Président illustre le mode `hierarchy` avec un nombre de manches choisi au lancement (`chosen`). La Scopa illustre le mode `criteria` avec un score cible de 11 et des critères de toutes natures : `most` pour les majorités, `each` pour le Settebello, `per_unit` pour les Scope. La Bataille corse illustre le mode `winner` avec une fin par dernier joueur actif et un classement par élimination.

`JsonGameRepository` est l'adaptateur qui transforme ce fichier en objets `Game`. Son rôle ne se limite pas à lire : il valide. Un fichier JSON est écrit par un humain, donc faillible ; on le contrôle à la frontière du système, une bonne fois pour toutes. Le repository vérifie les champs obligatoires, les types, les énumérations, l'unicité des identifiants, la cohérence entre la condition de fin et la présence d'un score cible ou d'une limite de manches, la couverture complète des effectifs par les plages `by_player_count`, et la cohérence des critères. En cas d'erreur, il lève une exception préfixée par `[games.json]`, avec un message qui indique le champ fautif. Il force également `source` à `builtin`, puisque ces jeux sont fournis par l'application, et il retourne des copies profondes pour qu'aucun appelant ne puisse altérer le catalogue en mémoire.

## 7. La persistance

La version 8 ajoute la persistance. Le principe est simple : rendre les données durables sans que le domaine sache où elles vivent. Les repositories de stockage sont donc de simples adaptateurs de sérialisation. Ils lisent et écrivent ; ils ne calculent aucun score, ne connaissent aucun jeu et n'importent aucune règle.

Le module `storageClient.ts` encapsule l'accès au stockage. Toutes les clés sont préfixées par `atout:v1:`, ce qui isole les données de l'application de celles d'autres applications tournant sur le même domaine. La fonction `readJson` accepte une valeur de repli et une garde de type optionnelle : si la clé est absente, si le contenu n'est pas du JSON valide, ou si la forme obtenue ne correspond pas à ce qui est attendu, elle retourne le repli sans lever d'exception. La fonction `writeJson` retourne un booléen : un quota dépassé ou un stockage indisponible ne doit pas faire planter l'application, mais l'échec doit rester observable.

Les deux repositories, `LocalStorageMatchRepository` et `LocalStoragePlayerRepository`, partagent la même mécanique. La sauvegarde est un upsert : si l'identifiant existe déjà, l'élément est remplacé ; sinon, il est ajouté. L'ordre d'insertion est préservé, ce qui donne un historique naturel. La lecture d'une collection vide retourne un tableau vide, jamais `null`.

Le stockage est injecté au constructeur sous forme d'une interface minimale, `StorageLike`, réduite à `getItem` et `setItem`. Par défaut, on utilise `localStorage` s'il est accessible, sinon un stockage en mémoire. Cette injection n'est pas un raffinement gratuit : elle permet de tester les repositories sans navigateur, et elle évite qu'un environnement dépourvu de `localStorage` ne fasse échouer l'application au chargement.

## 8. Le conteneur

`src/container.ts` est le point d'assemblage des dépendances concrètes. Il expose une fabrique, `createContainer(store?)`, qui instancie le repository de jeux et les deux repositories de stockage, puis les retourne sous leurs interfaces respectives. Il expose également `getContainer()`, un singleton paresseux pour l'application.

La fabrique est ce qui rend les tests propres : on peut lui passer un faux stockage et obtenir un conteneur complet sans toucher au navigateur. Le singleton, lui, évite de recréer les repositories à chaque rendu. Le conteneur ne contient aucune logique métier ; il ne fait que câbler.

## 9. La présentation

À ce stade, la présentation n'est pas implémentée. Les fichiers `useGames.jsx`, `Button.jsx` et `GamePage.tsx` sont des placeholders vides, et `App.tsx` est encore le modèle fourni par Vite. Il faut le dire clairement pour éviter toute confusion : le domaine et l'infrastructure sont en avance sur l'interface.

La cible est la suivante. Les hooks font le lien entre React et le domaine. `useGames` expose le catalogue et le filtrage, en déléguant à `filterGames`. `usePlayers` gère la liste des joueurs et l'ajout, en évitant les doublons grâce à `normalizeText`. `useMatch` orchestre le cycle de vie : démarrer une partie, soumettre une manche, corriger une manche, terminer manuellement, et détecter automatiquement la fin via `isMatchOver` avant de clôturer avec `finishMatch`.

Les composants et les pages ne doivent contenir aucune règle. Ils affichent, ils collectent une saisie, ils appellent un hook. Si un calcul de score apparaît dans un composant, c'est que la conception a été enfreinte.

## 10. Conventions et vérifications

Les tests sont colocalisés avec le code qu'ils vérifient, conformément à la décision d'architecture consignée dans `docs/adr/ADR03.md`. Le domaine et l'infrastructure se testent en environnement Node, sans DOM. Les tests React nécessiteront jsdom ; `setupTests.ts` existe déjà mais n'est pas encore branché dans la configuration de Vitest.

Les commandes de vérification sont les suivantes :

```bash
npx tsc -b --noEmit
npx vitest run
npm run lint
```

Quelques règles de rédaction s'appliquent partout. On n'utilise pas `any` sans justification. On ne mute jamais un objet reçu. On ne produit ni date ni identifiant à l'intérieur des règles : ils sont reçus en paramètres. On privilégie les unions de littéraux aux chaînes libres. On documente les fonctions publiques par un commentaire qui dit ce qu'elles garantissent, pas seulement ce qu'elles font.

## 11. Limites connues

Un document technique honnête dit aussi ce qui ne va pas.

`localStorage` est synchrone, limité à environ cinq mégaoctets, et ne gère pas le multi-onglets : deux onglets ouverts écrivent en dernier-arrivé. Les données disparaissent avec celles du navigateur. C'est acceptable pour un MVP local, pas pour un usage multi-appareils.

Le préfixe de version `atout:v1:` sert de namespace, pas de mécanisme de migration. Passer à `v2` reviendrait à repartir du repli, donc à perdre les données existantes. Une migration devra être écrite le jour où le format changera.

La lecture des parties et des joueurs n'est validée que par une garde de forme minimale, contrairement au catalogue de jeux qui est contrôlé en profondeur. Le risque est faible, puisque l'application n'écrit que par le domaine, mais une corruption manuelle reste possible.

L'échec d'écriture est signalé par un booléen, mais reste silencieux pour l'utilisateur. Un quota plein se traduirait par une perte de la dernière sauvegarde sans message. C'est un choix de robustesse assumé à ce stade, à améliorer lorsque l'interface existera.

Enfin, la documentation elle-même a pris du retard sur le code à plusieurs reprises. Ce document a été réécrit pour coller à l'état réel ; il devra être mis à jour à chaque version, sinon la dérive recommencera.

## 12. Glossaire

**Entité** : objet du domaine, dépourvu de logique, qui décrit une notion métier.

**Port** : interface qui exprime ce que le domaine attend de l'extérieur.

**Adaptateur** : implémentation concrète d'un port, par exemple un repository `localStorage`.

**Repository** : composant chargé de lire et d'écrire une collection d'entités, en masquant le moyen de stockage.

**Hook** : fonction React qui encapsule un état et des actions réutilisables.

**Immuabilité** : principe selon lequel on ne modifie pas un objet existant, mais on en construit un nouveau.

**Upsert** : opération qui insère un élément s'il est absent et le remplace s'il existe déjà.

**Repli (fallback)** : valeur retournée par défaut lorsqu'une lecture échoue.

**Garde de type** : fonction qui vérifie à l'exécution qu'une valeur inconnue possède la forme attendue, et qui l'indique au compilateur.

---

Si ce ton te convient, je peux appliquer ce fichier et les mises à jour de `versions.md` dès que tu passes sur l'agent Build.

---

## User

fais un mélange des deux versions que tu as proposé 

---

## Assistant

Je suis en mode Plan, donc je ne peux pas écrire le fichier. Voici la version fusionnée, prête à être enregistrée dans `docs/contenu.md` : le fil explicatif et le français soutenu de la seconde version, avec les tableaux, signatures et invariants de la première.

---

# Atout — Architecture, vocabulaire et règles du projet

Ce document décrit l'état réel du projet, et non l'état souhaité. Il se lit à deux niveaux : une explication suivie, en français, pour comprendre le pourquoi ; des tableaux et des signatures, pour vérifier le comment. L'objectif est qu'un développeur qui arrive puisse à la fois se représenter le système et retrouver, sans ambiguïté, les contrats qu'il doit respecter.

## 1. L'idée directrice

Atout est une application de suivi de scores pour les jeux de cartes et de société. Sa particularité tient en une phrase : **le moteur ne connaît aucun jeu en particulier**. Il ne sait pas ce qu'est le Papayoo, le Président ou la Scopa. Il sait interpréter une description de jeu, écrite sous forme de données, et appliquer des règles génériques de comptage.

Autrement dit, ajouter un jeu ne consiste pas à écrire du code, mais à ajouter une entrée dans un fichier JSON. Le jour où l'on proposera des jeux personnalisés, il suffira de produire ces mêmes données depuis l'interface, sans toucher au cœur du système.

> **Règle de neutralité.** Aucune fonction du domaine ne teste `game.id`. Toute variation de comportement passe par la configuration `Game` ou par les données de `games.json`. `infrastructure/storage` n'importe jamais `domain/rules` : persister n'est pas calculer.

## 2. L'architecture en couches

Le projet suit une architecture en couches, inspirée de l'architecture hexagonale. Le **domaine** est le noyau : vocabulaire, contrats, règles pures ; il ignore React, `localStorage`, `Date` et `crypto`. L'**infrastructure** est la périphérie technique : données statiques et persistance. La **présentation** est la surface visible : hooks, composants, pages. Le **conteneur** est le point d'assemblage.

```text
presentation ──▶ domain ◀── infrastructure
      │                        │
      └──────▶ container ◀─────┘
```

La règle de dépendance s'énonce ainsi : `presentation → domain ← infrastructure`. Une flèche qui remonterait du domaine vers l'infrastructure serait une faute d'architecture. Cette séparation a une conséquence concrète : on peut remplacer `localStorage` par une API distante sans modifier ni le domaine ni les écrans.

## 3. Arborescence et état d'avancement

| État | Signification |
|---|---|
| **Implémenté** | écrit, testé, commité (V1–V7) |
| **Cible V8** | version courante, à écrire |
| **À venir** | V9 et au-delà |

```text
src/
├── domain/
│   ├── entities/{types.ts, index.ts}                          Implémenté (V2)
│   ├── ports/{GameRepository, PlayerRepository, MatchRepository}.ts  Implémenté (V3)
│   └── rules/
│       ├── gameRules.ts        (+ test)                       Implémenté (V4)
│       ├── roundRules.ts       (+ test)                       Implémenté (V5)
│       ├── scoringRules.ts     (+ test)                       Implémenté (V6)
│       └── matchRules.ts       (+ test)                       Implémenté (V7)
├── infrastructure/
│   ├── data/{games.json, JsonGameRepository.ts} (+ test)      Implémenté (V3)
│   └── storage/                                               Cible V8
│       ├── StorageLike.ts
│       ├── storageClient.ts               (+ test)
│       ├── LocalStorageMatchRepository.ts (+ test)
│       └── LocalStoragePlayerRepository.ts (+ test)
├── presentation/
│   ├── hooks/useGames.jsx                                     Placeholder vide (V9)
│   ├── components/Button.jsx                                  Placeholder vide (V10)
│   └── pages/GamePage.tsx                                     Placeholder vide (V10)
├── container.ts                                               Cible V8
├── setupTests.ts                                              Présent, non branché (V9)
└── App.tsx                                                    Template Vite
```

Les tests sont colocalisés avec le code qu'ils vérifient, conformément à `docs/adr/ADR03.md`. Les fichiers `.jsx` vides de `presentation/` sont des résidus de structure : ils seront remplacés par des fichiers `.ts`/`.tsx` réellement implémentés.

## 4. Le vocabulaire métier

Le fichier `src/domain/entities/types.ts` fige le vocabulaire avant toute logique. On y trouve les entités, les unions de valeurs autorisées et les formats de saisie.

### 4.1 Unions

| Type | Valeurs |
|---|---|
| `ScoringKind` | `'winner'`, `'hierarchy'`, `'criteria'`, `'points'` |
| `MatchStatus` | `'in_progress'`, `'paused'`, `'finished'`, `'abandoned'` |
| `CriterionAttribution` | `'most'`, `'each'`, `'per_unit'` |
| `CriterionTiePolicy` | `'none'`, `'shared'` (défaut : `none`) |
| `WinningDirection` | `'highest'`, `'lowest'` |
| `GameSource` | `'builtin'`, `'custom'` |
| `EndCondition` | `'rounds'`, `'target_score'`, `'last_active_player'`, `'manual'` |
| `RankingMode` | `'score'`, `'elimination'` |

### 4.2 Entités

| Type | Champs |
|---|---|
| `Game` | `id`, `source`, `name`, `players_min`, `players_max`, `rules: GameRules \| null`, `scoring_kind`, `winning_direction`, `target_score: number \| null`, `end_condition`, `ranking_mode`, `criteria?: Criterion[]` |
| `GameRules` | `round_limit?: RoundLimit` + clés descriptives `JsonValue` |
| `Criterion` | `id`, `label`, `points`, `attribution`, `tie_policy?` |
| `RoundLimit` | `fixed { rounds }` \| `per_player { rounds }` \| `by_player_count { ranges }` \| `chosen { min?, max? }` |
| `Match` | `id`, `game_id`, `status`, `started_at`, `updated_at`, `planned_rounds: number \| null`, `participants`, `rounds` |
| `Participant` | `player_id`, `seat`, `active`, `elimination_order: number \| null` |
| `Round` | `position`, `input: RoundInput \| null` |
| `Player` | `id`, `name` |
| `Standing` | `player_id`, `score`, `rank`, `tied`, `is_winner` |

Trois précisions méritent d'être explicitées, car elles portent des décisions de conception.

**La limite de manches.** Le type `RoundLimit` autorise quatre formes. Un nombre fixe (`fixed`) se lit tel quel ; un nombre par joueur (`per_player`) se multiplie par l'effectif ; une table (`by_player_count`) sélectionne la plage correspondant au nombre de joueurs ; un nombre choisi (`chosen`) ne vit pas dans le jeu mais dans la partie, au champ `planned_rounds`. Le jeu décrit une possibilité, la partie fixe une décision.

**L'activité et l'élimination.** `active` et `elimination_order` existent pour les jeux où l'on sort du jeu. La Bataille corse en est l'illustration, mais le domaine ne le sait pas : il manipule ces champs de façon générique.

**L'égalité sur un critère.** `tie_policy` ne s'applique qu'à l'attribution `most`. `none` n'accorde les points à personne en cas d'égalité, `shared` les partage entre les ex æquo.

### 4.3 Saisies de manche

```ts
type PointsRoundInput = Record<string, number>;
type HierarchyRoundInput = Record<string, number>;
type CriteriaRoundInput = Record<string, Record<string, number | boolean>>;

interface WinnerRoundInput {
  winner_id: string;
}

type RoundInput =
  | PointsRoundInput
  | HierarchyRoundInput
  | CriteriaRoundInput
  | WinnerRoundInput;
```

`JsonValue` et `JsonObject` décrivent les valeurs autorisées dans les règles descriptives. Ce choix évite le `any` tout en laissant le champ `rules` ouvert aux informations propres à chaque jeu.

## 5. Les contrats d'accès aux données

Le dossier `src/domain/ports/` contient trois interfaces. En architecture hexagonale, on les appelle des **ports** : ils expriment ce que le domaine attend de l'extérieur, sans dire comment l'extérieur le fournit.

```ts
interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}

interface PlayerRepository {
  findAll(): Player[];
  findById(id: string): Player | null;
  save(player: Player): void;
}

interface MatchRepository {
  save(match: Match): void;
  findById(id: string): Match | null;
  findInProgress(): Match | null;
  findAll(): Match[];
}
```

Ces contrats sont volontairement synchrones. Ce n'est pas un oubli : `localStorage` l'est lui-même, et promettre ces méthodes contaminerait les hooks et le domaine sans bénéfice immédiat. Le passage à l'asynchrone sera justifié le jour où une source distante apparaîtra, et il se fera alors explicitement.

`findInProgress` mérite une règle écrite, car le contrat demande « la partie en cours » au singulier alors que le stockage peut en contenir plusieurs : toute implémentation doit renvoyer la plus récente selon `updated_at`, avec départage par `id`. Sans cela, le comportement ne serait pas déterministe.

## 6. Les règles du domaine

Le dossier `src/domain/rules/` contient les fonctions pures. « Pure » signifie deux choses : le résultat ne dépend que des arguments, et la fonction ne modifie jamais les objets qu'elle reçoit. On ne transforme pas une partie en place ; on en construit une nouvelle. Cette discipline rend les tests simples et les raisonnements fiables.

### 6.1 Catalogue et démarrage

```ts
normalizeText(value: string): string
filterGames(games: readonly Game[], query: string): Game[]
canStartMatch(game: Game, playerCount: number): { valid: boolean; reason?: string }
getExpectedRoundsCount(game: Game, playerCount: number): number | null
```

`normalizeText` prépare une chaîne pour la comparaison : décomposition Unicode, suppression des diacritiques, minuscules, espaces compactés. C'est ce qui permet de trouver « Éléphant » en tapant « elephant ». `filterGames` s'appuie dessus pour filtrer sur le nom et sur l'identifiant, et retourne toujours un nouveau tableau, même lorsque la requête est vide. `canStartMatch` vérifie un entier positif dans les bornes inclusives et retourne une raison explicite en cas de refus. `getExpectedRoundsCount` traduit la limite en nombre concret ; `chosen` renvoie `null`, puisque la valeur est portée par la partie.

### 6.2 Validation d'une manche

```ts
validateRoundInput(
  game: Game,
  playerIds: readonly string[],
  input: unknown,
): { valid: boolean; reason?: string }
```

La fonction aiguille vers le contrôle adapté au mode :

| Mode | Contrôle |
|---|---|
| `points` | score fini pour chaque joueur, aucun joueur inconnu |
| `hierarchy` | rang entier unique de `1..N` pour chaque joueur |
| `criteria` | `each` → booléen ; `per_unit`/`most` → entier ≥ 0 ; critères exactement ceux du jeu |
| `winner` | `winner_id` seul champ autorisé, participant existant |

Elle rejette aussi les saisies nulles ou mal formées, les listes vides, les doublons d'identifiants et les identifiants vides. Elle ne lève pas d'exception : elle retourne un verdict, ce qui permet à l'interface d'afficher un message et aux transitions de décider quoi en faire.

### 6.3 Moteur de score

```ts
computeRoundScores(game, playerIds, roundInput): Record<string, number>
computeTotals(game, match): Record<string, number>
resolveRankLabel(rank: number): string
isGameOver(game, totals, roundsCount?, plannedRounds?): boolean
isMatchOver(game, match): boolean
computeRanking(game, totals): Standing[]
computeMatchRanking(game, match): Standing[]
```

`computeRoundScores` transforme une saisie en score par joueur. En mode `points`, elle reprend les valeurs. En mode `winner`, elle attribue un point au vainqueur. En mode `hierarchy`, elle applique `N − rang` : le premier reçoit `N − 1`, le dernier zéro. En mode `criteria`, elle additionne les points de chaque critère selon `each`, `per_unit` ou `most`, ce dernier avec la politique d'égalité prévue.

`computeTotals` recalcule le cumul depuis les manches triées par position. Elle ne stocke aucun total : elle les déduit. C'est ce qui garantit qu'une correction de manche se répercute immédiatement, sans cache incohérent.

`resolveRankLabel` produit un libellé neutre (`1er`, `2e`…). Aucun titre propre à un jeu n'est codé en dur.

`isGameOver` détermine la fin au vu des totaux, du nombre de manches jouées et du nombre prévu. Une partie s'arrête lorsque le nombre de manches est atteint, ou lorsqu'un score cible est franchi par un leader unique ; en cas d'égalité en tête, elle continue, car un seuil atteint par deux joueurs ne désigne pas de vainqueur. `isMatchOver` complète l'évaluation à partir de l'état complet : statuts clos, fin manuelle, dernier joueur actif, puis délégation à `isGameOver`.

`computeRanking` classe selon le sens de la victoire ; les ex æquo partagent le même rang et le vainqueur occupe le rang 1, avec départage stable par identifiant. `computeMatchRanking` ajoute le mode `elimination` : actifs d'abord selon leurs scores, puis éliminés du dernier sorti au premier.

### 6.4 Cycle de vie d'une partie

```ts
createMatch(params: {
  id: string;
  game: Game;
  playerIds: readonly string[];
  startedAt: string;
  plannedRounds?: number | null;
}): Match

addRound(match, game, input, updatedAt): Match
updateRound(match, game, position, input, updatedAt): Match
finishMatch(match, updatedAt): Match
eliminateParticipant(match, playerId, updatedAt): Match
```

`createMatch` vérifie les bornes, l'unicité des joueurs et le nombre de manches choisi lorsque le jeu l'autorise ; elle attribue les places de 1 à N et initialise chaque participant comme actif. L'identifiant et la date sont reçus en paramètres, jamais produits à l'intérieur : c'est ce qui rend la fonction déterministe et testable.

`addRound` et `updateRound` vérifient que la partie est modifiable, que le jeu correspond, que les positions sont continues, puis valident la saisie. La première ajoute en fin de liste, la seconde remplace uniquement la manche ciblée. Dans les deux cas, l'objet d'origine n'est pas modifié.

`finishMatch` est idempotente : terminer une partie déjà terminée ne change rien, et une partie abandonnée est refusée. `eliminateParticipant` marque un joueur comme sorti, lui attribue l'ordre suivant et refuse d'éliminer le dernier actif, ce qui garantirait une partie sans vainqueur possible.

Le point commun de toutes ces fonctions est le même : aucune ne teste l'identifiant d'un jeu.

## 7. Les données de jeu

`src/infrastructure/data/games.json` contient quatre jeux fournis avec l'application, choisis pour couvrir les quatre modes de comptage.

| Jeu | Mode | Sens | Fin | Particularité |
|---|---|---|---|---|
| Papayoo | `points` | `lowest` | `rounds` | `by_player_count` (3/2/1 manches selon l'effectif) |
| Président | `hierarchy` | `highest` | `rounds` | `chosen { min: 1 }` |
| Scopa | `criteria` | `highest` | `target_score: 11` | critères `most`, `each`, `per_unit` |
| Bataille corse | `winner` | `highest` | `last_active_player` | `ranking_mode: elimination` |

`JsonGameRepository` ne se contente pas de lire : il valide. Un fichier JSON est écrit par un humain, donc faillible ; on le contrôle à la frontière du système, une bonne fois pour toutes. Le repository vérifie les champs obligatoires, les types, les énumérations, l'unicité des identifiants, la cohérence entre la condition de fin et la présence d'un score cible ou d'une limite de manches, la couverture complète des effectifs par les plages `by_player_count`, et la cohérence des critères. En cas d'erreur, il lève une exception préfixée par `[games.json]`, avec le champ fautif. Il force `source` à `builtin` et retourne des copies profondes.

## 8. La persistance (V8)

Le principe est simple : rendre les données durables sans que le domaine sache où elles vivent. Les repositories de stockage sont donc de simples adaptateurs de sérialisation. Ils lisent et écrivent ; ils ne calculent aucun score, ne connaissent aucun jeu et n'importent aucune règle.

```ts
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_PREFIX = 'atout:v1:';

readJson<T>(key: string, fallback: T, guard?: (value: unknown) => value is T): T
writeJson<T>(key: string, value: T): boolean
```

Toutes les clés sont préfixées par `atout:v1:`, ce qui isole les données de l'application de celles d'autres applications du même domaine. `readJson` accepte une valeur de repli et une garde de type optionnelle : clé absente, JSON invalide ou forme inattendue, elle retourne le repli sans exception. `writeJson` retourne un booléen : un quota dépassé ne doit pas faire planter l'application, mais l'échec doit rester observable.

Les deux repositories partagent la même mécanique. La sauvegarde est un **upsert** : si l'identifiant existe, l'élément est remplacé ; sinon, il est ajouté. L'ordre d'insertion est préservé et la lecture d'une collection vide retourne `[]`, jamais `null`. `findInProgress` applique la règle de déterminisme énoncée plus haut. Le stockage est injecté au constructeur, avec `localStorage` par défaut et un stockage mémoire en repli : cette injection permet de tester sans navigateur et évite qu'un environnement dépourvu de `localStorage` ne fasse échouer l'application au chargement.

> **Invariants V8.** Aucun import de `domain/rules`. Aucune référence à un jeu. Aucun appel à `computeTotals` ou `computeRanking`. Uniquement `Match`, `Player` et les clés de stockage.

## 9. Le conteneur

```ts
createContainer(store?: StorageLike): {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
}

getContainer(): Container   // singleton paresseux pour l'application
```

`container.ts` est le seul endroit où l'on décide quelle implémentation concrète sera branchée sur quel contrat. La fabrique rend les tests propres : on lui passe un faux stockage et l'on obtient un conteneur complet sans navigateur. Le singleton évite de recréer les repositories à chaque rendu. Le conteneur ne contient aucune logique métier ; il ne fait que câbler.

## 10. La présentation

À ce stade, la présentation n'est pas implémentée : `useGames.jsx`, `Button.jsx` et `GamePage.tsx` sont vides, et `App.tsx` est encore le modèle Vite. Il faut le dire clairement pour éviter toute confusion : le domaine et l'infrastructure sont en avance sur l'interface.

| Élément | Rôle | Délègue à |
|---|---|---|
| `useGames` | catalogue et recherche | `filterGames` |
| `usePlayers` | liste et ajout de joueurs | `normalizeText`, `PlayerRepository` |
| `useMatch` | cycle de vie de la partie | `createMatch`, `addRound`, `updateRound`, `finishMatch`, `isMatchOver`, `computeMatchRanking` |
| `LibraryPage`, `GameDetailPage`, `MatchSetupPage`, `MatchPage`, `ResultPage` | écrans | hooks uniquement |

Les composants et les pages ne doivent contenir aucune règle. Ils affichent, ils collectent une saisie, ils appellent un hook. Si un calcul de score apparaît dans un composant, c'est que la conception a été enfreinte.

## 11. Conventions et vérifications

```bash
npx tsc -b --noEmit
npx vitest run
npm run lint
```

| Couche | Fichiers | Environnement | Ce qui est vérifié |
|---|---|---|---|
| Domaine | `*.test.ts` colocalisés | Node | pureté, bornes, scoring, immuabilité, transitions |
| Données | `JsonGameRepository.test.ts` | Node | 4 jeux, validation, copies profondes |
| Stockage | `storageClient.test.ts` + repositories | Node + faux `StorageLike` | repli, upsert, déterminisme, absence d'exception |
| Présentation | à venir | jsdom | hooks et parcours |

Règles de rédaction : pas de `any` sans justification ; aucune mutation des objets reçus ; ni date ni identifiant produits dans les règles ; unions de littéraux plutôt que chaînes libres ; commentaire public qui dit ce que la fonction garantit, pas seulement ce qu'elle fait.

`setupTests.ts` existe mais n'est pas encore branché dans la configuration de Vitest. Les tests React nécessiteront jsdom ; les tests du domaine et de l'infrastructure doivent rester en Node, sans DOM.

## 12. Limites connues

| Limite | Conséquence | Décision |
|---|---|---|
| `localStorage` synchrone, ~5 Mo, mono-onglet | dernier écrivain gagnant, données perdues avec le navigateur | acceptable pour un MVP local |
| Préfixe `atout:v1:` sans migration | un passage en `v2` repart du repli | migration à écrire le jour venu |
| Lecture des parties/joueurs peu validée | un JSON valide mais malformé peut passer | garde de forme minimale, à renforcer |
| Échec d'écriture silencieux pour l'utilisateur | perte possible de la dernière sauvegarde | à signaler lorsque l'interface existera |
| Présentation vide | aucun parcours utilisateur | V9 et suivantes |
| Dérive documentaire | le code et les docs divergent | mise à jour à chaque version |

## 13. Glossaire

| Terme | Définition |
|---|---|
| **Entité** | objet du domaine, dépourvu de logique, qui décrit une notion métier |
| **Port** | interface qui exprime ce que le domaine attend de l'extérieur |
| **Adaptateur** | implémentation concrète d'un port, par exemple un repository `localStorage` |
| **Repository** | composant chargé de lire et d'écrire une collection d'entités en masquant le stockage |
| **Hook** | fonction React qui encapsule un état et des actions réutilisables |
| **Immuabilité** | principe selon lequel on ne modifie pas un objet existant, mais on en construit un nouveau |
| **Upsert** | opération qui insère un élément s'il est absent et le remplace s'il existe déjà |
| **Repli (fallback)** | valeur retournée par défaut lorsqu'une lecture échoue |
| **Garde de type** | fonction qui vérifie à l'exécution la forme d'une valeur inconnue et l'indique au compilateur |

---

Cette fusion garde le fil pédagogique et la qualité de français de la seconde version, tout en conservant les tableaux, signatures et invariants de la première. Dis-moi si tu veux que j'applique ce fichier (et les mises à jour de `versions.md`) — il faudra pour cela basculer sur l'agent Build.

---

## User

garde cette version actuelle et ajoute la harmonieusement à la version qui existe deja de contennu.md

---

## Assistant

Je suis en mode Plan : je ne peux pas modifier le fichier. Voici le contenu fusionné, qui conserve la structure détaillée fichier par fichier de `contenu.md` et y intègre harmonieusement le cadrage, les tableaux et les signatures de la nouvelle version. Il remplace intégralement le fichier actuel.

---

# Atout — Architecture, vocabulaire et contenu du projet

Ce document décrit l'état réel du projet, et non l'état souhaité. Il se lit à deux niveaux : une explication suivie, en français, pour comprendre le pourquoi ; des fiches techniques, pour vérifier le comment. Chaque fiche indique le rôle du fichier, ses entrées et sorties, ses contraintes et sa vérification.

| État | Signification |
|---|---|
| **Implémenté** | écrit, testé, commité (V1–V7) |
| **Cible V8** | version courante, à écrire |
| **À venir** | V9 et au-delà |

## 1. L'idée directrice

Atout est une application de suivi de scores pour les jeux de cartes et de société. Sa particularité tient en une phrase : **le moteur ne connaît aucun jeu en particulier**. Il ne sait pas ce qu'est le Papayoo, le Président ou la Scopa. Il sait interpréter une description de jeu, écrite sous forme de données, et appliquer des règles génériques de comptage.

Autrement dit, ajouter un jeu ne consiste pas à écrire du code, mais à ajouter une entrée dans un fichier JSON. Le jour où l'on proposera des jeux personnalisés, il suffira de produire ces mêmes données depuis l'interface, sans toucher au cœur du système.

> **Règle de neutralité.** Aucune fonction du domaine ne teste `game.id`. Toute variation de comportement passe par la configuration `Game` ou par les données de `games.json`. `infrastructure/storage` n'importe jamais `domain/rules` : persister n'est pas calculer.

## 2. L'architecture en couches

Le projet suit une architecture en couches, inspirée de l'architecture hexagonale. Le **domaine** est le noyau : vocabulaire, contrats, règles pures ; il ignore React, `localStorage`, `Date` et `crypto`. L'**infrastructure** est la périphérie technique : données statiques et persistance. La **présentation** est la surface visible : hooks, composants, pages. Le **conteneur** est le point d'assemblage.

```text
presentation ──▶ domain ◀── infrastructure
      │                        │
      └──────▶ container ◀─────┘
```

La règle de dépendance s'énonce ainsi : `presentation → domain ← infrastructure`. Une flèche qui remonterait du domaine vers l'infrastructure serait une faute d'architecture. Cette séparation a une conséquence concrète : on peut remplacer `localStorage` par une API distante sans modifier ni le domaine ni les écrans.

## 3. Arborescence et état d'avancement

```text
src/
├── domain/
│   ├── entities/{types.ts, index.ts}                          Implémenté (V2)
│   ├── ports/{GameRepository, PlayerRepository, MatchRepository}.ts  Implémenté (V3)
│   └── rules/
│       ├── gameRules.ts        (+ test)                       Implémenté (V4)
│       ├── roundRules.ts       (+ test)                       Implémenté (V5)
│       ├── scoringRules.ts     (+ test)                       Implémenté (V6)
│       └── matchRules.ts       (+ test)                       Implémenté (V7)
├── infrastructure/
│   ├── data/{games.json, JsonGameRepository.ts} (+ test)      Implémenté (V3)
│   └── storage/                                               Cible V8
│       ├── StorageLike.ts
│       ├── storageClient.ts               (+ test)
│       ├── LocalStorageMatchRepository.ts (+ test)
│       └── LocalStoragePlayerRepository.ts (+ test)
├── presentation/
│   ├── hooks/useGames.jsx                                     Placeholder vide (V9)
│   ├── components/Button.jsx                                  Placeholder vide (V10)
│   └── pages/GamePage.tsx                                     Placeholder vide (V10)
├── container.ts                                               Cible V8
├── setupTests.ts                                              Présent, non branché (V9)
└── App.tsx                                                    Template Vite (V10)
```

Les fichiers `.jsx` vides de `presentation/` sont des résidus de structure : ils seront remplacés par des fichiers `.ts`/`.tsx` réellement implémentés.

## 4. Conventions transverses

Les tests sont colocalisés avec le code qu'ils vérifient, conformément à `docs/adr/ADR03.md`. Le code et les commentaires sont rédigés en français ; les identifiants techniques restent en anglais. On n'utilise pas `any` sans justification. On ne mute jamais un objet reçu : on en construit un nouveau. On ne produit ni date ni identifiant à l'intérieur des règles ; ils sont reçus en paramètres. On privilégie les unions de littéraux aux chaînes libres. Un commentaire public dit ce que la fonction garantit, pas seulement ce qu'elle fait.

## 5. Le domaine

### 5.1 `domain/entities/`

#### `types.ts` — Implémenté

Fige le vocabulaire métier avant toute logique. Il centralise les types partagés entre domaine, infrastructure et présentation.

**Unions**

| Type | Valeurs |
|---|---|
| `ScoringKind` | `'winner'`, `'hierarchy'`, `'criteria'`, `'points'` |
| `MatchStatus` | `'in_progress'`, `'paused'`, `'finished'`, `'abandoned'` |
| `CriterionAttribution` | `'most'`, `'each'`, `'per_unit'` |
| `CriterionTiePolicy` | `'none'`, `'shared'` (défaut : `none`) |
| `WinningDirection` | `'highest'`, `'lowest'` |
| `GameSource` | `'builtin'`, `'custom'` |
| `EndCondition` | `'rounds'`, `'target_score'`, `'last_active_player'`, `'manual'` |
| `RankingMode` | `'score'`, `'elimination'` |

**Entités**

| Type | Champs |
|---|---|
| `Game` | `id`, `source`, `name`, `players_min`, `players_max`, `rules: GameRules \| null`, `scoring_kind`, `winning_direction`, `target_score: number \| null`, `end_condition`, `ranking_mode`, `criteria?: Criterion[]` |
| `GameRules` | `round_limit?: RoundLimit` + clés descriptives `JsonValue` |
| `Criterion` | `id`, `label`, `points`, `attribution`, `tie_policy?` |
| `RoundLimit` | `fixed { rounds }` \| `per_player { rounds }` \| `by_player_count { ranges }` \| `chosen { min?, max? }` |
| `Match` | `id`, `game_id`, `status`, `started_at`, `updated_at`, `planned_rounds: number \| null`, `participants`, `rounds` |
| `Participant` | `player_id`, `seat`, `active`, `elimination_order: number \| null` |
| `Round` | `position`, `input: RoundInput \| null` |
| `Player` | `id`, `name` |
| `Standing` | `player_id`, `score`, `rank`, `tied`, `is_winner` |

Trois précisions portent des décisions de conception.

**La limite de manches.** `RoundLimit` autorise quatre formes. `fixed` se lit tel quel ; `per_player` se multiplie par l'effectif ; `by_player_count` sélectionne la plage correspondant au nombre de joueurs ; `chosen` ne vit pas dans le jeu mais dans la partie, au champ `planned_rounds`. Le jeu décrit une possibilité, la partie fixe une décision.

**L'activité et l'élimination.** `active` et `elimination_order` existent pour les jeux où l'on sort du jeu. La Bataille corse en est l'illustration, mais le domaine ne le sait pas : il manipule ces champs de façon générique.

**L'égalité sur un critère.** `tie_policy` ne s'applique qu'à `most`. `none` n'accorde les points à personne en cas d'égalité, `shared` les partage entre les ex æquo.

**Saisies de manche**

```ts
type PointsRoundInput = Record<string, number>;
type HierarchyRoundInput = Record<string, number>;
type CriteriaRoundInput = Record<string, Record<string, number | boolean>>;

interface WinnerRoundInput {
  winner_id: string;
}

type RoundInput =
  | PointsRoundInput
  | HierarchyRoundInput
  | CriteriaRoundInput
  | WinnerRoundInput;
```

- **Contraintes :** aucune logique, aucun appel runtime externe (`Date`, `localStorage`, React), aucun `any` non justifié.
- **Vérification :** `npx tsc -b --noEmit` ; un `Match` incomplet est rejeté par le compilateur.
- **Spécifications :** maintenir la cohérence des noms avec le modèle de données et les statuts prévus dès le MVP.

#### `index.ts` — Implémenté

Point d'entrée unique (`@/domain/entities`) qui réexporte `./types`.

- **Contraintes :** ne contient que des réexports.
- **Vérification :** l'import depuis le dossier résout les mêmes types que l'import direct.
- **Spécifications :** à mettre à jour si de nouveaux fichiers de types sont ajoutés.

### 5.2 `domain/ports/`

Trois interfaces pures. En architecture hexagonale, on les appelle des **ports** : ils expriment ce que le domaine attend de l'extérieur, sans dire comment l'extérieur le fournit.

```ts
interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}

interface PlayerRepository {
  findAll(): Player[];
  findById(id: string): Player | null;
  save(player: Player): void;
}

interface MatchRepository {
  save(match: Match): void;
  findById(id: string): Match | null;
  findInProgress(): Match | null;
  findAll(): Match[];
}
```

Ces contrats sont volontairement synchrones. Ce n'est pas un oubli : `localStorage` l'est lui-même, et promettre ces méthodes contaminerait les hooks et le domaine sans bénéfice immédiat. Le passage à l'asynchrone sera justifié le jour où une source distante apparaîtra.

`findInProgress` mérite une règle écrite, car le contrat demande « la partie en cours » au singulier alors que le stockage peut en contenir plusieurs : toute implémentation doit renvoyer la plus récente selon `updated_at`, avec départage par `id`.

| Fichier | Rôle | Contraintes | Vérification |
|---|---|---|---|
| `GameRepository.ts` | contrat du catalogue | interface pure, sans implémentation | `findAll()` non vide, `findById('inexistant')` → `null` |
| `PlayerRepository.ts` | contrat des joueurs | unicité ou mise à jour propre au `save` | `save` puis `findById` renvoie le joueur |
| `MatchRepository.ts` | contrat des parties | indépendant du stockage et des hooks | `findInProgress()` déterministe, partie inconnue → `null` |

- **Spécifications :** prévoir l'évolution (jeux personnalisés, filtrage) sans casser `findAll` et `findById`.

### 5.3 `domain/rules/`

Les règles sont pures : le résultat ne dépend que des arguments, et la fonction ne modifie jamais les objets qu'elle reçoit. On ne transforme pas une partie en place ; on en construit une nouvelle.

#### `gameRules.ts` — Implémenté

```ts
normalizeText(value: string): string
filterGames(games: readonly Game[], query: string): Game[]
canStartMatch(game: Game, playerCount: number): { valid: boolean; reason?: string }
getExpectedRoundsCount(game: Game, playerCount: number): number | null
```

**`normalizeText`** *(interne)*
- **Rôle :** décomposition Unicode, suppression des diacritiques, minuscules, espaces compactés. C'est ce qui permet de trouver « Éléphant » en tapant « elephant ».
- **Contraintes :** pure, déterministe, ne lève pas d'erreur sur une chaîne vide.
- **Vérification :** `normalizeText('Éléphant')` → `'elephant'`.

**`filterGames`**
- **Rôle :** filtre le catalogue sur le nom **et** l'identifiant, insensible à la casse et aux accents ; retourne une copie, même si la requête est vide.
- **Contraintes :** ne mute pas `games` ; gère les espaces superflus.
- **Vérification :** requête vide → liste complète ; requête accentuée → mêmes résultats que sans accent.

**`canStartMatch`**
- **Rôle :** vérifie un entier positif dans les bornes inclusives `[players_min, players_max]`.
- **Sortie :** `{ valid, reason? }`, avec une raison explicite en cas de refus.
- **Contraintes :** rejeter les nombres négatifs, non entiers ou hors bornes.
- **Vérification :** bornes inclusives acceptées ; message clair indiquant les bornes attendues.

**`getExpectedRoundsCount`**
- **Rôle :** traduit la limite de manches en nombre concret : `fixed`, `per_player`, `by_player_count` ; `chosen` renvoie `null`, puisque la valeur est portée par la partie.
- **Contraintes :** retour `number | null`, jamais de logique d'interface.
- **Vérification :** retour `null` ou entier strictement positif.

#### `roundRules.ts` — Implémenté

```ts
validateRoundInput(
  game: Game,
  playerIds: readonly string[],
  input: unknown,
): { valid: boolean; reason?: string }
```

La fonction aiguille vers le contrôle adapté au mode.

| Mode | Contrôle |
|---|---|
| `points` | score fini pour chaque joueur, aucun joueur inconnu |
| `hierarchy` | rang entier unique de `1..N` pour chaque joueur |
| `criteria` | `each` → booléen ; `per_unit`/`most` → entier ≥ 0 ; critères exactement ceux du jeu |
| `winner` | `winner_id` seul champ autorisé, participant existant |

- **Contraintes :** rejette `NaN`, rangs dupliqués ou hors plage, joueurs ou critères inconnus, `null`, doublons et identifiants vides. Ne lève pas d'exception : retourne un verdict.
- **Vérification :** retour toujours `{ valid, reason? }`, avec une `reason` non vide quand `valid` est faux.

#### `scoringRules.ts` — Implémenté

```ts
computeRoundScores(game, playerIds, roundInput): Record<string, number>
computeTotals(game, match): Record<string, number>
resolveRankLabel(rank: number): string
isGameOver(game, totals, roundsCount?, plannedRounds?): boolean
isMatchOver(game, match): boolean
computeRanking(game, totals): Standing[]
computeMatchRanking(game, match): Standing[]
```

**`computeRoundScores`**
- **Rôle :** transforme une saisie en score par joueur. `points` reprend les valeurs ; `winner` donne un point au vainqueur ; `hierarchy` applique `N − rang` ; `criteria` additionne les points selon `each`, `per_unit` ou `most`, ce dernier avec la politique d'égalité prévue.
- **Contraintes :** un score fini pour chaque `playerId` ; aucune mutation de `input` ni de `playerIds`.
- **Vérification :** toutes les clés attendues sont présentes et numériques ; en cas d'égalité `most`, le bonus n'est accordé que si la politique le prévoit.

**`computeTotals`**
- **Rôle :** recalcule le cumul depuis les manches triées par position. Elle ne stocke aucun total : elle les déduit, ce qui garantit qu'une correction de manche se répercute immédiatement.
- **Contraintes :** `rounds` vide → zéro pour chaque participant ; pas de mutation.
- **Vérification :** la somme correspond à l'addition des manches.

**`resolveRankLabel`**
- **Rôle :** libellé de rang neutre (`1er`, `2e`…).
- **Contraintes :** aucun titre propre à un jeu, aucune dépendance à la langue d'affichage.
- **Vérification :** chaîne non vide pour un rang valide, `'-'` sinon.

**`isGameOver`**
- **Rôle :** détermine la fin au vu des totaux, du nombre de manches jouées et du nombre prévu. Une partie s'arrête lorsque le nombre de manches est atteint, ou lorsqu'un score cible est franchi par un leader unique ; en cas d'égalité en tête, elle continue.
- **Contraintes :** pure et déterministe ; ne modifie pas `match.status`.
- **Vérification :** retour strictement booléen ; cible atteinte par deux joueurs → `false`.

**`isMatchOver`**
- **Rôle :** complète l'évaluation à partir de l'état complet : statuts clos, fin manuelle, dernier joueur actif, puis délégation à `isGameOver`.
- **Contraintes :** ne modifie rien.
- **Vérification :** `finished`/`abandoned` → `true`, `manual` → `false`, un seul actif → `true`.

**`computeRanking`**
- **Rôle :** classe selon le sens de la victoire ; les ex æquo partagent le rang, le vainqueur occupe le rang 1, avec départage stable par identifiant.
- **Contraintes :** ne mute pas les entrées ; `is_winner` pour le rang 1.
- **Vérification :** chaque élément possède `player_id`, `score`, `rank`, `tied`, `is_winner`.

**`computeMatchRanking`**
- **Rôle :** ajoute le mode `elimination` : actifs d'abord selon leurs scores, puis éliminés du dernier sorti au premier.
- **Contraintes :** ne mute pas `match.participants`.
- **Vérification :** l'ordre respecte les rangs d'élimination.

#### `matchRules.ts` — Implémenté

```ts
createMatch(params: {
  id: string;
  game: Game;
  playerIds: readonly string[];
  startedAt: string;
  plannedRounds?: number | null;
}): Match

addRound(match, game, input, updatedAt): Match
updateRound(match, game, position, input, updatedAt): Match
finishMatch(match, updatedAt): Match
eliminateParticipant(match, playerId, updatedAt): Match
```

**`createMatch`**
- **Rôle :** vérifie bornes et unicité des joueurs, valide `plannedRounds` lorsque le jeu l'autorise, attribue les places de 1 à N, initialise chaque participant comme actif.
- **Contraintes :** ni `Date` ni UUID à l'intérieur ; tout est reçu en paramètres.
- **Vérification :** structure conforme, sièges séquentiels, `status: 'in_progress'`, `rounds: []`.

**`addRound` et `updateRound`**
- **Rôle :** vérifient que la partie est modifiable, que le jeu correspond, que les positions sont continues, puis valident la saisie. La première ajoute en fin de liste, la seconde remplace uniquement la manche ciblée.
- **Contraintes :** lève une erreur explicite si la validation échoue ; ne mute ni la partie ni les manches.
- **Vérification :** `nextMatch !== match` ; seule la manche ciblée change ; positions continues.

**`finishMatch`**
- **Rôle :** clôt la partie.
- **Contraintes :** idempotente si déjà `finished` ; refuse une partie `abandoned` ; conserve participants et manches.
- **Vérification :** `status === 'finished'`.

**`eliminateParticipant`**
- **Rôle :** marque un joueur comme sorti, lui attribue l'ordre suivant.
- **Contraintes :** refuse d'éliminer le dernier joueur actif.
- **Vérification :** `active: false`, `elimination_order` croissant.

Le point commun de toutes ces fonctions : aucune ne teste l'identifiant d'un jeu.

## 6. L'infrastructure

### 6.1 `infrastructure/data/`

#### `games.json` — Implémenté

Quatre jeux fournis avec l'application, choisis pour couvrir les quatre modes de comptage.

| Jeu | Mode | Sens | Fin | Particularité |
|---|---|---|---|---|
| Papayoo | `points` | `lowest` | `rounds` | `by_player_count` (3/2/1 manches selon l'effectif) |
| Président | `hierarchy` | `highest` | `rounds` | `chosen { min: 1 }` |
| Scopa | `criteria` | `highest` | `target_score: 11` | critères `most`, `each`, `per_unit` |
| Bataille corse | `winner` | `highest` | `last_active_player` | `ranking_mode: elimination` |

- **Contraintes :** JSON valide, identifiants uniques, `players_min <= players_max`, `criteria` uniquement pour le mode `criteria`.
- **Vérification :** le repository charge 4 jeux et rejette un fichier incohérent.

#### `JsonGameRepository.ts` — Implémenté

Adaptateur qui transforme `games.json` en objets `Game`. Il ne se contente pas de lire : il valide à la frontière du système, car un JSON écrit par un humain est faillible.

- **Contrôles :** champs obligatoires, types, énumérations, unicité des identifiants, cohérence `end_condition`/`target_score`/`round_limit`, couverture complète des effectifs par `by_player_count`, cohérence des critères.
- **Comportement :** force `source: 'builtin'` ; lève une exception préfixée par `[games.json]` avec le champ fautif ; retourne des copies profondes.
- **Vérification :** `findAll()` renvoie 4 jeux ; `findById('inexistant')` → `null` ; un catalogue invalide lève une erreur explicite.

### 6.2 `infrastructure/storage/` — Cible V8

Le principe est simple : rendre les données durables sans que le domaine sache où elles vivent. Les repositories de stockage sont de simples adaptateurs de sérialisation. Ils lisent et écrivent ; ils ne calculent aucun score, ne connaissent aucun jeu et n'importent aucune règle.

```ts
interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_PREFIX = 'atout:v1:';

readJson<T>(key: string, fallback: T, guard?: (value: unknown) => value is T): T
writeJson<T>(key: string, value: T): boolean
```

Toutes les clés sont préfixées par `atout:v1:`, ce qui isole les données de l'application de celles d'autres applications du même domaine. `readJson` accepte une valeur de repli et une garde de type optionnelle : clé absente, JSON invalide ou forme inattendue, elle retourne le repli sans exception. `writeJson` retourne un booléen : un quota dépassé ne doit pas faire planter l'application, mais l'échec doit rester observable.

#### `StorageLike.ts`
- **Rôle :** interface minimale de stockage (`getItem`, `setItem`), injectée dans les repositories.
- **Contraintes :** ne pas importer `domain/` ; rester compatible avec `localStorage`.
- **Vérification :** un faux stockage en mémoire suffit à tester les repositories.

#### `storageClient.ts`
- **Rôle :** encapsuler l'accès, préfixer les clés, gérer les erreurs.
- **Entrée / Sortie :** `readJson(key, fallback, guard?)` → `T` ; `writeJson(key, value)` → `boolean`.
- **Contraintes :** `try/catch` sur l'accès et sur `JSON.parse` ; jamais d'exception ; clé toujours préfixée.
- **Vérification :** clé corrompue → `fallback` ; `setItem` qui échoue → `false` sans exception.

#### `LocalStorageMatchRepository.ts`
- **Rôle :** implémente `MatchRepository` sur `localStorage`.
- **Comportement :** `save` est un upsert par `id` ; `findAll` vide → `[]` ; `findInProgress` retient la plus récente selon `updated_at`, départage par `id`.
- **Contraintes :** passer par `storageClient` ; aucun calcul de score ; aucune référence à un jeu.
- **Vérification :** `save` puis `findById` ; deux `save` de même `id` ne créent pas de doublon ; `findInProgress` ignore les autres statuts.

#### `LocalStoragePlayerRepository.ts`
- **Rôle :** implémente `PlayerRepository` sur `localStorage`.
- **Comportement :** upsert par `id` ; `findAll` vide → `[]`.
- **Contraintes :** passer par `storageClient` ; éviter les doublons d'identifiant.
- **Vérification :** `save` puis `findById` ; sauvegardes successives sans doublon.

> **Invariants V8.** Aucun import de `domain/rules`. Aucune référence à un jeu. Aucun appel à `computeTotals` ou `computeRanking`. Uniquement `Match`, `Player` et les clés de stockage.

### 6.3 `container.ts` — Cible V8

```ts
createContainer(store?: StorageLike): {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
}

getContainer(): Container   // singleton paresseux pour l'application
```

`container.ts` est le seul endroit où l'on décide quelle implémentation concrète sera branchée sur quel contrat. La fabrique rend les tests propres : on lui passe un faux stockage et l'on obtient un conteneur complet sans navigateur. Le singleton évite de recréer les repositories à chaque rendu.

- **Contraintes :** point unique d'assemblage ; aucune logique métier.
- **Vérification :** les trois repositories sont instanciés et partagent le même stockage ; `gameRepository.findAll()` renvoie 4 jeux.

## 7. La présentation — Cible V9+

À ce stade, la présentation n'est pas implémentée : `useGames.jsx`, `Button.jsx` et `GamePage.tsx` sont vides, et `App.tsx` est encore le modèle Vite. Le domaine et l'infrastructure sont en avance sur l'interface.

Le principe est constant : les composants et les pages ne contiennent aucune règle. Ils affichent, ils collectent une saisie, ils appellent un hook. Si un calcul de score apparaît dans un composant, c'est que la conception a été enfreinte.

### 7.1 `hooks/`

| Hook | Rôle |
|---|---|
| `useGames` | catalogue, requête de recherche, jeux filtrés, jeu par identifiant |
| `usePlayers` | liste des joueurs, ajout avec anti-doublon |
| `useMatch` | cycle de vie de la partie, totaux, classement, fin automatique |

**`useGames`**
- **Délègue à :** `filterGames`, mémoïsé avec `useMemo`.
- **Sortie :** `{ games, searchQuery, setSearchQuery, filteredGames, getGameById }`.
- **Vérification :** `filteredGames` réagit à la recherche.

**`usePlayers`**
- **Délègue à :** `normalizeText` pour comparer les noms sans casse ni espaces superflus ; `PlayerRepository` pour la persistance.
- **Contraintes :** ignorer les noms vides.
- **Vérification :** un joueur ajouté apparaît dans la liste et survit au rechargement.

**`useMatch`**
- **Délègue à :** `createMatch`, `addRound`, `updateRound`, `finishMatch`, `isMatchOver`, `computeTotals`, `computeMatchRanking`.
- **Actions :** `startNewMatch`, `submitRound`, `editRound`, `endMatchManually`.
- **Contraintes :** sauvegarder à chaque évolution via `matchRepository.save` ; capturer les erreurs de validation dans `error` ; déclencher `finishMatch` lorsque `isMatchOver` devient vrai.
- **Vérification :** après `submitRound`, le nombre de manches augmente, les totaux sont recalculés et la partie est sauvegardée.

### 7.2 `components/`

| Composant | Rôle | Entrée principale |
|---|---|---|
| `GameCard` | carte résumé cliquable | `{ game, onSelect }` |
| `RulesModal` | règles et critères en modale | `{ game, isOpen, onClose }` |
| `PlayerSelector` | sélection et création de joueurs | `{ players, selectedIds, min, max, onTogglePlayer, onAddPlayer }` |
| `RoundInput` | formulaire adapté au mode de comptage | `{ game, players, onSubmit }` |
| `ScoreTable` | manches, scores par manche, totaux | `{ match, game, players, totals }` |
| `RankingPodium` | classement final, ex æquo, vainqueurs | `{ standings, players }` |
| `ResumeMatchBanner` | reprise d'une partie interrompue | `{ match, game, onResume }` |

- **Contraintes communes :** affichage uniquement, aucun accès direct à un repository, aucune règle de calcul.
- **Accessibilité :** cartes et boutons utilisables au clavier (`role`, `tabIndex` ou `<button>`).
- **Vérifications :** `GameCard` appelle `onSelect(game.id)` ; `RulesModal` ne modifie ni la partie ni la saisie en cours ; `RoundInput` convertit les saisies avec `Number(...)` ; `ScoreTable` affiche chaque manche et chaque joueur ; `RankingPodium` met en évidence les rangs identiques.

### 7.3 `pages/`

| Page | Rôle | Entrée |
|---|---|---|
| `LibraryPage` | recherche, liste des jeux, bannière de reprise | `{ onOpenGame, onResumeMatch }` |
| `GameDetailPage` | fiche et règles du jeu | `{ gameId, onBack, onSetupMatch }` |
| `MatchSetupPage` | choix des joueurs et démarrage | `{ gameId, onBack, onMatchStarted }` |
| `MatchPage` | déroulement de la partie | `{ matchId, onFinish }` |
| `ResultPage` | classement final et navigation | `{ matchId, onHome, onReplay }` |

- **`LibraryPage`** : message clair si aucun jeu ne correspond.
- **`GameDetailPage`** : gère `game === null` et formate les règles descriptives.
- **`MatchSetupPage`** : utilise `canStartMatch` et affiche la raison du refus.
- **`MatchPage`** : délègue tout à `useMatch` ; permet la fin manuelle.
- **`ResultPage`** : s'appuie sur `computeMatchRanking` via le hook ; gère un `matchId` introuvable.

### 7.4 `App.tsx` — Cible V10

Gère l'écran actif (`library`, `detail`, `setup`, `match`, `result`) et le câblage des dépendances.

- **Contraintes :** aucune logique métier ni accès direct au stockage ; conserver la possibilité d'un routeur dédié sans modifier les pages.
- **Vérification :** chaque transition affiche la page attendue.

## 8. Vérifications et stratégie de test

```bash
npx tsc -b --noEmit
npx vitest run
npm run lint
```

| Couche | Fichiers | Environnement | Ce qui est vérifié |
|---|---|---|---|
| Domaine | `*.test.ts` colocalisés | Node | pureté, bornes, scoring, immuabilité, transitions |
| Données | `JsonGameRepository.test.ts` | Node | 4 jeux, validation, copies profondes |
| Stockage | `storageClient.test.ts` + repositories | Node + faux `StorageLike` | repli, upsert, déterminisme, absence d'exception |
| Présentation | à venir | jsdom | hooks et parcours |

`setupTests.ts` existe mais n'est pas encore branché dans la configuration de Vitest. Les tests React nécessiteront jsdom ; les tests du domaine et de l'infrastructure doivent rester en Node, sans DOM.

## 9. Limites connues

| Limite | Conséquence | Décision |
|---|---|---|
| `localStorage` synchrone, ~5 Mo, mono-onglet | dernier écrivain gagnant, données perdues avec le navigateur | acceptable pour un MVP local |
| Préfixe `atout:v1:` sans migration | un passage en `v2` repart du repli | migration à écrire le jour venu |
| Lecture des parties/joueurs peu validée | un JSON valide mais malformé peut passer | garde de forme minimale, à renforcer |
| Échec d'écriture silencieux pour l'utilisateur | perte possible de la dernière sauvegarde | à signaler lorsque l'interface existera |
| Présentation vide | aucun parcours utilisateur | V9 et suivantes |
| Dérive documentaire | le code et les docs divergent | mise à jour à chaque version |

## 10. Glossaire

| Terme | Définition |
|---|---|
| **Entité** | objet du domaine, dépourvu de logique, qui décrit une notion métier |
| **Port** | interface qui exprime ce que le domaine attend de l'extérieur |
| **Adaptateur** | implémentation concrète d'un port, par exemple un repository `localStorage` |
| **Repository** | composant chargé de lire et d'écrire une collection d'entités en masquant le stockage |
| **Hook** | fonction React qui encapsule un état et des actions réutilisables |
| **Immuabilité** | principe selon lequel on ne modifie pas un objet existant, mais on en construit un nouveau |
| **Upsert** | opération qui insère un élément s'il est absent et le remplace s'il existe déjà |
| **Repli (fallback)** | valeur retournée par défaut lorsqu'une lecture échoue |
| **Garde de type** | fonction qui vérifie à l'exécution la forme d'une valeur inconnue et l'indique au compilateur |

---

Ce document conserve l'intégralité des fiches fichier par fichier de l'ancienne version, corrigées pour coller au code réel, et y intègre le cadrage, les tableaux et les signatures de la nouvelle version. Dis-moi si tu veux que je l'enregistre (avec la mise à jour de `versions.md`) — il faudra basculer sur l'agent Build.

---

## User

génère un nouveau fichier markdown avec ette version, ne fait que ça, rien d'autre, je m'occupe de fusionner contenu et ce nouveau fichier et après tu pourras mettre à jour le fichier versions.md

---

## User

continue

---

## Assistant

Créé : `docs/contenu-v2.md`.

Aucun autre fichier n'a été modifié. Quand tu auras fusionné `contenu.md` et ce fichier, dis-moi et je mettrai à jour `docs/versions.md`.

---

## User

que penses tu de contenu.md maintenant?

---

## Assistant

## Verdict

Le fond est bon, mais la fusion est **additive** : l'ancien texte et le nouveau ont été mis côte à côte plutôt que fondus. Le fichier est passé de 392 à **869 lignes** (≈ 9 600 mots), avec des sections en double et, plus grave, des **contradictions techniques** qui peuvent induire en erreur. Il ne manque pas de contenu ; il manque une passe de dédoublonnage.

## Ce qui fonctionne bien

- Le cadrage d'ouverture (§1), la règle de neutralité, l'arborescence avec les statuts, la matrice de tests, les limites et le glossaire : tout cela est utile et bien écrit.
- Les nouvelles fiches (storage V8, container, présentation cible) sont exactes et alignées sur le code.
- Le ton et le français sont bons ; la doc se lit.

## Le problème principal : les doublons

Chaque partie ancienne est immédiatement suivie de sa version nouvelle, sans suppression :

| Contenu | Ancien | Nouveau |
|---|---|---|
| Principes d'organisation | §2, lignes 19-28 | §3, lignes 30-40 |
| `types.ts` / `index.ts` | lignes 80-86 et 153-159 | lignes 101-151 |
| Ports | lignes 176-215 | lignes 169-228 |
| `gameRules` | lignes 237-267 | lignes 269-295 |
| `roundRules` | lignes 299-309 | lignes 311-329 |
| `scoringRules` | lignes 335-377 | lignes 379-422 |
| `matchRules` | lignes 426-456 | lignes 458-491 |
| `games.json` | lignes 503-509 | lignes 511-519 |
| `JsonGameRepository` | lignes 523-529 | lignes 531-535 |
| Storage | lignes 539-561 | lignes 563-602 |
| Container | lignes 606-612 | lignes 614-627 |
| Hooks | lignes 638-660 | lignes 662-682 |
| Composants | lignes 687-741 | lignes 743-755 |
| Pages | lignes 760-798 | lignes 800-812 |

Environ **350 lignes sont redondantes**. La §2 et la §3 disent exactement la même chose.

## Les contradictions à corriger en priorité

L'ancien texte contredit le code et le nouveau texte. Si on ne garde qu'un seul son de cloche, il faut garder le nouveau.

| Ligne | Ancienne spécification | Réalité du code |
|---|---|---|
| 355 | `computeTotals(match, game)` | `computeTotals(game, match)` |
| 363 | `isGameOver(match, game)` | `isGameOver(game, totals, roundsCount?, plannedRounds?)` |
| 371 | `computeRanking(match, game)` | `computeRanking(game, totals)` + `computeMatchRanking(game, match)` |
| 335 | `resolveRankLabel(rank, totalPlayers, game)` avec titres nommés | `resolveRankLabel(rank)`, libellé neutre |
| 303 | `winnerId` | `winner_id` |
| 542 | `writeJson` renvoie `void` | renvoie `boolean` |
| 541 | `readJson(key, fallback)` | `readJson(key, fallback, guard?)` |
| 428 | `createMatch` sans `plannedRounds` | `plannedRounds?` existe |
| 80 | type `Result` | n'existe pas |
| 371 | `game.winner` | `winning_direction` |
| 456 | `finishMatch` à réutiliser pour `paused`/`abandoned` | `eliminateParticipant` existe ; `finishMatch` refuse `abandoned` |
| 654 | `useMatch` expose `gameOver`, `ranking` | `isMatchOver`, `computeMatchRanking`, `standings` |

Autre incohérence de méthode : l'ancien texte vérifie par `console.log(...)`, le nouveau par des tests unitaires. Il faut trancher pour les tests, sinon la doc enseigne deux pratiques opposées.

## Plan de dédoublonnage

1. **Supprimer §2** et ne garder que §3, en y ajoutant au besoin une phrase sur la navigation.
2. **Garder une seule fiche par fichier** : la nouvelle, compacte, enrichie des détails encore valables de l'ancienne (props, contraintes, accessibilité). Supprimer les blocs anciens listés ci-dessus.
3. **Supprimer tous les `console.log`** de vérification et renvoyer vers les tests colocalisés.
4. **Corriger les signatures** du tableau des contradictions.
5. **Harmoniser les titres** : `### 6.2 infrastructure/storage/ — Cible V8` et `### 6.3 container.ts — Cible V8` (il reste des espaces en fin de ligne et l'étiquette manque).
6. **Ajouter un sommaire** en tête : à 869 lignes, il devient nécessaire.
7. **Supprimer `docs/contenu-v2.md`** une fois la fusion consolidée : il n'a plus de raison d'être et créerait une troisième source de vérité.

Objectif raisonnable : **450 à 500 lignes**, une seule fiche par fichier, aucune signature obsolète. On perdrait de la verbosité, pas de l'information, puisque les détails utiles de l'ancien texte seraient repliés dans les nouvelles fiches.

En l'état, le document est une bonne matière première mais pas encore une référence fiable : un développeur qui lirait `scoringRules` ou `writeJson` appliquerait des signatures fausses. Je te recommande une passe de compaction avant de toucher à `versions.md`, sinon on figera les contradictions dans la feuille de route.

Si tu veux, je te livre la version dédoublonnée complète — il faudra basculer sur l'agent Build.

---

## User

que penses tu du nouveau contenu.md?

---

## Assistant

Je viens de le relire : `docs/contenu.md` est **identique à ma dernière lecture** — 869 lignes, 9 593 mots, mêmes numéros de ligne. Le seul fichier nouveau est `docs/contenu-v2.md` ; `contenu.md` n'a pas été retravaillé depuis. Mon avis ne change donc pas, mais voici une synthèse plus directe.

## Note globale : 3/5

| Critère | Note | Commentaire |
|---|---|---|
| Couverture | 5/5 | Tout est là : domaine, infra, V8, présentation cible, tests, limites |
| Neutralité | 4/5 | Le cadrage est bon, mais l'ancienne fiche `resolveRankLabel` décrit encore des titres propres au Président |
| Structure | 3/5 | §2 et §3 se répètent ; chaque section existe en double |
| Exactitude | 2/5 | Plusieurs signatures anciennes contredisent le code |
| Lisibilité | 3/5 | Bon français, mais 869 lignes sans sommaire et avec des redites |

## Les trois points bloquants

1. **La fusion n'est pas terminée.** L'ancien et le nouveau texte sont juxtaposés. Environ 350 lignes sont redondantes : `types.ts`, les ports, les quatre fichiers de règles, `games.json`, le storage, le container, les hooks, les composants et les pages sont chacun décrits deux fois.

2. **Des signatures fausses subsistent.** Un lecteur appliquerait :
   - `computeTotals(match, game)` au lieu de `(game, match)` (ligne 355) ;
   - `isGameOver(match, game)` au lieu de `(game, totals, roundsCount?, plannedRounds?)` (ligne 363) ;
   - `computeRanking(match, game)` au lieu de `(game, totals)` (ligne 371) ;
   - `resolveRankLabel(rank, totalPlayers, game)` au lieu de `(rank)` (ligne 335) ;
   - `writeJson` renvoyant `void` au lieu de `boolean` (ligne 542) ;
   - `winnerId` au lieu de `winner_id` (ligne 303).

3. **Deux doctrines de vérification coexistent.** L'ancien texte vérifie par `console.log(...)`, le nouveau par des tests unitaires. Il faut garder les tests et supprimer les `console.log`.

## Ce qu'il faut faire, dans l'ordre

1. Supprimer §2 et ne garder que §3.
2. Garder une seule fiche par fichier : la nouvelle, enrichie des détails encore valables de l'ancienne.
3. Corriger les signatures listées ci-dessus.
4. Remplacer tous les `console.log` par un renvoi aux tests colocalisés.
5. Ajouter un sommaire.
6. Supprimer `docs/contenu-v2.md` une fois la fusion consolidée.

Objectif : 450 à 500 lignes, une seule source de vérité. En l'état, le document est riche mais dangereux comme référence technique, parce qu'il donne deux versions contradictoires de la même API.

Si tu veux, je te livre la version nettoyée en un seul fichier — il faudra basculer sur l'agent Build.

---

## User

corrige contenu.md en gardant le plus d'informations possible, corrige les erreurs et supprime les choses redondantes mais gardes toutes les informations

---

## Assistant

`docs/contenu.md` est corrigé et vérifié contre le code réel. Il est passé de **869 lignes / 9 593 mots** à **657 lignes / 6 482 mots**, sans perte d'information utile.

## Ce qui a changé

**Structure**
- Une seule fiche par fichier (fini les blocs ancien/nouveau juxtaposés).
- Sommaire ajouté, hiérarchie de titres propre (`## 1` → `## 10`), 22 balises de code équilibrées (11 blocs).
- `docs/contenu-v2.md` n'est plus présent : la fusion est consolidée dans `contenu.md`.

**Signatures remises en conformité avec le code**

| Documenté avant (faux) | Corrigé |
|---|---|
| `computeTotals(match, game)` | `computeTotals(game, match)` |
| `isGameOver(match, game)` | `isGameOver(game, totals, roundsCount?, plannedRounds?)` |
| `computeRanking(match, game)` | `computeRanking(game, totals)` |
| `resolveRankLabel(rank, totalPlayers, game)` | `resolveRankLabel(rank)` |
| `writeJson(...) → void` | `writeJson(...) → boolean` |
| `winnerId` | `winner_id` |

**Doctrine de vérification unifiée**
- Tous les `console.log(...)` supprimés au profit d'un renvoi aux tests colocalisés (`*.test.ts`).
- Ajout d'une section §8 « Vérifications et stratégie de test » avec la matrice couche / environnement / objet vérifié, et la note sur `setupTests.ts` non branché + jsdom à prévoir.

**Contenu conservé et précisé**
- Toutes les fiches détaillées (contexte, entrées/sorties, contraintes, vérification, spécifications) sont gardées.
- Deux détails réintégrés : cohérence des libellés `resolveRankLabel` sur petits effectifs, et libellé de position optionnel dans `Standing`.
- Neutralité réaffirmée : aucun `game.id` testé, `infrastructure/storage` n'importe jamais `domain/rules`.

## Vérifications passées
- Aucune signature obsolète restante (`computeTotals(match`, `isGameOver(match`, `computeRanking(match`, `resolveRankLabel(rank,`, `winnerId`, `game.winner`, `RoundRules`, `console.log`).
- Chaque fiche (`####`) apparaît une seule fois, aucun doublon de titre.
- Types (`types.ts`), règles (`scoringRules`, `matchRules`, `gameRules`, `roundRules`) et comportements (`finishMatch` idempotent + refus d'`abandoned`, `eliminateParticipant`) relus et confirmés dans le code.

Le document est prêt pour ta relecture. Dès que tu le valides, je peux enchaîner sur `docs/versions.md` (V2–V9 et checklist V14).
