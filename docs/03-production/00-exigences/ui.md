# Atout — Documentation de l’interface

Ce document décrit l’état réel de l’interface de `src/presentation`, pas une cible
future. Il recense les écrans, les composants, les hooks, les overlays et les liens
de navigation qui les relient. Les règles de score, de classement et de cycle de
partie restent dans `src/domain` ; l’UI se contente de les appeler et de les
afficher.

Pour l’architecture générale, voir [`docs/architecture.md`](./architecture.md).
Certaines fiches de `docs/contenu.md` et `docs/versions.md` peuvent décrire des
écrans antérieurs (podium, `ScoreTable`, ancien sélecteur de rang, view switch de
la bibliothèque) : ce document reflète le code actuel.

---

## 1. Vue d’ensemble

### 1.1 Point de montage

```text
src/main.tsx
  └─ ErrorBoundary
      └─ ContainerProvider
          └─ App
              ├─ pages
              └─ BottomNav
```

- **`ErrorBoundary`** intercepte une erreur de rendu et affiche un écran de
  secours avec un bouton de rechargement.
- **`ContainerProvider`** fournit les repositories locaux à tous les hooks via
  `ContainerContext`.
- **`App`** est la racine de navigation. Elle ne contient aucune logique métier :
  elle garde l’écran courant, le dernier onglet principal et la requête de
  bibliothèque.
- Aucun routeur n’est utilisé : la navigation est un état React typé.

### 1.2 Couche présentation

```text
src/presentation/
├── App.tsx                    navigation locale et choix de page
├── navigation.ts              types MainTab et Screen
├── ContainerProvider.tsx      injection du conteneur
├── ContainerContext.ts        contexte React
├── useContainer.ts            accès optionnel ou obligatoire au conteneur
├── gameLabels.ts              libellés métier affichés
├── gameVisuals.ts             familles, couleurs, initiales, dates
├── errorMessages.ts           traduction des erreurs techniques
├── pages/                     13 écrans
├── components/                composants réutilisables
├── hooks/                     lecture et orchestration des données
└── styles/index.css           feuille de style unique
```

### 1.3 Principe de séparation

Les écrans assemblent les composants et les hooks. Les calculs viennent de
`domain/rules` :

- `computeMatchRanking`, `computeTotals`, `computeRoundScores` ;
- `resolveRankLabel`, `isMatchOver` ;
- `filterGames`, `canStartMatch`, `getExpectedRoundsCount` ;
- `createMatch`, `addRound`, `updateRound`, `finishMatch`, `pauseMatch`,
  `resumeMatch`, `abandonMatch`, `eliminateParticipant`.

L’UI ne réinvente ni un score ni un rang. Les noms techniques sont traduits par
`gameLabels.ts` et `errorMessages.ts`.

---

## 2. Navigation

### 2.1 Destinations

`src/presentation/navigation.ts` définit :

```ts
type MainTab = 'home' | 'library' | 'matches' | 'profile';

type Screen =
  | { name: MainTab }
  | { name: 'discovery' }
  | { name: 'detail'; gameId: string }
  | {
      name: 'setup';
      gameId: string;
      /** Partie terminée dont on reprend la table. */
      replayMatch?: Match;
    }
  | { name: 'match'; matchId: string }
  | { name: 'result'; matchId: string }
  | { name: 'settings' }
  | { name: 'friends' }
  | { name: 'favorites' }
  | { name: 'glossary' };
```

### 2.2 Écrans et coque

| Écran | Page | `BottomNav` | Coque / mise en page | Rôle |
|---|---|---:|---|---|
| `home` | `HomePage` | oui | `with-nav` + `with-app-layout` | Accueil, raccourcis, jeux récents, reprise |
| `library` | `GamesPage` | oui | `with-nav` + `with-app-layout` | Catalogue, recherche, filtres |
| `matches` | `MatchesPage` | oui | `with-nav` + `with-app-layout` | Historique, statistiques, agenda |
| `profile` | `ProfilePage` | oui | `with-nav` + `with-app-layout` | Profil local et préférences |
| `detail` | `GameDetailPage` | oui | `with-nav` | Fiche d’un jeu |
| `setup` | `MatchSetupPage` | non | normale | Préparation d’une partie |
| `match` | `MatchPage` | non | `with-app-layout` | Saisie, historique et scores |
| `result` | `ResultPage` | non | normale | Résultat et classement final |
| `friends` | `FriendsPage` | non | normale | Amis et groupes, en placeholder |
| `discovery` | `DiscoveryPage` | non | normale | Questionnaire guidé, en placeholder |
| `settings` | `SettingsPage` | non | normale | Préférences, en placeholder |
| `favorites` | `FavoritesPage` | non | normale | Jeux favoris, en placeholder |
| `glossary` | `GlossaryPage` | non | normale | Glossaire, en placeholder |

`App` calcule :

- `showNav` : vrai pour les quatre onglets principaux et pour `detail` ;
- `usesAppLayout` : vrai pour les quatre onglets principaux et pour `match` ;
- `activeTab` : l’onglet courant, ou `lastMainTab` pour les écrans de flux.

`lastMainTab` est mémorisé pour que :

- le bouton retour de la fiche ramène au bon onglet ;
- le bouton retour de la partie ramène au dernier onglet principal ;
- `BottomNav` reste cohérent sur la fiche.

### 2.3 Carte des liens

```text
BottomNav
  ├─ Accueil      → home
  ├─ Bibliothèque → library
  ├─ Parties      → matches
  └─ Profil       → profile

home
  ├─ avatar « A »                 → profile
  ├─ recherche                    → library (avec la requête)
  ├─ « Bibliothèque » (Jeux récents) → library
  ├─ carte de jeu active          → detail
  ├─ « Nouvelle partie »          → detail du jeu actif
  ├─ tirage aléatoire             → detail du jeu tiré
  ├─ carte découverte             → discovery
  ├─ partie en cours              → match
  └─ « Tout voir »                → matches

library
  └─ GameCard                     → detail

detail
  ├─ retour                       → lastMainTab
  ├─ « Adapter »                  → feuille locale
  └─ « Lancer la partie »         → setup

setup
  ├─ retour                       → detail du même jeu
  └─ « Ouvrir la table »          → match

match
  ├─ retour                       → lastMainTab
  ├─ fin de partie détectée       → result
  └─ « Voir le résultat »         → result

result
  ├─ « Fermer le carnet »         → home
  └─ « Rejouer cette table »      → setup préremplie (même jeu, mêmes joueurs,
                                    même ordre, même nombre de manches si choisi)

matches
  ├─ partie en cours              → match
  └─ partie terminée              → result

profile
  ├─ « Paramètres »               → settings
  ├─ « Amis et groupes »          → friends
  ├─ « Jeux favoris »             → favorites
  └─ « Glossaire »                → glossary

discovery
  └─ retour                       → home

settings / favorites / glossary / friends
  └─ retour                       → profile
```

