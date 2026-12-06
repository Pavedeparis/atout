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

## V5 — Validation de saisie d'une manche (`roundRules.ts`) 

**Objectif :** ne jamais laisser entrer une manche invalide.

- `validateRoundInput` pour les 4 modes : `points`, `hierarchy` (rangs uniques de 1 à N), `criteria` et `winner`.
- Tests : `NaN`, rangs dupliqués ou hors plage, joueur inconnu, `null`.

**Vérification :** le retour est toujours `{ valid, reason? }`, avec une `reason` non vide quand `valid` est faux.

## V6 — Moteur de score (`scoringRules.ts`)s

**Objectif :** calcul des scores et fin de partie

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

**Objectif :** que les données survivent au rechargement, sans que le domaine connaisse `localStorage`.

- `StorageLike.ts` : interface minimale `getItem`/`setItem`, injectée dans les repositories ; `resolveStorage()` bascule sur un stockage mémoire si `localStorage` est indisponible.
- `storageClient.ts` : préfixe `atout:v1:`, fabrique `createStorageClient(store)` exposant `readJson(key, fallback, guard?)` et `writeJson(key, value) → boolean`, avec `try/catch` sur l'accès et sur `JSON.parse`, repli sur `fallback`.
- `LocalStoragePlayerRepository.ts` et `LocalStorageMatchRepository.ts` : upsert par `id` (mise à jour sur place, ordre conservé), garde de forme minimale, filtrage des entrées invalides, aucun calcul de score, aucun import de `domain/rules`.
- `findInProgress()` : uniquement `in_progress`, la plus récente par `updated_at`, départage par `id`.
- `container.ts` : `createContainer(store?)` pour les tests + `getContainer()` paresseux pour l'application, instanciant `gameRepository`, `matchRepository` et `playerRepository` autour du même stockage.

**Vérification :** une clé corrompue renvoie le `fallback` sans exception, un `setItem` qui échoue ne casse rien, `save` puis `findById` fonctionne, deux `save` de même `id` ne créent pas de doublon, et `findInProgress()` est déterministe.

## V9 — Hooks (`presentation/hooks`)

**Objectif :** relier React au domaine, sans encore d'écran complet.

- `useGames` (recherche avec `useMemo`), `usePlayers` (anti-doublon sans casse, renvoie le joueur existant), `useMatch` (`startNewMatch` avec `plannedRounds`, `submitRound`, `editRound`, `eliminatePlayer`, `endMatchManually`, fin automatique via `isMatchOver` puis `finishMatch`).

**Vérification :** les tests de hooks montrent que `filteredGames` réagit à la recherche, qu'après `submitRound` les `totals` sont à jour et la partie est sauvegardée, et qu'une partie en cours est reprise via `matchId` ou `findInProgress`.

---

## V10 — Tranche verticale 1 : bibliothèque et fiche jeu

**Objectif :** un premier écran utilisable.

- `GameCard.tsx` : carte résumé cliquable (nom, plage de joueurs, mode de comptage), rendue par un vrai `<button>`.
- `GamesPage.tsx` : recherche, message « aucun résultat » et **filtre par nombre de joueurs (US03)**.
- `GameDetailPage.tsx` : métadonnées, critères et règles descriptives rendus en ligne ; gère `game === null`.
- `gameLabels.ts` : libellés et formateurs d'affichage partagés par la carte et la fiche.
- `App.tsx` minimal avec les états `library` et `detail` (union discriminée portant seulement `gameId`).
- `filterGames(games, query, playerCount?)` et `useGames` (`playerCount`, `setPlayerCount`) étendus pour US03.
- Les placeholders `GamesPage.tsx` et `Button.jsx` sont conservés mais restent inutilisés.
- ADR09 : navigation locale par état, sans routeur.

**Vérification :** chercher « president » trouve « Président », le clic sur une carte ouvre la fiche, « Retour à la bibliothèque » ramène à la liste, et choisir 7 joueurs ne garde que les jeux compatibles. Test colocalisé : `App.test.tsx` (parcours) ; aucun test de composant dédié.

---

## V11 — Tranche verticale 2 : préparation de partie

**Objectif :** pouvoir lancer une partie.

- `PlayerSelector.tsx` (cases à cocher, création à la volée, compteur min/max, champ vidé après ajout, message explicite lorsque le maximum est atteint).
- `MatchSetupPage.tsx` (bouton bloqué hors bornes via `canStartMatch`, avec la raison toujours affichée ; saisie du nombre de manches pour les jeux à manches « choisies »).
- `GameDetailPage.tsx` : prop `onSetupMatch` et bouton « Préparer la partie ».
- `MatchPage.tsx` : écran provisoire après lancement (jeu, participants, totaux à zéro) ; la saisie des manches arrive en V12.
- `App.tsx` : ajout des états `setup` et `match` ; `onMatchStarted` ouvre l'écran de partie. Les formulaires d'ajout de joueur et de lancement sont séparés (aucun `<form>` imbriqué).

