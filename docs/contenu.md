# Récapitulatif de l'architecture et des fichiers du projet Atout

## 1. Principes d'organisation

Le projet suit une architecture en couches avec TypeScript :

* **`domain/`** : cœur métier pur et générique (types, règles de jeu, moteur de calcul des scores, contrats de stockage). Aucune dépendance à React ou à `localStorage`.
* **`infrastructure/`** : accès aux données statiques (`games.json`) et persistance concrète (`localStorage`).
* **`presentation/`** : état côté interface (`hooks/`), composants réutilisables (`components/`) et écrans (`pages/`).
* **`src/App.tsx`** (et éventuellement `src/container.ts`) : navigation entre les écrans et câblage des dépendances.

Règle de dépendance : `presentation` $\rightarrow$ `domain` $\leftarrow$ `infrastructure`.

---

## 2. Détail par dossier et par fichier

### `src/domain/entities/` — Modèles et types métier

* **`types.ts`** : définit les types et interfaces génériques du domaine (`Game`, `Match`, `Round`, `Participant`, `Player`, `Criterion`, `Standing`, `Result`), les types d'union (`ScoringKind`, `MatchStatus`, `CriterionAttribution`) et les formats de saisie de manche (`PointsRoundInput`, `HierarchyRoundInput`, `CriteriaRoundInput`, `WinnerRoundInput`).
  * **Contexte :** Le but de ce fichier est de centraliser le vocabulaire métier et les contrats de données partagés entre le domaine, l'infrastructure et la présentation.
  * **Entrée :** Définitions statiques de types, interfaces et unions TypeScript.
  * **Sortie :** Types exportés utilisables sans émission de code runtime bloquant.
  * **Contraintes :** Aucune logique métier, aucun appel runtime externe (`Date`, `localStorage`, React) et aucune utilisation de `any` non justifiée.
  * **Condition d'application / Vérification :** Valider la compilation TypeScript (`npx tsc --noEmit`) et vérifier qu'un objet typé est rejeté par le compilateur si un champ obligatoire manque ou a un mauvais type (ex. `console.log('types check:', sampleMatch)` dans un test ou script de vérification).
  * **Spécifications additionnelles :** Maintenir la cohérence des noms de champs avec le modèle de données et les statuts prévus dès le MVP (`in_progress`, `paused`, `finished`, `abandoned`).

* **`index.ts`** : réexporte l'ensemble des types de `types.ts` pour simplifier les imports.
  * **Contexte :** Le but de ce fichier est d'offrir un point d'entrée unique (`@/domain/entities`) pour éviter des chemins d'import longs ou fragmentés.
  * **Entrée :** Exports de `./types`.
  * **Sortie :** Réexportation de l'ensemble des types et interfaces.
  * **Contraintes :** Ne contient que des instructions `export * from './types'`.
  * **Condition d'application / Vérification :** Vérifier que l'import depuis le dossier `entities` résout les mêmes types que l'import direct depuis `types.ts` (`console.log('entities index loaded')` lors d'un test d'import).
  * **Spécifications additionnelles :** À mettre à jour si de nouveaux fichiers de types sont ajoutés dans `entities/`.

---

### `src/domain/ports/` — Contrats d'accès aux données

Définit ce que la logique et l'application attendent du stockage sans imposer la technologie (`localStorage`, JSON, API).

* **`GameRepository.ts`** : contrat d'accès au catalogue de jeux (`findAll`, `findById`).
  * **Contexte :** Le but de cette interface est de découpler la lecture du catalogue de jeux de sa source concrète (fichier JSON local, stockage ou API).
  * **Entrée :** `id: string` pour `findById` ; aucun argument pour `findAll`.
  * **Sortie :** `Game[]` pour `findAll` ; `Game | null` pour `findById`.
  * **Contraintes :** Interface pure TypeScript uniquement, sans implémentation concrète ni dépendance à `infrastructure/`.
  * **Condition d'application / Vérification :** Vérifier qu'une classe implémentant `GameRepository` respecte toutes les signatures de méthodes (`console.log('GameRepository count:', repo.findAll().length)`).
  * **Spécifications additionnelles :** Prévoir l'évolution future (ex. jeux personnalisés ou filtrage) sans casser `findAll` et `findById`.

* **`PlayerRepository.ts`** : contrat d'accès et de sauvegarde des joueurs (`findAll`, `findById`, `save`).
  * **Contexte :** Le but de cette interface est d'abstraire la gestion des profils de joueurs afin de pouvoir changer de mécanisme de persistance sans modifier le domaine ni les composants.
  * **Entrée :** `id: string` pour `findById` ; `player: Player` pour `save` ; aucun argument pour `findAll`.
  * **Sortie :** `Player[]` pour `findAll`, `Player | null` pour `findById`, `void` pour `save`.
  * **Contraintes :** Interface uniquement, sans accès direct à `localStorage` ou au réseau.
  * **Condition d'application / Vérification :** Vérifier qu'après `save(player)`, `findById(player.id)` renvoie un objet conforme à `Player` (`console.log('saved player:', repo.findById(player.id))`).
  * **Spécifications additionnelles :** Assurer l'unicité ou la mise à jour propre lorsqu'un joueur existant est sauvegardé à nouveau.

