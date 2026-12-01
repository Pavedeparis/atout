# Audit code et ADR implicites

**Session ID:** ses_dcd0b0e7dffe42MdhXUzgC89K9
**Created:** 01/12/2026 19:54:03
**Updated:** 01/12/2026 21:20:50

---

## User

Lis l'ensemble de mon code actuel dans le projet sans modifier aucun fichier. Fais-moi :

Un état des lieux des problèmes potentiels, bugs, incohérences de types ou erreurs entre modules (domain/, infrastructure/, presentation/, tests).

Les pistes d'amélioration, zones de confusion, ambiguïtés ou parties floues dans la logique ou la structure.

La liste des décisions d'architecture (ADR) implicites ou explicites déjà prises dans le code (par exemple sur l'organisation en couches, le stockage local, la gestion des règles/scores ou la structure des données), avec leur contexte, la décision et les conséquences.
Attends mon accord avant de toucher au moindre fichier. 

---

## Assistant

I'll start by exploring the project structure to understand what we're working with.



---

## Assistant

Let me read all the source files and documentation.



---

## Assistant

J’ai lu l’intégralité de `src/`, `docs/`, des configs et des tests. **Aucun fichier n’a été modifié.**

## Vérifications rapides

- `npx tsc -p tsconfig.app.json --noEmit` → **1 erreur bloquante** : `src/domain/rules/gameRules.test.ts:12` utilise `source: 'builtin'`, champ absent de `Game`.
- `npx vitest run` → **4 fichiers, 32 tests passent** (Vitest ne fait pas de typecheck).
- `npx oxlint` → échoue sur cette machine à cause du binaire natif bloqué par une politique Application Control, pas à cause du code.
- Les 3 fichiers de `presentation/` font **2 octets** et contiennent seulement `""` : ce sont des placeholders, pas des composants.
- `App.tsx` est encore le template Vite par défaut.
- Le dépôt git s’arrête à **V6** ; les étapes V7+ de `docs/versions.md` ne sont pas implémentées.

**Synthèse en 5 points :**

1. Le build/typecheck est cassé par un test.
2. Le moteur de fin de partie ne correspond pas au catalogue : Papayoo, Président et Bataille corse ne peuvent jamais se terminer avec les données actuelles ; Scopa gère mal l’égalité.
3. La présentation et la persistance ne sont pas branchées : `App.tsx` est un template, `MatchRepository`/`PlayerRepository` n’ont aucune implémentation.
4. Le modèle de types est trop permissif (`JsonValue`, `winner: string`, `string | Date`) et masque des incohérences.
5. La documentation (`contenu.md`, `ADR03`, `versions.md`) décrit une architecture plus avancée que le code réel.

---

# 1. État des lieux : bugs, incohérences et erreurs entre modules

## 1.1 Bloquants build / outillage

- **`src/domain/rules/gameRules.test.ts:12`** : `source: 'builtin'` n’existe pas dans `Game`. `tsc` échoue, donc `npm run typecheck` et `npm run build` échouent aussi. C’est probablement un champ prévu pour distinguer jeux intégrés et jeux personnalisés (US06), mais il n’a jamais été ajouté au modèle.
- **Les tests sont inclus dans `tsconfig.app.json`** (`"include": ["src"]`). Un fichier de test uniquement typé peut donc casser le build de production. Il manque un `tsconfig.test.json` ou une exclusion explicite des `*.test.ts` du build.
- **`vitest.config.ts:9`** pointe vers `./src/setupTests.js` alors que le fichier est `src/setupTests.ts`. Vite résout souvent `.js` vers `.ts`, mais c’est fragile et incohérent. Les tests actuels n’utilisent pas les matchers `jest-dom`, donc le problème peut passer inaperçu.
- **`vitest.config.ts` n’est pas inclus dans `tsconfig.node.json`** (seul `vite.config.ts` l’est) : ce fichier n’est pas typechecké.
- **Alias `@/`** : déclaré dans `tsconfig.app.json:21-23`, mais **absent de `vite.config.ts`**. Tout import `@/...` compilerait pour TypeScript mais échouerait au runtime Vite.
- **`oxlint`** n’est pas configuré en mode type-aware (`typeAware: true` absent), donc il ne détectera pas les incohérences de types. Sur cette machine, il ne s’exécute même pas à cause du binaire natif bloqué.

## 1.2 Moteur de score et règles de fin de partie

C’est la zone la plus problématique.

- **Papayoo ne se termine jamais.** `games.json:28-32` définit `rules.round_count_by_players` (`3_to_4`, `5_to_6`, `7_to_8`). Mais :
  - `getExpectedRoundsCount` (`gameRules.ts:91-105`) ne lit que `fixed_rounds` et `rounds_per_player` ;
  - `isGameOver` (`scoringRules.ts:210-219`) ne lit que `rules.max_rounds`.
  - Aucune de ces clés n’existe dans Papayoo. Le nombre de manches réel du catalogue est donc une **donnée morte**.
