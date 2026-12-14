


# src
- app.tsx : point d'entrée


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
* findAll
* findById

**Condition d'application/ vérification** : vérifier que :
* une liste de jeux `Game[]` est bien retournée par `findAll`
* un jeu `Game` est bien retourné par `findById`
* un jeu inexistant renvoie null

#### MatchRepository.ts
Contrat d'accès et de sauvegarde des parties
* save
* findById
* findPlaying
* findPaused
* findFinished
* findAll

**Condition d'application/ vérification** : vérifier que :
* une partie en statut `playing` est bien retournée par `findPlaying` 
* une partie en statut `paused` est bien retournée par `findPaused` 
* une partie en statut `finished` est bien retournée par `findFinished`
* une partie abandonée n'est pas retournée 
* une partie inexistante renvoie null

#### PlayerRepository.ts
Abstraction de la gestion des profils de joueurs afin de pouvoir changer le mécanisme de persistance sans modifier le domaine ni les composants
* save(player)
* update(player) 
* findById
* findAll

**Condition d'application/ vérification** : vérifier que,
* un joueur `Joueur` est bien retourné par `findById`
* un joueur inexistant renvoie null

### rules/
Logique métier avec des foncitons pures et génériques

#### gameRules.ts
- normaliser le texte pour pouvoir rechercher un jeu sans prendre en compte les accents, les minuscules, les espaces pour faciliter la recherche  
- filtrer les jeux en fonction du nombre de joueurs (fonctionnalité extensible plus tard pour filtrer avec d'autres critères) `filterGames(games, query)`
* 

#### matchRules.ts
- vérifier qu'un jeu peu commencer (bon nombre de joueur), respecte le nb max de joueur et le nb min de joueur et que l'input soit un entier 
- créer une nouvelle partie
- mettre en pause une partie
- reprendre une partie en cours
- finir une partie
- abandonner une partie
* saisir le nombre de manches 
* valider un tour 

Plus tard :
* modifier un tour 
- ajouter un participant à un jeu lancé
- supprimer un participant à un jeu lancé

#### roundRules
- valider les input de score (il faut que ça respecte les critères de chaque type de round)

#### scoringRules 
- calculer les scores d'une manche selon le mode de comptage du jeu
- vérifier si la partie est terminée
- donner le classement final 


## Couche infrastructure
Donnés et persistance

### data
#### games.json 
Fichier json qui répertorie les jeux conformément aux mododèle `types.ts`. Il permet de fournir le référentiel initial des jeux et de leurs règles sous forme de données structurées. 

### storage
Gestion du stockage local
- parties
-- récupérer toutes les parties
-- sauvegarder une partie
-- récupérer une partie par son id
-- récupérer toutes les parties en cours
-- récupérer toutes les parties terminées

- joueurs
-- récupérer toutes les parties
-- sauvegarder un joueur
-- récupérer un joueur avec un id 

## Couche présentation
Interface utilisateur et état

### Composants
Composants UI réutilisables et pilotés principalement apr leurs props. Tout ce qui touche à l'UI est définie dans le fichier architecture.md et ui.md. Cette partie sera brouillon à cause de l'IA mais il faudra la restructurer manuellement. 

### Hooks 
Setter et getter pour les fonctions des repositories de chaque entité, ils font el lien entre les écrans, les règles et les repositories
#### usegames.ts
Il permet de fournir aux pages de catalogue et de détail l'accès aux jeux et au filtage. 
Gère : 
* liste des jeux
* requête de recherche
* jeux filtrés
* récupération d'un jeu par son ID

#### useplayer.ts
Gère :
* la liste des joueurs 
* l'ajout d'un nouveau joueur 

Plus tard : suppression, modification joueur 

#### usematch.ts
Permet d'organsier le cycle de vie d'une partie 
Gère : 
- le début de partie
- le déroulement de la partie 
- la fin de partie 

### Pages 
L'architecture des pages a été décrite dans le fichier architecture.md 
- HomePage
- GamesPage
- GamePage
- MatchesPage
- MatchPage
- MatchSetupPage
- ResultPage