### 2.4 Cas particuliers

- `MatchSetupPage` revient toujours à la fiche du jeu. Après
  « Rejouer cette table » depuis le résultat, le retour mène donc à la fiche,
  pas au résultat.
- `MatchSetupPage` peut être ouverte avec `replayMatch` : les joueurs sont
  restaurés dans l’ordre des places, ainsi que le nombre de manches choisi si le
  jeu en demande un ; le jeu reste celui de `gameId`.
- `ResultPage` n’a pas de retour arrière : ses deux sorties explicites sont
  l’accueil et la préparation d’une nouvelle partie.
- `MatchPage` n’affiche pas `BottomNav` ; sa coque `with-app-layout` lui permet
  d’avoir un en-tête fixe, un corps défilant et un pied de validation.
- `GameDetailPage` affiche `BottomNav` avec `lastMainTab` actif.
- `BottomNav` n’apparaît ni sur `discovery`, `setup`, `match`, `result`, ni sur
  les écrans de profil `friends`, `favorites`, `settings`, `glossary`.

---

## 3. Langage visuel et conventions

### 3.1 Jetons de couleur

Définis dans `src/presentation/styles/index.css` :

| Jeton | Valeur | Usage principal |
|---|---|---|
| `--felt` | `#174d3a` | Feutre de table |
| `--felt-dark` | `#0b2f25` | Fond de scène |
| `--ivory` | `#f8f1df` | Fond des écrans |
| `--paper` | `#eee4cf` | Surface papier secondaire |
| `--ink` | `#15251f` | Texte principal, focus |
| `--red` | `#a83232` | Accent, surtitres, erreurs fortes |
| `--gold` | `#b98a3d` | Accent cartes / critères |
| `--gold-ink` | `#7a5a24` | Variante lisible du doré |
| `--card` | `#fdf8ec` | Fond de carte |
| `--muted` | `#5f6559` | Texte secondaire |
| `--line` | `#837c6f` | Séparateurs |
| `--shadow` | `0 22px 60px rgba(2, 24, 17, 0.26)` | Ombre de la coque |

### 3.2 Typographie

- Deux familles maximum : **DM Sans** pour le texte et **Instrument Serif** pour
  les titres d’inspiration carnet.
- Corps de texte : `16px`, interligne `1.5`.
- Métadonnées et surtitres `.eyebrow` : `14px`, majuscules, espacement des
  lettres.
- Les titres utilisent `text-wrap: balance`.
- Une seule feuille de style, `styles/index.css`, centralise les classes.

### 3.3 Composition

- La scène `.app-stage` est un fond feutre sombre.
- `.phone-shell` limite la largeur à `480px` et centre l’application.
- Le shell prend toute la hauteur disponible ; les écrans principaux séparent
  `.screen__header` (fixe) et `.screen__body` (défilant).
- Les espacements suivent une logique de multiples de 4/8.
- Les cartes ne sont pas systématiques : les listes, fiches, états vides et
  feuilles ont chacune leur structure.
- Pas de dégradé décoratif, de glow, de `backdrop-blur`, de `hover:scale`, ni
  d’animation d’apparition.
- Les animations sont limitées aux interactions utiles et neutralisées par
  `@media (prefers-reduced-motion: reduce)`.

### 3.4 Accessibilité

- HTML sémantique : `main`, `header`, `section`, `article`, `nav`, `ul/ol`,
  `table`, `fieldset`, `legend`, `dl`.
- Focus visible global : contour `3px solid var(--ink)` avec décalage.
- Les icônes SVG sont `aria-hidden="true"` et les boutons iconiques portent un
  `aria-label`.
- Les onglets utilisent `role="tablist"`, `role="tab"`, `role="tabpanel"`,
  `aria-selected`, `aria-controls` et une tabulation mobile (`tabIndex`).
- Les flèches gauche/droite changent d’onglet sur `MatchesPage`, `MatchPage` et
  `FriendsPage`.
- `BottomSheet` piège le focus, ferme sur `Échap`, bloque le défilement du corps
  et rend le focus au déclencheur.
- Les messages d’état utilisent `role="status"` ou `aria-live="polite"` ; les
  erreurs utilisent `role="alert"`.
- Les libellés visibles sont complétés par `.visually-hidden` quand une icône
  seule ne suffit pas.
- Les contrôles interactifs visent une cible minimale de `40×40px`.
- Les textes respectent un contraste WCAG AA sur les fonds ivoire, papier et
  feutre.

### 3.5 États d’une vue de données

Atout lit ses repositories locaux de façon synchrone. Il n’y a donc pas d’état
de chargement avec spinner. Les vues distinguent :

1. **Contenu** : données disponibles et rendues.
2. **Vide** : aucune donnée, avec `EmptyState` et un texte explicite.
3. **Erreur** : message `role="alert"` issu du hook ou du domaine.
4. **Indisponible / réservé** : `PlaceholderPanel`, avec une explication et
   parfois une action désactivée.

Les feuilles et formulaires ajoutent leurs propres états : validation, doublon,
sauvegarde impossible, confirmation.

---

## 4. Pages

### 4.1 Accueil — `HomePage`

**Fichier :** `src/presentation/pages/HomePage.tsx`  
**Rôle :** point d’entrée du carnet, raccourcis et reprise de partie.

**Données :**

- `useGames()` : catalogue complet.
- `useResumableMatches()` : parties `in_progress` ou `paused`.
- `useMatchHistory()` : parties terminées, pour déduire les jeux récents.
- `useSwipe()` : navigation du carrousel de cartes.

**Structure :**

1. **En-tête** :
   - marque `Atout` avec un symbole `♠` décoratif ;
   - avatar texte `A`, bouton `aria-label="Ouvrir le profil"` ;
   - `PageIntro` : surtitre « Le carnet de la table », titre « À vous de
     jouer », sous-titre « Comptez moins. Jouez davantage. ».
2. **Recherche** : formulaire `role="search"`, champ `search`, bouton de
   soumission. La requête est remontée à `App`, qui ouvre la bibliothèque avec
   `initialQuery`.
3. **Rejoindre** : bouton secondaire qui ouvre la feuille `join`. La feuille
   explique que la jonction par code ou QR nécessite un serveur ; le champ et
   les boutons sont désactivés.
4. **Jeux récents** :
   - `SectionHead` avec action « Bibliothèque » ;
   - carrousel de `PlayingCard` ;
   - flèches précédent/suivant, points indicateurs ;
   - bouton « Nouvelle partie » qui ouvre la fiche du jeu actif ;
   - si aucun jeu : `EmptyState`.
   - Les jeux récents sont les jeux des parties terminées, dédupliqués, dans
     l’ordre de l’historique. Si l’historique est vide, les six premiers jeux du
     catalogue sont utilisés.
