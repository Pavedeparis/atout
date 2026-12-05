# Incohérences et points critiques

**Session ID:** ses_dbcc32925ffe18L3DiEyfNLEr7
**Created:** 04/12/2026 23:46:30
**Updated:** 05/12/2026 10:30:28

---

## User

examine l'entièreté du projet, tous les fichiers, relève toutes les incohérences, les points critiques et importants permettant de peauffiner le projet

---

## Assistant

# Audit complet du projet Atout

J'ai lu l'intégralité de `src/`, `docs/`, les configurations, les tests et l'état Git. Voici le bilan classé par gravité. **Aucun fichier n'a été modifié.**

---

## 🔴 Critique — à traiter en premier

### 1. Deux fichiers de tests sont supprimés dans le working tree
`git status` affiche :
```
 D src/presentation/components/GameCard.test.tsx
 D src/presentation/components/ScoreTable.test.tsx
?? docs/traces_IA/V13 et V14.md
```
- Ces deux fichiers sont **suivis par Git** mais absents du disque.
- La suppression représente **306 lignes de tests** (56 + 250), dont toute la couverture V14 de `ScoreTable` (édition de manche, gestion du focus).
- C'est pour cela que la suite est passée de **17 fichiers / 153 tests à 16 / 150**.
- **Risque** : un `git commit -a` validerait la perte silencieusement. Il faut soit restaurer (`git checkout -- ...`), soit assumer la suppression explicitement.

### 2. Les échecs de persistance sont silencieux
- `storageClient.writeJson` renvoie `false` en cas d'échec (quota, mode privé…).
- `LocalStorageMatchRepository.save` et `LocalStoragePlayerRepository.save` **ignorent ce booléen**.
- `usePlayers.addPlayer` renvoie quand même un joueur « créé ».
- `useMatch.commit` ne peut pas détecter l'échec.
- **Conséquence** : l'utilisateur croit sa partie/joueur sauvegardé ; tout disparaît au rechargement. Aucun message d'erreur.

### 3. Un `games.json` invalide peut blanchir l'application
- `JsonGameRepository` valide le catalogue et **lève une exception** dès le premier accès au container.
- `App` n'a **aucun ErrorBoundary**.
- **Conséquence** : une erreur de données statiques = écran blanc sans explication.

---

## 🟠 Important — incohérences fonctionnelles

### 4. Le statut `paused` est à moitié géré
- `assertMatchIsEditable` (`matchRules.ts`) ne bloque que `finished` et `abandoned` : une partie **en pause reste éditable**.
- `MatchPage` traite `paused` et `abandoned` comme « Partie terminée ».
- Le domaine autorise des états que l'UI présente de façon contradictoire. Le trace V13/V14 montre d'ailleurs que pause/abandon ont été volontairement laissés hors périmètre — mais le code porte déjà des branches mortes/incohérentes.

### 5. La section « Éliminations » s'affiche au mauvais moment
`MatchPage` l'affiche dès que `ranking_mode === 'elimination'`, même si `end_condition !== 'last_active_player'`. Le texte affirme alors que la partie se termine quand il reste un joueur, ce qui est faux.

### 6. `MatchSetupPage` peut charger une partie sans rapport
`useMatch()` est appelé **sans `matchId`**, ce qui déclenche le chargement automatique de la dernière partie en cours. Résultat possible : une erreur « Jeu introuvable » parasite sur l'écran de préparation.

### 7. Les parties ne figent pas les règles du jeu
`Match` ne stocke que `game_id`. Si un jeu du catalogue est modifié ou retiré, les parties existantes changent rétroactivement de règles ou deviennent orphelines. Aucun snapshot/version des règles.

### 8. Incohérences du moteur de score
- `tie_policy: 'shared'` attribue **tous les points** à chaque ex æquo, alors que la doc parle de « partage » (répartition). Les tests valident le comportement actuel, mais la sémantique documentée diverge.
- `isGameOver` peut combiner `round_limit` **et** `target_score` même quand `end_condition` n'est pas `target_score`.
- `normalizeCriteria` accepte des critères pour un `scoring_kind` non `criteria`, contrairement à la contrainte documentée.

### 9. `createMatch` accepte un cas que l'UI interdit
Un jeu `chosen` peut être créé avec `planned_rounds: null` (fin manuelle), alors que l'écran impose une valeur. Le test supporte explicitement le `null` → écart domaine/UI.

