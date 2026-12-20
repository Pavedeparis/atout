# Fiche d'utilisation — modèle de données du compteur de score

*Guide pour comprendre le modèle et ajouter de nouveaux jeux — version du 19 décembre 2026 (modèle V2)*

## À quoi sert ce modèle

Ce modèle décrit, sous forme de données JSON, comment compter les points de n'importe quel jeu : cartes, dés, jeux d'ambiance, jeux à paris, jeux sans points. Ajouter un jeu ne demande pas d'écrire du code : il suffit d'écrire sa **fiche de jeu** dans le fichier `games.json`, en respectant les types définis dans `types.ts`.

Ce guide explique les principes du modèle, détaille chaque brique, puis donne une méthode pas à pas pour ajouter un jeu.

## Les trois principes à retenir

**1. Le compteur n'est pas un moteur de jeu.** La mécanique (lancer les dés, jouer les cartes, attaquer) se passe sur la table. La fiche décrit seulement ce qu'une feuille de score noterait : qui a fait combien, qui a gagné la manche, qui est éliminé.

**2. Rien de calculable n'est stocké.** Les scores, l'historique, les éliminés et le classement sont recalculés à partir des saisies et des événements. On n'écrit jamais un total dans les données.

**3. Une brique, une question.** Chaque partie de la fiche répond à une seule question (que demander ? comment calculer ? quand s'arrêter ?). Les jeux diffèrent par le contenu des briques, jamais par leur organisation.

## Organisation des fichiers

- `src/domain/entities/types.ts` définit la forme des données (`Game`, `Match`, `Round`, `Entry`, `Field`, `ScoreSource`, `Ranking`, `GameEvent`…).
- `src/infrastructure/data/games.json` contient le catalogue des fiches :

```json
{
  "games": [ ... ]
}
```

- Une partie (`Match`) est persistée séparément. Elle contient une copie figée de la fiche (`gameSnapshot`) prise au lancement, ce qui garantit qu'une modification ultérieure du catalogue ne change pas une partie en cours.

## Le déroulé d'une manche

1. **Demander avant** : les champs de phase `before` (paris, annonces).
2. **Jouer** : la manche se déroule sur la table, l'app n'intervient pas.
3. **Demander après** : les champs de phase `after` (points, plis, gagnant, rangs).
4. **Valider la manche** : `validateRound(match, round)` vérifie les saisies.
5. **Calculer** : les règles de `scoring` font bouger les compteurs (`tracks`).
6. **Tester la fin** : `isEndConditionReached(match)` indique si une condition de `end` est atteinte.
7. **Classer** : `computeMatchState(match)` calcule totals, historique, éliminés et classement.
8. **Clore** : la fin manuelle reste toujours possible (`finishMatch`), la fin automatique passe par `finishMatchIfOver`.

La partie n'a pas de contraintes `checks` dans le MVP : seules les validations structurelles des manches, des événements et de la fiche s'appliquent.

## Anatomie d'une fiche de jeu (`Game`)

| Champ | Question à laquelle il répond |
| --- | --- |
| `id` | Quel est l'identifiant technique du jeu ? |
| `name` | Quel nom afficher ? |
| `description` | Comment présenter le jeu en une phrase ? (optionnel) |
| `participants` | Combien de joueurs ? |
| `params` | Quelles valeurs peut-on régler ? |
| `roundPlan` | Comment les manches s'enchaînent-elles ? |
| `tracks` | Quels compteurs chaque joueur a-t-il ? |
| `fields` | Que demande-t-on à chaque manche ? |
| `scoring` | Comment les réponses deviennent-elles des points ? |
| `end` | Quand la partie s'arrête-t-elle automatiquement ? |
| `finalFields` | Que demande-t-on à la fin de la partie ? |
| `ranking` | Comment désigne-t-on le vainqueur ? |

Tous les champs sont obligatoires sauf `description`. Quand une liste ne sert pas, on met `[]` (ou `{ "kind": "none" }` pour `scoring`).

## Les briques en détail

### Identité et participants

`id` doit être non vide et unique dans le catalogue. `name` est le nom affiché.

```json
"participants": { "mode": "individual", "min": 2, "max": 8 }
```

Pour le MVP, `mode` vaut `individual` (chacun pour soi). `min` et `max` sont des entiers avec `min >= 1` et `min <= max`.

### params et `NumOrParam`

Un **paramètre** est une valeur réglable : score cible, nombre de vies, choix du paquet. Il a un type (`number`, `boolean` ou `choice`) et une valeur par défaut.

```json
{ "kind": "number", "id": "scoreCible", "label": "Score cible", "default": 11, "min": 11, "max": 21 }
{ "kind": "boolean", "id": "variante", "label": "Variante", "default": false }
{ "kind": "choice", "id": "paquet", "label": "Paquet", "default": "52",
  "options": [ { "value": "32", "label": "32 cartes" }, { "value": "52", "label": "52 cartes" } ] }
```

Partout où un nombre est attendu, on peut écrire un nombre fixe ou une référence de paramètre numérique : `{ "param": "scoreCible" }`. C'est le type `NumOrParam`. La valeur réellement utilisée est celle de `match.params`, résolue par `resolveNumOrParam`.

### roundPlan

```json
"roundPlan": { "mode": "rounds", "dealer": "rotate" }
```

`mode` vaut `rounds` dans le MVP : la partie est découpée en manches saisies une par une. Un jeu en une seule manche est un jeu `rounds` qui s'arrête après une manche.

`dealer` (optionnel) indique qui distribue : `none`, `rotate`, `winner` ou `loser`. `cardsPerRound` peut décrire le nombre de cartes par manche ; le mode `live` est décrit dans le document post-MVP.

### tracks (compteurs)

Un compteur cumulé par joueur : Points, Vies, Smiles…

```json
{ "id": "points", "label": "Points", "initial": 0, "min": 0, "max": 100 }
```

`initial`, `min` et `max` sont des `NumOrParam` (`min` et `max` optionnels). Un jeu peut n'avoir aucun compteur (`"tracks": []`).

### fields (champs de saisie)

Chaque champ a un `id`, un `label`, un `kind`, et éventuellement `phase` (`before` ou `after`, défaut `after`) et `optional` (défaut `false` = obligatoire).

| kind | Usage | Valeur saisie | Précisions |
| --- | --- | --- | --- |
| `number` | Points, plis, cartes restantes, bonus | Un nombre fini | `scope` (`player` ou `round`), `min` (défaut **0**), `max`, `default` optionnels |
| `boolean` | « A dit Dutch », Sette Bello… | `true` / `false` | `scope: "player"` |
| `exclusive` | Un seul joueur désigné (gagnant, Primiera…) | Un id de joueur ou `null` | `targetId` absent ; `null` accepté **seulement** si `optional: true` |
| `rank` | Classement de la manche (1 = premier) | Un rang entier par joueur | `labels` optionnel ; `allowTies` (défaut `false`) |
| `note` | Texte libre | Du texte | `scope` (`player` ou `round`) |

Règles importantes :

- **`optional`** est le seul indicateur de caractère facultatif. Absent, le champ est obligatoire : la manche doit contenir une entrée pour chaque joueur (`scope: "player"`) ou une entrée pour la manche (`scope: "round"`, `exclusive`).
- **`number` sans `min`** vaut `min: 0` : une valeur négative est refusée sauf si le champ déclare explicitement un `min` négatif (ou référence un paramètre négatif).
- **`exclusive` avec `optional: true`** accepte `null` pour « personne » ; sinon `null` est refusé.
- **`rank` et `allowTies`** suivent le classement de compétition :
  - `allowTies: false` : les rangs présents doivent être exactement `1..N` (pas d'égalité) ;
  - `allowTies: true` : si le rang `r` apparaît `c` fois, le rang suivant doit valoir `r + c` (ex. `[1, 1, 3]` ou `[1, 2, 2, 4]`).

Les champs `finalFields` utilisent les mêmes types `Field` et servent aux saisies de fin de partie.

### scoring et sources de score

`{ "kind": "none" }` signifie qu'on garde les saisies sans faire bouger de compteur. Sinon, `scoring` contient une liste de règles, chacune appliquant `add` (ajouter) ou `set` (remplacer) sur un compteur :

```json
{ "track": "points", "op": "add", "from": { "kind": "field", "field": "pointsManche" } }
```

Sources disponibles (`ScoreSource`) :

| kind | Champ attendu | Effet |
| --- | --- | --- |
| `field` | `number` ou `boolean` | Valeur du champ pour le joueur (`true` = 1, `false` = 0), multipliée par `multiplier` (défaut 1) |
| `rankTable` | `rank` | `points[0]` pour le rang 1, `points[1]` pour le rang 2… (`points` = tableau de `NumOrParam`) |
| `exclusiveBonus` | `exclusive` | `points` pour le joueur désigné ; 0 si personne (`null`) ou pour les autres |
| `maxField` | `number` | +1 au seul joueur ayant le maximum du champ ; 0 en cas d'égalité ou d'absence |
| `booleanBonus` | `boolean` | +1 au seul joueur à `true` ; 0 en cas d'égalité (plusieurs `true`) ou d'absence |

Il n'existe pas de source `custom` ni de formule dans le MVP : une règle qui ne tient pas dans ces sources doit être revue ou reportée.

### end (conditions de fin automatique)

La partie s'arrête automatiquement dès qu'une des conditions est vraie :

- `roundCount` : après `n` manches (`n` = nombre fixe, `{ "param": "..." }` ou `{ "perPlayer": k }` => `k × nombre de joueurs`) ;
- `trackThreshold` : quand un compteur franchit un seuil (`atLeast` ou `atMost`) pour au moins un joueur (`scope: "any"`) ou pour tous (`scope: "all"`) ; `value` est un `NumOrParam` ;
- `lastStanding` : quand il ne reste plus qu'un joueur non éliminé (ou zéro).

Une liste `end` vide signifie que la partie ne s'arrête que manuellement. La fin manuelle reste de toute façon toujours possible, même avec des conditions déclarées.

### finalFields et ranking

`finalFields` contient les questions posées une seule fois, à la fin (ex. score final, cartes restantes). Leurs réponses sont stockées dans `match.finalEntries` (mêmes `Entry` que pour les manches, mais avec les `finalFields`).

| ranking.kind | Le vainqueur est… |
| --- | --- |
| `track` | Le plus haut (`desc`) ou le plus bas (`asc`) sur un compteur ; `tieBreak` optionnel |
| `countExclusive` | Celui qui a été désigné le plus souvent par un champ `exclusive` ; `tieBreak` optionnel |
| `countRank` | Celui qui a obtenu le plus souvent un rang donné (`field` de type `rank`, `rank` entier ≥ 1) ; `tieBreak` optionnel |
| `lastStanding` | Le dernier joueur non éliminé ; `fallback` optionnel appliqué **seulement entre joueurs vivants** |
| `finalField` | Le meilleur sur un champ de `finalFields` (`number`, `boolean` ou `rank`), avec `order` `desc`/`asc` |
| `manual` | Désigné par les joueurs (pas de classement calculé) |

Pour `lastStanding`, les joueurs vivants passent avant les éliminés, et les éliminés sont classés dans l'ordre inverse de leur élimination (le dernier éliminé est le mieux classé parmi eux).

## La partie (`Match`)

```ts
{
  id, schemaVersion: 1, gameId,
  gameSnapshot,        // copie figée de la Game au lancement
  params, players, rounds, events, finalEntries,
  status, startedAt, updatedAt?, endReason?
}
```

- **Statut** : `playing`, `paused`, `finished`, `abandoned`. `finished` et `abandoned` sont terminaux.
- **`gameSnapshot`** est créé par `createMatch` avec `structuredClone` : toutes les règles de manche, de score et de fin lisent cette copie, pas le catalogue.
- **`schemaVersion`** vaut `1` pour ce modèle.
- **`endReason`** vaut `manual` (fin manuelle via `finishMatch`) ou `auto` (fin automatique via `finishMatchIfOver`).
- **`rounds`** : les manches sont numérotées de façon unique et continue `1..N`. `addRound` assigne `n = rounds.length + 1` ; `updateRound` remplace uniquement une manche existante (même `n`).
- **`events`** : événements saisis à la main pendant la partie, ajoutés par `addEvent` après validation :
  - `eliminated` : un joueur est éliminé ;
  - `returned` : un joueur revient en jeu ;
  - `note` : texte libre non vide.
  
  Chaque événement a un `id` unique non vide, une date `at` non vide, et éventuellement un `round` correspondant à une manche existante. Un événement ne peut être ajouté qu'à une partie `playing` ou `paused`. `addEvent` ne clôture jamais la partie automatiquement ; `finishMatchIfOver` s'en charge.
- **Éliminés calculés** : `state.eliminated` suit l'ordre des événements ; `returned` retire le joueur ; une ré-élimination déplace le joueur en fin de liste.
- **État calculé** : `computeMatchState(match)` retourne `totals`, `history`, `eliminated`, `ranking`. Il ne dépend pas du statut de la partie.

### Transitions et dates

Toutes les fonctions de transition (`pauseMatch`, `resumeMatch`, `finishMatch`, `finishMatchIfOver`, `abandonMatch`, `updateRound`, `addRound`, `addEvent`) refusent une date `updatedAt` vide et ne mutent jamais la partie reçue. `finishMatchIfOver` est un no-op si la condition de fin n'est pas atteinte ou si la partie est déjà terminale.

## Validation

- **`validateGame(game)`** vérifie la fiche avant utilisation : identifiants non vides et uniques, références existantes (params, tracks, fields, finalFields, scoring, end, ranking), compatibilité des sources de score avec les types de champs, bornes et valeurs par défaut. `createMatch` l'appelle et refuse de créer la partie si la fiche est invalide.
- **`validateRound(match, round)`** vérifie une manche : numéro entier positif, champs connus, pas de doublon, valeurs typées et bornées, complétude selon `optional`, règles `min` par défaut 0 et classement `rank`.
- **`addRound` / `updateRound`** soulèvent une erreur si la manche est invalide, si la partie n'est pas `playing`/`paused`, ou si la date est vide.

## Ajouter un jeu pas à pas

1. **Qui joue ?** → `participants` (`mode`, `min`, `max`).
2. **Qu'est-ce qui est réglable ?** → `params` (`number`, `boolean`, `choice`).
3. **Comment la partie avance-t-elle ?** → `roundPlan` (`mode: "rounds"`, `dealer`, `cardsPerRound`).
4. **Que cumule-t-on ?** → `tracks`.
5. **Que note-t-on à chaque manche ?** → `fields` (types `number`, `boolean`, `exclusive`, `rank`, `note`).
6. **Comment ces notes deviennent-elles des points ?** → `scoring` avec les sources `field`, `rankTable`, `exclusiveBonus`, `maxField`, `booleanBonus`.
7. **Quand la partie s'arrête-t-elle ?** → `end` et éventuellement `finalFields`.
8. **Qui gagne ?** → `ranking`.
9. **Vérifier** : chaque référence existe, chaque source est compatible avec le type de champ, chaque champ obligatoire aura sa saisie.

## Exemple complet simple

Jeu fictif « Course aux points » : chaque joueur marque des points par manche ; le premier à 50 points gagne ; un bonus de +2 va au joueur désigné comme « meilleur joueur de la manche » ; on note aussi les manches gagnées pour départager les ex æquo.

```json
{
  "id": "course-aux-points",
  "name": "Course aux points",
  "description": "Marquez des points à chaque manche ; le premier à 50 gagne.",
  "participants": { "mode": "individual", "min": 2, "max": 6 },
  "params": [
    { "kind": "number", "id": "cible", "label": "Score cible", "default": 50, "min": 1, "max": 200 }
  ],
  "roundPlan": { "mode": "rounds", "dealer": "rotate" },
  "tracks": [
    { "id": "points", "label": "Points", "initial": 0, "min": 0 }
  ],
  "fields": [
    { "id": "pointsManche", "label": "Points de la manche", "kind": "number", "scope": "player", "phase": "after", "min": 0, "max": 50 },
    { "id": "meilleur", "label": "Meilleur joueur de la manche", "kind": "exclusive", "phase": "after", "optional": true }
  ],
  "scoring": {
    "kind": "rules",
    "rules": [
      { "track": "points", "op": "add", "from": { "kind": "field", "field": "pointsManche" } },
      { "track": "points", "op": "add", "from": { "kind": "exclusiveBonus", "field": "meilleur", "points": 2 } }
    ]
  },
  "end": [
    { "kind": "trackThreshold", "track": "points", "when": "atLeast", "value": { "param": "cible" }, "scope": "any" }
  ],
  "finalFields": [],
  "ranking": {
    "kind": "track",
    "track": "points",
    "order": "desc",
    "tieBreak": { "kind": "countExclusive", "field": "meilleur" }
  }
}
```

Ce que montre cet exemple :

- `pointsManche` est un champ `number` par joueur ; sans `min`, il serait déjà borné à 0.
- `meilleur` est un champ `exclusive` facultatif : la manche est valide même s'il vaut `null` ou s'il est omis.
- `exclusiveBonus` ajoute 2 points au seul joueur désigné.
- `trackThreshold` arrête la partie dès qu'un joueur atteint le score cible résolu depuis `match.params`.
- `tieBreak` avec `countExclusive` départage les ex æquo par le nombre de fois où ils ont été « meilleur ».

## Éléments hors MVP

Les éléments différés (variantes de fiche, mode `live`, champs `cards`/`string[]`, formules, `checks`, source `custom`, équipes, catalogues) sont archivés et documentés dans [la spécification post-MVP](../00-exigences/post-mvp.md). En particulier, `checks`/`Check`/`checkFailures`, `string[]` dans `FieldValue` et `ScoreSource.custom` ont été retirés du runtime et des données du MVP.