5. **Découverte** : carte questionnaire qui ouvre l’écran `discovery`, en
   placeholder.
6. **Tirage aléatoire** : `RandomGameCard`, affichée seulement si le catalogue
   n’est pas vide.
7. **Parties en cours** : `SectionHead` avec « Tout voir » si des parties sont
   reprenables, puis `ResumeMatchBanner`. Sinon, une note avec une icône
   horloge indique qu’aucune table n’attend.

**Composants utilisés :** `PageIntro`, `SectionHead`, `Button`, `Icon`,
`PlayingCard`, `RandomGameCard`, `ResumeMatchBanner`, `EmptyState`,
`BottomSheet`.

**Liens :** profil, bibliothèque, fiche de jeu, partie en cours, carnet.

**États :** contenu normal, carrousel vide, parties en cours vides, tirage non
effectué, feuilles placeholder.

---

### 4.2 Bibliothèque — `GamesPage`

**Fichier :** `src/presentation/pages/GamesPage.tsx`  
**Rôle :** rechercher, filtrer et ouvrir un jeu.

C’est l’unique page de bibliothèque. Il n’y a **pas** de view switch
« liste / cartes » : la page affiche toujours la liste `GameCard`.

**Données :**

- `useGames()` : `games`, `filteredGames`, `searchQuery`, `playerCount`,
  `getGameById`.
- `useSwipe()` : balayage horizontal entre les onglets de catégorie.

**Structure :**

1. **En-tête** :
   - `PageIntro` : label = nombre total de jeux, titre « Bibliothèque »,
     sous-titre « Trouvez le jeu parfait pour chaque table. ».
2. **Recherche** : champ `search` relié à `searchQuery` et à `onQueryChange`.
   La requête peut venir de l’accueil via `initialQuery` et survit à la
   navigation.
3. **Filtre joueurs** : `select` réel avec « Tous » et les effectifs de 1 à
   `players_max` du catalogue.
4. **Filtres** : bouton qui ouvre une `BottomSheet` explicative. Les filtres
   avancés (durée, matériel, mécaniques) ne sont pas portés par le catalogue.
5. **Réinitialiser** : désactivé tant qu’aucune recherche ou aucun filtre
   joueurs n’est actif.
6. **Onglets de catégorie** : `Général`, `Favoris`, `Cartes`, `Dés`, `Société`.
   - « Général » est le seul onglet fonctionnel ;
   - les autres affichent `PlaceholderPanel` ;
   - le changement d’onglet peut se faire au clic ou au balayage horizontal.
7. **Résultats** :
   - libellé de résultat avec `role="status"` ;
   - liste de `GameCard` ;
   - `EmptyState` si la recherche ne donne rien ou si le catalogue est vide.

**Composants utilisés :** `PageIntro`, `Icon`, `GameCard`, `EmptyState`,
`BottomSheet`, `Button`, `PlaceholderPanel`.

**Liens :** chaque `GameCard` ouvre `detail`.

**États :** contenu filtré, recherche sans résultat, catalogue vide, onglet non
fonctionnel, feuille de filtres.

---

### 4.3 Fiche d’un jeu — `GameDetailPage`

**Fichier :** `src/presentation/pages/GameDetailPage.tsx`  
**Rôle :** présenter le jeu, ses règles et lancer une partie.

**Données :** `useGames()` et `getGameById(gameId)`.

**Structure :**

1. **Hero** :
   - bouton retour iconique ;
   - grand symbole de famille ;
   - surtitre = mode de comptage ;
   - titre = nom du jeu ;
   - ligne = plage de joueurs et condition de fin.
2. **Faits de table** : trois informations avec icônes —
   joueurs, mode de comptage, condition de fin.
3. **Onglets** : `Règles`, `Variantes`, `Glossaire`, `Statistiques`.
   - « Règles » affiche `GameRulesContent` ;
   - les trois autres affichent `PlaceholderPanel`.
   - Les onglets utilisent un groupe de boutons `aria-pressed`, pas un
     `tablist`.
4. **Actions fixes** :
   - « Adapter » ouvre une feuille explicative ;
   - « Lancer la partie » ouvre `setup`.
5. **Barre de navigation** : affichée par `App`, avec `lastMainTab` actif.

**Composants utilisés :** `Icon`, `GameRulesContent`, `PlaceholderPanel`,
`Button`, `BottomSheet`, `BackButton` (uniquement dans l’état « jeu
introuvable »).

**Liens :** retour vers `lastMainTab`, préparation via `setup`.

**États :** jeu trouvé, jeu introuvable, règles réelles ou vides, onglets
placeholder, feuille « Adapter ».

**Note :** `GameRulesContent` est partagé avec la feuille de règles ouverte
pendant une partie, afin que les deux affichages ne divergent pas.

---

### 4.4 Préparation — `MatchSetupPage`

**Fichier :** `src/presentation/pages/MatchSetupPage.tsx`  
**Rôle :** choisir les joueurs dans l’ordre des places et lancer la partie.

**Données :**

- `useGames()` : récupération du jeu ;
- `usePlayers()` : joueurs enregistrés et création à la volée ;
- `useStartMatch()` : création et persistance de la partie ;
- `useResumableMatches()` : détection d’une partie identique déjà ouverte.

**Structure :**

1. **En-tête de flux** : retour vers la fiche, nom du jeu, indication
   « Table ».
2. **`PageIntro`** : « Préparer la partie », avec la plage de joueurs et
   l’instruction de choisir dans l’ordre des places.
3. **`PlayerSelector`** :
   - chaque joueur est un bouton ;
   - non sélectionné : monogramme d’initiales, texte « Ajouter », icône `+` ;
   - sélectionné : monogramme remplacé par le rang de sélection, couleurs
     inversées (fond de la couleur d’accent, texte blanc), texte « À table »,
     icône `check` ;
   - quand le maximum est atteint, les joueurs non sélectionnés sont désactivés
     et un avertissement est affiché ;
   - le formulaire d’ajout crée un joueur et le sélectionne automatiquement
     dans la limite du maximum.
4. **Objectif de la partie** (seulement si le jeu utilise un nombre de manches
   `chosen`) :
   - case « Fin manuelle » ;
   - champ « Nombre de manches » avec bornes ;
   - validation entière et affichage d’un message si la valeur est invalide.
5. **Manches prévues** : indication calculée par `getExpectedRoundsCount`
   lorsque le jeu n’utilise pas `chosen`.
6. **Message de blocage** : effectif insuffisant, trop élevé ou manches
   invalides. Le bouton de validation y est relié par `aria-describedby`.