### 10. Affichages trompeurs
- `ScoreTable` affiche des **points convertis** pour les jeux `hierarchy`, pas les rangs saisis.
- L'ordre de sélection des joueurs définit les sièges, mais **aucune numérotation/confirmation** n'est montrée dans l'UI.

### 11. Validation de stockage trop faible
- `isPlayer` accepte un nom vide.
- `isMatch` accepte des participants vides, des `planned_rounds` négatifs, des sièges/positions dupliqués ou non continus.
- `findAllInProgress` trie des chaînes ISO **lexicographiquement** sans vérifier que ce sont des dates valides.
- Les entrées corrompues sont **silencieusement supprimées** à la sauvegarde suivante.

### 12. Accessibilité de la modale
`RulesModal` gère le focus initial, le retour de focus et `Escape`, mais **pas de focus trap** : la tabulation sort de la modale.

### 13. `GameRulesContent` affiche des critères hors contexte
Il rend les critères dès qu'un jeu en possède, même si `scoring_kind !== 'criteria'`.

### 14. Isolation des tests fragile
`container.ts` utilise un **singleton au niveau module**, et `App.test.tsx` s'appuie sur le vrai container/localStorage. Risque de fuite d'état entre tests.

---

## 🟡 Documentation — incohérente avec le code

| Fichier | Problème |
|---|---|
| `docs/contenu.md` | Annonce **17 fichiers / 153 tests** (réel : 16/150) ; cite `ScoreTable`/`GameCard` tests qui n'existent plus ; affirme que les tests domaine tournent sous Node alors que `vitest.config.ts` force **jsdom** global. |
| `docs/versions.md` | V14 revendique **17 fichiers / 153 tests**, désormais faux. |
| `README.md` | Toujours le **template Vite par défaut** : aucune description du projet, aucune commande. |
| `docs/API.md` | Stub inachevé (finit par `--`), promet ajout/suppression/modification de jeux alors que `GameRepository` est **lecture seule**. |
| `docs/users_stories.md` | Commence **au milieu d'une phrase** (intro US01 tronquée). |
| `docs/adr/ADR07.md` | Dit que le dossier storage « reste à écrire » alors qu'il est implémenté. |
| `docs/adr/ADR09.md` | Annonce une extension « jusqu'à V13 » alors que V14 existe. |
| `docs/traces_IA/Audit du code.md` | Audit **V6 obsolète** : beaucoup de constats déjà corrigés, potentiellement trompeur. |
| `docs/traces_IA/V13 et V14.md` | **Non versionné** (`??`). |

---

## 🔵 Configuration, outillage et nettoyage

### 15. `package.json` incohérent
- `typescript` déclaré **deux fois** : `~6.0.3` en `dependencies` et `~7.0.2` en `devDependencies` (npm résout 7.0.2).
- `@types/react` également dupliqué.
- Des paquets de **build uniquement** (`typescript`, `@types/react`) sont en `dependencies` de runtime.
- `npm ls` confirme `typescript@7.0.2` / `@types/react@19.3.0`.

### 16. Tests lents à cause de jsdom global
`environment: 'jsdom'` s'applique à tous les tests, y compris le domaine pur. Le run signale **jsdom créé 16 fois, 81 s, 80 % du temps**. Pistes : `environmentMatchGlobs`/projets séparés (Node pour le domaine), `pool: 'vmThreads'`, ou `isolate: false`.

### 17. Duplication de configuration
`vite.config.ts` et `vitest.config.ts` dupliquent l'alias et la config ; risque de dérive. L'alias `@/` n'est utilisé que dans **un seul fichier** (`PlayerSelector.tsx`), le reste étant en imports relatifs → style incohérent.

### 18. Résidus du template Vite
- `src/presentation/components/Button.jsx` : fichier **vide** (`""`), mort.
- `src/assets/` : `hero.png`, `react.svg`, `vite.svg` **non référencés**.
- `src/index.css` : sélecteurs `#social .button-icon`, `--social-bg`, `.counter` hérités du template.
- `index.html` référence `/favicon.svg` **inexistant** (pas de dossier `public/`).
- CSS en **nesting natif** (`&:focus-visible`, `@media` imbriqués) sans cible navigateur documentée.

---

## Synthèse

| Catégorie | Nombre |
|---|---|
| Critique | 3 |
| Important | 11 |
| Documentation | 9 |
| Config / nettoyage | 4 |