- **Président ne se termine jamais** : `scoring_kind: 'hierarchy'`, `target_score: null`, pas de `max_rounds`. Le moteur n’a aucune condition d’arrêt pour ce jeu. De plus, `rules.ranks` (`games.json:53-59`) n’est jamais lu.
- **Bataille corse ne se termine jamais** : `scoring_kind: 'winner'`, `target_score: null`, pas de `max_rounds`. Le modèle ne représente ni les vies ni le nombre de cartes ; `initial_lives` est inutilisé.
- **Scopa et les égalités** : `isGameOver` (`scoringRules.ts:198-208`) termine dès qu’un score atteint `target_score` (11), même si plusieurs joueurs sont à égalité. Cela contredit `games.json:72` : « en cas d’égalité au-delà de 11, la partie continue jusqu’à départage ». La doc `contenu.md` parle aussi d’un « leader unique » ; ce n’est pas implémenté.
- **Scopa et les critères `most`** : `scoringRules.ts:99-107` attribue les points à **tous** les joueurs à égalité sur le maximum. À la Scopa, une égalité de majorité ne donne généralement aucun point. Le test `scoringRules.test.ts:110-118` verrouille ce comportement (p1 et p2 à 5 → 4 points chacun), donc il faudra le modifier si on corrige la règle.
- **`isGameOver` avec `winner: 'lowest'` et `target_score`** : la condition `score <= target` (`scoringRules.ts:207`) peut renvoyer `true` **avant toute manche** avec des totaux à 0 et une cible positive. Le sens de `target_score` pour un jeu où le plus bas gagne n’est pas défini.
- **`scoring_kind` nul** : `computeRoundScores` traite `null` comme `'points'` (`scoringRules.ts:39`), alors que `validateRoundInput` rejette tout mode inconnu (`roundRules.ts:234-238`). Un jeu avec `scoring_kind: null` ne peut donc jamais enregistrer de manche via la validation, mais serait calculé comme un jeu de points si on l’appelait directement.
- **Vocabulaire de fin de partie incohérent** : `fixed_rounds`, `rounds_per_player`, `max_rounds`, `round_count_by_players`. Quatre clés pour deux concepts, lues par deux fonctions différentes, et une seule réellement utilisée dans le catalogue.
- **`isGameOver` ne regarde pas `match.status`** : la doc parle d’une partie déjà close, mais la fonction ne reçoit que `game`, `totals` et `roundsCount`. Un appelant peut donc la considérer comme terminée plusieurs fois.
- **`isGameOver` ne gère pas le cas « une seule manche décisive »** pour le mode `winner`, alors que `contenu.md:149` le mentionne.
- **`computeRanking` n’a pas de départage secondaire** malgré `contenu.md:163`. L’ordre des ex æquo dépend de l’ordre d’insertion dans `totals`.
- **`resolveRankLabel` est générique** (`1er`, `2e`, etc.) alors que la doc prévoit des libellés nommés pour la hiérarchie (Président). `rules.ranks` n’est pas utilisé.

## 1.3 Types et modèle de données

- **`Round.input` est trop large** : `RoundInput | JsonObject | JsonValue | null` (`types.ts:40`). Comme `RoundInput` et `JsonObject` sont des sous-types de `JsonValue`, l’union revient quasiment à `JsonValue`. On perd la discrimination entre `points`, `hierarchy`, `criteria` et `winner` au niveau du compilateur.
- **Même problème pour `Game.rules`** (`types.ts:56`) et **`Match.scoring`** (`types.ts:73`) : `JsonObject | JsonValue | null` est redondant et non typé.
- **`Game.winner: string | null`** (`types.ts:58`) au lieu de `'highest' | 'lowest' | null`. Une faute de frappe (`'low'`) est silencieusement traitée comme `'highest'` dans `computeRanking`/`isGameOver`. Le nom `winner` est ambigu : ce n’est pas l’identifiant du vainqueur, c’est le **sens de victoire**.
- **`started_at` / `updated_at: string | Date | null`** (`types.ts:75-76`) : mélange de types sérialisables et non sérialisables. Aucun code ne les utilise encore, mais un `Date` stocké en JSON deviendra une chaîne sans normalisation.
- **`Standing`** (`types.ts:81-86`) expose `tied?: boolean`, alors que la doc attend `is_winner`. Il n’y a aucun marqueur explicite de victoire ; il faut déduire `rank === 1`.
- **`Result`** (`types.ts:88-91`) n’est utilisé nulle part. Aucun résultat final n’est persisté.
- **`initial_lives`** (`types.ts:60`) n’est utilisé nulle part.
- **`Match.scoring`** n’est utilisé nulle part : le champ existe mais le moteur recalcule tout depuis `rounds`.
- **Champs dénormalisés non exploités** : `Round.match_id`, `Participant.match_id`, `Criterion.game_id`. Ils sont présents dans les données mais jamais utilisés par les règles.
- **`RoundInput | unknown`** (`roundRules.ts:194`) revient à `unknown` : la signature ne documente plus le contrat d’entrée.
- **`Criterion.attribution: CriterionAttribution | null`** : `null` est interprété comme `'each'` dans `scoringRules.ts:119`, mais `normalizeCriteria` transforme aussi une attribution invalide en `null` (`JsonGameRepository.ts:43-46`). Une donnée erronée devient donc silencieusement un critère `each`.

## 1.4 Infrastructure et persistance

- **Un seul repository est implémenté** : `JsonGameRepository`. `MatchRepository` et `PlayerRepository` ne sont que des interfaces. Il n’y a ni `LocalStorageMatchRepository`, ni `LocalStoragePlayerRepository`, ni `storageClient`, ni `container.ts`.
- **`GameRepository` est en lecture seule** (`findAll`, `findById`), alors que `docs/API.md` et US06 promettent l’ajout, la modification et la suppression de jeux personnalisés.
- **Normalisation silencieuse** (`JsonGameRepository.ts:60-91`) :
  - `players_min`/`players_max` absents ou invalides → `1` ;
  - pas de vérification `players_min <= players_max` ;
  - `target_score` accepte `NaN`/`Infinity` (seul `typeof number` est vérifié) ;
  - `winner` accepte n’importe quelle chaîne ;
  - `rules` est casté sans validation ;
  - les jeux invalides sont ignorés sans log.
- **`normalizeCriteria`** (`JsonGameRepository.ts:22-58`) ignore silencieusement les critères invalides, ne vérifie pas l’unicité des `id`, et accepte des `points` négatifs ou fractionnaires.
- **Copies superficielles** : `findAll`/`findById` clonent `criteria` mais pas `rules` (`JsonGameRepository.ts:103-120`). `filterGames` clone aussi les jeux en surface (`gameRules.ts:35`). Une mutation de `game.rules` par l’UI modifierait le catalogue en mémoire.
- **`findInProgress(): Match | null`** ne définit pas ce qui se passe s’il existe plusieurs parties en cours. La doc parle d’un choix déterministe, mais rien n’est spécifié.
- **`save(match): void`** ne remonte aucune erreur (quota, JSON corrompu, etc.). L’UI ne peut pas réagir.
- **Aucune persistance réelle** malgré `docs/versions.md` V8 : le stockage local est une décision documentée, pas une implémentation.

## 1.5 Présentation et intégration

