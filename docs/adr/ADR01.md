# ADR 01 — Choisir React pour l'interface

## Statut
Accepté.

## Contexte
L'application a besoin d'une interface interactive : une liste de jeux, des formulaires de saisie, des tableaux de scores et une navigation entre plusieurs écrans. Tout écrire en JavaScript brut obligerait à manipuler le DOM à la main et à gérer nous-mêmes chaque mise à jour de l'affichage.

## Décision
L'interface est construite avec **React** et **TypeScript**, lancés par **Vite**. React permet de découper l'écran en composants réutilisables et de rafraîchir l'affichage quand les données changent. TypeScript ajoute des types qui évitent une partie des erreurs. Vite fournit un serveur de développement rapide et un build simple.

## Conséquences
**Positives :**
- l'interface est découpée en composants faciles à relire et à tester ;
- l'écosystème est large et bien documenté ;
- TypeScript sécurise les données qui circulent entre les composants.

**Négatives :**
- il faut apprendre les hooks et la gestion d'état de React ;
- le projet dépend de plusieurs outils (React, Vite, TypeScript).

## Alternatives écartées
- **JavaScript brut** : aucune dépendance, mais beaucoup de code d'affichage à écrire et à maintenir.
- **Angular** : structure complète, mais plus lourd que nécessaire pour un projet de cette taille.