7. **Bouton « Ouvrir la table »** : désactivé tant que la configuration n’est
   pas valide.
8. **Doublon** : si une partie identique est déjà en cours ou en pause, un
   panneau propose « Reprendre la partie », « Démarrer quand même » ou
   « Annuler ».

**Composants utilisés :** `Icon`, `PageIntro`, `PlayerSelector`, `Button`.

**Liens :** retour vers `detail`, démarrage vers `match`, reprise d’un doublon
vers `match`.

**États :** jeu introuvable, effectif insuffisant, effectif maximal atteint,
manches invalides, doublon détecté, erreur de création ou de joueur.

**Note :** l’ordre de sélection définit l’ordre des sièges. Il n’y a pas d’index
séparé à côté du joueur : le monogramme lui-même devient le rang.

---

### 4.5 Partie — `MatchPage`

**Fichier :** `src/presentation/pages/MatchPage.tsx`  
**Rôle :** saisir les manches, corriger l’historique et consulter les scores.

**Données :**

- `useMatch({ matchId })` : partie, jeu, totaux, classement, erreurs et toutes
  les actions de cycle de vie ;
- `usePlayers()` : noms des participants.

**Structure :**

1. **En-tête** :
   - retour ;
   - statut (`Partie en cours`, `Partie en pause`, `Partie terminée`,
     `Partie abandonnée`) et nom du jeu ;
   - bouton règles ;
   - bouton menu ;
   - pastille d’objectif : manche courante / total, score cible, vies restantes
     ou fin manuelle.
2. **Sous-onglets** : `Saisie`, `Historique`, `Scores`.
   - Vue initiale : `Saisie` pour une partie en cours ou en pause, `Scores` pour
     une partie terminée ou abandonnée.
   - Les panneaux sont montés puis masqués avec `hidden`.
   - Flèches gauche/droite pour changer d’onglet.
3. **Saisie** :
   - `RoundInput` avec `key={match.id}`, titre `Manche N`, `formId` externe et
     `hideSubmit` ;
   - section « Éliminations » si le jeu est en mode `elimination` ou se termine
     au dernier joueur actif ;
   - chaque joueur actif peut être éliminé ; un joueur éliminé affiche le statut
     « Éliminé » ;
   - si la partie n’est plus en cours, un texte indique que la saisie est
     fermée.
4. **Historique** : `MatchHistory`, toujours déplié.
5. **Scores** : cartes joueurs triées par classement, départage par siège.
   - nom, total de points, mention « Éliminé », « En tête » ou « Siège N » ;
   - le leader n’est signalé qu’après au moins une manche ;
   - aucun badge de classement.
6. **Pied de validation** : visible seulement en saisie et partie en cours ;
   il soumet le formulaire de manche via `form`.
7. **Statuts** :
   - en pause : panneau « Partie en pause » et bouton de reprise ;
   - abandonnée : panneau explicatif et retour au carnet ;
   - terminée : panneau et bouton « Voir le résultat ».
8. **Feuilles** :
   - règles via `RulesModal` ;
   - menu de partie : reprendre, mettre en pause, terminer, abandonner, voir le
     résultat ;
   - confirmation d’abandon.

**Comportements :**

- Une partie ouverte alors qu’elle est en pause est reprise automatiquement
  avant le premier rendu visible.
- Le passage réel de `in_progress` à `finished` déclenche `onFinish`, donc
  l’écran de résultat. Une partie déjà terminée au montage reste consultable
  sur place.
- La saisie, la correction et les transitions passent par `useMatch`, jamais par
  un calcul local.

**Composants utilisés :** `Icon`, `Button`, `RoundInput`, `MatchHistory`,
`RulesModal`, `BottomSheet`.

**Liens :** retour vers `lastMainTab`, résultat via la fin de partie.

**États :** partie introuvable, en cours, en pause, terminée, abandonnée,
historique vide, aucun participant, erreur de sauvegarde ou de règle.

---

### 4.6 Résultat — `ResultPage`

**Fichier :** `src/presentation/pages/ResultPage.tsx`  
**Rôle :** afficher le classement final calculé par le domaine.

**Données :** `useMatch({ matchId })` et `usePlayers()`.

**Structure :**

1. **Marque de résultat** : symbole de famille et losange décoratif.
2. **Surtitre** « La partie est notée ».
3. **Titre** :
   - « Partie terminée » sans vainqueur ;
   - « [Nom] remporte la table » pour un vainqueur ;
   - « [Nom] · [Nom] ex æquo » pour plusieurs vainqueurs.
4. **Sous-titre** : nombre de manches et nom du jeu.
5. **`RankingList`** : classement complet, sans podium et sans badge.
6. **Résumé** : heure de début, nombre de manches, mode de comptage.
7. **Actions** :
   - « Fermer le carnet » → accueil ;
   - « Rejouer cette table » → préparation du même jeu.

**Composants utilisés :** `Icon`, `RankingList`, `Button`.

**Liens :** accueil, préparation.

**États :** résultat introuvable, aucun vainqueur, un vainqueur, ex æquo,
classement vide.

**Note :** la page ne calcule aucun rang ; elle affiche `standings` fourni par
`useMatch`.

---

### 4.7 Carnet des parties — `MatchesPage`

**Fichier :** `src/presentation/pages/MatchesPage.tsx`  
**Rôle :** retrouver les parties en cours et terminées, lire des statistiques
et réserver l’agenda.

**Données :**

- `useMatchHistory()` : parties terminées, de la plus récente à la plus
  ancienne ;
- `useResumableMatches()` : parties en cours ou en pause ;
- `usePlayers()` : noms des joueurs ;
- `useSwipe()` : balayage entre Historique, Statistiques et Agenda.

**Structure :**

1. **`PageIntro`** : « Le carnet », « Parties », sous-titre.
2. **Vues principales** : `Historique`, `Statistiques`, `Agenda`.
   - groupe de boutons `aria-pressed` ;
   - balayage horizontal possible.
3. **Historique** :
   - sous-onglets `En cours` et `Terminées`, en `tablist`, avec flèches ;
   - « En cours » : liste des parties reprenables, avec statut, jeu, nombre de
     joueurs et manches ; clic → `match` ;
   - « Terminées » : liste des parties terminées avec date, jeu, vainqueur,
     score du vainqueur et manches ; clic → `result` ;
   - bouton « Filtres » : feuille explicative, les filtres par jeu, joueur ou
     période ne sont pas encore disponibles ;
   - états vides distincts pour les deux sous-onglets.
4. **Statistiques** :
   - parties jouées, manches, jeu favori, joueur avec le plus de victoires ;
   - graphique d’activité de la semaine, purement visuel (`aria-hidden`) avec
     résumé `.visually-hidden` ;
   - données dérivées de l’historique et des classements du domaine.