- **`App.tsx` est encore le template Vite** : compteur, logos React/Vite, liens externes. Aucun écran de jeu, aucun repository, aucune règle métier.
- **`src/presentation/pages/GamePage.tsx`, `hooks/useGames.jsx`, `components/Button.jsx`** contiennent seulement `""` (2 octets). Ce ne sont pas des composants ; ils n’exportent rien.
- **`useGames.jsx`/`Button.jsx` sont en `.jsx`** alors que `tsconfig.app.json` n’active pas `allowJs` : ils ne sont pas typecheckés.
- **Aucun `container.ts`**, aucun câblage des dépendances, aucune navigation `library/detail/setup/match/result` contrairement à `docs/contenu.md`.
- **`index.html:2`** est en `lang="en"` alors que l’application est en français.
- **`index.html:5`** référence `/favicon.svg`, et `App.tsx` référence `/icons.svg#...`, mais il n’y a pas de dossier `public/` avec ces fichiers. Risque de 404.
- **`README.md`** est le README Vite par défaut : aucune instruction projet, aucune architecture, aucune commande de test.

## 1.6 Tests

- Les tests **passent mais ne typecheckent pas**. C’est pour cela que l’erreur `source` n’est pas visible dans `vitest`.
- **`scoringRules.test.ts:50`** annonce des « tests alignés sur l’implémentation exacte » : les tests décrivent le code actuel, pas la spécification. Le test des égalités `most` en est l’exemple typique.
- **`console.log` dans les tests** (`gameRules.test.ts:28`, `scoringRules.test.ts:69`, etc.) : bruit inutile.
- **Couverture manquante** :
  - normalisation de `JsonGameRepository` (données invalides, doublons, critères) ;
  - fin de partie Papayoo/Président/Bataille ;
  - égalité Scopa sur `most` ;
  - `winner: 'lowest'` + `target_score` ;
  - joueur retiré en cours de partie ;
  - `scoring_kind: null` ;
  - persistance locale ;
  - composants et parcours UI.
- **`JsonGameRepository.test.ts`** ne vérifie que « 4 jeux » et « null pour un id inexistant ». Il ne teste pas les copies, les critères ni les données malformées.
- **Aucun test de composant** malgré `@testing-library/react`, `@testing-library/user-event` et `jsdom` installés.
- **`setupTests.ts`** ne charge que `jest-dom` ; `docs/contenu.md` dit qu’il nettoie aussi `localStorage`, ce qui n’est pas fait.

## 1.7 Documentation

- **`docs/contenu.md` décrit une API différente du code** :
  - `resolveRankLabel(rank, totalPlayers, game)` (ligne 121) vs `resolveRankLabel(rank)` ;
  - `computeTotals(match, game)` (ligne 141) vs `computeTotals(game, match, playerIds?)` ;
  - `isGameOver(match, game)` (ligne 149) vs `isGameOver(game, totals, roundsCount)` ;
  - `computeRanking(match, game)` (ligne 157) vs `computeRanking(game, totals)` ;
  - `is_winner` (ligne 161) vs `tied`.
- **Fichiers fantômes** : `scoring.ts`, `roundInput.ts`, `matchRules.ts` sont décrits, mais les fichiers réels sont `scoringRules.ts`, `roundRules.ts`, et `matchRules.ts` n’existe pas.
- **`docs/adr/ADR03.md`** liste de nombreux fichiers inexistants (`storageClient`, `LocalStorageMatchRepository`, `useGames.ts`, `container.ts`, `App.test.tsx`, etc.). C’est une cible, pas l’état actuel.
- **`docs/adr/ADR.txt`** ne contient qu’une ligne : `# Structure du projet`.
- **Nommage ADR incohérent** : `ADR.txt`, `ADR02.txt`, `ADR03.md`.
- **`docs/versions.md`** décrit V7 à V14, mais le code s’arrête à V6.
- **`docs/API.md`** est un brouillon incomplet (ligne 10 finit par `--`).
- **`docs/users_stories.md`** commence au milieu d’une phrase et est **untracked** (`?? docs/users_stories.md`).

---

# 2. Pistes d’amélioration, zones de confusion et ambiguïtés

## 2.1 Plan de remédiation priorisé

### P0 — Rendre le build vert et arrêter les incohérences bloquantes

1. **Corriger `source`** :
   - soit supprimer `source` du test ;
   - soit ajouter `source: 'builtin' | 'custom'` à `Game` et le normaliser dans `JsonGameRepository`.
   La deuxième option est probablement la bonne si US06 (jeux personnalisés) reste au programme.
2. **Séparer le typecheck des tests du build** :
   - ajouter `tsconfig.test.json` ;
   - ou exclure `**/*.test.ts` de `tsconfig.app.json` et créer un script `typecheck:test`.
3. **Aligner `vitest.config.ts`** : `setupFiles: ['./src/setupTests.ts']`.
4. **Ajouter l’alias `@` dans `vite.config.ts`** (et dans `vitest.config.ts` si les tests utilisent l’alias).
5. **Décider du sort de `scoring_kind: null`** : rejet au chargement du catalogue, ou fallback `points` partout. Pas de comportement différent entre validation et calcul.

### P1 — Réparer le moteur de règles et de fin de partie

1. **Créer un schéma typé `GameRules`** :
   ```ts
   interface GameRules {
     fixed_rounds?: number;
     rounds_per_player?: number;
     max_rounds?: number;
     round_count_by_players?: Record<string, number>;
     // ...
   }
   ```
   Et un seul résolveur `getRoundLimit(game, playerCount)` utilisé à la fois par `getExpectedRoundsCount` et `isGameOver`.
2. **Implémenter les vraies conditions d’arrêt** :
   - Papayoo : utiliser `round_count_by_players` selon le nombre de joueurs ;
   - Scopa : ne pas terminer sur égalité à 11 ; attendre un leader unique ou une prolongation ;
   - Président : décider si la partie se joue en N manches ou si le classement est par manche ;
   - Bataille corse : modéliser les vies/cartes ou décider que la partie se termine manuellement.
3. **Rendre la politique d’égalité `most` configurable** :
   - `most: 'shared'` (points à tous les ex æquo) ;
   - `most: 'none_on_tie'` (aucun point si égalité) ;
   - ou une propriété `tie_policy` sur `Criterion`.
