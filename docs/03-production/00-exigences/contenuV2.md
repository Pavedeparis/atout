# src
- main.tsx : point d'entrée

## Couche domaine
### entities/
Modèle et types métier 
#### index.ts 
Réexporte l'ensemble des types de types.ts pour simplifier les imports. 

#### types.ts 
**Contexte** : Centralise le vocabulaire métier car il permet de définir les types et les interface génériques du domaine. 
**Contrainte** : aucune logique métier 

**Conditions d'application** : valider la compilation Typescript,vérifer qu'un objet est rejeté s'il est mal typé

### ports/
Contrats d'accès aux données, attendus du stockage sans imposer la technologie 

**Contraintes communes** : interface pure TS sans implémentation concrète ni de dépendance au dossier infrastructure, des hooks, sans accès au localstorage

#### GameRepository.ts
Contrat d'accès au catalogue de jeux, faire le pont entre le catalogue et sa source 
  **findAll() -> Game[]** : retourne tout le catalogue avec des ids uniques
  **findById(id) -> Game ou vide** : retourne la fiche existante sinon null

**Condition d'application/ vérification** : vérifier que :
* une liste de jeux `Game[]` est bien retournée par `findAll`
* un jeu `Game` est bien retourné par `findById`
* un jeu inexistant renvoie null

#### MatchRepository.ts
Contrat d'accès et de sauvegarde des parties
  **save(match) -> void** : sauvegarde ou écrase par id
  **findById(id) -> Match** retourne la partie existante ou null
  **findPlaying -> Match[]** : retourne uniquement les parties en cours de jeu
  **findPaused -> Match[]** : retourne uniquement les parties mises en pause
  **findFinished -> Match[]** : retourne uniquement les parties terminées
  **findAll -> Match[]** : retourne toutes les parties, sauf les abandoned 

**Condition d'application/ vérification** : vérifier que :
* une partie en statut `playing` est bien retournée par `findPlaying` 
* une partie en statut `paused` est bien retournée par `findPaused` 
* une partie en statut `finished` est bien retournée par `findFinished`
* une partie abandonée n'est pas retournée 
* une partie inexistante renvoie null

#### PlayerRepository.ts
Abstraction de la gestion des profils de joueurs afin de pouvoir changer le mécanisme de persistance sans modifier le domaine ni les composants
  **save(player) -> void** : ajoute le joueur ou remplace celui qui a le même id (upsert)
  **update(player) -> void** : ajoute le joueur ou remplace celui qui a le même id (upsert)
  **findById(id) -> player ou null**: retourne le joueur existant sinon vide
  **findAll() -> Player[]** : retourne tous les joueurs

**Condition d'application/ vérification** : vérifier que,
* un joueur `Joueur` est bien retourné par `findById`
* un joueur inexistant renvoie null

### rules/
Logique métier avec des fonctions pures et génériques

#### ruleUtils.ts
Fichier ajouté à l'étape 3, centralise des helpers partagés entre les fichiers.

  **resolveNumOrParam(value: NumOrParam, params: Record<ID, ParamValue>) -> number** : résout une valeur numérique fixe ou la valeur d'un paramètre ; lève une erreur si la valeur n'est pas finie ou si le paramètre est absent/non numérique.
  **findEntry(round, fieldId, targetId?) -> Entry | undefined** : cherche une entrée par fieldId et targetId.

