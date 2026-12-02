# ADR 03 — Le moteur ne connaît aucun jeu

## Statut
Accepté — décision fondatrice du projet.

## Contexte
Atout doit gérer des jeux très différents : Papayoo (points), Président (rangs), Scopa (critères), Bataille corse (élimination). Si on écrivait du code propre à chaque jeu, avec des tests du type `if (game.id === 'papayoo')`, chaque nouveau jeu obligerait à modifier le cœur de l'application. Le code deviendrait fragile et difficile à tester.

## Décision
Le moteur ne connaît aucun jeu en particulier. Un jeu est décrit par des **données** (un objet `Game`, chargé depuis `games.json`). Le moteur lit ces données et applique des règles génériques.

Concrètement :
- aucune fonction du domaine ne teste `game.id` ;
- les différences viennent de `scoring_kind`, `winning_direction`, `end_condition`, `ranking_mode` et `criteria` ;
- ajouter un jeu = ajouter une entrée dans `games.json`, sans écrire de code.

## Conséquences
**Positives :**
- ajouter un jeu est simple et sans risque ;
- le domaine se teste avec des jeux de données, sans interface ;
- le code reste petit et générique.

**Négatives / limites :**
- un mécanisme de comptage vraiment nouveau oblige à faire évoluer le moteur ;
- la configuration JSON doit être validée, car une faute de données casse le jeu.

## Alternatives écartées
- **Un fichier de code par jeu** : duplication, tests multipliés, oubli facile.
- **Des conditions sur `game.id`** : le moteur connaîtrait les jeux, ce qui va contre l'objectif.
