# Atout — Architecture, vocabulaire et contenu du projet

Ce document décrit l'état réel du projet, et non l'état souhaité. Il se lit à deux niveaux : une explication suivie, en français, pour comprendre le pourquoi ; des fiches techniques, pour vérifier le comment. Chaque fiche indique le rôle du fichier, ses entrées et sorties, ses contraintes et sa vérification.

| État | Signification |
|---|---|
| **Implémenté** | écrit et testé (V1–V15 ; V1–V12 commités, V13–V15 en cours de revue) |
| **À venir** | V16 et au-delà |

## Sommaire

1. L'idée directrice
2. L'architecture en couches
3. Arborescence et état d'avancement
4. Conventions transverses
5. Le domaine
6. L'infrastructure
7. La présentation
8. Vérifications et stratégie de test
9. Limites connues
10. Glossaire

## 1. L'idée directrice

Atout est une application de suivi de scores pour les jeux de cartes et de société. Sa particularité tient en une phrase : **le moteur ne connaît aucun jeu en particulier**. Il ne sait pas ce qu'est le Papayoo, le Président ou la Scopa. Il sait interpréter une description de jeu, écrite sous forme de données, et appliquer des règles génériques de comptage.

Autrement dit, ajouter un jeu ne consiste pas à écrire du code, mais à ajouter une entrée dans un fichier JSON. Le jour où l'on proposera des jeux personnalisés, il suffira de produire ces mêmes données depuis l'interface, sans toucher au cœur du système.

> **Règle de neutralité.** Aucune fonction du domaine ne teste `game.id`. Toute variation de comportement passe par la configuration `Game` ou par les données de `games.json`. `infrastructure/storage` n'importe jamais `domain/rules` : persister n'est pas calculer.

## 2. L'architecture en couches

Le projet suit une architecture en couches avec TypeScript, inspirée de l'architecture hexagonale. On distingue quatre zones et un point d'assemblage.

* **`domain/`** : cœur métier pur et générique (types, règles de jeu, moteur de calcul des scores, contrats de stockage). Aucune dépendance à React ou à `localStorage`.
* **`infrastructure/`** : accès aux données statiques (`games.json`) et persistance concrète (`localStorage`).
* **`presentation/`** : état côté interface (`hooks/`), composants réutilisables (`components/`) et écrans (`pages/`).
* **`container.ts`** : point unique d'assemblage des dépendances concrètes.
* **`App.tsx`** : navigation locale entre les écrans (V15 : `library`, `detail`, `setup`, `match`, `result`).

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
│   └── storage/                                               Implémenté (V8)
│       ├── StorageLike.ts
│       ├── storageClient.ts               (+ test)
│       ├── LocalStorageMatchRepository.ts (+ test)
│       └── LocalStoragePlayerRepository.ts (+ test)
├── presentation/
│   ├── hooks/{useGames,usePlayers,useMatch,useStartMatch,useResumableMatches}.ts (+ tests)  Implémenté (V9, V13, V15)
│   ├── gameLabels.ts                                          Implémenté (V10, V12, V15)
│   ├── errorMessages.ts (+ test)                              Implémenté (V14)
│   ├── ContainerContext.ts / ContainerProvider.tsx / useContainer.ts  Implémenté (V15)
│   ├── components/
│   │   ├── Button.tsx / BackButton.tsx                         Implémenté (V15)
│   │   ├── ErrorBoundary.tsx                                   Implémenté (V15)
│   │   ├── GameCard.tsx                                       Implémenté (V10)
│   │   ├── PlayerSelector.tsx                                 Implémenté (V11)
│   │   ├── GameRulesContent.tsx                               Implémenté (V12)
│   │   ├── RoundInput.tsx                                     Implémenté (V12, V14)
│   │   ├── ScoreTable.tsx                                     Implémenté (V12, V14)
│   │   ├── RulesModal.tsx                                     Implémenté (V12)
│   │   ├── RankingPodium.tsx                                  Implémenté (V13)
│   │   └── ResumeMatchBanner.tsx                              Implémenté (V13, V15)
│   └── pages/
│       ├── GamesPage.tsx                                      Implémenté (V10, V13, V15)
│       ├── GameDetailPage.tsx                                 Implémenté (V10, V11, V12)
│       ├── MatchSetupPage.tsx                                 Implémenté (V11, V13, V14, V15)
│       ├── MatchPage.tsx                                      Implémenté (V11, V12, V14, V15)
│       └── ResultPage.tsx                                     Implémenté (V12, V13)
├── container.ts (+ test)                                      Implémenté (V8, V15)
├── setupTests.ts                                              Branché dans Vitest (V9)
├── main.tsx                                                   Implémenté (V15)
├── App.tsx (+ test)                                           Implémenté (V10, V11, V12, V13, V14, V15)
```

La fiche jeu est portée par `GameDetailPage.tsx`, qui partage le rendu des règles avec `RulesModal` via `GameRulesContent.tsx`. Les boutons natifs passent par `Button` et `BackButton`, et le conteneur de dépendances est fourni à l'arbre React par `ContainerProvider`.

## 4. Conventions transverses

Les tests sont colocalisés avec le code qu'ils vérifient, conformément à `docs/adr/ADR08.md`. Le code et les commentaires sont rédigés en français ; les identifiants techniques restent en anglais. On n'utilise pas `any` sans justification. On ne mute jamais un objet reçu : on en construit un nouveau. On ne produit ni date ni identifiant à l'intérieur des règles ; ils sont reçus en paramètres. On privilégie les unions de littéraux aux chaînes libres. Un commentaire public dit ce que la fonction garantit, pas seulement ce qu'elle fait.

Les commandes de vérification sont rappelées en §8.

## 5. Le domaine

### 5.1 `domain/entities/` — Modèles et types métier

#### `types.ts` — Implémenté

Fige le vocabulaire métier avant toute logique. Il centralise les types partagés entre domaine, infrastructure et présentation.

**Unions**

| Type | Valeurs |
|---|---|
| `ScoringKind` | `'winner'`, `'hierarchy'`, `'criteria'`, `'points'` |
| `MatchStatus` | `'in_progress'`, `'paused'`, `'finished'`, `'abandoned'` |
| `CriterionAttribution` | `'most'`, `'each'`, `'per_unit'` |
| `CriterionTiePolicy` | `'none'`, `'shared'`, `'split'` (défaut : `none`) |
| `WinningDirection` | `'highest'`, `'lowest'` |
| `EndCondition` | `'rounds'`, `'target_score'`, `'last_active_player'`, `'manual'` |
| `RankingMode` | `'score'`, `'elimination'` |

**Entités**

| Type | Champs |
|---|---|
| `Game` | `id`, `name`, `players_min`, `players_max`, `rules: GameRules \| null`, `scoring_kind`, `winning_direction`, `target_score: number \| null`, `end_condition`, `ranking_mode`, `criteria?: Criterion[]` |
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

**L'égalité sur un critère.** `tie_policy` ne s'applique qu'à `most` et propose trois politiques : `none` n'accorde les points à personne en cas d'égalité, `shared` accorde la totalité des points à chaque ex æquo, `split` répartit les points à parts égales entre les ex æquo (arrondi au centième).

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

`JsonValue` décrit les valeurs autorisées dans les règles descriptives. Ce choix évite le `any` tout en laissant le champ `rules` ouvert aux informations propres à chaque jeu.

- **Contexte :** centraliser le vocabulaire métier et les contrats de données partagés entre le domaine, l'infrastructure et la présentation.
- **Entrée :** définitions statiques de types, interfaces et unions TypeScript.
- **Sortie :** types exportés, sans émission de code runtime bloquant.
- **Contraintes :** aucune logique métier, aucun appel runtime externe (`Date`, `localStorage`, React), aucun `any` non justifié.
- **Vérification :** `npx tsc -b --noEmit` ; un objet `Match` incomplet est rejeté par le compilateur.
- **Spécifications :** maintenir la cohérence des noms de champs avec le modèle de données et les statuts réellement utilisés (`in_progress`, `paused`, `finished`, `abandoned`).

#### `index.ts` — Implémenté

Point d'entrée unique (`@/domain/entities`) qui réexporte `./types` pour éviter des chemins d'import longs ou fragmentés.

- **Entrée :** exports de `./types`.
- **Sortie :** réexportation de l'ensemble des types et interfaces.
- **Contraintes :** ne contient que des instructions `export * from './types'`.
- **Vérification :** l'import depuis le dossier `entities` résout les mêmes types que l'import direct depuis `types.ts`.
- **Spécifications :** à mettre à jour si de nouveaux fichiers de types sont ajoutés dans `entities/`.

### 5.2 `domain/ports/` — Contrats d'accès aux données

Trois interfaces pures. En architecture hexagonale, on les appelle des **ports** : ils expriment ce que le domaine attend de l'extérieur, sans dire comment l'extérieur le fournit. Ils découplent la logique et l'application de la technologie de stockage (`localStorage`, JSON, API).

```ts
interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}