#### gameRules.ts
- **normalizeText(text) -> string** : normalise le texte pour rechercher un jeu sans tenir compte des accents, les minuscules, les espaces, tirets, apostrophes pour faciliter la recherche 
- **filterGames(games, query) -> Game[]** : filtre les jeux en fonction du nombre de joueurs (fonctionnalité extensible plus tard pour filtrer avec d'autres critères) 
- **validateGame(game) -> string[]** : valide la cohérence structurelle d'une fiche avant de créer une partie :
  - identifiants de jeu, paramètres, compteurs, champs et champs de fin non vides et uniques 
  - références valides vers les paramètres (NumOrParam), compteurs, champs, champs de fin, conditions de fin et classement 
  - compatibilité des sources de score avec les types de champs
  - bornes et valeurs par défaut des paramètres, compteurs et champs numériques

#### matchRules.ts
- **canStartMatch(game, playerCount) -> boolean** : vérifie qu'un jeu peu commencer (bon nombre de joueur), respecte le nb max de joueur et le nb min de joueur et que l'input soit un entier 
- **createMatch({ id, game, players, params?, startedAt }) -> Match** : crée une partie playing vide
- **pauseMatch(match, updatedAt) -> Match** : playing -> paused : mettre en pause une partie
- **resumeMatch(match, updatedAt) -> Match** : paused -> playing : reprendre une partie en cours
- **finishMatch(match, updatedAt) -> Match** : fin manuelle uniquement 
- **finishMatchIfOver(match, updatedAt) -> Match** : fin automatique si la condition de fin est vraie 
- **abandonMatch(match, updatedAt) -> Match** : abandonner une partie (playing/paused -> abandoned)

* saisir le nombre de manches 
* valider un tour 

Plus tard :
* modifier un tour 
- ajouter un participant à un jeu lancé
- supprimer un participant à un jeu lancé

#### roundRules.ts
- **validateRound(match, round) -> string[]** : valide les saisies de scores d'une manche (il faut que ça respecte les critères de chaque type de round)
  - round.n est un entier positif 
  - champs connus, pas de doublon, scope et targetId cohérents
  - number : min absent vaut 0 (une valeur négative n'est acceptée que si min est explicitement négatif) 
  - exclusive : vide autorisé que si c'est optionnel sinon un joueur doit être désigné 
  - rank : classement de compétition exige que les rangs soient 1, 2, ... etc jusqu'à n 
- **updateRound(match, round, updatedAt) -> Match** : remplace la manche existante ayant le même n, il faut vérifier qu'on ajoute pas de manche si le n existe pas 
- **addRound(match, round, updatedAt) -> Match** : ajoute une nouvelle manche en lui assignant n = match.rounds.length + 1 (numérotation unique et continue 1, ..., N) après validation

#### eventRules.ts
Ajouté durant l'étape 5, généré par IA pour décire le fichier, à créer 
- **addEvent(match, event, updatedAt) -> Match** : ajoute un événement validé à une partie playing ou paused :
  - id non vide et unique dans match.events ;
  - at non vide ;
  - joueur connu pour eliminated et returned ;
  - round existant si fourni ;
  - texte non vide pour note.

#### scoringRules.ts
- **computeMatchState(match) -> ComputedState** : calcule depuis match.gameSnapshot les totaux, l'historique, les éliminés et le classement 
- **isEndConditionReached(match) -> boolean** : vérifie si la partie est terminée (conditions de game.end)
- donner le classement final 

## Couche infrastructure
Donnés et persistance

### data
#### games.json 
Fichier json qui répertorie les jeux conformément aux mododèle de `types.ts`. Il permet de fournir le référentiel initial des jeux et de leurs règles sous forme de données structurées.

#### JsonGameRepository.ts
Respecte GameRepository : lit games.json et renvoie des copies pour que le catalogue ne soit pas modifié par erreur
* findAll retourne tous les jeux 
* findById retourne null si le jeu n'existe pas

### storage
Gestion du stockage local, toutes les clés commencent par `atout:v2:`

#### StorageLike.ts
Contrat minimal pour stocker des valeurs : getItem lit une valeur et setItem l'écrit

#### storageClient.ts
Petit adaptateur autour du stockage :
* le préfixe des clés est atout:v2: et les clés utilisées sont : 
  * `matches` pour les parties
  * `players` pour les joueurs
  **createMemoryStorage()** crée un stockage en mémoire de secours
  **resolveStorage()** renvoie localStorage s'il est accessible, sinon un stockage en mémoire
  **createStorageClient(store)** fournit deux fonctions :
** readJson lit une clé et renvoie la valeur de repli
** writeJson écrit une valeur et renvoie vrai si l'écriture a réussi, faux sinon (par exemple quand le stockage est plein)

#### LocalStorageMatchRepository.ts
Stocke les parties dans le stockage local (clé matches) et respecte MatchRepository :
* save(match) -> void : sauvegarder la partie : si une partie a déjà le même id, elle est remplacée, sinon la partie est ajoutée
* findById(id) -> Match | null : retourne la partie par son id, vide si elle n'existe pas 
* findPlaying() -> Match[] : retourne uniquement les parties en cours (statut playing)
* findPaused() -> Match[] : retourne uniquement les parties en pause (statut paused)
* findFinished() -> Match[] : retourne uniquement les parties terminées (statut finished)
* findAll() -> Match[] : récupère toutes les parties sauf les parties abandonnées (statut abandoned)

#### LocalStoragePlayerRepository.ts
Stocke les joueurs dans le stockage local (clé players) et respecte PlayerRepository :
* save(player) -> void et update(player) -> void : les deux font la même chose, ajoutent le joueur ou remplacent celui qui a le même id (upsert)
* findById(id) -> Player | null : retourne un joueur avec un id, vide s'il n'existe pas
* findAll() -> Player[] : retourne tous les joueurs

## Couche présentation
Interface utilisateur et état

### Composants
Composants UI réutilisables et pilotés principalement apr leurs props. Tout ce qui touche à l'UI est définie dans le fichier architecture.md et ui.md. Cette partie sera brouillon à cause de l'IA mais il faudra la restructurer manuellement. 

### Hooks 
Setter et getter pour les fonctions des repositories de chaque entité, ils font el lien entre les écrans, les règles et les repositories
Chaque hook prend en paramètre un repository (par défaut celui du conteneur)

**Comportements communs** :
* lectures synchrones
* après chaque écriture, le hook sauvegarde via le repository et recharge son état depuis ce dernier 
* les identifiants et les dates sont générés dans les hooks

#### usegames.ts
Il permet de fournir aux pages de catalogue et de détail l'accès aux jeux et au filtage. 
Gère : 
* liste des jeux (findAll)
* requête de recherche (search et setSearch)
* jeux filtrés (filterGames)
* récupération d'un jeu par son ID (findById)
* filtre par nb de joueurs (playerCount, setPlayerCount)

#### useplayer.ts
Gère :
* la liste des joueurs (findAll)
* l'ajout d'un nouveau joueur (save)

Plus tard : suppression, modification joueur 

#### usematch.ts
Permet d'organsier le cycle de vie d'une partie 
Gère : 
- le début de partie (canStartMatch, createMatch)
- le déroulement de la partie :
  * validation (validateRound)
  * ajout et modification de manches (addRound, updateRound)
  * ajout d'évènements (addEvent)
  * pause et reprise (pause, resume)
* la fin de partie :
  * manuelle (finish)
  * automatique (finishMatchIfOver)
  * abandon (abandon)
* liste des parties :
  * en cours (findPlaying)
  * en pause (findPaused)
  * terminées (findFinished)
  * toutes sauf celles abandonnées (findAll)
  * rafraichissement des listes (refreshLists)
* le chargement d'une partie par son id (findById)
* etat calculé de la partie (computeMatchState)

### Pages 
L'architecture des pages a été décrite dans le fichier architecture.md 
- HomePage
- GamesPage
- GamePage
- MatchesPage
- MatchPage
- MatchSetupPage
- ResultPage