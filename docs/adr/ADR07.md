# ADR 07 — Sauvegarder en local sans mélanger calcul et stockage

## Statut
Accepté pour V8 (le dossier `infrastructure/storage/` reste à écrire).

## Contexte
L'application doit garder les parties et les joueurs après un rechargement. Elle n'a pas de serveur. Il faut donc utiliser le navigateur (`localStorage`), tout en gardant le domaine indépendant du stockage.

## Décision
- On utilise `localStorage`.
- Le domaine définit des **interfaces** (ports) : `MatchRepository`, `PlayerRepository`, `GameRepository`.
- L'infrastructure fournit les **implémentations** (`LocalStorage...`).
- Le stockage passe par un petit adaptateur (`storageClient`) avec :
  - un préfixe de clés `atout:v1:` ;
  - `readJson` qui renvoie une valeur de repli si la donnée est absente ou corrompue ;
  - `writeJson` qui renvoie `true`/`false` (un quota plein ne doit pas planter).
- Les repositories **ne calculent aucun score** et n'importent pas `domain/rules`.
- Le stockage est **injectable** (`StorageLike`) pour tester sans navigateur.
- Les méthodes sont **synchrones**, parce que `localStorage` l'est.

## Conséquences
**Positives :**
- domaine testable sans navigateur ;
- on peut remplacer `localStorage` par une API plus tard ;
- une donnée corrompue est gérée proprement.

**Négatives :**
- `localStorage` est limité (environ 5 Mo), mono-onglet ;
- pas de migration pour l'instant : changer de version repart du repli.

## Alternatives écartées
- **Appeler `localStorage` directement dans les règles** : mélange des responsabilités.
- **Tout en asynchrone dès le début** : complexité inutile tant que le stockage est local.