4. **Corriger `isGameOver` pour `winner: 'lowest'`** : clarifier si `target_score` est un seuil à atteindre ou à éviter, et ajouter une garde `roundsCount > 0` si nécessaire.
5. **Unifier les clés de manches** : `fixed_rounds`, `rounds_per_player`, `max_rounds`, `round_count_by_players` ne doivent pas coexister sans schéma.
6. **Décider du sort des joueurs retirés** : `computeTotals` ne doit pas perdre les scores historiques d’un joueur retiré si US18 dit « conserver les manches passées ». Ajouter un statut `active` sur `Participant` ou calculer les totaux sur tous les joueurs présents dans les manches.

### P2 — Durcir les types et le modèle

1. **Remplacer `winner: string` par `winning_direction: 'highest' | 'lowest'`** (ou garder `winner` mais typer l’union et documenter).
2. **Créer un vrai type discriminé pour les manches** :
   ```ts
   type Round =
     | { kind: 'points'; input: PointsRoundInput; ... }
     | { kind: 'hierarchy'; input: HierarchyRoundInput; ... }
     | { kind: 'criteria'; input: CriteriaRoundInput; ... }
     | { kind: 'winner'; input: WinnerRoundInput; ... };
   ```
   Cela supprimerait une grande partie des casts et des validations runtime.
3. **Typer `GameRules`** et valider le JSON au chargement, avec des erreurs explicites plutôt que des suppressions silencieuses.
4. **Remplacer `string | Date` par `string` ISO** dans les entités persistées, ou normaliser à la frontière.
5. **Décider du rôle de `Match.scoring`, `Result` et `initial_lives`** : les utiliser ou les supprimer.
6. **Rendre `Standing.tied` non optionnel** et ajouter `is_winner` si l’UI en a besoin.
7. **Snapshotter la configuration du jeu dans le `Match`** (ou versionner le catalogue) pour que les scores historiques ne changent pas si un jeu est modifié plus tard.

### P3 — Infrastructure et présentation

1. Implémenter `storageClient` avec préfixe `atout:v1:`, `try/catch` et fallback.
2. Implémenter `LocalStorageMatchRepository` et `LocalStoragePlayerRepository`.
3. Créer `container.ts` comme composition root.
4. Brancher `App.tsx` sur les pages réelles (`LibraryPage`, `GameDetailPage`, `MatchSetupPage`, `MatchPage`, `ResultPage`).
5. Ajouter les hooks `useGames`, `usePlayers`, `useMatch`.
6. Ajouter des tests d’intégration et de composants.
7. Mettre à jour `README.md`, `docs/contenu.md`, `docs/adr/ADR03.md`, `docs/versions.md`.

## 2.2 Zones de confusion / ambiguïtés à trancher

- **`winner`** : est-ce le sens de victoire (`highest`/`lowest`) ou l’identifiant du vainqueur ? Le nom actuel induit en erreur.
- **`target_score` avec `lowest`** : fin quand le score est `<=` la cible, ou quand il la dépasse (le joueur perd) ?
- **`most` en cas d’égalité** : points partagés, aucun point, ou départage ?
- **`each` vs `per_unit`** : un nombre saisi dans un critère `each` vaut-il 1 point ou N points ? Aujourd’hui, `each` avec `3` donne seulement `points`, alors que `per_unit` avec `3` donne `3 × points`.
- **`Criterion.attribution: null`** : est-ce une erreur de données ou un synonyme de `'each'` ?
- **`round_count_by_players`** : est-ce la source de vérité pour Papayoo ? Comment mapper `3_to_4`, `5_to_6`, `7_to_8` ?
- **`fixed_rounds` vs `max_rounds`** : quelle clé est la référence ?
- **`scoring_kind: null`** : jeu invalide ou jeu de points par défaut ?
- **Joueur retiré en cours de partie** : doit-il rester dans le classement final ? Dans l’historique ? Dans les totaux ?
- **`computeTotals(game, match, playerIds?)`** : le paramètre `playerIds` sert-il à restreindre les joueurs actifs ou à inclure des joueurs historiques ?
- **`computeRanking(game, totals)`** : que faire si `totals` contient des joueurs qui ne sont pas dans `match.participants` ?
- **`Match.scoring`** : est-ce un cache de scores, un snapshot de configuration, ou un champ mort ?
- **`Result`** : doit-on persister le classement final ou le recalculer à chaque affichage ?
- **`findInProgress`** : que faire s’il y a plusieurs parties en cours ?
- **`paused` / `abandoned`** : transitions à implémenter ou statuts purement décoratifs ?
- **`hierarchy`** : les égalités de rang sont-elles autorisées ? Les libellés nommés (`rules.ranks`) doivent-ils être utilisés ?
- **`initial_lives`** : pour quel jeu ? Bataille corse, un jeu de vies, autre chose ?
- **`criteria`** : faut-il valider le type de valeur selon l’attribution (`boolean` pour `each`, `number` pour `per_unit`/`most`) ?
- **Scopa** : comment gérer la prolongation au-delà de 11 en cas d’égalité ?
- **Président** : la partie se joue-t-elle en un nombre fixe de manches ? Le classement est-il cumulatif ou par manche ?
- **Bataille corse** : la fin réelle est-elle « un joueur a toutes les cartes » ? Si oui, il manque un modèle de paquet/vies.

---

# 3. ADR existants et implicites

## ADR-001 — Architecture en couches et ports/adapters

- **Statut** : explicite (`docs/adr/ADR02.txt`, `docs/contenu.md`).
- **Contexte** : application React/TypeScript avec un catalogue de jeux, des règles métier et une persistance locale.
- **Décision** : `domain/` contient les entités, ports et règles pures ; `infrastructure/` implémente les ports ; `presentation/` contient hooks, composants et pages ; `App.tsx`/`container.ts` câblent le tout.
- **Conséquences** : bonne testabilité et remplacement possible du stockage. Mais aujourd’hui, seul `GameRepository` est implémenté, il n’y a pas de `container.ts`, et la règle de dépendance n’est pas vérifiée automatiquement (pas de lint architectural).

## ADR-002 — Tests colocalisés avec le code testé