* **`MatchRepository.ts`** : contrat d'accès et de sauvegarde des parties (`save`, `findById`, `findInProgress`, `findAll`).
  * **Contexte :** Le but de cette interface est de fournir un contrat standard pour persister l'état des parties, reprendre une partie interrompue et consulter l'historique.
  * **Entrée :** `match: Match` pour `save` ; `id: string` pour `findById` ; aucun argument pour `findInProgress` et `findAll`.
  * **Sortie :** `void` pour `save`, `Match | null` pour `findById` et `findInProgress`, `Match[]` pour `findAll`.
  * **Contraintes :** Contrat indépendant de la technologie de stockage et des hooks React.
  * **Condition d'application / Vérification :** Vérifier qu'une partie en statut `in_progress` est bien retournée par `findInProgress()` et qu'une partie inexistante renvoie `null` (`console.log('inProgress match:', repo.findInProgress())`).
  * **Spécifications additionnelles :** Trier ou sélectionner de manière déterministe s'il existe plusieurs parties enregistrées.

---

### `src/domain/rules/` — Logique métier pure et tests Vitest

Contient des fonctions pures, génériques et pilotées par la configuration du jeu (`Game`), sans effet de bord ni mutation des objets reçus, accompagnées de leurs fichiers de tests unitaires `.test.ts`.

#### `gameRules.ts` (+ `gameRules.test.ts`)
* **`normalizeText(value)`** *(interne)* : supprime les accents et met en minuscule pour faciliter la recherche.
  * **Contexte :** Le but de cette fonction est d'uniformiser les chaînes de caractères afin que la recherche soit insensible aux accents et aux majuscules.
  * **Entrée :** `value: string`.
  * **Sortie :** `string` normalisée (minuscules, sans signes diacritiques, extrémités nettoyées).
  * **Contraintes :** Fonction pure et déterministe ; ne doit pas lever d'erreur sur une chaîne vide.
  * **Condition d'application / Vérification :** Vérifier le format de sortie avec `typeof res === 'string'` et un `console.log` de contrôle (ex. `console.log('normalized:', normalizeText('Éléphant'))` $\rightarrow$ `'elephant'`).
  * **Spécifications additionnelles :** Utiliser la décomposition Unicode (`NFD`) et la suppression des marques combinantes.

* **`filterGames(games, query)`** : filtre la liste des jeux selon la saisie utilisateur, sans tenir compte de la casse ni des accents.
  * **Contexte :** Le but de cette fonction est de permettre à l'utilisateur de retrouver rapidement un jeu dans la bibliothèque.
  * **Entrée :** `games: Game[]`, `query: string`.
  * **Sortie :** `Game[]` (tableau des jeux correspondants, ou la liste complète si `query` est vide).
  * **Contraintes :** Ne doit pas muter le tableau `games` d'origine.
  * **Condition d'application / Vérification :** Vérifier que la sortie est un tableau d'objets `Game` valide (`Array.isArray(result)` et `console.log('filtered count:', result.length, result)`).
  * **Spécifications additionnelles :** Gérer les espaces superflus dans `query`.

* **`canStartMatch(game, playerCount)`** : vérifie que le nombre de joueurs respecte `players_min` et `players_max` définis sur le jeu, et retourne un statut valide ou un message d'explication.
  * **Contexte :** Le but de cette fonction est d'empêcher le démarrage d'une partie si le nombre de participants est incompatible avec les bornes du jeu.
  * **Entrée :** `game: Game`, `playerCount: number`.
  * **Sortie :** `{ valid: boolean; reason?: string }`.
  * **Contraintes :** Doit accepter les bornes inclusives (`playerCount >= game.players_min` et `playerCount <= game.players_max`) ; rejeter les nombres négatifs, non entiers ou hors bornes.
  * **Condition d'application / Vérification :** Vérifier que la sortie contient toujours un booléen `valid` et, si `valid === false`, une `reason` non vide (`console.log('canStartMatch output:', check)`).
  * **Spécifications additionnelles :** Formuler des messages d'erreur clairs indiquant les bornes attendues.

* **`getExpectedRoundsCount(game, playerCount)`** : détermine le nombre de manches prévu lorsqu'un jeu configure une limite de manches dépendante du nombre de participants (ex. Papayoo), ou retourne `null` sinon.
  * **Contexte :** Le but de cette fonction est de fournir une règle de durée prévue lorsque la configuration du jeu dépend du nombre de joueurs.
  * **Entrée :** `game: Game`, `playerCount: number`.
  * **Sortie :** `number | null`.
  * **Contraintes :** Retourner `null` si le jeu n'impose pas un nombre fixe de manches lié à l'effectif ; ne pas coder de logique d'interface.
  * **Condition d'application / Vérification :** Vérifier que le retour est soit `null`, soit un entier strictement positif (`console.log('expected rounds:', count)`).
  * **Spécifications additionnelles :** Documenter clairement tout cas particulier de configuration dans `games.json`.