5. **Agenda** : `PlaceholderPanel`, la planification nécessite un partage
   entre appareils.

**Composants utilisés :** `PageIntro`, `Icon`, `EmptyState`,
`PlaceholderPanel`, `BottomSheet`, `Button`.

**Liens :** partie en cours → `match`, partie terminée → `result`.

**États :** aucune partie en cours, aucune partie terminée, historique vide mais
statistiques indisponibles, statistiques disponibles, agenda réservé, feuille de
filtres.

---

### 4.8 Profil — `ProfilePage`

**Fichier :** `src/presentation/pages/ProfilePage.tsx`  
**Rôle :** afficher le profil local, les chiffres du carnet et les préférences.

**Données :**

- `useProfile()` : pseudo, famille de cartes, initiale, sauvegarde ;
- `usePlayers()` : nombre de joueurs notés ;
- `useMatchHistory()` : nombre de parties et de manches ;
- `useSwipe()` : retournement de la carte.

**Structure :**

1. **`PageIntro`** : « Votre table, vos règles », « Profil », sous-titre sur le
   stockage local.
2. **Carte de profil** :
   - face avant : initiale et famille dans les coins, monogramme, titre
     « Maître du carnet », pseudo ;
   - face arrière : rappel de la confidentialité et bouton « Modifier le
     profil » ;
   - bouton « Retourner la carte » ;
   - clic sur la carte hors contrôle, ou balayage gauche/droite, retourne la
     carte ;
   - les faces inactives sont `inert` et `aria-hidden`.
3. **Chiffres** : parties, joueurs notés, manches.
4. **Note de confidentialité** : aucune donnée ne quitte l’appareil.
5. **Menu** :
   - Jeux favoris → `favorites` ;
   - Amis et groupes → `friends` ;
   - Paramètres → `settings` ;
   - Glossaire → `glossary`.
6. **Feuille « Modifier le profil »** :
   - pseudo obligatoire, `maxLength={24}` ;
   - choix de famille en `radiogroup` ;
   - erreur de sauvegarde ;
   - « Annuler » et « Enregistrer ».

**Composants utilisés :** `PageIntro`, `SectionHead`, `Icon`, `Button`,
`BottomSheet`.

**Liens :** `friends`, `favorites`, `settings`, `glossary`, plus la feuille
« Modifier le profil ».

**États :** profil par défaut, profil enregistré, sauvegarde impossible,
carte retournée, feuille « Modifier le profil », screens placeholder.

---

### 4.9 Amis et groupes — `FriendsPage`

**Fichier :** `src/presentation/pages/FriendsPage.tsx`  
**Rôle :** réserver l’écran social du MVP local.

**Structure :**

1. **En-tête de flux** : retour au profil, indication « Groupes ».
2. **`PageIntro`** : « Amis ».
3. **Onglets** `Amis` et `Groupes`, en `tablist`, avec flèches gauche/droite.
4. **Placeholders** :
   - Amis : `PlaceholderPanel` et bouton « Ajouter un ami » désactivé ;
   - Groupes : `PlaceholderPanel` et bouton « Ajouter un groupe » désactivé ;
   - les raisons sont reliées par `aria-describedby`.

**Composants utilisés :** `Icon`, `PageIntro`, `PlaceholderPanel`, `Button`.

**Liens :** retour vers `profile`.

**États :** onglet Amis, onglet Groupes, actions indisponibles.

**Note :** aucun compte distant, aucun partage entre appareils et aucune donnée
simulée.

---

### 4.10 Découverte et pages réservées

Ces écrans utilisent le composant commun `PlaceholderPage` : en-tête de flux,
`PageIntro`, `PlaceholderPanel`, retour et texte explicite. Aucune donnée ni
aucun comportement n’est simulé.

| Écran | Page | Origine | Retour | Placeholder |
|---|---|---|---|---|
| `discovery` | `DiscoveryPage` | Accueil, carte découverte | `home` | Questionnaire de recommandation |
| `favorites` | `FavoritesPage` | Profil, Jeux favoris | `profile` | Favoris non portés par le domaine |
| `settings` | `SettingsPage` | Profil, Paramètres | `profile` | Préférences non encore implémentées |
| `glossary` | `GlossaryPage` | Profil, Glossaire | `profile` | Glossaire à construire |

---

## 5. Catalogue des composants

### 5.1 Coque, navigation et structure

#### `BottomNav`

- **Fichier :** `components/BottomNav.tsx`
- **Props :** `active: MainTab`, `onNavigate(tab)`.
- **Contenu :** quatre boutons avec un symbole de carte et un libellé :
  Accueil `♠`, Bibliothèque `♦`, Parties `♣`, Profil `♥`.
- **Accessibilité :** `nav` avec `aria-label="Navigation principale"`,
  `aria-current="page"` sur l’onglet actif, symboles `aria-hidden`.
- **Utilisé par :** `App`, sur les onglets principaux et la fiche.

#### `BackButton`

- **Fichier :** `components/BackButton.tsx`
- **Props :** `onClick`, `label` (par défaut « Retour à la bibliothèque »).
- **Rendu :** bouton avec icône `arrow-left`.
- **Usage actuel :** uniquement dans l’état « jeu introuvable » de
  `GameDetailPage`. Les autres écrans utilisent un bouton iconique local.
- **Principe :** le composant ne décide pas de la destination ; le parent fournit
  `onClick`.

#### `PageIntro`

- **Fichier :** `components/PageIntro.tsx`
- **Props :** `label`, `title`, `subtitle?`.
- **Rendu :** `header.page-intro` avec `.eyebrow`, `h1` et sous-titre optionnel.
- **Utilisé par :** Accueil, Bibliothèque, Carnet, Profil, Préparation, Amis.

#### `SectionHead`

- **Fichier :** `components/SectionHead.tsx`
- **Props :** `title`, `action?`, `onAction?`.
- **Rendu :** `div.section-head` avec `h2` et action textuelle optionnelle
  accompagnée d’un chevron.
- **Utilisé par :** Accueil (« Jeux récents », « Parties en cours ») et Profil
  (« Votre carnet en chiffres »). D’autres composants réutilisent la classe
  `.section-head` sans passer par ce composant.

#### `Button`

- **Fichier :** `components/Button.tsx`
- **Props :** attributs HTML de bouton + `variant`.
- **Variantes :**
  - `primary` → `.primary-button` ;
  - `secondary` → `.secondary-button` ;
  - `link` → `.text-action` ;
  - `danger` → `.danger-button` ;
  - `icon` → `.icon-button`.
- **Comportement :** `type="button"` par défaut ; les attributs et `ref` sont
  transmis.
- **Utilisé par :** toutes les pages.

#### `Icon`