- **Statut** : explicite (`docs/adr/ADR03.md`).
- **Contexte** : garder les tests proches des modules pour faciliter la maintenance.
- **Décision** : fichiers `*.test.ts` dans les mêmes dossiers que le code ; Vitest + jsdom ; `setupTests.ts` global.
- **Conséquences** : tests faciles à trouver, mais inclus dans le build TypeScript, ce qui casse actuellement `tsc`. Il manque une séparation test/production et un nettoyage `localStorage` dans `setupTests.ts`.

## ADR-003 — Catalogue statique JSON normalisé à l’infrastructure

- **Statut** : implicite.
- **Contexte** : quatre jeux intégrés, pas de backend.
- **Décision** : `games.json` est importé au build ; `JsonGameRepository` normalise et expose `Game[]` ; le port est en lecture seule.
- **Conséquences** : simple, offline, rapide. Mais pas de jeux personnalisés, pas d’édition, rebuild nécessaire pour modifier le catalogue, et les données invalides sont ignorées silencieusement.

## ADR-004 — Domaine pur, sans React, localStorage, Date ni aléatoire

- **Statut** : implicite, renforcé par `docs/versions.md` V7.
- **Contexte** : testabilité et déterminisme des règles.
- **Décision** : les règles ne dépendent que de `Game`, `Match`, `Round` et de paramètres injectés ; les IDs et dates doivent être fournis par l’appelant.
- **Conséquences** : fonctions faciles à tester. Mais `types.ts` autorise encore `Date` dans `started_at`/`updated_at`, et `matchRules.ts` (qui devait porter cette décision) n’existe pas.

## ADR-005 — Moteur de score générique piloté par la configuration du jeu

- **Statut** : implicite.
- **Contexte** : quatre modes de comptage différents (`points`, `hierarchy`, `criteria`, `winner`).
- **Décision** : `computeRoundScores` fait un `switch` sur `game.scoring_kind` et lit `winner`, `target_score`, `criteria`, `rules`.
- **Conséquences** : ajout d’un mode sans code par jeu, mais les règles spécifiques ne sont pas modélisées. Papayoo, Scopa et Président ont des règles qui ne rentrent pas dans ce générique.

## ADR-006 — Validation runtime séparée du calcul, moteur tolérant

- **Statut** : implicite.
- **Contexte** : les données viennent de formulaires et peuvent être invalides.
- **Décision** : `validateRoundInput` retourne `{ valid, reason }` ; `computeRoundScores`/`computeTotals` ne jettent pas et remplacent les valeurs invalides par `0`.
- **Conséquences** : l’UI peut afficher des messages clairs. Mais tout appel direct au scoring sans validation masque les données corrompues ; les guards sont dupliqués entre `roundRules` et `scoringRules`.

## ADR-007 — Scores recalculés depuis l’historique des manches

- **Statut** : implicite.
- **Contexte** : besoin de corriger une manche (US11) sans dérive de total.
- **Décision** : `computeTotals` trie `match.rounds` et recalcule tout ; aucun score incrémental n’est stocké.
- **Conséquences** : corrections cohérentes et idempotentes. Coût `O(manches × joueurs)`, et si la configuration du jeu change, les scores historiques changent aussi.

## ADR-008 — Immutabilité et copies défensives

- **Statut** : implicite.
- **Contexte** : état React et tests de non-mutation.
- **Décision** : les fonctions retournent de nouvelles structures ; les tests utilisent `structuredClone`/`Object.freeze` ; les repositories renvoient des copies.
- **Conséquences** : sûr pour React. Mais les copies sont superficielles (`rules` partagé), et les types ne sont pas `Readonly`.

## ADR-009 — `winner` représente le sens de victoire, pas le vainqueur

- **Statut** : implicite.
- **Contexte** : Papayoo se joue au plus bas, Scopa au plus haut.
- **Décision** : `Game.winner` vaut `'lowest'` ou `'highest'` (en pratique), et `computeRanking`/`isGameOver` comparent à `'lowest'`.
- **Conséquences** : modèle simple, mais nom trompeur, type `string` trop large, et aucune validation des valeurs.

## ADR-010 — Fin de partie par `target_score` ou `max_rounds`

- **Statut** : implicite.
- **Contexte** : jeux à seuil (Scopa) et jeux à manches (Papayoo).
- **Décision** : `isGameOver` priorise `target_score`, sinon `rules.max_rounds` ; `getExpectedRoundsCount` lit `fixed_rounds`/`rounds_per_player`.
- **Conséquences** : deux vocabulaires de manches, Papayoo non couvert, égalités non gérées, et `roundsCount` doit être fourni par l’appelant.

## ADR-011 — `Round.input` large et validé à l’exécution

- **Statut** : implicite.
- **Contexte** : quatre formats de saisie et persistance JSON.
- **Décision** : union de types + `JsonValue` + validation runtime.
- **Conséquences** : souplesse, mais perte de discrimination compile-time, casts nombreux et erreurs repoussées à l’exécution.

## ADR-012 — Critères `each`, `per_unit`, `most`, avec `null` → `each`

- **Statut** : implicite.
- **Contexte** : Scopa et critères génériques.
- **Décision** : `each` donne les points si booléen vrai ou nombre > 0 ; `per_unit` multiplie par la quantité ; `most` donne les points au maximum > 0, égalités partagées ; `null` vaut `each`.
- **Conséquences** : couvre partiellement Scopa, mais la politique d’égalité est fausse pour ce jeu, la validation ne vérifie pas le type par attribution, et `null` masque les erreurs de données.

## ADR-013 — Hiérarchie stricte 1..N, score `N - rang`

- **Statut** : implicite.
- **Contexte** : Président.
- **Décision** : rangs uniques de 1 à N, pas d’égalité ; score décroissant `N - rang`.
- **Conséquences** : simple, mais impossible de représenter des égalités ou des rangs nommés. `rules.ranks` est mort et Président n’a pas de fin de partie.

## ADR-014 — Mode `winner` = 1 point par manche

- **Statut** : implicite.
- **Contexte** : Bataille corse.
- **Décision** : `winner_id` reçoit 1 point, les autres 0.
- **Conséquences** : très simple, mais ne modélise pas la fin réelle (dernier joueur avec toutes les cartes) ; `initial_lives` est inutilisé.