#### `roundRules.ts` (+ `roundRules.test.ts`)
* **`validateRoundInput(game, playerIds, input)`** : contrôle la validité des données saisies pour une manche en fonction du mode `game.scoring_kind` configuré :
  * `points` : vérifie qu'une valeur numérique valide est fournie pour chaque participant ;
  * `hierarchy` : vérifie que chaque participant dispose d'un rang unique compris entre `1` et `N` (sans doublon ni rang manquant) ;
  * `criteria` : vérifie la présence des valeurs saisies pour chaque participant sur les critères du jeu ;
  * `winner` : vérifie que `winnerId` correspond bien à l'un des participants de la partie.
  * **Contexte :** Le but de cette fonction est de garantir l'intégrité des données d'une manche avant son ajout ou sa modification dans une partie.
  * **Entrée :** `game: Game`, `playerIds: string[]`, `input: RoundInput`.
  * **Sortie :** `{ valid: boolean; reason?: string }`.
  * **Contraintes :** Rejeter les valeurs `NaN`, les rangs dupliqués ou hors plage `1..N`, les identifiants joueurs absents ou invalides, et les objets `null`/non objets.
  * **Condition d'application / Vérification :** Vérifier que la sortie respecte `{ valid: boolean, reason?: string }` et tracer les échecs de validation (`console.log('validation result:', res)`).
  * **Spécifications additionnelles :** Maintenir l'alignement entre les structures `RoundRules` de `types.ts` et les contrôles de chaque `scoring_kind`.

#### `scoring.ts` (+ `scoring.test.ts`)
Moteur de calcul générique piloté par les propriétés du modèle `Game` (`scoring_kind`, `winner`, `target_score`, `criteria`) :

* **`resolveRankLabel(rank, totalPlayers, game)`** *(interne)* : associe un libellé de rang à une position de manche si le jeu définit une hiérarchie nommée (ex. titres de fin de manche au Président), ou retourne un rang générique.
  * **Contexte :** Le but de cette fonction est de traduire une position numérique (`1..N`) en libellé lisible lorsque le mode hiérarchique utilise des titres ou des rangs nommés.
  * **Entrée :** `rank: number`, `totalPlayers: number`, `game: Game`.
  * **Sortie :** `string` (libellé du rang).
  * **Contraintes :** Ne doit pas dépendre de la langue d'affichage React ni muter `game`.
  * **Condition d'application / Vérification :** Vérifier que la sortie est une chaîne non vide (`typeof label === 'string' && label.length > 0`) et afficher un contrôle (`console.log('rank label:', rank, label)`).
  * **Spécifications additionnelles :** Gérer les petits effectifs (ex. 3 joueurs) sans produire de doublons de titres incohérents.

* **`computeRoundScores(game, playerIds, input)`** : calcule les points obtenus par chaque participant sur **une seule manche** selon le mécanisme configuré dans `game.scoring_kind` :
  * `points` : applique directement les valeurs numériques saisies par participant (ex. Papayoo) ;
  * `hierarchy` : convertit le rang d'arrivée de chaque participant en points selon une grille décroissante (`N - rang`, ex. Président) ;
  * `criteria` : évalue dynamiquement chaque critère défini dans `game.criteria` selon sa règle d'attribution (`each` : points accordés si le critère est validé, `per_unit` : points multipliés par la quantité saisie, `most` : points attribués au participant unique détenant la valeur maximale, ex. Scopa) ;
  * `winner` : attribue `1` point au vainqueur désigné de la manche (ex. Bataille corse).
  * **Contexte :** Le but de cette fonction est de transformer la saisie brute d'une manche (`Round.input`) en un score numérique normalisé par joueur.
  * **Entrée :** `game: Game`, `playerIds: string[]`, `input: unknown`.
  * **Sortie :** `Record<string, number>` associant chaque `playerId` à son score de manche.
  * **Contraintes :** Chaque `playerId` présent dans `playerIds` doit figurer dans l'objet retourné avec un nombre fini (`Number.isFinite`) ; aucune mutation de `input` ou `playerIds`.
  * **Condition d'application / Vérification :** Vérifier que toutes les clés attendues sont présentes et numériques (`console.log('round scores:', scores)`).
  * **Spécifications additionnelles :** En cas d'égalité stricte sur un critère `most`, n'attribuer le bonus que si la règle le prévoit (ex. un seul maximum strict > 0).

* **`computeTotals(match, game)`** : agrège les scores de toutes les manches enregistrées dans `match.rounds` pour chaque participant.
  * **Contexte :** Le but de cette fonction est de fournir le score cumulé courant de chaque joueur à partir de l'historique des manches.
  * **Entrée :** `match: Match`, `game: Game`.
  * **Sortie :** `Record<string, number>` (total cumulé par `player_id`).
  * **Contraintes :** Si `match.rounds` est vide, retourner `0` pour chaque participant ; ne pas muter `match`.
  * **Condition d'application / Vérification :** Vérifier que la somme correspond bien à l'addition des manches (`console.log('totals:', totals)`).
  * **Spécifications additionnelles :** Recalculer systématiquement depuis `match.rounds` afin que la modification d'une manche (`updateRound`) mette automatiquement à jour les totaux.

* **`isGameOver(match, game)`** : évalue génériquement les conditions d'arrêt d'une partie à partir de la configuration du jeu (statut déjà clos, manche unique décisive pour `winner`, nombre de manches prévu atteint, ou seuil `game.target_score` atteint par un unique leader sans égalité en tête).
  * **Contexte :** Le but de cette fonction est de détecter si une partie a atteint sa condition de fin selon les paramètres du jeu.
  * **Entrée :** `match: Match`, `game: Game`.
  * **Sortie :** `boolean`.
  * **Contraintes :** Fonction pure et déterministe ; ne modifie pas `match.status`.
  * **Condition d'application / Vérification :** Vérifier que la valeur retournée est strictement booléenne (`typeof over === 'boolean'`) et tracer l'évaluation (`console.log('isGameOver:', over, { matchId: match.id, rounds: match.rounds.length })`).
  * **Spécifications additionnelles :** Si `game.target_score` est défini et qu'il y a égalité au score maximal, retourner `false` tant qu'il n'y a pas de leader unique.