interface PlayerRepository {
  findAll(): Player[];
  findById(id: string): Player | null;
  save(player: Player): boolean;
}

interface MatchRepository {
  save(match: Match): boolean;
  findById(id: string): Match | null;
  findAllInProgress(): Match[];
  findInProgress(): Match | null;
  findAllResumable(): Match[];
  findAll(): Match[];
}
```

Ces contrats sont volontairement synchrones. Ce n'est pas un oubli : `localStorage` l'est lui-même, et promettre ces méthodes contaminerait les hooks et le domaine sans bénéfice immédiat. Le passage à l'asynchrone sera justifié le jour où une source distante apparaîtra.

`findInProgress`, `findAllInProgress` et `findAllResumable` méritent une règle écrite, car le stockage peut contenir plusieurs parties : toute implémentation doit renvoyer la plus récente selon `updated_at`, avec départage par `id`. `findAllInProgress` ne renvoie que les parties `in_progress` ; `findAllResumable` renvoie les parties `in_progress` et `paused`. Les deux listes sont triées de la plus récente à la plus ancienne, et `findInProgress` renvoie le premier élément de la liste stricte. Sans cela, le comportement ne serait pas déterministe.

| Fichier | Rôle | Contraintes | Vérification |
|---|---|---|---|
| `GameRepository.ts` | contrat du catalogue (`findAll`, `findById`) | interface pure, sans implémentation ni dépendance à `infrastructure/` | `findAll()` non vide, `findById('inexistant')` → `null` |
| `PlayerRepository.ts` | contrat des joueurs (`findAll`, `findById`, `save`) | interface uniquement, sans accès direct à `localStorage` ou au réseau ; unicité ou mise à jour propre au `save` | `save` puis `findById` renvoie le joueur |
| `MatchRepository.ts` | contrat des parties (`save`, `findById`, `findAllInProgress`, `findInProgress`, `findAllResumable`, `findAll`) | indépendant du stockage et des hooks ; sélection déterministe s'il existe plusieurs parties ; `findAllResumable` inclut les parties en pause | `findAllInProgress()` trié et strict, `findAllResumable()` trié avec pause, `findInProgress()` déterministe, partie inconnue → `null` |

- **Spécifications :** prévoir l'évolution (jeux personnalisés, filtrage) sans casser `findAll` et `findById`.

### 5.3 `domain/rules/` — Logique métier pure et tests Vitest

Les règles sont pures : le résultat ne dépend que des arguments, et la fonction ne modifie jamais les objets qu'elle reçoit. On ne transforme pas une partie en place ; on en construit une nouvelle. Elles sont génériques et pilotées par la configuration du jeu (`Game`), sans effet de bord ni mutation, et accompagnées de leurs fichiers de tests unitaires `.test.ts`.

#### `gameRules.ts` — Implémenté

```ts
normalizeText(value: string): string
filterGames(games: readonly Game[], query: string, playerCount?: number | null): Game[]
canStartMatch(game: Game, playerCount: number): { valid: boolean; reason?: string }
getExpectedRoundsCount(game: Game, playerCount: number): number | null
```

**`normalizeText`** *(interne)*
- **Contexte :** uniformiser les chaînes pour une recherche insensible aux accents et aux majuscules.
- **Entrée / Sortie :** `value: string` → `string` normalisée (minuscules, sans signes diacritiques, extrémités nettoyées, espaces compactés).
- **Contraintes :** fonction pure et déterministe ; ne lève pas d'erreur sur une chaîne vide ; utilise la décomposition Unicode (`NFD`) et la suppression des marques combinantes.
- **Vérification :** `normalizeText('Éléphant')` → `'elephant'`.

**`filterGames`**
- **Contexte :** permettre à l'utilisateur de retrouver rapidement un jeu dans la bibliothèque, éventuellement pour un nombre de joueurs donné (US03).
- **Entrée / Sortie :** `games: readonly Game[]`, `query: string`, `playerCount?: number | null` → `Game[]` des jeux correspondants, ou la liste complète si `query` est vide et `playerCount` est absent.
- **Contraintes :** ne mute pas le tableau d'origine ; recherche sur le nom **et** l'identifiant ; gère les espaces superflus ; bornes de joueurs inclusives (`players_min` à `players_max`) ; un `playerCount` nul, négatif ou non entier est ignoré.
- **Vérification :** requête vide → liste complète ; requête accentuée → mêmes résultats que sans accent ; 7 joueurs → seuls les jeux dont la plage contient 7 ; recherche et filtre se combinent ; le résultat est un tableau de `Game`.

**`canStartMatch`**
- **Contexte :** empêcher le démarrage d'une partie si le nombre de participants est incompatible avec les bornes du jeu.
- **Entrée / Sortie :** `game: Game`, `playerCount: number` → `{ valid: boolean; reason?: string }`.
- **Contraintes :** bornes inclusives (`playerCount >= game.players_min` et `playerCount <= game.players_max`) ; rejeter les nombres négatifs, non entiers ou hors bornes ; message d'erreur clair indiquant les bornes attendues.
- **Vérification :** la sortie contient toujours un booléen `valid` et, si `valid === false`, une `reason` non vide.

**`getExpectedRoundsCount`**
- **Contexte :** fournir une règle de durée prévue lorsque la configuration du jeu dépend du nombre de joueurs.
- **Entrée / Sortie :** `game: Game`, `playerCount: number` → `number | null`.
- **Contraintes :** `fixed` se lit tel quel ; `per_player` se multiplie par l'effectif ; `by_player_count` sélectionne la plage correspondante ; `chosen` renvoie `null`, puisque la valeur est portée par `Match.planned_rounds` ; ne pas coder de logique d'interface.
- **Vérification :** retour `null` ou entier strictement positif ; documenter tout cas particulier de configuration dans `games.json`.

#### `roundRules.ts` — Implémenté

```ts
validateRoundInput(
  game: Game,
  playerIds: readonly string[],
  input: unknown,
): { valid: boolean; reason?: string }
```

- **Contexte :** garantir l'intégrité des données d'une manche avant son ajout ou sa modification dans une partie.
- **Entrée / Sortie :** `game: Game`, `playerIds: readonly string[]`, `input: unknown` → `{ valid: boolean; reason?: string }`.
- **Contraintes :** ne lève pas d'exception, retourne un verdict ; rejette `NaN`, rangs dupliqués ou hors plage `1..N`, joueurs ou critères inconnus, `null`, tableaux, doublons de joueurs et identifiants vides.
- **Vérification :** la sortie respecte toujours `{ valid, reason? }`, avec une `reason` non vide quand `valid` est faux.
- **Spécifications :** maintenir l'alignement entre les contrôles et les types `RoundInput` de `types.ts`.

La fonction aiguille vers le contrôle adapté au mode.

| Mode | Contrôle |
|---|---|
| `points` | score fini pour chaque joueur, aucun joueur inconnu |
| `hierarchy` | rang entier unique de `1..N` pour chaque joueur |
| `criteria` | `each` → booléen ; `per_unit`/`most` → entier ≥ 0 ; critères exactement ceux du jeu |
| `winner` | `winner_id` seul champ autorisé, participant existant |

#### `scoringRules.ts` — Implémenté

Moteur de calcul générique piloté par les propriétés du modèle `Game` (`scoring_kind`, `winning_direction`, `target_score`, `criteria`).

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
- **Contexte :** transformer la saisie brute d'une manche (`Round.input`) en un score numérique normalisé par joueur.
- **Entrée / Sortie :** `game: Game`, `playerIds: readonly string[]`, `roundInput: unknown` → `Record<string, number>`.
- **Comportement :** `points` applique directement les valeurs saisies (ex. Papayoo) ; `winner` attribue `1` au vainqueur (ex. Bataille corse) ; `hierarchy` convertit le rang en `N − rang` (ex. Président) ; `criteria` évalue chaque critère selon `each` (points si validé), `per_unit` (quantité × points) ou `most` (points au maximum strict > 0, avec `tie_policy` `none`, `shared` ou `split`, ex. Scopa).
- **Contraintes :** chaque `playerId` figure dans le résultat avec un nombre fini (`Number.isFinite`) ; aucune mutation de `input` ni de `playerIds`.
- **Vérification :** toutes les clés attendues sont présentes et numériques ; en cas d'égalité stricte sur `most`, le bonus n'est accordé que si la politique le prévoit.

**`computeTotals`**
- **Contexte :** fournir le score cumulé courant de chaque joueur à partir de l'historique des manches.
- **Entrée / Sortie :** `game: Game`, `match: Pick<Match, 'rounds' | 'participants'>` → `Record<string, number>`.
- **Comportement :** trie les manches par `position` et recalcule systématiquement depuis `match.rounds`.
- **Contraintes :** `rounds` vide → `0` pour chaque participant ; ne mute pas `match`.
- **Vérification :** la somme correspond à l'addition des manches ; une correction via `updateRound` met immédiatement à jour les totaux.

**`resolveRankLabel`**
- **Contexte :** traduire une position numérique en libellé lisible.
- **Entrée / Sortie :** `rank: number` → `string` (`1er`, `2e`…).
- **Contraintes :** libellé neutre ; aucun titre propre à un jeu ; aucune dépendance à la langue d'affichage React ; retour `'-'` pour un rang invalide.
- **Vérification :** chaîne non vide pour un rang valide.
- **Spécifications :** les petits effectifs (ex. 3 joueurs) doivent produire des libellés cohérents, sans doublon.

**`isGameOver`**
- **Contexte :** détecter si une partie a atteint sa condition de fin selon les paramètres du jeu.
- **Entrée / Sortie :** `game: Game`, `totals: Readonly<Record<string, number>>`, `roundsCount = 0`, `plannedRounds = null` → `boolean`.
- **Comportement :** dépend exclusivement de `end_condition` : `rounds` s'arrête lorsque le nombre de manches prévu est atteint ; `target_score` s'arrête lorsqu'un score cible est franchi par un leader unique (égalité en tête → la partie continue) ; `manual` et `last_active_player` renvoient `false` et sont traités par `isMatchOver`.
- **Contraintes :** fonction pure et déterministe ; ne modifie pas `match.status` ; une cible n'est évaluée que si `end_condition` vaut `target_score`, et seulement après au moins une manche.
- **Vérification :** retour strictement booléen ; cible atteinte par deux joueurs → `false`.

**`isMatchOver`**
- **Contexte :** compléter l'évaluation à partir de l'état complet de la partie.
- **Entrée / Sortie :** `game: Game`, `match: Pick<Match, 'status' | 'planned_rounds' | 'rounds' | 'participants'>` → `boolean`.
- **Comportement :** `finished`/`abandoned` → `true` ; `manual` → `false` ; `last_active_player` → `true` s'il reste au plus un actif ; sinon délégation à `isGameOver`, avec `planned_rounds` uniquement lorsque `end_condition` vaut `rounds`.
- **Contraintes :** ne modifie rien.
- **Vérification :** `finished`/`abandoned` → `true`, `manual` → `false`, un seul actif → `true`.

**`computeRanking`**
- **Contexte :** calculer le classement ordonné et identifier le ou les vainqueurs selon la règle de victoire du jeu.
- **Entrée / Sortie :** `game: Game`, `totals: Readonly<Record<string, number>>` → `Standing[]` trié du premier au dernier.
- **Comportement :** applique `winning_direction` (`highest`/`lowest`) ; les ex æquo partagent le même rang ; `is_winner` vaut `true` pour le rang 1 ; départage stable par `player_id`.
- **Contraintes :** ne mute pas les entrées.
- **Vérification :** chaque élément possède `player_id`, `score`, `rank`, `tied`, `is_winner`.
- **Spécifications :** un départage secondaire optionnel (ex. dernière manche) pourra être ajouté si les scores cumulés sont égaux ; un libellé de position optionnel pourra être ajouté à `Standing` si l'interface en a besoin.

**`computeMatchRanking`**
- **Contexte :** produire le classement d'une partie selon son mode de classement.
- **Entrée / Sortie :** `game: Game`, `match: Pick<Match, 'rounds' | 'participants'>` → `Standing[]`.
- **Comportement :** en mode `elimination`, les joueurs encore actifs sont classés en premier selon leurs scores, puis les éliminés, du dernier sorti au premier ; sinon délégation à `computeRanking`.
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
pauseMatch(match, updatedAt): Match
resumeMatch(match, updatedAt): Match
abandonMatch(match, updatedAt): Match
eliminateParticipant(match, playerId, updatedAt): Match

findResumableDuplicate(
  matches: readonly Match[],
  gameId: string,
  playerIds: readonly string[],
): Match | null
```

