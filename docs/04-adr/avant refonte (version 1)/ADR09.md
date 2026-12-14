# ADR 09 — Naviguer par état local, sans routeur

## Statut
Accepté pour la V10, étendu en V11, V12 et V13.

## Contexte
La V10 introduit la première navigation réelle : une bibliothèque de jeux et une fiche jeu. Le parcours est encore court (deux écrans), mais il faut choisir comment passer de l'un à l'autre. Trois options existent : ajouter une bibliothèque de routage (React Router, TanStack Router), utiliser l'URL directement, ou conserver l'écran courant dans un état React local.

Un routeur apporte des URL partageables, le bouton « précédent » du navigateur et des liens profonds. Il apporte aussi une dépendance, une configuration de routes et une notion de paramètres d'URL à maintenir. À ce stade, le MVP est une application locale mono-utilisateur, sans backend (ADR 06), et la feuille de route ne prévoit pas de lien profond avant longtemps.

## Décision
La navigation entre les pages est portée par un **état React local** dans `App.tsx`, sous la forme d'une **union discriminée** :

```ts
type Screen =
  | { name: 'library' }
  | { name: 'detail'; gameId: string }
  | { name: 'setup'; gameId: string }
  | { name: 'match'; matchId: string }
  | { name: 'result'; matchId: string };
```

- L'état ne stocke que l'**identifiant** du jeu ou de la partie sélectionnée, jamais l'objet `Game` ou `Match` : les pages le résolvent à nouveau via leurs hooks, ce qui évite de conserver une copie périmée.
- L'union interdit les états incohérents « fiche sans identifiant » ou « partie sans identifiant ».
- Les pages reçoivent des callbacks (`onOpenGame`, `onBack`, `onResumeMatch`, etc.) et ne connaissent ni le routeur ni l'état global.
- `App.tsx` ne contient aucune logique métier ni accès direct aux repositories.

## Conséquences
**Positives :**
- aucune dépendance supplémentaire pour le MVP ;
- l'état de navigation est typé et impossible à rendre incohérent ;
- les pages restent découplées : remplacer plus tard l'état local par un routeur ne change que `App.tsx` ;
- les tests d'intégration décrivent directement le parcours utilisateur.

**Négatives :**
- pas d'URL : un rechargement sur la fiche ramène à la bibliothèque ;
- pas de bouton « précédent » du navigateur ;
- pas de lien profond ni de partage d'écran ;
- la recherche de la bibliothèque est perdue au retour, puisque `GamesPage` est démontée.

Ces limites sont acceptées pour la V10. Un routeur pourra être introduit lorsque des URL seront réellement nécessaires, sans modifier les contrats des pages.

## Alternatives écartées
- **React Router dès la V10** : une dépendance et une configuration pour deux écrans, sans besoin d'URL.
- **Deux variables d'état (`screen` + `selectedGameId`)** : autorise l'état incohérent « fiche sans jeu ».
- **Stocker l'objet `Game` dans l'état** : duplique la donnée et risque de servir une copie périmée.