* **`computeRanking(match, game)`** : produit le classement final ordonné (`Standing[]`) avec rang, score total, libellé de position éventuel et indicateur `is_winner`, en appliquant le sens de victoire défini par `game.winner` (score le plus élevé ou score le plus bas) et la gestion des ex æquo.
  * **Contexte :** Le but de cette fonction est de calculer le classement ordonné des joueurs et d'identifier le ou les vainqueurs selon la règle de victoire du jeu.
  * **Entrée :** `match: Match`, `game: Game`.
  * **Sortie :** `Standing[]` trié du premier au dernier.
  * **Contraintes :** Ne pas muter `match.participants` ; attribuer le même `rank` aux joueurs ex æquo sur le critère de classement et marquer `is_winner: true` pour `rank === 1`.
  * **Condition d'application / Vérification :** Vérifier que `Array.isArray(ranking)` et que chaque élément possède `player_id`, `rank`, `score` et `is_winner` (`console.log('ranking:', JSON.stringify(ranking))`).
  * **Spécifications additionnelles :** Prévoir un critère de départage secondaire optionnel (ex. dernière manche) si les scores cumulés sont égaux.

#### `matchRules.ts` (+ `matchRules.test.ts`)
* **`createMatch(params)`** : initialise un nouvel objet `Match` (`status: 'in_progress'`, `rounds: []`, participants ordonnés) à partir d'un identifiant, d'un jeu, des identifiants de joueurs et d'une date de début.
  * **Contexte :** Le but de cette fonction est de construire un état initial cohérent pour une nouvelle partie.
  * **Entrée :** `{ id: string; game: Game; playerIds: string[]; startedAt: string }`.
  * **Sortie :** `Match` initialisé avec `status: 'in_progress'` et `rounds: []`.
  * **Contraintes :** Ne pas appeler `crypto.randomUUID()` ni `new Date()` à l'intérieur de la fonction (les recevoir via `params`).
  * **Condition d'application / Vérification :** Vérifier la structure de l'objet `Match` retourné (`console.log('created match:', match)`).
  * **Spécifications additionnelles :** Assigner un numéro de place (`seat`) séquentiel (`1..N`) à chaque participant.

* **`addRound(match, game, input, updatedAt)`** : valide la saisie puis retourne une nouvelle instance de `Match` avec la manche ajoutée en fin de liste et `updated_at` mis à jour.
  * **Contexte :** Le but de cette fonction est d'enregistrer une nouvelle manche de manière immuable après validation.
  * **Entrée :** `match: Match`, `game: Game`, `input: RoundInput`, `updatedAt: string`.
  * **Sortie :** Nouveau `Match` avec `rounds` incrémenté et `position` égale au numéro de manche (`rounds.length + 1`).
  * **Contraintes :** Lever une erreur explicite si `validateRoundInput` échoue ; ne jamais muter `match` ni `match.rounds`.
  * **Condition d'application / Vérification :** Vérifier que `nextMatch !== match`, que `nextMatch.rounds.length === match.rounds.length + 1` et tracer la manche ajoutée (`console.log('added round:', nextMatch.rounds.at(-1))`).
  * **Spécifications additionnelles :** Maintenir la numérotation continue des positions de manches (`1, 2, 3...`).

* **`updateRound(match, game, position, input, updatedAt)`** : valide la nouvelle saisie et remplace la manche ciblée (`position`) sans modifier les autres manches ni muter l'objet d'origine.
  * **Contexte :** Le but de cette fonction est de permettre la correction d'une manche déjà saisie tout en préservant l'immutabilité de l'historique.
  * **Entrée :** `match: Match`, `game: Game`, `position: number`, `input: RoundInput`, `updatedAt: string`.
  * **Sortie :** Nouveau `Match` avec la manche à `position` mise à jour et `updated_at` actualisé.
  * **Contraintes :** Valider `input` avec `validateRoundInput` ; ne pas muter `match` ni les autres manches.
  * **Condition d'application / Vérification :** Vérifier que seule la manche à `position` a changé (`console.log('updated round at', position, ':', nextMatch.rounds.find(r => r.position === position))`).
  * **Spécifications additionnelles :** S'assurer que le recalcul des totaux et du classement reflète immédiatement la correction.

* **`finishMatch(match, updatedAt)`** : retourne une copie de `Match` avec le statut `'finished'` et la date de mise à jour.
  * **Contexte :** Le but de cette fonction est de clôturer formellement une partie dans le domaine.
  * **Entrée :** `match: Match`, `updatedAt: string`.
  * **Sortie :** Nouveau `Match` avec `status: 'finished'` et `updated_at: updatedAt`.
  * **Contraintes :** Ne pas muter `match` d'origine ; conserver l'intégralité des participants et des manches.
  * **Condition d'application / Vérification :** Vérifier que `finished.status === 'finished'` (`console.log('finished match:', finished.id, finished.status)`).
  * **Spécifications additionnelles :** Réutiliser cette logique ou une fonction similaire pour les autres transitions de statut (`paused`, `abandoned`) lors des étapes suivantes.