## ADR-015 — Persistance locale prévue, non implémentée

- **Statut** : explicite dans `docs/versions.md` V8, implicite dans les ports.
- **Contexte** : reprise de partie (US15), joueurs locaux (US07), offline.
- **Décision** : `localStorage` avec préfixe `atout:v1:`, `try/catch`, fallback ; repositories dédiés ; `container.ts` pour l’instanciation.
- **Conséquences** : architecture prête, mais rien n’est implémenté. `MatchRepository` et `PlayerRepository` sont des contrats morts.

## ADR-016 — Un seul match « en cours » à la reprise

- **Statut** : implicite.
- **Contexte** : `MatchRepository.findInProgress(): Match | null`.
- **Décision** : une seule partie active à la fois.
- **Conséquences** : simple, mais pas de multi-parties et comportement indéterminé si plusieurs matchs `in_progress` existent.

## ADR-017 — Résultats et classements calculés à la volée

- **Statut** : implicite.
- **Contexte** : `Result` existe mais n’est pas utilisé ; `Match.scoring` est vide.
- **Décision** : `computeRanking` retourne `Standing[]` à la demande ; aucun snapshot final n’est persisté.
- **Conséquences** : pas de duplication, mais historique recalculé et vulnérable aux changements de configuration du jeu.

## ADR-018 — Navigation par état local, pas de routeur

- **Statut** : implicite, décrit dans `docs/contenu.md`.
- **Contexte** : MVP sans URL complexes.
- **Décision** : `App.tsx` gère un état `library | detail | setup | match | result`.
- **Conséquences** : simple, mais pas de deep-link, pas de bouton retour navigateur ; migration vers `HashRouter` prévue.

## ADR-019 — Modèle de données dénormalisé

- **Statut** : implicite.
- **Contexte** : persistance JSON plate.
- **Décision** : `Round.match_id`, `Participant.match_id`, `Criterion.game_id` sont stockés sur les enfants.
- **Conséquences** : objets autoportants, mais redondance et risque d’incohérence ; ces champs ne sont pas utilisés par les règles.

## ADR-020 — Pas de schéma runtime pour `rules`/`scoring`

- **Statut** : implicite.
- **Contexte** : flexibilité des règles et des jeux personnalisés.
- **Décision** : `JsonValue` + guards ad hoc ; pas de validation de schéma.
- **Conséquences** : évolutif, mais clés inconnues ignorées, erreurs silencieuses, dette de typage importante.

---

# Conclusion

Le socle du domaine est prometteur : les règles sont pures, testées, et l’architecture en couches est clairement posée. Mais le projet est encore à l’état **V6** : le build TypeScript est cassé, le moteur de fin de partie ne correspond pas au catalogue, et toute la partie présentation/persistance est absente.

**Ordre recommandé si vous voulez avancer :**

1. **P0** : build vert + `source` + configs (`tsconfig.test`, Vitest, alias `@`).
2. **P1** : schéma `GameRules` + conditions d’arrêt Papayoo/Scopa + politique d’égalité `most`.
3. **P2** : durcissement des types (`winner`, `Round.input`, `Standing`).
4. **P3** : persistance locale + `container.ts` + branchement UI.

Je n’ai touché à aucun fichier. Dites-moi par quel lot vous voulez commencer ; pour toute modification, il faudra basculer en mode implémentation (ou changer d’agent), car je suis en Plan mode.

---

## User

