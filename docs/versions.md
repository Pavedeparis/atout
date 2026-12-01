Atout — Feuille de route de la V1 au MVP

## V1 — Socle technique

**Objectif :** un projet qui compile, avec les outils de vérification en place.

- Créer l'arborescence vide : `src/domain/{entities,ports,rules}`, `src/infrastructure/{data,storage}`, `src/presentation/{hooks,components,pages}`.
- Configurer `tsconfig.json` (alias `@/`, `resolveJsonModule`, mode strict).
- Installer Vitest et ajouter les scripts `test` et `typecheck`.

**Vérification :** `npx tsc --noEmit` et `npx vitest run` passent (même avec 0 test).

## V2 — Vocabulaire métier (`domain/entities`)

**Objectif :** figer les types avant d'écrire la moindre logique.

- `types.ts` : `Game`, `Match`, `Round`, `Participant`, `Player`, `Criterion`, `Standing`, `Result`, les unions (`ScoringKind`, `MatchStatus`, `CriterionAttribution`) et les 4 `RoundInput` (`PointsRoundInput`, `HierarchyRoundInput`, `CriteriaRoundInput`, `WinnerRoundInput`).
- `index.ts` : `export * from './types'`.

**Vérification :** `tsc --noEmit` passe, et un objet `Match` sans champ obligatoire est rejeté par le compilateur.

## V3 — Contrats et catalogue (`domain/ports` + `infrastructure/data`)

**Objectif :** définir ce que l'app attend du stockage, et fournir les jeux.

- `GameRepository.ts`, `PlayerRepository.ts` et `MatchRepository.ts` (interfaces seulement).
- `games.json` avec les 4 jeux modèles : Papayoo (`points`), Président (`hierarchy`), Scopa (`criteria`) et Bataille corse (`winner`).
- `JsonGameRepository.ts` qui implémente `GameRepository`.

**Vérification :** `findAll()` renvoie 4 jeux et `findById('inexistant')` renvoie `null`.

## V4 — Règles de catalogue et de démarrage (`gameRules.ts`)

**Objectif :** première logique pure, avec ses tests.

- `normalizeText`, `filterGames`, `canStartMatch`, `getExpectedRoundsCount`.
- `gameRules.test.ts` couvre les accents, la casse, les espaces, les bornes inclusives et les valeurs négatives ou non entières.

**Vérification :** les tests passent et aucun tableau d'entrée n'est muté.

## V5 — Validation de saisie (`roundInput.ts`)

**Objectif :** ne jamais laisser entrer une manche invalide.

- `validateRoundInput` pour les 4 modes : `points`, `hierarchy` (rangs uniques de 1 à N), `criteria` et `winner`.
- Tests : `NaN`, rangs dupliqués ou hors plage, joueur inconnu, `null`.

**Vérification :** le retour est toujours `{ valid, reason? }`, avec une `reason` non vide quand `valid` est faux.

## V6 — Moteur de score (`scoring.ts`), en 3 sous-étapes

**Objectif :** le cœur du projet, à construire par difficulté croissante.