- **Fichier :** `components/Icon.tsx`
- **Props :** `name`, `size` (20 par défaut).
- **Rendu :** SVG 24×24, trait `currentColor`, `aria-hidden="true"`.
- **Noms disponibles :** `arrow-left`, `book`, `check`, `chevron-right`, `clock`,
  `close`, `dice`, `heart`, `more`, `people`, `plus`, `qr`, `search`, `settings`,
  `shuffle`, `trophy`, `undo`, `user-plus`.

#### `ErrorBoundary`

- **Fichier :** `components/ErrorBoundary.tsx`
- **Props :** `children`.
- **Rôle :** filet de sécurité global en cas d’erreur de rendu.
- **État d’erreur :** `main.page.error-page`, titre « L’application n’a pas pu
  démarrer », message `role="alert"`, explication sur `games.json` et le
  stockage local, bouton de rechargement.
- **Utilisé par :** `src/main.tsx`, autour de `ContainerProvider` et `App`.

### 5.2 Contenu, feedback et surfaces

#### `EmptyState`

- **Fichier :** `components/EmptyState.tsx`
- **Props :** `suit`, `title`, `text`.
- **Rendu :** bloc centré avec symbole décoratif, titre et explication.
- **Utilisé par :** Accueil, Bibliothèque, Carnet.
- **But :** rendre l’absence de données explicite plutôt que de laisser un vide.

#### `PlaceholderPanel`

- **Fichier :** `components/PlaceholderPanel.tsx`
- **Props :** `suit?` (défaut `♣`), `title`, `text`, `children?`.
- **Rendu :** `div.empty-state.placeholder-panel` avec symbole, titre, texte et
  action éventuelle.
- **Utilisé par :** Bibliothèque, Fiche, Carnet, Amis.
- **But :** réserver une fonction décrite dans l’architecture sans simuler de
  données ni de comportement.

#### `BottomSheet`

- **Fichier :** `components/BottomSheet.tsx`
- **Props :** `eyebrow?`, `title`, `onClose`, `children`.
- **Rendu :** portail dans `document.body`, overlay et `section.bottom-sheet`
  avec `role="dialog"` et `aria-modal="true"`.
- **Comportements :**
  - focus initial sur le bouton de fermeture ;
  - piège de tabulation ;
  - fermeture sur `Échap`, sur le bouton ou sur l’overlay ;
  - blocage du défilement du corps ;
  - restitution du focus au déclencheur ;
  - identifiant de titre généré par `useId`.
- **Utilisé par :** Accueil, Bibliothèque, Fiche, Carnet, Profil, Partie.

#### `GameRulesContent`

- **Fichier :** `components/GameRulesContent.tsx`
- **Props :** `game`.
- **Rendu :**
  - tableau des critères si `scoring_kind === 'criteria'` ;
  - limite de manches formatée ;
  - règles descriptives, avec rendu récursif des listes et objets ;
  - message vide si aucune règle détaillée.
- **Utilisé par :** `GameDetailPage` et `RulesModal` (donc la partie).

#### `RulesModal`

- **Fichier :** `components/RulesModal.tsx`
- **Props :** `game`, `isOpen`, `onClose`.
- **Rendu :** `BottomSheet` avec `GameRulesContent` et bouton « Reprendre la
  partie ».
- **Utilisé par :** `MatchPage`.
- **Note :** le portail évite de démonter la saisie de manche quand la feuille
  s’ouvre.

### 5.3 Jeux, reprise et classement

#### `GameCard` et `PlayingCard`

- **Fichier :** `components/GameCard.tsx`
- **`GameCard`** :
  - props `game`, `onSelect(gameId)` ;
  - bouton de liste avec emblème, mode de comptage, nom, plage de joueurs,
    condition de fin, chevron ;
  - utilisé par la Bibliothèque.
- **`PlayingCard`** :
  - props `game`, `onSelect`, `active?`, `style?`, `ariaLabel?` ;
  - bouton en forme de carte à jouer, symbole et coins ;
  - utilisé par le carrousel de l’Accueil ;
  - `aria-label` explicite, différent pour la carte active et les autres.

#### `RandomGameCard`

- **Fichier :** `components/RandomGameCard.tsx`
- **Props :** `game: Game | null`, `canDraw`, `onDraw`, `onOpen(gameId)`.
- **Rendu :** section `.random-card`, texte dans une zone `aria-live="polite"`,
  bouton « Tirer un jeu » / « Retirer », bouton « Ouvrir la fiche » désactivé
  tant qu’aucun jeu n’est tiré.
- **Utilisé par :** Accueil.

#### `ResumeMatchBanner`

- **Fichier :** `components/ResumeMatchBanner.tsx`
- **Props :** `matches: ResumeMatchEntry[]`, `onResume(matchId)`.
- **Rendu :** liste de cartes de reprise. Chaque carte affiche le statut, le
  jeu, le nombre de joueurs et de manches.
- **Comportement :** retourne `null` si la liste est vide.
- **Utilisé par :** Accueil.

#### `RankingList`

- **Fichier :** `components/RankingList.tsx`
- **Props :** `standings`, `players`.
- **Rendu :** `ol.ranking` avec rang, nom et score. Les ex æquo restent
  ensemble ; les joueurs inconnus sont affichés par identifiant.
- **Accessibilité :** titre relié par `aria-labelledby`; état vide
  `role="status"`.
- **Important :** aucun badge, aucune couronne, aucun podium. La classe
  `.winner` ne fait que mettre en valeur la ligne.
- **Utilisé par :** `ResultPage`.

### 5.4 Saisie et historique de partie

#### `PlayerSelector`

- **Fichier :** `components/PlayerSelector.tsx`
- **Props :**
  - `players`, `selectedIds`, `min`, `max` ;
  - `onTogglePlayer(playerId)` ;
  - `onAddPlayer(name): Player | null`.
- **Rendu :**
  - compteur `sélection / min–max` en `role="status"` ;
  - liste de boutons joueurs ;
  - monogramme : initiales si non sélectionné, rang de sélection si sélectionné ;
  - sélection : classe `.selected`, monogramme `.player-monogram--index`,
    couleurs inversées ;
  - icône `check` ou `plus` selon l’état ;
  - formulaire « Nouveau joueur » avec bouton d’ajout désactivé si le champ est
    vide.
- **Comportement :** un joueur non sélectionné est désactivé quand le maximum
  est atteint ; le parent décide de la sélection réelle.
- **Utilisé par :** `MatchSetupPage`.

#### `RoundInput`

- **Fichier :** `components/RoundInput.tsx`
- **Props principales :** `game`, `players`, `activePlayerIds?`, `disabled?`,
  `initialInput?`, `title?`, `submitLabel?`, `formId?`, `hideSubmit?`,
  `autoFocus?`, `onCancel?`, `onSubmit(input): boolean`.
