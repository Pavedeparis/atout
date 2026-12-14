# ADR 06 — Périmètre MVP : application locale, sans backend

## Statut
Accepté.

## Contexte
Atout est d'abord un outil personnel de suivi de scores. Le besoin est simple : jouer, saisir les manches, voir le classement. Mettre en place un serveur, des comptes et une base de données représenterait beaucoup de travail pour un bénéfice limité au démarrage.

## Décision
Le MVP fonctionne **entièrement dans le navigateur** :
- pas de serveur, pas de base de données distante ;
- pas de compte ni d'authentification ;
- un seul utilisateur à la fois ;
- les données sont stockées localement (`localStorage`).

## Conséquences
**Positives :**
- aucune infrastructure à déployer ni à payer ;
- l'application fonctionne hors-ligne ;
- les données restent chez l'utilisateur.

**Négatives :**
- les données sont liées au navigateur et à la machine ;
- pas de partage ni de synchronisation entre appareils ;
- quota limité (environ 5 Mo) et comportement mono-onglet.

## Alternatives écartées
- **Backend + comptes** : trop de complexité pour un MVP personnel.
- **Stockage cloud** : mêmes coûts et mêmes contraintes, sans besoin immédiat.