**Priorités suggérées :**
1. **P0** — Trancher le sort des 2 tests supprimés (restaurer ou assumer) ; rendre les échecs de persistance visibles ; ajouter un ErrorBoundary.
2. **P1** — Clarifier `paused`/`abandoned` ; corriger l'affichage des éliminations ; figer les règles dans `Match` ; durcir les guards.
3. **P2** — Réaligner la documentation (chiffres, README, API, ADR) ; nettoyer `package.json` et les résidus Vite.
4. **P3** — Optimiser la config de test (Node pour le domaine) ; unifier alias/config.

---

Souhaitez-vous que je prépare un **plan de remédiation détaillé et priorisé** (toujours en Plan mode, sans modification), ou que je détaille un point précis avant de passer à l'implémentation ?

---

## Assistant

Compris — je reste en **Plan mode** : aucune modification de fichier, et je n'écrirai un plan dans `C:\Users\meran\.opencode\plan` que si vous me le demandez explicitement.

L'audit est terminé. Pour avancer, dites-moi ce que vous préférez :

1. **Plan de remédiation priorisé** — je détaille les étapes P0→P3 avec fichiers concernés, critères de vérification et ordre d'exécution (rédigé dans le dossier plan autorisé si vous le souhaitez).
2. **Zoom sur un point précis** — par exemple le sort des 2 tests supprimés, la gestion des échecs de persistance, ou la clarification `paused`/`abandoned`.
3. **Revue de conception** — discuter des choix de fond (snapshot des règles dans `Match`, sémantique de `tie_policy: 'shared'`, conditions de fin combinées) avant toute implémentation.

Que souhaitez-vous ?

---

## User

1. supression normale et voulue et traceIA reonommé et déplacé,
2. corriger les erreurs de persistance en faisant en sorte que l'echec soit pris en compte
3. ajouter un error boudary a APP et gérer les exceptions de jsongamerepository 
4. pause/reprise/abandon vont être mieux géré après donc on verra ça après
5. je comprend pas la remarque, si c'ets en référence à la bataille corse on verra ça après
6. faire en sorte que usematch soit appelé avec un matchID
7. faire en sorte que les parties gardent une trace des règles du jeu
8. que proposes-tu pour tie policy? pour le target score, ne pas le prendre en compte si ce n'est pas une end_condition
9. proposer un bouton (toggle) qui permet de faire fin manuelle ou fin plannifiée pour résoudre ce problème
10. modifier scoretable pour afficher les rangs
11. changer pour que IsPlayer n'accepte pas de nom vide, changer ismtach pour que ça n'accepte pas de participants vide, des plannedrounds négatifs et des sièges dupliqués etc. 
12. ajouter la tabulation à rulesmodal
13. changer ça
14. explique moi bien je ne comprends pas 

Documentation
- pas de test pour les composants, audit du code ets normal à garder car ça montre l'évolution des traces IA, 

17. change ça selon les normes, le reste ej comprend pas 
 

---

## Assistant

I'll start by re-checking the current state of the repo and the key files, then implement your points one by one.

---

## Assistant

Now let me read the remaining files I need to modify.

---

## Assistant

Let me check tests and usages that will be affected before editing.

---

## Assistant

I have the full picture. Let me implement the domain changes first (snapshot, end conditions, save contract).

---

## Assistant

All existing tests pass. Now let me update the lockfile and add regression tests for the new behaviors.

---

## Assistant

Let me review the key modified files for correctness before the final run.

---

## Assistant

Tout est implémenté et vérifié. Voici le récapitulatif, point par point.

## Ce qui a été corrigé