- **Modes :**
  - **`points`** : un champ numérique obligatoire par joueur ;
  - **`hierarchy`** : `HierarchyOrderInput` ;
  - **`winner`** : choix radio du vainqueur, filtré sur les joueurs actifs si
    `activePlayerIds` est fourni ;
  - **`criteria`** : un seul tableau joueurs × critères. Chaque colonne affiche
    le libellé, les points et l’attribution. Les critères `each` utilisent une
    case à cocher ; les autres utilisent un champ numérique (`min=0`,
    `step=1`).
- **Comportement :**
  - construit uniquement le payload de la manche ;
  - réinitialise le formulaire si `onSubmit` renvoie `true` ;
  - conserve la saisie en cas d’échec ;
  - peut être soumis par un bouton externe grâce à `formId` et `hideSubmit` ;
  - `autoFocus` place le focus sur le premier champ ;
  - `onCancel` ajoute un bouton « Annuler ».
- **Utilisé par :** `MatchPage` (saisie) et `MatchHistory` (correction).

#### `HierarchyOrderInput`

- **Fichier :** `components/HierarchyOrderInput.tsx`
- **Props :** `players`, `order`, `onChange(order)`, `disabled?`.
- **Rendu :** liste ordonnée `ol`, rang, nom et poignée de déplacement.
- **Comportement :**
  - glisser-déposer au pointeur avec réordonnancement en direct ;
  - flèches haut/bas au clavier sur la poignée ;
  - annonce vocale `role="status"` après un déplacement ;
  - l’ordre de la liste définit les rangs, le premier étant premier.
- **Utilisé par :** `RoundInput` en mode `hierarchy`.

#### `MatchHistory`

- **Fichier :** `components/MatchHistory.tsx`
- **Props :** `game`, `match`, `players`, `onEditRound?`.
- **Rendu :**
  - compteur de manches ;
  - liste des manches, toujours dépliée, dans l’ordre des positions ;
  - pour chaque manche, joueurs triés par score de la manche selon
    `winning_direction`, départage par siège ;
  - en mode `hierarchy`, affichage du rang saisi plutôt que du score calculé.
- **Correction :**
  - bouton « Corriger » disponible seulement si la partie est `in_progress` et
    si `onEditRound` est fourni ;
  - le formulaire `RoundInput` est prérempli avec l’entrée de la manche ;
  - après succès, le focus revient au bouton de la manche corrigée ;
  - en cas d’échec, le formulaire reste ouvert.
- **Utilisé par :** `MatchPage`, dans le panneau Historique.

---

## 6. Hooks

Les hooks sont dans `src/presentation/hooks`. Ils lisent les repositories via
`useOptionalContainer()` et acceptent des dépendances injectables pour les tests.

| Hook | Rôle | Entrées principales | Sorties / effets |
|---|---|---|---|
| `useGames` | Catalogue et filtrage | `gameRepository?` | `games`, `filteredGames`, `searchQuery`, `playerCount`, `getGameById` |
| `usePlayers` | Joueurs locaux | `playerRepository?`, `newId?` | `players`, `error`, `addPlayer` |
| `useProfile` | Profil local | `profileRepository?` | `pseudo`, `suit`, `initial`, `saveProfile` |
| `useStartMatch` | Créer et persister une partie | `gameRepository?`, `matchRepository?`, `now?`, `newId?` | `startNewMatch`, `error` |
| `useResumableMatches` | Parties en cours ou en pause | `matchRepository?`, `gameRepository?` | `ResumeMatchEntry[]` |
| `useMatchHistory` | Parties terminées | aucun | `MatchHistoryEntry[]`, triées par `updated_at` décroissant |
| `useMatch` | Cycle de vie d’une partie | `matchId?`, repositories, `now?` | `match`, `game`, `totals`, `standings`, `error`, actions de manche et de statut |
| `useSwipe` | Geste horizontal | `onSwipeLeft?`, `onSwipeRight?`, `threshold?` | `onPointerDown`, `onClickCapture` |

### 6.1 Détails utiles

- **`useGames`** : le filtrage est délégué à `filterGames`. Le hook garde la
  recherche et le nombre de joueurs dans son état local.
- **`usePlayers`** : l’anti-doublon ignore casse, accents et espaces
  superflus. Si un joueur existe déjà, il est renvoyé sans être recréé.
- **`useProfile`** : pseudo par défaut `Alex`, famille par défaut `♠`
  (`DEFAULT_CARD_SUIT`). Le pseudo est nettoyé avant sauvegarde.
- **`useStartMatch`** : séparé de `useMatch` pour que la préparation ne charge
  jamais une partie existante par erreur.
- **`useResumableMatches`** : ignore les parties dont le jeu n’existe plus.
- **`useMatchHistory`** : lit `findAll()` et ne garde que `finished`.
- **`useMatch`** : enchaîne `addRound`, `updateRound`, `eliminateParticipant`,
  `finishMatch`, `pauseMatch`, `resumeMatch`, `abandonMatch` et `finalize`
  lorsque la condition de fin est atteinte. Il expose les calculs du domaine.
- **`useSwipe`** : seuil horizontal par défaut `48px`, geste vertical ignoré,
  clic neutralisé pendant `350ms` après un balayage.

### 6.2 Valeurs par défaut

`hooks/hookDefaults.ts` fournit :

- `defaultNow()` : date ISO ;
- `defaultNewId()` : `crypto.randomUUID()` ou identifiant de secours ;
- `getErrorMessage(error)` : message affichable pour une exception inconnue.

---

## 7. Conteneur, contexte et helpers

### 7.1 `ContainerProvider`

- **Fichier :** `ContainerProvider.tsx`
- Fournit un `Container` à tout l’arbre.
- Sans conteneur explicite, il compose le conteneur une seule fois avec
  `createContainer()`.
- Utilisé dans `main.tsx` et dans les tests avec un stockage mémoire.

### 7.2 `useContainer` / `useOptionalContainer`

- **Fichier :** `useContainer.ts`
- `useOptionalContainer()` renvoie le conteneur ou `null`.
- `useContainer()` lève une erreur explicite hors provider.
- Les hooks utilisent la version optionnelle pour rester testables avec des
  repositories injectés.

### 7.3 `gameLabels.ts`

Libellés français et formatage sans logique métier :

- `SCORING_KIND_LABELS`, `WINNING_DIRECTION_LABELS`, `RANKING_MODE_LABELS`,
  `END_CONDITION_LABELS`, `MATCH_STATUS_LABELS`, `ATTRIBUTION_LABELS`,
  `RULE_KEY_LABELS` ;
- `formatPlayerRange`, `formatGameCount`, `formatRounds`, `formatPoints`,
  `formatEndCondition`, `formatRoundLimit`, `formatCriterionAttribution`,
  `formatRuleKey`.