- **V6a :** `computeRoundScores` pour `points` et `winner`, plus `computeTotals`.
- **V6b :** `computeRoundScores` pour `hierarchy` (`N − rang`) et `resolveRankLabel`.
- **V6c :** `computeRoundScores` pour `criteria` (`each`, `per_unit`, `most`, avec le cas d'égalité), puis `isGameOver` et `computeRanking` (sens de victoire, ex æquo).
- Tests à chaque sous-étape, un jeu de référence par mode.

**Vérification :** chaque `playerId` figure dans le résultat avec un nombre fini, et les totaux sont recalculés depuis `match.rounds`.

## V7 — Cycle de vie d'une partie (`matchRules.ts`)

**Objectif :** des transitions d'état immuables.

- `createMatch` (id et date reçus en paramètres, `seat` de 1 à N), `addRound`, `updateRound`, `finishMatch`.
- Tests : `nextMatch !== match`, positions continues, seule la manche ciblée change.

**Vérification :** un scénario complet (créer, ajouter 3 manches, corriger la 2e, terminer) passe en test unitaire. **Le domaine est alors terminé.**

## V8 — Persistance (`infrastructure/storage` + `container.ts`)

**Objectif :** que les données survivent au rechargement.

- `storageClient.ts` : préfixe `atout:v1:`, `try/catch` sur `JSON.parse` et sur le stockage, repli sur `fallback`.
- `LocalStoragePlayerRepository.ts` et `LocalStorageMatchRepository.ts` (mise à jour sur place si l'`id` existe, aucun calcul de score).
- `container.ts` qui instancie `gameRepository`, `matchRepository` et `playerRepository`.

**Vérification :** une clé corrompue renvoie le `fallback` sans exception, et `save` puis `findById` fonctionne.

## V9 — Hooks (`presentation/hooks`)

**Objectif :** relier React au domaine, sans encore d'écran complet.

- `useGames` (recherche avec `useMemo`), `usePlayers` (anti-doublon sans casse), `useMatch` (`startNewMatch`, `submitRound`, `editRound`, `endMatchManually`, fin automatique via `isGameOver`).

**Vérification :** un écran jetable ou des `console.log` montrent que `filteredGames` réagit à la recherche, et qu'après `submitRound` les `totals` sont à jour et la partie est sauvegardée.

---

## V10 — Tranche verticale 1 : bibliothèque et fiche jeu

**Objectif :** un premier écran utilisable.

- `GameCard.tsx`, `LibraryPage.tsx` (recherche + message « aucun résultat »), `GameDetailPage.tsx` (gère `game === null`).
- `App.tsx` minimal avec les états `library` et `detail`.

**Vérification :** chercher « elephant » trouve « Éléphant », et le clic sur une carte ouvre la fiche.

---

## V11 — Tranche verticale 2 : préparation de partie

**Objectif :** pouvoir lancer une partie.

- `PlayerSelector.tsx` (cases à cocher, création à la volée, compteur min/max, champ vidé après ajout).
- `MatchSetupPage.tsx` (bouton bloqué hors bornes via `canStartMatch`, avec la raison affichée).
- `App.tsx` : ajout des états `setup` et `match`.

**Vérification :** impossible de démarrer avec trop ou trop peu de joueurs, et un clic valide crée la partie.

---

## V12 — Tranche verticale 3 : jouer une partie

**Objectif :** saisir des manches et voir les scores évoluer.

- `RoundInput.tsx` (formulaire par `scoring_kind`, saisies converties avec `Number(...)`).
- `ScoreTable.tsx` (manches + ligne des totaux), `RulesModal.tsx` (n'efface pas la saisie en cours).
- `MatchPage.tsx` (assemble le tout, délègue à `useMatch`).

**Vérification :** tester les 4 jeux de bout en bout, ouvrir les règles en pleine saisie sans rien perdre, et vérifier que la fin automatique redirige.

---

## V13 — Résultat et reprise

**Objectif :** boucler le parcours.

- `RankingPodium.tsx` (ex æquo mis en évidence, repli si joueur introuvable), `ResultPage.tsx` (Rejouer / Retour), `ResumeMatchBanner.tsx` dans `LibraryPage`.
- `App.tsx` : état `result` ajouté, parcours complet.

**Vérification :** fermer l'app en pleine partie, la rouvrir, et la bannière propose de reprendre.

---

## V14 — Finitions = MVP

**Objectif :** passer les « spécifications additionnelles » du récapitulatif.

- Fin manuelle anticipée, modification d'une manche depuis `ScoreTable`.
- Accessibilité clavier des cartes et boutons, messages d'erreur clairs.
- Statuts `paused` et `abandoned` prévus dans les types (non exposés dans l'UI).

**Checklist de sortie :**

- [ ] `tsc --noEmit` sans erreur
- [ ] `vitest run` entièrement vert
- [ ] les 4 modes de comptage joués de bout en bout
- [ ] reprise après fermeture OK
- [ ] aucune logique métier dans `App.tsx` ni dans les composants

---

## Conseil de méthode
Une session d'IA par version. Colle le récapitulatif complet ainsi que la fiche de la version en cours, et demande à l'IA de ne toucher qu'aux fichiers listés. V6 et V12 sont les plus longues : elles sont déjà découpées, mais tu peux les scinder encore.