---

### `src/infrastructure/` — Données et persistance

#### `data/`
* **`games.json`** : catalogue des jeux au format JSON conforme aux types `Game` et `Criterion`, illustrant les 4 modes de comptage du domaine : **Papayoo** (`points`), **Président** (`hierarchy`), **Scopa** (`criteria` avec ses critères) et **Bataille corse** (`winner`).
  * **Contexte :** Le but de ce fichier est de fournir le référentiel initial des jeux et de leurs règles sous forme de données structurées.
  * **Entrée :** Tableau JSON d'objets conformes à `Game`.
  * **Sortie :** Données JSON chargées par l'infrastructure.
  * **Contraintes :** JSON valide (guillemets doubles, pas de commentaires JSON ni virgules traînantes), identifiants uniques, `players_min <= players_max`.
  * **Condition d'application / Vérification :** Vérifier le parsing JSON et la présence des champs clés (`console.log('games.json loaded:', games.map(g => g.id))`).
  * **Spécifications additionnelles :** Renseigner `criteria` uniquement lorsque le mode de comptage repose sur des critères (`scoring_kind: 'criteria'`).

* *(Optionnel / associé)* **`JsonGameRepository.ts`** : implémente `GameRepository` en lisant `games.json`.
  * **Contexte :** Le but de cette classe est d'adapter le fichier `games.json` à l'interface `GameRepository` attendue par l'application.
  * **Entrée :** Données importées depuis `./games.json` ; `id: string` pour `findById`.
  * **Sortie :** `Game[]` pour `findAll`, `Game | null` pour `findById`.
  * **Contraintes :** Implémenter strictement `GameRepository` ; ne pas exposer la structure brute du fichier si une normalisation est nécessaire.
  * **Condition d'application / Vérification :** Vérifier que `findAll()` retourne un tableau non vide et `findById('inexistant')` retourne `null` (`console.log('JsonGameRepository games:', repo.findAll().length)`).
  * **Spécifications additionnelles :** Activer `resolveJsonModule` dans la configuration TypeScript si l'import JSON est statique.

#### `storage/` *(si persistance locale activée)*
* **`storageClient.ts`** : helpers génériques (`readJson`, `writeJson`) encapsulant `localStorage` avec un préfixe versionné (`atout:v1:`) et une gestion d'erreur (`try/catch`) en cas de donnée absente ou corrompue.
  * **Contexte :** Le but de ce module est de sécuriser et versionner l'accès au `localStorage` afin d'éviter qu'une donnée corrompue ou un quota dépassé ne fasse planter l'application.
  * **Entrée :** `readJson<T>(key: string, fallback: T)` et `writeJson<T>(key: string, value: T)`.
  * **Sortie :** Valeur désérialisée de type `T` ou `fallback` pour `readJson` ; `void` pour `writeJson`.
  * **Contraintes :** Toujours préfixer la clé avec `atout:v1:` ; entourer `JSON.parse` et `localStorage` de blocs `try/catch`.
  * **Condition d'application / Vérification :** Tester avec une clé corrompue dans `localStorage` et vérifier que `fallback` est renvoyé sans exception (`console.log('readJson fallback:', readJson('test', []))`).
  * **Spécifications additionnelles :** Incrémenter la version du préfixe (`v2`, etc.) si le format stocké change de manière incompatible.

* **`LocalStorageMatchRepository.ts`** : implémente `MatchRepository` (`save`, `findById`, `findInProgress`, `findAll`).
  * **Contexte :** Le but de cette classe est de persister les parties en cours et terminées dans `localStorage`.
  * **Entrée :** `match: Match` pour `save`, `id: string` pour `findById`.
  * **Sortie :** `void`, `Match | null`, `Match | null`, `Match[]` selon la méthode.
  * **Contraintes :** Passer par `storageClient` ; ne pas contenir de règles de calcul de score.
  * **Condition d'application / Vérification :** Vérifier la persistance après `save` et relecture (`console.log('match persisted:', repo.findById(match.id)?.id)`).
  * **Spécifications additionnelles :** Mettre à jour sur place si un `Match` de même `id` existe déjà.

* **`LocalStoragePlayerRepository.ts`** : implémente `PlayerRepository` (`findAll`, `findById`, `save`).
  * **Contexte :** Le but de cette classe est de conserver la liste des joueurs locaux entre deux sessions.
  * **Entrée :** `player: Player` pour `save`, `id: string` pour `findById`.
  * **Sortie :** `Player[]`, `Player | null`, `void` selon la méthode.
  * **Contraintes :** Passer par `storageClient` ; gérer gracieusement l'absence de joueurs enregistrés (`[]`).
  * **Condition d'application / Vérification :** Vérifier que `findAll()` renvoie un tableau de `Player` (`console.log('players count:', repo.findAll().length)`).
  * **Spécifications additionnelles :** Éviter les doublons d'identifiant lors des sauvegardes successives.

---

### `src/presentation/` — Interface utilisateur et état