**`createMatch`**
- **Contexte :** construire un état initial cohérent pour une nouvelle partie.
- **Entrée / Sortie :** `{ id, game, playerIds, startedAt, plannedRounds? }` → `Match` avec `status: 'in_progress'` et `rounds: []`.
- **Comportement :** vérifie les bornes via `canStartMatch`, l'unicité des joueurs, valide `plannedRounds` uniquement si `round_limit.type === 'chosen'` (minimum par défaut 1, maximum optionnel), attribue les places de `1..N`, initialise `active: true` et `elimination_order: null`.
- **Contraintes :** ne pas appeler `crypto.randomUUID()` ni `new Date()` à l'intérieur ; tout est reçu via `params`.
- **Vérification :** structure conforme, sièges séquentiels, `status: 'in_progress'`, `rounds: []`.

**`addRound`**
- **Contexte :** enregistrer une nouvelle manche de manière immuable après validation.
- **Entrée / Sortie :** `match`, `game`, `input`, `updatedAt` → nouveau `Match` avec `rounds` incrémenté et `position = rounds.length + 1`.
- **Contraintes :** vérifie que la partie est modifiable, que le jeu correspond, que les positions sont continues ; lève une erreur explicite si `validateRoundInput` échoue ; ne mute ni `match` ni `match.rounds` ; clone la saisie.
- **Vérification :** `nextMatch !== match`, `nextMatch.rounds.length === match.rounds.length + 1`, numérotation continue (`1, 2, 3...`).