**2. Échecs de persistance**
`MatchRepository.save` et `PlayerRepository.save` renvoient désormais `boolean` (résultat de `writeJson`). Le booléen remonte jusqu'aux hooks : `useMatch.commit`, `usePlayers.addPlayer` et `useStartMatch`. En cas d'échec ou d'exception, l'état n'est **pas** mis à jour et un message explicite s'affiche (« La partie n'a pas pu être sauvegardée… »). Tests ajoutés avec un stockage qui lève une exception.

**3. ErrorBoundary + exceptions de `JsonGameRepository`**
`src/presentation/components/ErrorBoundary.tsx` enveloppe `<App />` dans `main.tsx` : une erreur de rendu (catalogue `games.json` invalide, stockage inaccessible) affiche un écran de secours avec bouton « Recharger » au lieu d'une page blanche.

**6. `useMatch` avec un `matchId`**
`useMatch` ne reprend plus automatiquement la dernière partie quand `matchId` est absent (test mis à jour). La création est sortie dans un nouveau hook `useStartMatch`, utilisé par `MatchSetupPage`. `useMatch` sert uniquement à afficher/gérer une partie identifiée ; la bannière de reprise passe par `useInProgressMatches`.

**7. Trace des règles dans la partie**
`Match.game_snapshot?: Game` : `createMatch` embarque une copie profonde (`structuredClone`) du jeu. La résolution privilégie le snapshot, puis le catalogue. Une partie reste donc jouable même si le jeu change ou disparaît. Le champ est optionnel pour les anciennes parties. Tests ajoutés.

**9. Fin manuelle / planifiée**
`MatchSetupPage` propose une case « Fin manuelle » : cochée → `plannedRounds: null` ; décochée → saisie du nombre de manches.

**10. Rangs dans `ScoreTable`**
Pour les jeux `hierarchy`, chaque manche affiche le rang saisi (`resolveRankLabel`) ; le total reste en points, avec une note explicative.

**11. Guards durcis**
- `isPlayer` rejette les noms vides.
- `isMatch` rejette : participants vides, `planned_rounds < 1`, sièges dupliqués, identifiants de joueurs dupliqués, sièges non continus, positions de manches non continues, dates invalides.
- `findAllInProgress` trie par `Date.parse`, plus fiable que la comparaison de chaînes.

**12. Tabulation dans `RulesModal`**
Focus trap complet : Tab et Shift+Tab bouclent sur les éléments focusables de la modale, Échap ferme, le focus revient à l'élément d'origine.

**13. Critères affichés au bon endroit**
`GameRulesContent` n'affiche les critères que si `scoring_kind === 'criteria'`, et `JsonGameRepository` refuse désormais un jeu non-`criteria` qui déclare des `criteria`.

**Documentation**
- Aucun test de composant n'est maintenu (suppressions de `GameCard.test.tsx` et `ScoreTable.test.tsx` actées) ; `docs/contenu.md` et `docs/versions.md` le disent explicitement.
- `Audit du code.md` conservé comme trace d'évolution IA.
- Docs alignées sur `game_snapshot`, `useStartMatch`, la fin manuelle, les guards, `save` booléen et la tie policy.

**4 et 5** : pause/reprise/abandon et Bataille corse restent reportés, comme convenu.

---

## Point 8 — `tie_policy`, ce que je propose

Comportement **actuel du code** : `shared` = chaque ex æquo reçoit **tous** les points du critère (deux joueurs à égalité sur un critère à 5 pts → 5 pts chacun). `none` = personne ne marque. J'ai corrigé la doc, qui parlait à tort de « partage » (division), pour qu'elle décrive le code réel.

Trois options possibles :
1. **Garder le comportement actuel** (recommandé) : simple, entier, conforme à « chaque ex æquo est vainqueur ». Les parties et les scores déjà enregistrés restent valides.
2. **Diviser les points** : 5 pts → 2,5 chacun. Plus « équitable », mais scores non entiers, affichage et comparaisons de cible à adapter, et rupture avec les parties existantes.
3. **Ajouter une troisième politique** (`split`) à côté de `none`/`shared`, pour laisser le choix par critère.

→ **Question :** je garde `shared` = points complets (option 1), ou tu veux la division (option 2) ?

## Point 14 — singleton de conteneur et isolation de `App.test`

`src/container.ts` expose `getContainer()` qui crée **une seule fois** un conteneur (`singleton`) branché sur le **vrai `localStorage`** du navigateur. Les hooks, quand on ne leur injecte pas de repository, utilisent ce singleton.

`App.test.tsx` rend `<App />` sans injecter de faux stockage : les hooks atteignent donc le vrai `localStorage` de jsdom, et non `createMemoryStorage()`. Aujourd'hui le test ne fait que naviguer (bibliothèque → fiche → retour), donc il n'écrit rien : pas de bug visible. Le risque est structurel : dès qu'un test de ce type créera un joueur ou une partie, la donnée restera dans le `localStorage` jsdom et pourra influencer les tests suivants du même fichier (résultats dépendants de l'ordre, pollution). De plus, le singleton ne peut pas être remplacé entre deux tests sans fonction de remise à zéro.

Pistes : (a) exposer `resetContainer()` pour les tests ; (b) injecter le conteneur via un contexte React ; (c) vider `localStorage` dans `setupTests.ts` (`afterEach`). La solution la plus propre pour l'avenir est le contexte/injection, mais (c) suffit à court terme. Je n'ai rien changé : dis-moi si tu veux que j'applique l'une de ces pistes.