#### `hooks/`
Font le lien entre les écrans React, les règles de `domain/rules/` et les repositories.
* **`useGames.ts`** : gère la liste des jeux, la requête de recherche (`searchQuery`, `setSearchQuery`), les jeux filtrés (`filteredGames`) et la récupération d'un jeu par ID (`getGameById`).
  * **Contexte :** Le but de ce hook est de fournir aux pages de catalogue et de détail l'accès aux jeux et au filtrage réactif.
  * **Entrée :** Aucun argument requis (utilise `gameRepository` et `filterGames`).
  * **Sortie :** `{ games, searchQuery, setSearchQuery, filteredGames, getGameById }`.
  * **Contraintes :** Déléguer le filtrage à `filterGames` (`domain/rules/gameRules.ts`) ; éviter de dupliquer la logique de recherche dans le composant.
  * **Condition d'application / Vérification :** Vérifier que `filteredGames` se met à jour lorsque `setSearchQuery` est appelé (`console.log('useGames filtered:', filteredGames.length)`).
  * **Spécifications additionnelles :** Mémoriser la liste des jeux et le résultat filtré avec `useMemo`.

* **`usePlayers.ts`** : gère la liste des joueurs et l'ajout d'un nouveau joueur (`addPlayer`) en évitant les doublons de nom.
  * **Contexte :** Le but de ce hook est de centraliser la lecture et la création des joueurs locaux.
  * **Entrée :** Nom du joueur (`name: string`) lors de l'appel à `addPlayer`.
  * **Sortie :** `{ players, addPlayer }`.
  * **Contraintes :** Ignorer les noms vides ou uniquement composés d'espaces ; persister via `playerRepository`.
  * **Condition d'application / Vérification :** Vérifier qu'un joueur ajouté apparaît dans `players` et est retrouvé au rechargement (`console.log('players list:', players)`).
  * **Spécifications additionnelles :** Comparer les noms sans casse ni espaces superflus pour éviter les doublons évidents.

* **`useMatch.ts`** : gère la partie courante (`match`, `game`, `totals`, `ranking`, `gameOver`, `error`, `inProgressMatch`) et expose les actions (`startNewMatch`, `submitRound`, `editRound`, `endMatchManually`).
  * **Contexte :** Le but de ce hook est d'orchestrer le cycle de vie d'une partie en reliant les règles du domaine, la persistance et l'état React.
  * **Entrée :** `matchId?: string` en paramètre du hook ; `selectedGame`, `playerIds`, `input`, `position` selon les actions appelées.
  * **Sortie :** État courant (`match`, `game`, `totals`, `ranking`, `gameOver`, `error`, `inProgressMatch`) et fonctions d'action.
  * **Contraintes :** Appeler `domain/rules` pour les calculs/transitions et `matchRepository.save` à chaque évolution d'état ; capturer les erreurs de validation dans `error`.
  * **Condition d'application / Vérification :** Vérifier qu'après `submitRound`, `match.rounds.length` augmente, `totals` est recalculé et la partie est sauvegardée (`console.log('match state after round:', { rounds: match?.rounds.length, totals, gameOver })`).
  * **Spécifications additionnelles :** Déclencher automatiquement `finishMatch` lorsque `isGameOver` devient `true` après l'ajout d'une manche.

#### `components/`
Composants UI réutilisables pilotés principalement par leurs `props`.
* **`GameCard.tsx`** : affiche une carte résumé d'un jeu (nom, fourchette de joueurs, mode de comptage) et déclenche la sélection.
  * **Contexte :** Le but de ce composant est de présenter un jeu de manière compacte et cliquable dans la bibliothèque.
  * **Entrée :** `{ game: Game; onSelect: (gameId: string) => void }`.
  * **Sortie :** Élément JSX cliquable appelant `onSelect(game.id)`.
  * **Contraintes :** Composant d'affichage uniquement ; aucun appel direct à un repository ou au routeur.
  * **Condition d'application / Vérification :** Vérifier que le clic déclenche bien `onSelect` avec `game.id` (`console.log('GameCard clicked:', game.id)`).
  * **Spécifications additionnelles :** Rendre l'élément accessible au clavier (`role="button"`, `tabIndex={0}` ou `<button>`).

* **`RulesModal.tsx`** : affiche les règles et critères d'un jeu dans une modale pendant la partie sans perdre l'état en cours.
  * **Contexte :** Le but de ce composant est de permettre de consulter les règles en cours de partie sans démonter `MatchPage` ni effacer la saisie en cours.
  * **Entrée :** `{ game: Game; isOpen: boolean; onClose: () => void }`.
  * **Sortie :** Rendu JSX de la modale si `isOpen` est vrai, ou `null` sinon.
  * **Contraintes :** Ne doit pas modifier l'état de la partie (`Match`).
  * **Condition d'application / Vérification :** Vérifier que l'ouverture et la fermeture ne modifient ni `match` ni les scores (`console.log('RulesModal open:', isOpen, game.id)`).
  * **Spécifications additionnelles :** Afficher également les critères (`game.criteria`) lorsqu'ils existent.

* **`PlayerSelector.tsx`** : permet de cocher des joueurs existants, d'en créer un nouveau et affiche les contraintes min/max.
  * **Contexte :** Le but de ce composant est de faciliter la sélection des participants et l'ajout rapide d'un joueur avant de lancer une partie.
  * **Entrée :** `{ players, selectedIds, min, max, onTogglePlayer, onAddPlayer }`.
  * **Sortie :** Rendu JSX du sélecteur et du formulaire d'ajout.
  * **Contraintes :** Déléguer la création effective au callback `onAddPlayer` et la sélection à `onTogglePlayer`.
  * **Condition d'application / Vérification :** Vérifier l'affichage du compteur de joueurs sélectionnés et des bornes `min`/`max` (`console.log('selected player ids:', selectedIds)`).
  * **Spécifications additionnelles :** Vider le champ texte après création réussie d'un joueur.