**Vérification :** impossible de démarrer avec trop ou trop peu de joueurs, la raison est affichée, un clic valide crée la partie et ouvre l'écran de partie, et ajouter un joueur ne lance pas la partie.

---

## V12 — Tranche verticale 3 : jouer une partie

**Objectif :** saisir des manches, voir les scores évoluer et boucler la fin de partie.

- `GameRulesContent.tsx` : rendu partagé des règles et des critères, utilisé par la fiche et par la modale.
- `RoundInput.tsx` : formulaire par `scoring_kind` (points, hiérarchie, critères joueurs × critères, vainqueur limité aux joueurs actifs) ; `onSubmit` renvoie un booléen et le formulaire n'est vidé qu'en cas de succès.
- `ScoreTable.tsx` : manches en lignes, participants en colonnes, ligne `Total` ; le détail de chaque manche vient de `computeRoundScores`, sauf pour les jeux `hierarchy` où la manche affiche les rangs saisis ; les totaux viennent de `useMatch`.
- `RulesModal.tsx` : modale accessible (portail, `Échap`, clic sur l'arrière-plan, focus rendu au déclencheur) qui ne démonte pas la saisie en cours.
- `MatchPage.tsx` : `ScoreTable`, `RoundInput`, `RulesModal`, éliminations pour la Bataille corse, fin automatique et bouton « Terminer la partie » (`endMatchManually`).
- `ResultPage.tsx` : écran résultat minimal (classement, vainqueur, ex æquo, Rejouer, Retour) ; enrichi en V13.
- `App.tsx` : état `result` ; `onFinish` de `MatchPage` ouvre le résultat, `onReplay` relance la préparation.
- Tests limités aux hooks et au domaine : ajout d'un parcours Scopa par critères et score cible ; la vérification des 4 jeux reste manuelle.

**Vérification :** tester les 4 jeux de bout en bout, ouvrir les règles en pleine saisie sans rien perdre, vérifier que la fin automatique et le bouton « Terminer la partie » mènent à l'écran résultat.

---

## V13 — Résultat et reprise

**Objectif :** enrichir le résultat et reprendre une partie interrompue.

- `RankingPodium.tsx` : podium des trois premiers rangs puis classement complet, ex æquo mis en évidence et repli sur l'identifiant si le joueur est introuvable ; intégration dans `ResultPage.tsx`.
- `ResumeMatchBanner.tsx` dans `GamesPage` : jusqu'aux **3 parties `in_progress` les plus récentes**, avec le jeu et le nombre de manches déjà jouées. La page d'historique complète est reportée à une version ultérieure.
- `MatchRepository.findAllInProgress()` : liste des parties en cours triée de la plus récente à la plus ancienne, départage par `id`.
- Détection des doublons au lancement : si une partie `in_progress` existe avec **le même jeu et le même ensemble de joueurs** (ordre indifférent), afficher un avertissement proposant « Reprendre la partie » ou « Démarrer quand même ». La détection considère toutes les parties en cours, pas seulement les 3 affichées.

**Vérification :** fermer l'app en pleine partie, la rouvrir, et la bannière propose de reprendre. Démarrer une partie identique à une partie en cours affiche l'avertissement et les deux choix. Les tests restent limités aux hooks et au domaine.

---

## V14 — Finitions = MVP

**Objectif :** passer les « spécifications additionnelles » du récapitulatif.

- Modification d'une manche depuis `ScoreTable` : bouton « Modifier » sur chaque ligne d'une partie `in_progress`, panneau `RoundInput` prérempli avec la manche, boutons « Enregistrer la manche » et « Annuler ». Le panneau se ferme après une sauvegarde réussie et rend le focus au bouton d'origine ; en cas d'échec, la saisie est conservée et l'erreur reste affichée.
- `RoundInput` accepte désormais `initialInput`, `title`, `submitLabel`, `autoFocus` et `onCancel`, ce qui permet de le réutiliser pour la création et la correction sans dupliquer le formulaire.
- Accessibilité clavier : boutons natifs, libellé explicite sur chaque action de modification, focus initial sur le premier champ du panneau et retour de focus à la fermeture. Les messages d'erreur restent exposés via `role="alert"` et les styles `:focus-visible` existants.
- Messages d'erreur clairs : `presentation/errorMessages.ts` remplace les identifiants techniques de joueurs et de critères par leurs noms ou libellés dans `MatchPage` et `MatchSetupPage`.
- Statuts `paused` et `abandoned` prévus dans les types mais toujours non exposés dans l'UI : aucune action de pause, de reprise ou d'abandon n'est ajoutée.
- Tests : ajout de `errorMessages.test.ts`. Aucun test de composant dédié n'est conservé pour `ScoreTable`.

**Vérification :** `npx tsc -b --noEmit`, `npm run lint`, `npx vitest run` (16 fichiers, 154 tests) et `npm run build` passent. La modification d'une manche recalcule les totaux et peut déclencher la fin automatique de la partie. Les 4 modes de comptage et la reprise après fermeture restent à valider manuellement.

**Checklist de sortie :**

- [x] `tsc --noEmit` sans erreur
- [x] `vitest run` entièrement vert
- [ ] les 4 modes de comptage joués de bout en bout (vérification manuelle restante)
- [ ] reprise après fermeture OK (vérification manuelle restante)
- [x] aucune logique métier dans `App.tsx` ni dans les composants

---

## V15 — Durcissement, corrections, pause et abandon

**Objectif :** corriger les points relevés après la fin du MVP et permettre d'interrompre une partie pour la reprendre plus tard, ou de l'abandonner sans perdre l'historique déjà saisi.

**Durcissement et corrections :**

- Persistance : `MatchRepository.save` et `PlayerRepository.save` renvoient un booléen ; `useMatch`, `usePlayers` et `useStartMatch` affichent l'échec et n'appliquent pas la modification.
- `ErrorBoundary` global dans `main.tsx` ; un catalogue `games.json` invalide affiche un écran explicite.
- `useStartMatch` sépare la création d'une partie de `useMatch`, qui ne charge plus de partie sans `matchId`.
- `isGameOver` suit `end_condition` ; une cible n'est évaluée que pour `target_score`.
- `Criterion.tie_policy` accepte `none`, `shared` et `split` (répartition à parts égales, arrondie au centième).
- Guards de lecture durcis (participants, sièges, manches, dates) et affichage des rangs `hierarchy` dans `ScoreTable`.
- Fin manuelle proposée à la préparation ; focus trap dans `RulesModal` ; critères affichés et acceptés uniquement pour `scoring_kind: 'criteria'`.
- `vite.config.ts` unique : le bloc `test` y est intégré et `vitest.config.ts` est supprimé.
- `ContainerContext`, `ContainerProvider`, `useContainer`, `Button` et `BackButton` centralisent l'injection des dépendances et les actions de navigation.
- Le jeu est relu depuis le catalogue à chaque ouverture ; `Game.source` et `Match.game_snapshot` sont retirés.

**Pause et abandon :**

- Le statut `paused` est désormais exposé dans l'UI. Les transitions du domaine sont explicites : `pauseMatch`, `resumeMatch` et `abandonMatch`. Elles sont idempotentes dans leur statut cible, refusent une partie `finished` et conservent manches, participants et dates de création.
- Une partie `paused` n'est plus modifiable : `addRound`, `updateRound` et `eliminateParticipant` exigent `in_progress` et renvoient un message dédié. Le domaine accepte encore `finishMatch(paused)`, mais l'interface ne propose pas « Terminer la partie » tant que la partie est en pause.
- `MatchPage` expose « Mettre en pause », « Reprendre la partie » et « Abandonner la partie ». Une fois la partie en pause, le panneau propose de la reprendre, de revenir à la bibliothèque ou de l'abandonner. L'abandon demande une confirmation inline ; après succès, la page reste ouverte et affiche le panneau « Partie abandonnée » avec les scores en lecture seule.
- `useMatch` orchestre les trois nouvelles actions et vérifie le booléen de sauvegarde. La reprise passe par la finalisation habituelle : si la condition de fin était déjà remplie, la partie est clôturée immédiatement.
- `MatchRepository.findAllResumable()` renvoie les parties `in_progress` et `paused`, triées par `updated_at` puis `id`. `findAllInProgress()` reste strictement limité aux parties en cours. Le stockage accepte et relit désormais le statut `paused`.
- `findInProgressDuplicate` devient `findResumableDuplicate` et considère une partie en pause comme un doublon. `useInProgressMatches` devient `useResumableMatches` et alimente la bannière avec les deux statuts.
- `ResumeMatchBanner` affiche un badge « Partie en pause » pour distinguer les parties suspendues. `MatchSetupPage` adapte son avertissement de doublon au statut de la partie trouvée.
- Ouvrir une partie en pause depuis la bannière la relance immédiatement : `MatchPage` limite cette reprise automatique au montage initial, afin qu'une pause déclenchée depuis l'écran conserve le panneau d'actions.
- Les libellés de statut sont centralisés dans `gameLabels.ts` (`MATCH_STATUS_LABELS`). Les styles de pause, d'abandon, de confirmation et de badge sont ajoutés dans `App.css`.
- Tests ajoutés ou adaptés : transitions du domaine, refus d'édition en pause, `findAllResumable`, actions de `useMatch`, reprise et abandon, ordre des parties en pause, et reprise directe depuis la bannière via le parcours `App`. `docs/contenu.md` est mis à jour ; aucun ADR n'est modifié.

**Vérification :** `npm run typecheck`, `npm run lint`, `npm run test:run` (16 fichiers, 165 tests) et `npm run build` passent. La reprise directe d'une partie en pause depuis la bannière est couverte par `App.test.tsx` ; les autres parcours de pause, reprise, abandon et reprise après fermeture restent à valider manuellement dans le navigateur.

---