n'ajoute aucun fichier, n'avance dans aucune version, propose juste de modifier le code existant pour permettre de partir sur une bonne base de code corrigée, compréhensible, et beyve permetttant une future amélioration prévue par délà le MVP même si le goal principal est de réaliser le MVP, si tu as des idées proposes els moi s et je valide (ça fera surement l'objet de ADR) ne touche pas à mon git sans mon autorisation, je veux juste une modification des fichiers qui sont nécessaires et c'est tout, fais le code au mieux, compréhensible, optimisé, respectant le snormes de distinction de responsabilité etc. 

---

## Assistant

Je suis en **Plan mode** : je ne peux pas modifier les fichiers maintenant. Voici donc le lot de consolidation que je propose, **sans ajouter aucun fichier**, **sans avancer de version**, **sans toucher à Git**, et en restant dans le périmètre V1–V6.

L’objectif est une base saine, courte et extensible : corriger le build, aligner le catalogue et le moteur de score, supprimer les ambiguïtés de types, et préparer les évolutions post-MVP sans les implémenter.

---

## 1. Décisions à valider (futurs ADR)

| # | Décision proposée | Recommandation | Impact |
|---|---|---|---|
| **D1** | Remplacer `Game.winner: string` par `winning_direction: 'highest' \| 'lowest'` | Oui | types, `games.json`, scoring, tests |
| **D2** | Remplacer les 4 clés de manches (`fixed_rounds`, `rounds_per_player`, `max_rounds`, `round_count_by_players`) par un seul `round_limit` typé | Oui | types, `gameRules`, `scoringRules`, `games.json`, tests |
| **D3** | Ajouter `Criterion.tie_policy?: 'none' \| 'shared'`, avec `'none'` par défaut pour `most` | Oui | types, scoring, `games.json`, tests |
| **D4** | Rendre `scoring_kind` et `Criterion.attribution` obligatoires ; supprimer les fallbacks `null` | Oui | types, repository, règles |
| **D5** | Limiter `Round.input` à `RoundInput \| null` ; supprimer `JsonValue` de ce champ | Oui | types, tests |
| **D6** | Supprimer les champs morts et FK redondantes : `Match.scoring`, `Result`, `initial_lives`, `Round.match_id`, `Participant.match_id`, `Criterion.game_id` ; rendre les champs de `Match` obligatoires | Oui, à confirmer | types, `games.json`, tests |
| **D7** | Ajouter `Game.source: 'builtin' \| 'custom'` | Oui | types, repository, test |
| **D8** | Faire échouer le chargement du catalogue si une donnée est invalide, et renvoyer des copies profondes | Oui | `JsonGameRepository`, tests |
| **D9** | `computeTotals` se base toujours sur `match.participants`, sans paramètre `playerIds` optionnel | Oui | scoring, tests |
| **D10** | Ajouter `Standing.is_winner` et un tri déterministe (`score`, puis `player_id`) | Oui | types, scoring, tests |
| **D11** | Utiliser uniquement des dates ISO `string` dans les entités | Oui | types |
| **D12** | Aligner l’alias `@` entre TypeScript, Vite et Vitest ; corriger `setupFiles` | Oui | `vite.config.ts`, `vitest.config.ts`, `tsconfig.node.json` |

**D6 est la seule décision destructive.** Si vous préférez garder `Result` ou `initial_lives` comme réservés pour l’historique/les vies, dites-le : je les garde mais je les documente comme « futurs ». Sinon, je les supprime pour éviter du code mort.

---

## 2. Aperçu du modèle cible

```ts
export type WinningDirection = 'highest' | 'lowest';
export type GameSource = 'builtin' | 'custom';
export type CriterionTiePolicy = 'none' | 'shared';

export type RoundLimit =
  | { type: 'fixed'; rounds: number }
  | { type: 'per_player'; rounds: number }
  | { type: 'by_player_count'; ranges: RoundRange[] };

export interface RoundRange {
  min: number;
  max: number;
  rounds: number;
}

export interface GameRules {
  round_limit?: RoundLimit;
  [key: string]: JsonValue | undefined; // contenu descriptif libre
}

export interface Game {
  id: string;
  source: GameSource;
  name: string;
  players_min: number;
  players_max: number;
  rules: GameRules | null;
  scoring_kind: ScoringKind;
  winning_direction: WinningDirection;
  target_score: number | null;
  criteria?: Criterion[];
}
```

```ts
export interface Round {
  position: number;
  input: RoundInput | null;
}

export interface Participant {
  player_id: string;
  seat: number;
}

export interface Match {
  id: string;
  game_id: string;
  status: MatchStatus;
  started_at: string;
  updated_at: string;
  participants: Participant[];
  rounds: Round[];
}
```

`Criterion` devient :

```ts
export interface Criterion {
  id: string;
  label: string;
  points: number;
  attribution: CriterionAttribution; // plus de null
  tie_policy?: CriterionTiePolicy;    // utilisé pour 'most'
}
```

---

## 3. Fichiers existants à modifier

### `src/domain/entities/types.ts`

- Ajouter `WinningDirection`, `GameSource`, `CriterionTiePolicy`, `RoundLimit`, `RoundRange`, `GameRules`.
- `Game` : `source`, `winning_direction`, `scoring_kind` obligatoires ; suppression de `winner` et `initial_lives`.
- `Round` : suppression de `match_id` ; `input: RoundInput | null`.
- `Participant` : suppression de `match_id` ; `seat: number`.
- `Match` : suppression de `scoring` ; `status`, dates, `participants`, `rounds` obligatoires.
- `Criterion` : suppression de `game_id` ; `attribution` obligatoire ; ajout de `tie_policy`.
- `Standing` : `tied: boolean`, `is_winner: boolean`.
- Suppression de `Result` si D6 est validé.
- `JsonValue`/`JsonObject` restent, mais uniquement pour le contenu descriptif de `GameRules`.

### `src/domain/rules/gameRules.ts`

- `filterGames` : retourne un nouveau tableau sans cloner chaque jeu inutilement (le repository renvoie déjà des copies profondes).
- `canStartMatch` : simplifié, car `players_min`/`players_max` sont désormais garantis entiers et cohérents par le repository.
- `getExpectedRoundsCount` : un seul `switch` sur `round_limit` :
  - `fixed` → `rounds` ;
  - `per_player` → `rounds * playerCount` ;
  - `by_player_count` → la plage correspondante.
- Cette fonction devient la **seule source de vérité** pour le nombre de manches, utilisée aussi par `isGameOver`.

### `src/domain/rules/roundRules.ts`

- `validateCriteriaInput` :
  - `each` → booléen obligatoire ;
  - `per_unit` et `most` → entier positif ou nul obligatoire ;
  - rejet des clés de critères inconnues.
- `validateWinnerInput` : rejet des clés supplémentaires.
- `validateRoundInput` : signature `input: unknown` ; `switch` exhaustif sur `scoring_kind` avec garde `never` ; plus de fallback `null`.
- Les messages restent en français, les identifiants en anglais.

### `src/domain/rules/scoringRules.ts`

- `computeRoundScores` : `switch` exhaustif sur `scoring_kind` ; suppression du fallback `points` pour `null`.
- `most` : application de `tie_policy` :
  - `'none'` → aucun point si plusieurs joueurs au maximum ;
  - `'shared'` → points à tous les ex æquo.
- `computeTotals(game, match)` : plus de paramètre `playerIds` ; totaux calculés sur `match.participants`.
- `isGameOver(game, totals, roundsCount)` :
  - d’abord la limite de manches via `getExpectedRoundsCount` ;
  - ensuite `target_score`, avec **leader unique** dans le sens de victoire ;
  - garde `roundsCount > 0` pour éviter une fin immédiate sur `lowest`.
- `computeRanking` : ajout de `is_winner`, tri déterministe par score puis `player_id`.
- `resolveRankLabel` reste inchangé.

### `src/infrastructure/data/JsonGameRepository.ts`

- Validation stricte et **fail-fast** du catalogue :
  - `players_min`/`players_max` entiers > 0 et `min <= max` ;
  - `scoring_kind` et `winning_direction` valides ;
  - `target_score` nul ou nombre fini positif ;
  - `round_limit` valide (types, entiers, plages non chevauchantes) ;
  - critères valides, `attribution` obligatoire, `id` uniques ;
  - jeu `criteria` sans critère → erreur ;
  - `id` de jeu dupliqué → erreur.
- `source: 'builtin'` forcé pour ce repository.
- `findAll`/`findById` renvoient des copies profondes via `structuredClone`.
- Les erreurs indiquent le jeu concerné (index ou `id`) et restent en français.

### `src/infrastructure/data/games.json`

- Ajout de `"source": "builtin"` sur les 4 jeux.
- Remplacement de `"winner"` par `"winning_direction"`.
- Papayoo : remplacement de `round_count_by_players` par :

```json
"round_limit": {
  "type": "by_player_count",
  "ranges": [
    { "min": 3, "max": 4, "rounds": 3 },
    { "min": 5, "max": 6, "rounds": 2 },
    { "min": 7, "max": 8, "rounds": 1 }
  ]
}
```

- Scopa : ajout de `"tie_policy": "none"` sur les critères `most`.
- Suppression de `initial_lives` et des `game_id` dans les critères si D6 est validé.
- Les textes descriptifs (`objective`, `deck`, `play_rules`, etc.) restent inchangés.

### Tests existants

- `gameRules.test.ts` : fixtures adaptées (`source`, `winning_direction`, `round_limit`) ; suppression des `console.log` ; ajout des cas `fixed`, `per_player`, `by_player_count`.
- `roundRules.test.ts` : critères typés par attribution ; tests de rejet des mauvais types et des clés inconnues ; `winner_id` avec clé supplémentaire.
- `scoringRules.test.ts` :
  - `most` avec `tie_policy: 'shared'` et `'none'` ;
  - Papayoo avec `round_limit` ;
  - Scopa avec égalité à 11 puis leader unique ;
  - `lowest` + `target_score` avec `roundsCount = 0` ;
  - `is_winner` et tri déterministe.
- `JsonGameRepository.test.ts` : 4 jeux, `source: 'builtin'`, copies profondes, catalogue invalide qui lève une erreur.

### Configs

- `vite.config.ts` : ajout de l’alias `@` vers `src`.
- `vitest.config.ts` : `setupFiles: ['./src/setupTests.ts']` + même alias.
- `tsconfig.node.json` : inclure `vitest.config.ts` pour qu’il soit typechecké.
- `tsconfig.app.json` : inchangé ; les tests restent typecheckés et doivent être propres.
- `package.json` : inchangé.

---

## 4. Ce que je ne toucherai pas dans ce lot

- **Aucun fichier ajouté** : pas de `matchRules.ts`, pas de `storage/`, pas de `container.ts`, pas de hooks/pages, pas de nouvel ADR.
- **Aucune version avancée** : pas de V7, pas de persistance, pas d’UI MVP.
- **`App.tsx`, `presentation/`, `assets/`, CSS** : inchangés. Les placeholders restent des placeholders.
- **`docs/`** : pas de réécriture dans ce lot. Je peux fournir le texte des ADR en conversation ; un passage doc pourra suivre.
- **Git** : aucune opération.

---

## 5. Résultat attendu après application

- `npx tsc -p tsconfig.app.json --noEmit` → **vert**.
- `npx vitest run` → **vert**, avec des tests qui couvrent les nouvelles règles.
- Le catalogue et le moteur sont cohérents :
  - Papayoo se termine après le bon nombre de manches ;
  - Scopa ne se termine qu’avec un leader unique au-delà de 11 ;
  - une égalité `most` ne donne pas de points à la Scopa ;
  - `lowest` ne termine pas prématurément.
- Les types ne contiennent plus de `JsonValue` sur `Round.input`, plus de `winner` ambigu, plus de fallback `null` silencieux.
- La base reste extensible : `round_limit`, `tie_policy`, `source`, `is_winner` sont des points d’extension propres pour le post-MVP.

---

## 6. Validation

Validez-vous ce lot, en particulier :

- **D1** : renommage `winner` → `winning_direction` ?
- **D6** : suppression de `Match.scoring`, `Result`, `initial_lives` et des FK redondantes ?
- **D3** : `most` sans points en cas d’égalité par défaut ?

Répondez `OK tout`, `OK sauf D1/D6`, ou listez les ajustements. Dès validation, je pourrai appliquer ce lot — mais il faudra basculer sur l’agent d’implémentation, car je suis en Plan mode et je ne modifierai aucun fichier avant votre accord.

---

## User

tout me va de ce que t'as dit, vasy

---

## User

Ok tout 

---

## Assistant

Je passe à l’implémentation du lot validé, uniquement sur les fichiers existants. Aucun ajout de fichier, aucune opération Git.



---

## User

continue

---

## Assistant

Lot appliqué et validé. Aucun fichier ajouté, aucune opération Git.

## Fichiers modifiés

**Domaine**
- `src/domain/entities/types.ts`
- `src/domain/rules/gameRules.ts`
- `src/domain/rules/roundRules.ts`
- `src/domain/rules/scoringRules.ts`

**Infrastructure**
- `src/infrastructure/data/JsonGameRepository.ts`
- `src/infrastructure/data/games.json`

**Tests**
- `src/domain/rules/gameRules.test.ts`
- `src/domain/rules/roundRules.test.ts`
- `src/domain/rules/scoringRules.test.ts`
- `src/infrastructure/data/JsonGameRepository.test.ts`

**Configuration**
- `vite.config.ts`
- `vitest.config.ts`
- `tsconfig.node.json`

## Changements clés
- `winning_direction` remplace `winner`.
- `RoundLimit` typé (`fixed` / `per_player` / `by_player_count`) remplace les 4 anciennes clés de manches.
- `Criterion.attribution` et `scoring_kind` obligatoires ; `tie_policy` ajouté pour `most`.
- Suppression des champs morts (`Match.scoring`, `Result`, `initial_lives`, FK `match_id` / `game_id` redondantes).
- `Game.source` ajouté et forcé à `builtin` par le repository.
- Catalogue validé en fail-fast avec copies profondes (`structuredClone`).
- `computeTotals(game, match)` basé uniquement sur les participants.
- `Standing.is_winner` + tri déterministe par `player_id`.
- Alias `@` aligné entre TypeScript, Vite et Vitest.

## Vérifications
- `npx tsc -p tsconfig.app.json --noEmit` → **OK**
- `npx tsc -p tsconfig.node.json --noEmit` → **OK**
- `npx vitest run` → **4 fichiers, 46 tests passés**
- `npx oxlint` → bloqué par une politique App Control Windows sur le binaire natif (`binding-win32-x64-msvc.node`), problème d’environnement indépendant du code.

Les tests couvrent désormais les quatre modes de saisie, les types stricts par attribution, les égalités `most`, les limites de manches, les cibles `highest`/`lowest`, `is_winner`, le tri déterministe et la robustesse du catalogue.