* **`RoundInput.tsx`** : adapte dynamiquement le formulaire de saisie d'une manche selon `game.scoring_kind` (`points`, `hierarchy`, `criteria` ou `winner`).
  * **Contexte :** Le but de ce composant est de fournir une interface de saisie adaptée au type de comptage du jeu sans dupliquer l'écran de partie.
  * **Entrée :** `{ game: Game; players: Player[]; onSubmit: (input: RoundInputType) => void }`.
  * **Sortie :** Formulaire JSX émettant un objet `RoundInput` typé via `onSubmit`.
  * **Contraintes :** Produire un payload conforme au `scoring_kind` du jeu ; ne pas effectuer de calcul de classement final dans le composant.
  * **Condition d'application / Vérification :** Vérifier la forme de l'objet passé à `onSubmit` selon le mode (`console.log('RoundInput submitted:', game.scoring_kind, payload)`).
  * **Spécifications additionnelles :** S'assurer que les saisies numériques sont converties en `number` (`Number(...)`).

* **`ScoreTable.tsx`** : affiche l'historique des manches, les scores par manche et la ligne des totaux par joueur.
  * **Contexte :** Le but de ce composant est de donner une vision claire de l'évolution des scores manche par manche et des totaux cumulés.
  * **Entrée :** `{ match: Match; game: Game; players: Player[]; totals: Record<string, number> }`.
  * **Sortie :** Tableau JSX (`<table>`) listant les manches et les totaux.
  * **Contraintes :** Utiliser `computeRoundScores` pour afficher les points de chaque manche et `totals` pour la ligne récapitulative.
  * **Condition d'application / Vérification :** Vérifier que chaque manche de `match.rounds` et chaque joueur de `players` apparaît dans le tableau (`console.log('ScoreTable rows:', match.rounds.length)`).
  * **Spécifications additionnelles :** Prévoir une interaction de modification de manche si l'édition de manche est activée dans l'interface.

* **`RankingPodium.tsx`** : affiche le classement final, les scores, les libellés éventuels et le ou les vainqueurs.
  * **Contexte :** Le but de ce composant est de restituer lisiblement l'issue d'une partie terminée.
  * **Entrée :** `{ standings: Standing[]; players: Player[] }`.
  * **Sortie :** Liste ordonnée JSX présentant rang, nom du joueur, score, libellé éventuel et marqueur de victoire.
  * **Contraintes :** Respecter l'ordre déjà calculé dans `standings` ; associer l'identifiant joueur au nom lisible avec un repli sûr si le joueur n'est pas trouvé.
  * **Condition d'application / Vérification :** Vérifier l'affichage du rang 1 et du score associé (`console.log('RankingPodium standings:', standings)`).
  * **Spécifications additionnelles :** Mettre en évidence les ex æquo (`rank` identique).

* **`ResumeMatchBanner.tsx`** : propose de reprendre une partie en statut `in_progress` détectée dans le stockage.
  * **Contexte :** Le but de ce composant est de permettre à l'utilisateur de reprendre rapidement une partie interrompue dès l'ouverture de l'application.
  * **Entrée :** `{ match: Match | null; game: Game | null; onResume: (matchId: string) => void }`.
  * **Sortie :** Bandeau JSX si `match` et `game` sont présents, ou `null` sinon.
  * **Contraintes :** Ne s'afficher que s'il existe une partie en cours valide.
  * **Condition d'application / Vérification :** Vérifier que le clic appelle `onResume(match.id)` (`console.log('ResumeMatchBanner action:', match?.id)`).
  * **Spécifications additionnelles :** Afficher le nom du jeu et le nombre de manches déjà jouées pour aider l'utilisateur à se repérer.

#### `pages/`
Écrans correspondant au parcours utilisateur du MVP :
* **`LibraryPage.tsx`** : recherche, liste des jeux et bannière de reprise éventuelle.
  * **Contexte :** Le but de cette page est de constituer l'écran d'accueil permettant de chercher un jeu, en consulter la fiche ou reprendre une partie en cours.
  * **Entrée :** `{ onOpenGame: (gameId: string) => void; onResumeMatch: (matchId: string) => void }`.
  * **Sortie :** Page JSX assemblant `ResumeMatchBanner`, champ de recherche et liste de `GameCard`.
  * **Contraintes :** Limiter la page à l'assemblage des hooks/composants et à la navigation.
  * **Condition d'application / Vérification :** Vérifier que la saisie dans la recherche filtre la liste et que le clic sur un jeu déclenche `onOpenGame` (`console.log('LibraryPage rendered games:', filteredGames.length)`).
  * **Spécifications additionnelles :** Afficher un message clair si aucun jeu ne correspond à la recherche.

* **`GameDetailPage.tsx`** : présentation détaillée des règles d'un jeu et accès à la configuration.
  * **Contexte :** Le but de cette page est d'informer le joueur sur les règles, le nombre de joueurs et le mode de comptage avant de lancer une partie.
  * **Entrée :** `{ gameId: string; onBack: () => void; onSetupMatch: (gameId: string) => void }`.
  * **Sortie :** Page JSX affichant les informations du jeu ou un message de repli si `gameId` est inconnu.
  * **Contraintes :** Gérer proprement le cas où `game` est `null`.
  * **Condition d'application / Vérification :** Vérifier l'affichage du titre et des règles du jeu sélectionné (`console.log('GameDetailPage gameId:', gameId, 'found:', Boolean(game))`).
  * **Spécifications additionnelles :** Formater lisiblement les objets ou tableaux présents dans `game.rules`.