### 7.4 `gameVisuals.ts`

Correspondances purement visuelles :

- `gameSuit(game)` : `♦` points, `♠` hiérarchie, `♣` critères, `♥` vainqueur ;
- `gameAccent(game)` : `red`, `ink` ou `gold` ;
- `playerInitials(name)` : jusqu’à deux initiales ;
- `playerAccent(index)` : alternance `ink`, `red`, `gold` ;
- `formatShortDate`, `formatShortTime` : formats `fr-FR`.

### 7.5 `errorMessages.ts`

`formatMatchError(message, players, game)` remplace les identifiants techniques
cités entre guillemets par les noms de joueurs et les libellés de critères. La
fiche, la préparation et la partie l’utilisent pour rendre les erreurs du domaine
lisibles.

---

## 8. Matrice page × composant

Légende : **H** Accueil, **B** Bibliothèque, **F** Fiche, **P** Préparation,
**M** Partie, **R** Résultat, **C** Carnet, **Pr** Profil, **A** Amis.

| Composant | H | B | F | P | M | R | C | Pr | A |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `PageIntro` | ✓ | ✓ | — | ✓ | — | — | ✓ | ✓ | ✓ |
| `SectionHead` | ✓ | — | — | — | — | — | — | ✓ | — |
| `Button` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `Icon` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `BackButton` | — | — | ✓* | — | — | — | — | — | — |
| `EmptyState` | ✓ | ✓ | — | — | — | — | ✓ | — | — |
| `PlaceholderPanel` | — | ✓ | ✓ | — | — | — | ✓ | — | ✓ |
| `BottomSheet` | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | — |
| `GameCard` | — | ✓ | — | — | — | — | — | — | — |
| `PlayingCard` | ✓ | — | — | — | — | — | — | — | — |
| `RandomGameCard` | ✓ | — | — | — | — | — | — | — | — |
| `ResumeMatchBanner` | ✓ | — | — | — | — | — | — | — | — |
| `GameRulesContent` | — | — | ✓ | — | ✓** | — | — | — | — |
| `RulesModal` | — | — | — | — | ✓ | — | — | — | — |
| `RankingList` | — | — | — | — | — | ✓ | — | — | — |
| `PlayerSelector` | — | — | — | ✓ | — | — | — | — | — |
| `RoundInput` | — | — | — | — | ✓ | — | — | — | — |
| `HierarchyOrderInput` | — | — | — | — | ✓*** | — | — | — | — |
| `MatchHistory` | — | — | — | — | ✓ | — | — | — | — |
| `BottomNav` | App | App | App | — | — | — | App | App | — |
| `ErrorBoundary` | main | main | main | main | main | main | main | main | main |

\* Uniquement dans l’état « jeu introuvable ».  
\*\* Via `RulesModal`, donc indirectement depuis la partie.  
\*\*\* Via `RoundInput` en mode `hierarchy`.

---

## 9. Feuilles et overlays

Tous les overlays utilisent `BottomSheet`, sauf mention contraire. Ils sont
rendus dans un portail et n’interrompent pas la page sous-jacente.

| Écran | Déclencheur | Contenu | Comportement |
|---|---|---|---|
| Accueil | « Rejoindre » | Explication, champ code désactivé, QR désactivé, bouton désactivé | Placeholder serveur |
| Bibliothèque | « Filtres » | Filtres avancés non portés par le catalogue | Fermeture |
| Fiche | « Adapter » | Variantes, score cible, manches non configurables au-delà du catalogue | Fermeture |
| Partie | Icône livre | `RulesModal` avec `GameRulesContent` | Reprendre la partie |
| Partie | Icône menu | Reprendre, pause, terminer, abandonner, résultat selon statut | Fermeture après action |
| Partie | « Abandonner la partie » | Confirmation | « Oui, abandonner » / « Continuer à jouer » |
| Carnet | « Filtres » (parties terminées) | Filtres non disponibles | Fermeture |
| Profil | « Modifier le profil » | Formulaire pseudo + famille | Enregistrer / Annuler |

---

## 10. Règles de cohérence à préserver

1. **Une seule bibliothèque.** `GamesPage` est l’unique page de catalogue. Ne
   pas réintroduire de view switch liste/cartes ni de seconde page de jeux.
2. **Pas de badge dans le classement.** `RankingList` et la vue Scores
   utilisent le rang, le nom et le score ; la classe `.winner` suffit à
   distinguer le vainqueur.
3. **Ordre des scores.** L’historique d’une manche et la vue Scores suivent
   l’ordre des scores, avec le siège comme départage. L’ordre des sièges ne
   doit pas remplacer l’ordre des scores.
4. **Pas d’index séparé dans la préparation.** Le monogramme du joueur affiche
   les initiales ou le rang de sélection. La sélection inverse les couleurs.
5. **`criteria` = un tableau.** Les critères se saisissent dans un tableau
   joueurs × critères, avec cases à cocher pour `each` et champs numériques
   sinon.
6. **Les trois vues de partie.** `Saisie`, `Historique`, `Scores` restent des
   panneaux montés et masqués par `hidden` ; l’historique reste toujours
   déplié.
7. **Placeholders explicites.** Une fonction absente du domaine ne doit pas être
   simulée : utiliser `PlaceholderPanel`, désactiver les actions et expliquer
   pourquoi.
8. **Pas de logique métier dans l’UI.** Les scores, rangs, conditions de fin,
   doublons et transitions viennent du domaine ou des hooks.
9. **Accessibilité.** Conserver les libellés, les rôles ARIA, le focus visible,
   le piège de focus des feuilles et la neutralisation des animations.
10. **Documentation vivante.** Si un écran change, mettre à jour ce fichier en
    même temps que `docs/architecture.md` et les fiches de `docs/contenu.md`.

---

## 11. Vérifications

Commandes utiles après une modification d’interface :

```bash
npm run typecheck
npm run lint
npm run test:run
npm run build
```

Le pool Vitest par défaut peut manquer de mémoire ; utiliser si nécessaire :

```bash
npx vitest run --pool=vmThreads --maxWorkers=2
```

`npm run test:run` doit être lancé seul, sans le paralléliser avec `build`.

---

## 12. Ce que l’UI ne fait pas encore

Ces absences sont volontaires et visibles dans les placeholders :

- pas de compte distant, pas de synchronisation, pas de partage entre appareils ;
- pas de jonction par code ou QR ;
- pas de recommandation guidée ;
- pas de filtres avancés de bibliothèque ;
- pas de variantes, glossaire ou statistiques par jeu ;
- pas d’agenda, de groupes persistés ou d’amis ;
- pas de favoris, de paramètres de thème ou de gestion des données stockées ;
- pas de podium ni de badges de classement.

L’interface est prête à recevoir ces fonctions, mais ne les simule pas.