**`updateRound`**
- **Contexte :** permettre la correction d'une manche déjà saisie tout en préservant l'immutabilité de l'historique.
- **Entrée / Sortie :** `match`, `game`, `position`, `input`, `updatedAt` → nouveau `Match` avec la manche ciblée mise à jour.
- **Contraintes :** vérifie que la partie est modifiable, que le jeu correspond, que les positions sont continues et que `position` existe ; valide `input` avec `validateRoundInput` ; ne mute ni `match` ni les autres manches.
- **Vérification :** seule la manche à `position` a changé ; le recalcul des totaux et du classement reflète immédiatement la correction.

**`finishMatch`**
- **Contexte :** clôturer formellement une partie dans le domaine.
- **Entrée / Sortie :** `match`, `updatedAt` → nouveau `Match` avec `status: 'finished'` et `updated_at: updatedAt`.
- **Contraintes :** ne mute pas `match` d'origine ; conserve l'intégralité des participants et des manches ; idempotente si déjà `finished` ; refuse une partie `abandoned` ; accepte une partie `paused` (l'interface ne l'expose pas dans ce cas).
- **Vérification :** `finished.status === 'finished'` ; une partie en pause peut être clôturée sans être reprise.

**`pauseMatch`**
- **Contexte :** suspendre une partie en cours sans perdre son avancement.
- **Entrée / Sortie :** `match`, `updatedAt` → nouveau `Match` avec `status: 'paused'` ou le même objet si la partie est déjà en pause.
- **Contraintes :** conserver manches et participants sans mutation ; idempotente si déjà `paused` ; refuser une partie `finished` ou `abandoned`.
- **Vérification :** `paused.status === 'paused'`, `updated_at` mis à jour, manches et participants inchangés.

**`resumeMatch`**
- **Contexte :** rendre une partie en pause de nouveau jouable.
- **Entrée / Sortie :** `match`, `updatedAt` → nouveau `Match` avec `status: 'in_progress'` ou le même objet si la partie est déjà active.
- **Contraintes :** conserver manches et participants sans mutation ; idempotente si déjà `in_progress` ; refuser une partie `finished` ou `abandoned`.
- **Vérification :** `resumed.status === 'in_progress'`, `updated_at` mis à jour, historique intact.

**`abandonMatch`**
- **Contexte :** clore une partie avant sa fin prévue tout en gardant une trace de son historique.
- **Entrée / Sortie :** `match`, `updatedAt` → nouveau `Match` avec `status: 'abandoned'` ou le même objet si déjà abandonnée.
- **Contraintes :** accepter une partie `in_progress` ou `paused` ; conserver manches et participants ; idempotente si déjà `abandoned` ; refuser une partie `finished`.
- **Vérification :** `abandoned.status === 'abandoned'`, historique intact ; une partie terminée ne peut pas être abandonnée.

**`findResumableDuplicate`**
- **Contexte :** détecter, au lancement, une partie déjà reprenable avec le même jeu et le même ensemble de joueurs.
- **Entrée / Sortie :** `matches`, `gameId`, `playerIds` → première partie `in_progress` ou `paused` correspondante, sinon `null`.
- **Contraintes :** ignorer l'ordre des sièges ; ne retenir ni les parties `finished` ni les parties `abandoned` ; conserver l'ordre de la liste reçue pour que la plus récente gagne.
- **Vérification :** une partie en pause est détectée comme un doublon ; une partie close ne l'est pas.

**`eliminateParticipant`**
- **Contexte :** marquer un participant comme sorti du jeu.
- **Entrée / Sortie :** `match`, `playerId`, `updatedAt` → nouveau `Match`.
- **Comportement :** passe `active` à `false`, attribue l'ordre d'élimination suivant (`max + 1`) ; ne fait rien si le joueur est déjà inactif.
- **Contraintes :** vérifie que la partie est modifiable et que le joueur participe ; refuse d'éliminer le dernier joueur actif ; ne mute pas `match`.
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

- **Contexte :** fournir le référentiel initial des jeux et de leurs règles sous forme de données structurées.
- **Entrée / Sortie :** tableau JSON d'objets conformes à `Game` → données chargées par l'infrastructure.
- **Contraintes :** JSON valide (guillemets doubles, pas de commentaires ni virgules traînantes), identifiants uniques, `players_min <= players_max` ; renseigner `criteria` uniquement lorsque `scoring_kind` vaut `criteria`.
- **Vérification :** le parsing JSON passe et les champs clés sont présents ; le repository charge 4 jeux et rejette un fichier incohérent.

#### `JsonGameRepository.ts` — Implémenté

Adaptateur qui transforme `games.json` en objets `Game`. Il ne se contente pas de lire : il valide à la frontière du système, car un JSON écrit par un humain est faillible.

- **Contexte :** adapter le fichier `games.json` à l'interface `GameRepository` attendue par l'application.
- **Entrée / Sortie :** données importées depuis `./games.json` ; `id: string` pour `findById` → `Game[]` ou `Game | null`.
- **Contrôles :** champs obligatoires, types, énumérations, unicité des identifiants, cohérence `end_condition`/`target_score`/`round_limit`, couverture complète des effectifs par `by_player_count`, cohérence des critères.
- **Comportement :** lève une exception préfixée par `[games.json]` avec le champ fautif ; retourne des copies profondes.
- **Contraintes :** implémenter strictement `GameRepository` ; ne pas exposer la structure brute du fichier si une normalisation est nécessaire.
- **Vérification :** `findAll()` renvoie 4 jeux ; `findById('inexistant')` → `null` ; un catalogue invalide lève une erreur explicite.
- **Spécifications :** `resolveJsonModule` est activé dans la configuration TypeScript pour l'import JSON statique.

### 6.2 `infrastructure/storage/` — Implémenté (V8)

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
- **Vérification :** un faux stockage en mémoire suffit à tester les repositories sans navigateur.

#### `storageClient.ts`
- **Contexte :** sécuriser et versionner l'accès au `localStorage` afin qu'une donnée corrompue ou un quota dépassé ne fasse pas planter l'application.
- **Entrée / Sortie :** `readJson(key, fallback, guard?)` → `T` ; `writeJson(key, value)` → `boolean`.
- **Contraintes :** toujours préfixer la clé avec `atout:v1:` ; entourer l'accès au stockage et `JSON.parse` de `try/catch` ; ne jamais lever d'exception.
- **Vérification :** clé corrompue → `fallback` ; `setItem` qui échoue → `false` sans exception ; garde de type qui rejette → `fallback`.
- **Spécifications :** incrémenter la version du préfixe (`v2`, etc.) si le format stocké change de manière incompatible ; une migration devra alors être écrite.