## Point 17 — le « reste » que tu ne comprenais pas

Ce que j'ai changé « selon les normes » : `package.json` — `typescript` et `@types/react` étaient dans `dependencies` **et** dupliqués dans `devDependencies`. Ils sont maintenant uniquement en `devDependencies`, doublons supprimés, `package-lock.json` à jour.

Le reste de la remarque concernait deux petites anomalies :
- `vite.config.ts` et `vitest.config.ts` dupliquent le plugin React **et** l'alias `@`. Risque : les deux configs divergent. La norme est un seul `vite.config.ts` important `defineConfig` depuis `vitest/config`, avec un bloc `test` dedans.
- L'alias `@/` n'est utilisé qu'à **un seul endroit** (`PlayerSelector.tsx`), alors que tout le reste du projet importe en relatif. Soit on généralise l'alias, soit on le supprime et on repasse cet import en relatif — mais le mélange actuel n'est pas cohérent.

→ **Question :** je fusionne les deux configs en une seule et je supprime l'alias `@/` (import relatif unique à corriger), ou tu préfères garder deux fichiers ?

## Point 1 — trace IA

Git voit toujours `docs/traces_IA/V13 et V14.md` comme **non suivi**, et aucun fichier suivi n'a été supprimé/renommé dans l'historique. Il n'y a donc pas de renommage détectable côté Git, juste un nouveau fichier. Deux options : le laisser tel quel et l'ajouter (`git add`), ou le renommer en slug sans espace (ex. `V13-V14.md`, plus propre pour Git et les liens). → **Quel nom et quel dossier veux-tu exactement ?**

---

**Vérifications finales :** `npm run test:run` → 16 fichiers / 152 tests OK ; `npm run typecheck`, `npm run lint`, `npm run build` OK. Rien n'est encore commité.

---

## User

pour le point 8 :  Ajouter une troisième politique (split) à côté de none/shared, pour laisser le choix par critère. point 17 : fusuionne les deux, 

---

## Assistant

Je m'occupe du point 8 (`split`) puis je fusionne les configurations.

---

## Assistant

C'est fait.

## Point 8 — politique `split`

- `CriterionTiePolicy` vaut désormais `'none' | 'shared' | 'split'`.
- `computeCriteriaRoundScores` gère les trois cas sur `most` :
  - `none` → aucun point ;
  - `shared` → chaque ex æquo reçoit la totalité des points ;
  - `split` → points répartis à parts égales, arrondis au centième (4 pts à 2 ex æquo → 2 chacun ; 4 pts à 3 ex æquo → 1,33 chacun).
- `JsonGameRepository` accepte `split` dans `games.json`.
- `formatCriterionAttribution` affiche « points répartis entre les ex æquo ».
- Tests ajoutés : répartition à 2 et à 3 ex æquo, et validation des trois politiques par `JsonGameRepository`.
- Docs mises à jour : `docs/contenu.md`, `docs/adr/ADR05.md`.

## Point 17 — configuration fusionnée

- `vitest.config.ts` supprimé.
- `vite.config.ts` utilise `defineConfig` de `vitest/config` et contient maintenant le bloc `test` (`jsdom`, `globals`, `setupTests.ts`), donc plus de duplication du plugin React ni de l'alias.
- `tsconfig.node.json` ne référence plus que `vite.config.ts`.
- `docs/adr/ADR08.md` mis à jour.
- J'ai **conservé l'alias `@/`** : tu as demandé la fusion des deux fichiers, pas la suppression de l'alias. Dis-moi si tu veux aussi le normaliser (le supprimer ou le généraliser).

## Vérifications

- `npm run typecheck` : OK
- `npm run lint` : OK
- `npm run test:run` : **16 fichiers / 154 tests** OK
- `npm run build` : OK
- `docs/versions.md` : ajout d'une section V15 récapitulant ce durcissement.

## Toujours en attente

1. **Trace IA** : `docs/traces_IA/V13 et V14.md` reste non suivi et Git ne voit aucun renommage. Veux-tu le garder tel quel, le renommer en `V13-V14.md`, ou le déplacer ailleurs ?
2. **Point 14** (singleton `getContainer` / vrai `localStorage` dans `App.test`) : je n'ai rien changé. Je peux ajouter un `resetContainer()` et/ou vider `localStorage` entre les tests si tu veux.