* **`MatchSetupPage.tsx`** : choix/création des participants, vérification des bornes et démarrage de la partie.
  * **Contexte :** Le but de cette page est de préparer une partie en s'assurant que le nombre de joueurs respecte les bornes du jeu.
  * **Entrée :** `{ gameId: string; onBack: () => void; onMatchStarted: (matchId: string) => void }`.
  * **Sortie :** Page JSX contenant `PlayerSelector`, le message d'erreur éventuel et le bouton de démarrage.
  * **Contraintes :** Utiliser `canStartMatch(game, selectedIds.length)` pour activer/désactiver le démarrage et afficher la raison si invalide.
  * **Condition d'application / Vérification :** Vérifier que le bouton de démarrage est bloqué hors bornes et qu'un clic valide crée la partie et appelle `onMatchStarted` (`console.log('MatchSetupPage selection:', selectedIds.length, 'valid:', check.valid)`).
  * **Spécifications additionnelles :** Permettre de sélectionner plusieurs joueurs et d'en créer de nouveaux à la volée.

* **`MatchPage.tsx`** : déroulement de la partie (tableau des scores, saisie de manche, consultation des règles, fin de partie).
  * **Contexte :** Le but de cette page est d'offrir l'écran principal de jeu où s'enchaînent la saisie des manches, la mise à jour des scores et l'accès aux règles.
  * **Entrée :** `{ matchId: string; onFinish: (matchId: string) => void }`.
  * **Sortie :** Page JSX combinant `ScoreTable`, `RoundInput`, `RulesModal` et les actions de fin de partie.
  * **Contraintes :** Déléguer la logique d'état et de sauvegarde à `useMatch` ; rediriger vers l'écran de résultat lorsque la partie est terminée.
  * **Condition d'application / Vérification :** Vérifier qu'une manche validée met à jour `ScoreTable` et déclenche `onFinish` si la partie est terminée (`console.log('MatchPage matchId:', matchId, 'rounds:', match?.rounds.length)`).
  * **Spécifications additionnelles :** Permettre une fin manuelle anticipée si l'utilisateur souhaite clore la partie.

* **`ResultPage.tsx`** : affichage du classement final et actions de rejeu ou de retour à la bibliothèque.
  * **Contexte :** Le but de cette page est de présenter le résultat final d'une partie terminée et de proposer une suite de parcours.
  * **Entrée :** `{ matchId: string; onHome: () => void; onReplay: (gameId: string) => void }`.
  * **Sortie :** Page JSX affichant `RankingPodium` et les boutons de navigation (`Rejouer`, `Retour à la bibliothèque`).
  * **Contraintes :** S'appuyer sur `ranking` calculé par le domaine via `useMatch`.
  * **Condition d'application / Vérification :** Vérifier que le classement final s'affiche pour une partie existante (`console.log('ResultPage ranking count:', ranking.length)`).
  * **Spécifications additionnelles :** Gérer le cas où `matchId` est introuvable avec un retour sûr vers la bibliothèque.

---

### Racine (`src/`)

* **`App.tsx`** : gère l'affichage de l'écran actif selon l'état de navigation (`library`, `detail`, `setup`, `match`, `result`).
  * **Contexte :** Le but de ce composant racine est d'orchestrer la navigation entre les différentes pages du MVP.
  * **Entrée :** État local de navigation (`Screen`) et événements émis par les pages.
  * **Sortie :** Rendu JSX de la page active.
  * **Contraintes :** Ne pas placer de logique métier de calcul de score ou d'accès direct au stockage dans `App.tsx`.
  * **Condition d'application / Vérification :** Vérifier que chaque transition (`library` $\rightarrow$ `detail` $\rightarrow$ `setup` $\rightarrow$ `match` $\rightarrow$ `result`) affiche la page attendue (`console.log('active screen:', screen.name)`).
  * **Spécifications additionnelles :** Conserver la possibilité d'évoluer vers un routeur dédié (ex. `HashRouter`) sans modifier les pages.

* **`container.ts`** *(recommandé)* : instancie `gameRepository`, `matchRepository` et `playerRepository` à un seul endroit pour isoler l'infrastructure du reste de l'application.
  * **Contexte :** Le but de ce fichier est de centraliser l'instanciation des implémentations concrètes afin que les hooks ne dépendent que des interfaces du domaine.
  * **Entrée :** Classes d'implémentation de `infrastructure/` et interfaces de `domain/ports/`.
  * **Sortie :** Instances exportées `gameRepository`, `matchRepository` et `playerRepository`.
  * **Contraintes :** Point unique d'assemblage des dépendances concrètes ; ne pas contenir de logique métier.
  * **Condition d'application / Vérification :** Vérifier que les instances exportées implémentent bien les méthodes de leurs ports (`console.log('container repositories initialized:', Boolean(gameRepository && matchRepository && playerRepository))`).
  * **Spécifications additionnelles :** Facilite le remplacement ou l'ajout d'une source de données (ex. API ou autre stockage) dans les versions ultérieures.