#### `LocalStorageMatchRepository.ts`
- **Contexte :** persister les parties en cours, en pause, terminées et abandonnées dans `localStorage`.
- **Entrée / Sortie :** `match` pour `save`, `id` pour `findById` → `boolean`, `Match | null`, `Match[]`, `Match | null`, `Match[]` selon la méthode.
- **Comportement :** `save` est un upsert par `id` (mise à jour sur place si l'identifiant existe, sinon ajout) et renvoie le booléen de `writeJson` ; `findAll` renvoie `[]` si la collection est vide ; `findAllInProgress` retient uniquement `in_progress` ; `findAllResumable` retient `in_progress` et `paused` ; les deux listes sont triées de la plus récente à la plus ancienne selon `updated_at` (horodatages parsés), départage par `id` ; `findInProgress` renvoie la première partie de la liste stricte. À la lecture, les statuts acceptés sont `in_progress`, `paused`, `finished` et `abandoned` ; les entrées invalides sont ignorées : participants vides, sièges dupliqués ou non continus, identifiants de joueurs dupliqués, `planned_rounds` négatif ou nul, positions de manches non continues, dates invalides.
- **Contraintes :** passer par `storageClient` ; ne contenir aucune règle de calcul de score ; aucune référence à un jeu.
- **Vérification :** `save` puis `findById` ; deux `save` de même `id` ne créent pas de doublon ; `findAllInProgress` ignore les autres statuts et reste déterministe ; `findAllResumable` inclut les parties en pause et exclut les parties terminées ou abandonnées ; une entrée corrompue n'empêche pas la lecture des autres ; `findInProgress` correspond à la première entrée.

#### `LocalStoragePlayerRepository.ts`
- **Contexte :** conserver la liste des joueurs locaux entre deux sessions.
- **Entrée / Sortie :** `player` pour `save`, `id` pour `findById` → `Player[]`, `Player | null`, `boolean` selon la méthode.
- **Comportement :** upsert par `id` et renvoie le booléen de `writeJson` ; `findAll` renvoie `[]` si aucun joueur n'est enregistré ; un joueur sans identifiant ou au nom vide est ignoré à la lecture.
- **Contraintes :** passer par `storageClient` ; éviter les doublons d'identifiant lors des sauvegardes successives.
- **Vérification :** `save` puis `findById` ; sauvegardes successives sans doublon.

> **Invariants V8.** Aucun import de `domain/rules`. Aucune référence à un jeu. Aucun appel à `computeTotals` ou `computeRanking`. Uniquement `Match`, `Player` et les clés de stockage.

### 6.3 `container.ts` — Cible V8

```ts
createContainer(store?: StorageLike): {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
}
```

Le conteneur n'est plus un singleton de module : il est fourni à l'arbre React par `ContainerProvider` et lu par les hooks via `useContainer` / `useOptionalContainer`. Les tests peuvent ainsi injecter un conteneur mémoire sans fuite d'état entre fichiers.

- **Contexte :** centraliser l'instanciation des implémentations concrètes afin que les hooks ne dépendent que des interfaces du domaine.
- **Entrée / Sortie :** classes d'implémentation de `infrastructure/` et interfaces de `domain/ports/` → instances `gameRepository`, `matchRepository`, `playerRepository`.
- **Contraintes :** point unique d'assemblage des dépendances concrètes ; aucune logique métier ; la fabrique accepte un stockage injecté pour les tests ; le provider ne crée le conteneur qu'une fois par arbre.
- **Vérification :** les trois repositories sont instanciés et partagent le même stockage ; `gameRepository.findAll()` renvoie 4 jeux ; un faux stockage suffit à construire un conteneur complet.
- **Spécifications :** faciliter le remplacement ou l'ajout d'une source de données (API ou autre stockage) dans les versions ultérieures.

## 7. La présentation — V9 à V15

Les hooks de la V9 et les tranches verticales des V10 à V15 sont implémentés (`GameCard`, `GamesPage`, `GameDetailPage`, `PlayerSelector`, `MatchSetupPage`, `GameRulesContent`, `RoundInput`, `ScoreTable`, `RulesModal`, `RankingPodium`, `ResumeMatchBanner`, `MatchPage`, `ResultPage`, `App`). Les composants `Button` et `BackButton` centralisent les styles et les actions de navigation. `MatchPage` est complète : saisie et correction des manches, tableau des scores, modale de règles, éliminations, fin de partie, pause, reprise et abandon. `ResultPage` s'appuie sur `RankingPodium` et `GamesPage` affiche les parties en cours ou en pause via `ResumeMatchBanner`. `errorMessages.ts` humanise les erreurs du domaine avant affichage.

Le principe est constant : les composants et les pages ne contiennent aucune règle. Ils affichent, ils collectent une saisie, ils appellent un hook. Si un calcul de score apparaît dans un composant, c'est que la conception a été enfreinte.

### 7.1 `hooks/`

Font le lien entre les écrans React, les règles de `domain/rules/` et les repositories.

| Hook | Rôle |
|---|---|
| `useGames` | catalogue, requête de recherche, filtre par nombre de joueurs, jeux filtrés, jeu par identifiant |
| `usePlayers` | liste des joueurs, ajout avec anti-doublon et remontée des erreurs de sauvegarde |
| `useMatch` | cycle de vie d'une partie existante, totaux, classement, fin automatique, pause, reprise et abandon |
| `useStartMatch` | création et persistance d'une nouvelle partie, sans chargement implicite |
| `useResumableMatches` | parties en cours ou en pause avec leur jeu, de la plus récente à la plus ancienne |

**`useGames`**
- **Contexte :** fournir aux pages de catalogue et de détail l'accès aux jeux et au filtrage réactif.
- **Entrée / Sortie :** aucun argument requis (utilise `gameRepository` et `filterGames`) → `{ games, searchQuery, setSearchQuery, playerCount, setPlayerCount, filteredGames, getGameById }`.
- **Contraintes :** déléguer le filtrage à `filterGames` (`domain/rules/gameRules.ts`) ; normaliser un `playerCount` invalide en `null` ; éviter de dupliquer la logique de recherche dans le composant ; mémoriser avec `useMemo`.
- **Vérification :** `filteredGames` se met à jour lorsque `setSearchQuery` ou `setPlayerCount` est appelé ; un nombre de joueurs invalide est ignoré.

**`usePlayers`**
- **Contexte :** centraliser la lecture et la création des joueurs locaux.
- **Entrée / Sortie :** `name: string` lors de `addPlayer` → `{ players, addPlayer, error }` ; `addPlayer` renvoie le joueur créé, le joueur existant en cas de doublon, ou `null` si le nom est vide ou si la sauvegarde échoue.
- **Contraintes :** ignorer les noms vides ou uniquement composés d'espaces ; persister via `playerRepository` et tenir compte du booléen renvoyé par `save` ; comparer les noms sans casse, accents ni espaces superflus, grâce à `normalizeText`, pour éviter les doublons évidents.
- **Vérification :** un joueur ajouté apparaît dans `players` et est retrouvé au rechargement ; un échec d'écriture n'ajoute rien et renseigne `error`.

**`useMatch`**
- **Contexte :** orchestrer le cycle de vie d'une partie existante en reliant les règles du domaine, la persistance et l'état React.
- **Entrée / Sortie :** `matchId?: string` ; `input`, `position`, `playerId` selon les actions → état courant (`match`, `game`, `totals`, `standings`, `matchOver`, `error`, `inProgressMatch`) et actions (`submitRound`, `editRound`, `eliminatePlayer`, `endMatchManually`, `pauseMatch`, `resumeMatch`, `abandonMatch`).
- **Contraintes :** appeler `domain/rules` pour les calculs et transitions ; appeler `matchRepository.save` à chaque évolution et vérifier son booléen ; capturer les erreurs de validation dans `error` ; déclencher `finishMatch` lorsque `isMatchOver` devient vrai après une manche, une élimination ou une reprise. Sans `matchId`, aucune partie n'est chargée automatiquement. Le jeu est résolu depuis le catalogue via `game_id`. La pause refuse une partie déjà arrivée à sa condition de fin.
- **Vérification :** après `submitRound`, `match.rounds.length` augmente, les totaux sont recalculés et la partie est sauvegardée ; `pauseMatch` suspend la partie sans la supprimer, `resumeMatch` la remet en cours, `abandonMatch` la clôture en conservant les manches ; le classement s'appuie sur `computeMatchRanking`.

**`useStartMatch`**
- **Contexte :** créer une nouvelle partie depuis l'écran de préparation, sans jamais charger une partie existante par inadvertance.
- **Entrée / Sortie :** `{ gameId, playerIds, plannedRounds? }` → `{ startNewMatch, error }` ; renvoie la partie créée ou `null`.
- **Contraintes :** déléguer la création à `createMatch` ; vérifier le booléen de `matchRepository.save` ; remonter les erreurs de validation ou de sauvegarde dans `error`.

**`useResumableMatches`**
- **Contexte :** alimenter la bannière de reprise et la détection de doublon avec les parties réellement reprenables.
- **Entrée / Sortie :** `matchRepository?`, `gameRepository?` → `{ match, game }[]`, trié par le repository de la plus récente à la plus ancienne.
- **Contraintes :** s'appuyer sur `matchRepository.findAllResumable()` (parties `in_progress` et `paused`) ; ignorer les parties dont le jeu n'est plus disponible ; ne contenir aucune règle de score ; mémoriser avec `useMemo`.
- **Vérification :** l'ordre du repository est conservé, les parties en pause sont présentes, les parties terminées ou abandonnées sont absentes et une partie orpheline est ignorée.

### 7.2 `components/`

Composants UI réutilisables pilotés principalement par leurs `props`.

| Composant | Rôle | Entrée principale |
|---|---|---|
| `Button` | bouton standard (primaire, secondaire ou lien) | `{ variant?, ...buttonProps }` |
| `BackButton` | bouton de retour avec flèche | `{ onClick, label? }` |
| `GameCard` | carte résumé cliquable | `{ game, onSelect }` |
| `GameRulesContent` | rendu partagé des règles et critères | `{ game }` |
| `RulesModal` | règles et critères en modale | `{ game, isOpen, onClose }` |
| `PlayerSelector` | sélection et création de joueurs | `{ players, selectedIds, min, max, onTogglePlayer, onAddPlayer }` |
| `RoundInput` | formulaire adapté au mode de comptage, création ou correction | `{ game, players, activePlayerIds?, disabled?, initialInput?, title?, submitLabel?, autoFocus?, onCancel?, onSubmit }` |
| `ScoreTable` | manches, scores par manche, totaux et correction | `{ game, match, players, totals, onEditRound? }` |
| `RankingPodium` | podium et classement final, ex æquo, vainqueurs | `{ standings, players }` |
| `ResumeMatchBanner` | reprise des parties récentes en cours ou en pause, avec badge de statut | `{ matches, onResume }` |

**`GameCard`**
- **Contexte :** présenter un jeu de manière compacte et cliquable dans la bibliothèque (nom, fourchette de joueurs, mode de comptage).
- **Entrée / Sortie :** `{ game: Game; onSelect: (gameId: string) => void }` → élément JSX cliquable appelant `onSelect(game.id)`.
- **Contraintes :** affichage uniquement ; aucun appel direct à un repository ou au routeur ; vrai `<button type="button">` contenant des `<span>` (pas de titre dans un bouton) pour un focus et une activation clavier natifs ; libellés issus de `gameLabels.ts`.
- **Vérification :** le clic et l'activation clavier déclenchent `onSelect` avec `game.id`.

**`GameRulesContent`**
- **Contexte :** afficher les critères et les règles descriptives d'un jeu de la même manière dans la fiche et dans la modale.
- **Entrée / Sortie :** `{ game: Game }` → sections « Critères de score » et « Règles ».
- **Contraintes :** formater `round_limit` et les objets/tableaux de `game.rules` sans `dangerouslySetInnerHTML` ; ne contenir aucune règle métier ; utiliser les libellés et formateurs de `gameLabels.ts`.
- **Vérification :** la fiche et la modale affichent le même contenu pour un jeu donné.

**`RulesModal`**
- **Contexte :** consulter les règles en cours de partie sans démonter `MatchPage` ni effacer la saisie en cours.
- **Entrée / Sortie :** `{ game: Game; isOpen: boolean; onClose: () => void }` → modale si `isOpen`, sinon `null`.
- **Contraintes :** rendu dans un portail ; `role="dialog"` et `aria-modal="true"` ; fermeture par `Échap`, bouton dédié et clic sur l'arrière-plan ; focus initial sur le bouton de fermeture puis rendu au déclencheur ; verrouillage du scroll du body ; contenu via `GameRulesContent`.
- **Vérification :** l'ouverture et la fermeture ne modifient ni `match` ni les scores, et la saisie en cours est conservée.

**`PlayerSelector`**
- **Contexte :** faciliter la sélection des participants et l'ajout rapide d'un joueur avant de lancer une partie.
- **Entrée / Sortie :** `{ players, selectedIds, min, max, onTogglePlayer, onAddPlayer }` → sélecteur et formulaire d'ajout.
- **Contraintes :** déléguer la création à `onAddPlayer` et la sélection à `onTogglePlayer` ; afficher le compteur et les bornes `min`/`max` ; vider le champ après création réussie ; lorsqu'un nouveau joueur est créé alors que le maximum est atteint, afficher un message explicite indiquant qu'il sera enregistré mais pas sélectionné.
- **Vérification :** le compteur de sélection et les bornes s'affichent correctement.

**`RoundInput`**
- **Contexte :** fournir une interface de saisie adaptée au type de comptage du jeu, réutilisable pour ajouter ou corriger une manche sans dupliquer l'écran de partie.
- **Entrée / Sortie :** `{ game: Game; players: Player[]; activePlayerIds?: readonly string[]; disabled?: boolean; initialInput?: RoundInput | null; title?: string; submitLabel?: string; autoFocus?: boolean; onCancel?: () => void; onSubmit: (input: RoundInput) => boolean }` → formulaire émettant un `RoundInput` typé ; le formulaire n'est réinitialisé que si `onSubmit` renvoie `true`.
- **Contraintes :** produire un payload conforme au `scoring_kind` ; préremplir les champs depuis `initialInput` selon le mode ; le parent change la `key` pour charger une autre manche ; en mode `winner`, ne proposer que les joueurs actifs lors d'une création ; en mode `criteria`, afficher un tableau joueurs × critères (cases à cocher pour `each`, champs numériques pour `most` et `per_unit`) ; traiter un champ numérique vide comme une valeur manquante (`NaN`) plutôt que `0` ; ne pas effectuer de calcul de score ; convertir les saisies avec `Number(...)` ; avec `autoFocus`, placer le focus sur le premier champ ; afficher « Annuler » seulement si `onCancel` est fourni.
- **Vérification :** la forme de l'objet passé à `onSubmit` correspond au mode, une saisie refusée n'est pas effacée, et une manche existante est préremplie correctement.

**`ScoreTable`**
- **Contexte :** donner une vision claire de l'évolution des scores manche par manche et des totaux cumulés, tout en permettant de corriger une manche.
- **Entrée / Sortie :** `{ game: Game; match: Match; players: Player[]; totals: Record<string, number>; onEditRound?: (position: number, input: RoundInput) => boolean }` → tableau avec les participants en colonnes, les manches en lignes, un `<tfoot>` « Total » et, pour une partie `in_progress`, une action « Modifier » par manche.
- **Contraintes :** utiliser `computeRoundScores` pour les points de chaque manche et `totals` pour la ligne récapitulative ; trier les manches par `position` ; signaler les participants éliminés ; repli sur `player_id` si le joueur n'est pas trouvé ; aucun calcul de total dans le composant ; n'afficher l'édition que si `match.status === 'in_progress'` et que `onEditRound` est fourni ; ouvrir un `RoundInput` prérempli, le fermer après succès et rendre le focus au bouton d'origine ; laisser le panneau ouvert et la saisie intacte en cas d'échec.
- **Vérification :** chaque manche de `match.rounds` et chaque participant apparaît dans le tableau, avec la ligne « Total » ; une manche est préremplie, corrigée puis refermée ; l'annulation ne modifie rien et rend le focus ; une partie terminée reste en lecture seule.

**`errorMessages.ts`**
- **Contexte :** rendre les messages d'erreur du domaine compréhensibles pour le joueur.
- **Entrée / Sortie :** `formatMatchError(message, players, game)` → message où les identifiants entre guillemets sont remplacés par les noms de joueurs et les libellés de critères.
- **Contraintes :** ne modifier que les identifiants connus ; laisser le message inchangé si aucun remplacement n'est possible ; rester sans logique métier et sans accès aux repositories.
- **Vérification :** un message contenant `"p1"` et `"tricks"` affiche le nom du joueur et le libellé du critère ; un message générique reste identique.

**`RankingPodium`**
- **Contexte :** restituer lisiblement l'issue d'une partie terminée.
- **Entrée / Sortie :** `{ standings: Standing[]; players: Player[] }` → podium des rangs 1 à 3, puis classement complet présentant rang, nom, score et marqueurs.
- **Contraintes :** respecter l'ordre déjà calculé dans `standings` ; inclure tous les ex æquo d'un rang du podium ; associer l'identifiant au nom avec un repli sûr si le joueur n'est pas trouvé ; mettre en évidence les ex æquo (`rank` identique) et les vainqueurs.
- **Vérification :** le rang 1 et son score s'affichent, les ex æquo restent groupés et un joueur inconnu apparaît avec son identifiant.

**`ResumeMatchBanner`**
- **Contexte :** permettre de reprendre rapidement une partie interrompue dès l'ouverture de l'application.
- **Entrée / Sortie :** `{ matches: readonly { match: Match; game: Game }[]; onResume: (matchId: string) => void }` → bandeau listant les parties reçues, sinon `null` si la liste est vide.
- **Contraintes :** ne s'afficher que pour des parties reçues valides (`in_progress` ou `paused`) ; afficher le nom du jeu, le nombre de manches déjà jouées et un badge « Partie en pause » pour les parties suspendues ; l'introduction mentionne les deux statuts ; la limite de 3 entrées est appliquée par `GamesPage`.
- **Vérification :** le clic appelle `onResume(match.id)` ; une partie en pause affiche son badge ; aucune partie n'est affichée quand la liste est vide.

### 7.3 `pages/`

Écrans correspondant au parcours utilisateur du MVP.

| Page | Rôle | Entrée |
|---|---|---|
| `GamesPage` | recherche, filtre par joueurs, reprise, liste des jeux | `{ onOpenGame, onResumeMatch }` |
| `GameDetailPage` | fiche, critères et règles du jeu | `{ gameId, onBack, onSetupMatch }` |
| `MatchSetupPage` | choix des joueurs, avertissement de doublon et démarrage | `{ gameId, onBack, onMatchStarted }` |
| `MatchPage` | déroulement, pause, reprise et abandon de la partie | `{ matchId, onBack, onFinish }` |
| `ResultPage` | classement final et navigation | `{ matchId, onHome, onReplay }` |

**`GamesPage`**
- **Contexte :** constituer l'écran d'accueil permettant de chercher un jeu, reprendre une partie récente et consulter une fiche.
- **Entrée / Sortie :** `{ onOpenGame, onResumeMatch }` → page assemblant le champ de recherche, le sélecteur de nombre de joueurs (US03), le message de résultat, `ResumeMatchBanner` et la liste de `GameCard`.
- **Contraintes :** limiter la page à l'assemblage des hooks et composants ; déléguer le filtrage à `useGames` et la liste des parties à `useResumableMatches` ; n'afficher que les 3 parties reprenables les plus récentes dans la bannière ; afficher un message clair si aucun jeu ne correspond ; dériver les options du sélecteur du catalogue (`players_max`).
- **Vérification :** la saisie et le nombre de joueurs filtrent la liste, le clic sur un jeu déclenche `onOpenGame`, et le clic sur « Reprendre » déclenche `onResumeMatch`.

**`GameDetailPage`**
- **Contexte :** informer le joueur sur les règles, le nombre de joueurs et le mode de comptage, puis lui permettre de préparer une partie.
- **Entrée / Sortie :** `{ gameId, onBack, onSetupMatch }` → page affichant les informations ou un message de repli si `gameId` est inconnu, et un bouton « Préparer la partie » appelant `onSetupMatch`.
- **Contraintes :** résoudre le jeu via `useGames().getGameById`, jamais via un repository ; gérer `game === null` ; formater lisiblement `round_limit` et les objets ou tableaux de `game.rules` sans `dangerouslySetInnerHTML`.
- **Vérification :** le titre, les métadonnées, les critères et les règles du jeu sélectionné s'affichent ; un identifiant inconnu affiche « Jeu introuvable » et permet le retour.

**`MatchSetupPage`**
- **Contexte :** préparer une partie en s'assurant que le nombre de joueurs respecte les bornes du jeu et qu'une partie identique n'est pas masquée.
- **Entrée / Sortie :** `{ gameId, onBack, onMatchStarted }` → page contenant `PlayerSelector`, le choix entre fin planifiée et fin manuelle pour les jeux `chosen`, la saisie du nombre de manches, le message d'erreur éventuel, l'avertissement de doublon et le bouton de démarrage.
- **Contraintes :** utiliser `canStartMatch(game, selectedIds.length)` pour activer ou désactiver le démarrage et afficher la raison en toutes circonstances (effectif insuffisant, trop élevé ou manches invalides) ; permettre de créer des joueurs à la volée ; proposer une case « Fin manuelle » qui envoie `plannedRounds: null`, sinon exiger un nombre de manches entier dans les bornes `min`/`max` ; créer la partie via `useStartMatch` et non `useMatch`, pour ne jamais charger une partie existante ; garder le formulaire d'ajout de joueur et le formulaire de lancement distincts (aucun `<form>` imbriqué) ; avant création, appeler `findResumableDuplicate` sur toutes les parties en cours ou en pause et, si une partie a le même jeu et le même ensemble de joueurs, proposer « Reprendre la partie » ou « Démarrer quand même » ; adapter l'avertissement au statut trouvé (« en cours » ou « en pause »).
- **Vérification :** le bouton est bloqué hors bornes avec une raison visible, un clic valide crée la partie puis appelle `onMatchStarted`, un doublon en cours ou en pause affiche l'avertissement et ses deux choix, et l'ajout d'un joueur ne déclenche pas le lancement.

**`MatchPage`**
- **Contexte :** offrir l'écran principal de jeu où s'enchaînent la saisie des manches, la mise à jour des scores, l'accès aux règles et la fin de partie.
- **Entrée / Sortie :** `{ matchId: string; onBack: () => void; onFinish: (matchId: string) => void }` → page assemblant `ScoreTable`, `RoundInput`, `RulesModal`, la section d'éliminations et les actions de gestion (pause, fin, abandon, reprise).
- **Contraintes :** construire la liste des participants depuis `match.participants` triés par `seat`, avec repli sur `player_id` pour les noms ; déléguer l'état et la sauvegarde à `useMatch` ; gérer un `matchId` introuvable ; ne dupliquer aucune règle de score ; n'appeler `onFinish` que sur une vraie transition vers `finished` (y compris après une reprise), pas au montage d'une partie déjà terminée ; proposer « Terminer la partie » via `endMatchManually` uniquement en `in_progress` ; proposer « Mettre en pause » et « Abandonner la partie » en `in_progress`, puis « Reprendre la partie », « Retour à la bibliothèque » ou « Abandonner la partie » en `paused` ; demander une confirmation inline avant l'abandon et afficher un panneau « Partie abandonnée » sans quitter la page ; en mode `winner`, ne proposer que les joueurs actifs ; transmettre `editRound` à `ScoreTable` et humaniser l'erreur via `formatMatchError` avant de l'afficher dans `role="alert"`.
- **Vérification :** une manche validée ou corrigée met à jour `ScoreTable` et les totaux ; une correction invalide affiche le nom du joueur concerné ; les éliminations de la Bataille corse finissent la partie ; la fin automatique et la fin manuelle ouvrent `ResultPage` ; une pause retire la saisie et l'édition sans perdre les scores, puis propose reprise, retour à la bibliothèque ou abandon ; une reprise les rétablit ; un abandon confirmé laisse les scores consultables et affiche le panneau dédié ; ouvrir puis fermer les règles conserve la saisie en cours.

**`ResultPage`**
- **Contexte :** présenter le résultat final d'une partie terminée et proposer une suite de parcours.
- **Entrée / Sortie :** `{ matchId, onHome, onReplay }` → page affichant le classement calculé par le domaine via `RankingPodium`, le vainqueur ou les ex æquo, et les boutons `Rejouer` et `Retour à la bibliothèque`.
- **Contraintes :** s'appuyer sur `computeMatchRanking` via `useMatch` ; gérer un `matchId` introuvable avec un retour sûr vers la bibliothèque ; déléguer le rendu du podium et du classement à `RankingPodium`.
- **Vérification :** le podium et le classement final s'affichent pour une partie existante ; `Rejouer` relance la préparation et `Retour` revient à la bibliothèque.

### 7.4 `App.tsx` — Implémenté (V10, V11, V12, V13, V14, V15)

- **Contexte :** orchestrer la navigation entre les différentes pages du MVP.
- **Entrée / Sortie :** état local de navigation (`Screen`) et événements émis par les pages → rendu JSX de la page active.
- **Comportement :** union discriminée `{ name: 'library' } | { name: 'detail'; gameId: string } | { name: 'setup'; gameId: string } | { name: 'match'; matchId: string } | { name: 'result'; matchId: string }` ; la fiche et la préparation ne stockent que `gameId`. Après création d'une partie, l'application ouvre `MatchPage` ; `onFinish` ouvre `ResultPage` avec le même `matchId` ; `onReplay` repart en préparation sur le jeu de la partie ; `onResumeMatch` ouvre directement `MatchPage` depuis la bannière.
- **Contraintes :** aucune logique métier de calcul de score ni accès direct au stockage ; conserver la possibilité d'évoluer vers un routeur dédié (ex. `HashRouter`) sans modifier les pages (ADR09).
- **Vérification :** `library` → `detail` → `setup` → `match` → `result` affiche la page attendue ; `library` → `match` fonctionne via la bannière ; le test `App.test.tsx` couvre le parcours V10.

## 8. Vérifications et stratégie de test

```bash
npx tsc -b --noEmit
npx vitest run
npm run lint
```

| Couche | Fichiers | Environnement | Ce qui est vérifié |
|---|---|---|---|
| Domaine | `*.test.ts` colocalisés | jsdom (configuration globale) | pureté, bornes, scoring, immuabilité, transitions |
| Données | `JsonGameRepository.test.ts` | jsdom (configuration globale) | 4 jeux, validation, copies profondes, refus des critères hors mode `criteria` |
| Stockage | `storageClient.test.ts` + repositories | jsdom (configuration globale) + faux `StorageLike` | repli, upsert, déterminisme, guards de lecture, remontée des échecs d'écriture |
| Présentation | hooks (`*.test.ts`) | jsdom | `useGames`, `usePlayers` (dont échec de sauvegarde), `useMatch` (dont Scopa par critères, Président, Papayoo, Bataille corse, fin manuelle, correction de manche, pause, reprise et abandon), `useStartMatch`, `useResumableMatches` (ordre, jeu associé et inclusion des parties en pause) |
| Présentation | `errorMessages`, `App` (`*.test.tsx`) | jsdom | humanisation des erreurs, parcours V10 et reprise directe d'une partie en pause depuis la bannière |

La suite compte 16 fichiers et 165 tests. Aucun test de composant dédié n'est maintenu (`GameCard`, `ScoreTable`, `RoundInput`, `RulesModal`, `RankingPodium`, `ResumeMatchBanner`, `MatchPage`, `ResultPage`) : le parcours de reprise depuis la bannière est couvert au niveau `App`, mais la vérification des 4 jeux et des autres parcours de pause, reprise et abandon reste manuelle, et les règles sont couvertes par les tests du domaine, du stockage et des hooks.

`setupTests.ts` est branché dans la configuration de Vitest. L'environnement `jsdom` est appliqué globalement ; les tests du domaine et de l'infrastructure n'en ont pas besoin fonctionnellement.

## 9. Limites connues

| Limite | Conséquence | Décision |
|---|---|---|
| `localStorage` synchrone, ~5 Mo, mono-onglet | dernier écrivain gagnant, données perdues avec le navigateur | acceptable pour un MVP local |
| Préfixe `atout:v1:` sans migration | un passage en `v2` repart du repli | migration à écrire le jour venu |
| Lecture des parties/joueurs peu validée | un JSON valide mais malformé peut passer | garde de forme minimale, à renforcer |
| Échec d'écriture silencieux pour l'utilisateur | perte possible de la dernière sauvegarde | à signaler lorsque l'interface existera |
| Navigation sans URL (ADR09) | rechargement sur la fiche → bibliothèque ; recherche perdue au retour | acceptable pour la V15 |
| Tests de présentation limités | les pages et composants V11 à V15 ne sont pas tous couverts automatiquement | vérification manuelle des 4 jeux et des parcours de pause, reprise et abandon ; décision de version |
| Historique des parties reporté | seules les 3 parties reprenables les plus récentes sont accessibles depuis la bannière ; les autres restent en attente de la page d'historique | acceptable pour la V15, à traiter avec US19 |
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
