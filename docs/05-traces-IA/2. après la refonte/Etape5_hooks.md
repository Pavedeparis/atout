# Hooks du projet (contenuV2, src/)

**Session ID:** ses_d6bc5f6f9ffeqKNJFbq4XHHVh7
**Created:** 20/12/2026 17:12:41
**Updated:** 20/12/2026 18:10:39

---

## User

comment gérer les hooks du projet? prends en compte les fichiers contenuV2 et ceux dans src/ mais pas le reste, proposes un plan d'action et lève les ambiguités s'il y en a, s'il y a des zones d'ombre poses des questions n'invente rien et prend aucune décision

---

## Assistant

## Ce que l’on constate (limité à `contenuV2.md` et `src/`)

- Les trois hooks existent déjà en tant que placeholders : `src/presentation/hooks/useGame.tsx`, `usePlayer.tsx`, `useMatch.tsx` (contenu actuel : `""`, aucun export).
- `App.tsx` est une coquille neutre et toutes les pages (`GamesPage`, `GamePage`, `MatchesPage`, `MatchPage`, `MatchSetupPage`, `HomePage`) sont vides. Aucun routeur, aucun contexte React, aucun store, aucun `ResultPage`.
- `src/container.ts` expose `createContainer(store?)` et `getContainer()` (singleton paresseux sans fonction de reset), avec `gameRepository`, `matchRepository`, `playerRepository`.
- Les repositories sont synchrones :
  - `GameRepository` : `findAll`, `findById` (lecture seule, copies).
  - `PlayerRepository` : `save`, `update` (upsert), `findById`, `findAll` — pas de `delete`.
  - `MatchRepository` : `save`, `findById`, `findPlaying`, `findPaused`, `findFinished`, `findAll` (exclut les `abandoned`).
  - `save` renvoie `void` : un échec d’écriture (`writeJson` → `false`) est silencieux côté repository.
- Les règles du domaine sont pures mais pas uniformes :
  - `filterGames(games, { search?, playerCount? })` ; `normalizeText`.
  - `canStartMatch` → `boolean` ; `createMatch` (exige `id`, `startedAt`, `game`, `players`, `params?`) et `pauseMatch`/`resumeMatch`/`finishMatch`/`finishMatchIfOver`/`abandonMatch` **lèvent** des `Error`.
  - `validateRound` → `string[]` ; `addRound`/`updateRound` lèvent des `Error`.
  - `addEvent` lève des `Error` ; `computeMatchState`, `isEndConditionReached`.
- Aucun générateur d’`id` ni d’horloge (`startedAt`/`updatedAt`) n’existe dans `src/`.
- `contenuV2.md` décrit les hooks comme « setter et getter pour les fonctions des repositories », intermédiaires entre écrans, règles et repositories, avec :
  - `usegames.ts` : liste des jeux, requête de recherche, jeux filtrés, récupération d’un jeu par ID ;
  - `useplayer.ts` : liste des joueurs, ajout d’un joueur (suppression/modification « plus tard ») ;
  - `usematch.ts` : cycle de vie d’une partie (début, déroulement, fin).

---

## Zones d’ombre / questions

### 1. Nommage et fichiers
1. `contenuV2` cite `usegames.ts`, `useplayer.ts`, `usematch.ts` ; `src/` contient `useGame.tsx`, `usePlayer.tsx`, `useMatch.tsx`. Faut-il conserver les noms existants ou s’aligner sur `contenuV2` ? Le hook jeux s’appelle-t-il `useGame` ou `useGames` ? Et `.ts` ou `.tsx` ?
2. Le périmètre couvre-t-il uniquement les 3 hooks (+ tests ?), ou aussi leur branchement (provider/contexte, `App`, pages) ? Rien ne consomme encore les hooks.

### 2. Accès aux repositories et partage d’état
3. Comment les hooks récupèrent-ils les repositories :
   - appel direct à `getContainer()` ;
   - injection via un contexte React (à créer, absent de `src/` et de `contenuV2`) ;
   - repository/container passé en paramètre du hook (avec `getContainer()` par défaut) ?
4. Plusieurs composants peuvent-ils monter le même hook simultanément ? Si oui, faut-il un état partagé/abonné pour que l’ajout d’un joueur ou la sauvegarde d’une partie se reflète partout, ou chaque instance garde-t-elle son état local ? Y a-t-il une attente de synchronisation multi-onglets ?

### 3. Contrat de `useGame`
5. Le filtrage doit-il exposer seulement la recherche, ou aussi `playerCount` (déjà supporté par `filterGames`) ?
6. La « récupération d’un jeu par son ID » est-elle une fonction de lecture ponctuelle (`findById`) ou un état de jeu sélectionné ?
7. Forme du retour (objet vs tuple) et noms des propriétés/fonctions non précisés par `contenuV2`.

### 4. Contrat de `usePlayer`
8. L’ajout prend-il un `Player` complet (id fourni par l’appelant) ou seulement un nom avec génération d’id dans le hook ?
9. Faut-il valider le nom (vide, doublon) dans le hook ? Aucune règle de validation n’existe dans le domaine pour `Player`.
10. Que faire d’un échec de persistance silencieux (`save` retourne `void`) : l’exposer dans le hook ou le laisser ignoré ?

### 5. Contrat de `useMatch`
11. Le hook est-il global (cycle de vie sans id) ou lié à une partie (`useMatch(matchId)`) ?
12. Qui expose les listes de parties (`findAll`, `findPlaying`, `findPaused`, `findFinished`) attendues par `MatchesPage` ? `contenuV2` ne les attribue explicitement à aucun hook. Y a-t-il un hook ou une fonction dédiée ?
13. Quelles opérations exposer exactement :
    - démarrage : `canStartMatch` + `createMatch` ;
    - manches : `validateRound`, `addRound`, `updateRound` ;
    - événements : `addEvent` ;
    - pause / reprise / abandon : `pauseMatch`, `resumeMatch`, `abandonMatch` ;
    - fin : `finishMatchIfOver` et/ou `finishMatch` (et éventuellement saisie des `finalFields` / `finalEntries`) ?
    « Déroulement » et « fin de partie » ne permettent pas de trancher.
14. Qui fournit `id` de partie, `startedAt` et `updatedAt` ? (`crypto.randomUUID()` / `Date` dans le hook, paramètres injectés, ou fournis par l’écran ?)
15. Le hook expose-t-il l’état calculé (`computeMatchState` : totaux, classement, éliminés) ou seulement le `Match` brut, les pages appelant `scoringRules` elles-mêmes ?
16. Chaque opération sauvegarde-t-elle automatiquement via `matchRepository.save`, et le hook met-il à jour son état local ?
17. Gestion des erreurs : les règles lèvent des `Error`, `validateRound` renvoie `string[]`. Les hooks laissent-ils remonter, ou exposent-ils une erreur/des résultats de validation ?

### 6. Tests et conventions
18. Faut-il écrire des tests de hooks (`@testing-library/react` + `jsdom` sont déjà configurés) ? Avec quel niveau de couverture ?
19. Forme de l’API à retenir (objet `{ ... }` ou tuple `[state, actions]`, noms des actions) — non spécifiée.

---

## Plan d’action proposé (à ajuster après vos réponses)

1. **Trancher les points ci-dessus** (nommage, périmètre, injection, contrats, responsabilités des hooks vs pages).
2. **Définir les contrats** des trois hooks (types d’entrée/sortie, actions, erreurs) et, si retenu, le mécanisme d’injection/partage.
3. **Implémenter le hook jeux** : lecture du catalogue via `gameRepository`, état de recherche, liste filtrée via `filterGames`, lecture par id via `findById`.
4. **Implémenter le hook joueurs** : liste via `findAll`, ajout via `save` (selon la décision sur l’id et la validation).
5. **Implémenter le hook parties** : orchestration des règles choisies (`matchRules`, `roundRules`, `eventRules`, éventuellement `scoringRules`) puis persistance via `matchRepository`, selon les opérations retenues.
6. **Si retenu** : câbler l’injection (contexte/provider ou défaut `getContainer`) et les exports nécessaires, sans toucher aux pages si elles sont hors périmètre.
7. **Ajouter les tests** des hooks avec un stockage de test (`createContainer(createMemoryStorage())` ou injection directe), si les tests font partie du périmètre.
8. **Vérifier** avec les scripts existants : `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run build`.

Aucun fichier n’a été modifié. Envoyez-moi vos réponses aux points ci-dessus (même partielles) et je préciserai le plan sans rien décider à votre place.

---

## User

propose les hooks cohérents avec le projet (en ne prenant pas en compte les placeholders existants) 

---

## Assistant

## Proposition de conception

Trois hooks, un par entité/repository, dans `src/presentation/hooks/` :

| Fichier | Hook | Repository utilisé |
|---|---|---|
| `useGames.ts` | `useGames` | `GameRepository` |
| `usePlayer.ts` | `usePlayer` | `PlayerRepository` |
| `useMatch.ts` | `useMatch` | `MatchRepository` |

Principes retenus pour rester cohérent avec `contenuV2.md` et `src/` :

- **Injection optionnelle du repository** : `repository = getContainer().<repository>`. Les hooks restent utilisables directement dans les écrans, et testables avec `new LocalStorage*Repository(createMemoryStorage())` ou un faux repository, sans contexte React à créer.
- **Getters/setters synchrones** : les repositories le sont, donc pas d’état `loading` ni de promesses.
- **État local initialisé depuis le repository**, puis rechargé depuis le repository après chaque écriture (`save`) : l’état affiché reflète le stockage, pas une copie optimiste.
- **Les règles restent dans le domaine** : les hooks ne réimplémentent aucun calcul ; ils appellent `filterGames`, `createMatch`, `addRound`, `computeMatchState`, etc.
- **Génération des identifiants et des dates dans les hooks** (`crypto.randomUUID()`, `new Date().toISOString()`), pour que les écrans n’aient pas à les fabriquer.
- **Erreurs domaine propagées** : les fonctions qui lèvent (`createMatch`, `addRound`…) lèvent à travers le hook ; les fonctions de validation pures (`validateRound`, `canStartMatch`) sont exposées pour que les formulaires affichent les erreurs avant d’agir.

---

### 1. `useGames.ts`

```ts
export interface UseGamesResult {
  games: Game[];
  search: string;
  setSearch: (value: string) => void;
  playerCount: number | undefined;
  setPlayerCount: (value: number | undefined) => void;
  filteredGames: Game[];
  getGameById: (id: ID) => Game | null;
}

export function useGames(
  gameRepository: GameRepository = getContainer().gameRepository,
): UseGamesResult;
```

Comportement :
- `games` : `gameRepository.findAll()` (catalogue immuable, calculé avec `useMemo`).
- `search` / `setSearch` : requête de recherche.
- `playerCount` / `setPlayerCount` : proposé en plus par rapport à `contenuV2`, car `filterGames` accepte déjà `{ search, playerCount }`. Facile à retirer si non souhaité.
- `filteredGames` : `filterGames(games, { search, playerCount })`.
- `getGameById` : délègue à `gameRepository.findById(id)` (`Game | null`).

---

### 2. `usePlayer.ts`

```ts
export interface UsePlayerResult {
  players: Player[];
  addPlayer: (name: string) => Player;
}

export function usePlayer(
  playerRepository: PlayerRepository = getContainer().playerRepository,
): UsePlayerResult;
```

Comportement :
- `players` : état initialisé par `playerRepository.findAll()`.
- `addPlayer(name)` :
  - nettoie le nom (`trim`) et refuse un nom vide (`Error`), car `createMatch` refuse ensuite les joueurs au nom vide ;
  - crée `{ id: crypto.randomUUID(), name }` ;
  - appelle `playerRepository.save(player)` puis recharge `players` depuis `findAll()` ;
  - retourne le joueur créé.
- Pas de `update`/`delete` à cette étape (« plus tard » dans `contenuV2`, et le repository n’a pas de suppression).

---

### 3. `useMatch.ts`

Un seul hook contrôleur pour le cycle de vie, les listes et la partie courante :

```ts
export type NewRound = Omit<Round, 'n'>;

export type NewGameEvent =
  | { kind: 'eliminated'; playerId: ID; round?: number }
  | { kind: 'returned'; playerId: ID; round?: number }
  | { kind: 'note'; text: string; round?: number };

export interface StartMatchInput {
  game: Game;
  players: Player[];
  params?: Record<ID, ParamValue>;
}

export interface MatchLists {
  playing: Match[];   // findPlaying
  paused: Match[];    // findPaused
  finished: Match[];  // findFinished
  all: Match[];       // findAll (hors abandonnées)
}

export interface UseMatchResult {
  match: Match | null;
  computedState: ComputedState | null;
  lists: MatchLists;

  refreshLists: () => void;
  loadMatch: (id: ID) => Match | null;

  canStartMatch: (game: Game, playerCount: number) => boolean;
  startMatch: (input: StartMatchInput) => Match;

  validateRound: (round: Round) => string[];
  addRound: (input: NewRound) => Match;
  updateRound: (round: Round) => Match;
  addEvent: (input: NewGameEvent) => Match;

  pause: () => Match;
  resume: () => Match;
  finish: () => Match;
  abandon: () => Match;
}

export function useMatch(
  matchRepository: MatchRepository = getContainer().matchRepository,
): UseMatchResult;
```

Comportement :

- **État** : `match` vaut `null` au départ (aucune partie sélectionnée) ; `lists` est initialisé depuis `findPlaying/findPaused/findFinished/findAll`. `computedState` vaut `computeMatchState(match)` si une partie est chargée, sinon `null`.
- **`loadMatch(id)`** : lit `findById(id)`, met à jour `match` (ou `null` si introuvable). Pas de chargement automatique par id, puisque le projet n’a pas encore de routeur ; un écran appelle `loadMatch` avec l’id qu’il détient.
- **`startMatch`** : fabrique `id` et `startedAt`, appelle `createMatch({ id, game, players, params, startedAt })` (qui valide déjà jeu, paramètres et joueurs), sauvegarde, rafraîchit les listes, définit `match` comme partie courante et la retourne.
- **`canStartMatch`** : simple délégation à la règle du domaine, utile pour activer/désactiver un bouton.
- **`addRound`** : construit une `Round` avec `n = match.rounds.length + 1` à partir de `NewRound`, appelle `addRound`, puis `finishMatchIfOver`, sauvegarde et met à jour `match` et les listes.
- **`updateRound`** : appelle `updateRound` puis `finishMatchIfOver`, sauvegarde, met à jour.
- **`addEvent`** : fabrique `id` et `at`, appelle `addEvent` puis `finishMatchIfOver`, sauvegarde, met à jour. Cela permet la fin automatique `lastStanding` après un événement.
- **`pause`, `resume`, `finish`, `abandon`** : appellent la règle correspondante avec `new Date().toISOString()`, sauvegardent, mettent à jour `match` et les listes. `finish` reste la fin manuelle ; `abandon` retire la partie des listes mais laisse `match` consultable.
- **`validateRound(round)`** : expose `validateRound(match, round)` pour les formulaires, sans sauvegarde. Lève si aucune partie n’est chargée.
- **`refreshLists()`** : relit les quatre méthodes du repository ; utile au retour sur `MatchesPage` ou après une modification externe.
- Si aucune partie n’est chargée, les actions de déroulement lèvent `Error('Aucune partie chargée.')`.

---

## Points de la proposition à confirmer

1. **Fin automatique** : enchaîner `finishMatchIfOver` après `addRound`, `updateRound` et `addEvent` (et pas après `pause`/`resume`). C’est une décision de flux, pas imposée par `contenuV2`.
2. **`addPlayer`** : prend un `name` et génère l’id (plutôt qu’un `Player` complet fourni par l’écran).
3. **`playerCount` dans `useGames`** : ajout proposé, non listé dans `contenuV2`.
4. **Génération des id/dates** : native (`crypto.randomUUID`, `Date`) sans injection ; si des tests déterministes sont souhaités, on peut ajouter des fabriques optionnelles.

## Limites connues (non résolues par les hooks seuls)

- **Échec silencieux d’écriture** : `save` renvoie `void` et les repositories n’exposent pas l’échec de `writeJson`. Les hooks rechargent l’état depuis le repository après écriture, mais ne peuvent pas signaler l’échec sans faire évoluer le contrat des repositories.
- **Instances multiples** : chaque hook a son propre état local. Deux composants qui montent `usePlayer` ou `useMatch` séparément ne se synchronisent pas automatiquement ; il faut un remontage ou `refreshLists()`. Pas de store ni de contexte prévu dans `contenuV2`.
- **`finalFields` / `finalEntries`** : aucune règle de domaine ne les gère actuellement ; le hook ne les expose pas.

## Plan d’action proposé

1. Créer `src/presentation/hooks/useGames.ts` avec `UseGamesResult` et `useGames`.
2. Créer `src/presentation/hooks/usePlayer.ts` avec `UsePlayerResult` et `usePlayer`.
3. Créer `src/presentation/hooks/useMatch.ts` avec les types associés et `useMatch`.
4. Ajouter les tests des trois hooks (`useGames.test.ts`, `usePlayer.test.ts`, `useMatch.test.ts`) avec `renderHook` et des repositories adossés à `createMemoryStorage()`.
5. Vérifier avec `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run build`.

Aucun fichier n’a été modifié. Dites-moi si les points à confirmer vous conviennent ou ce que vous voulez ajuster avant toute implémentation.

---

## User

tout me va sauf l'ajout des tests pour les hooks, n'ajoute aucun test, et poiur le point à confirmer tout va sauf le playercount dans usegames, explique pourquoi ici et pourquoi faire ? 

---

## Assistant

## Pourquoi `playerCount` était dans ma proposition

Je l’avais ajouté parce que la fonction domaine existante `filterGames(games, query)` accepte déjà `query.playerCount`, avec la vérification `participants.min/max`. J’ai donc prolongé cette capacité du domaine dans l’API du hook, alors que `contenuV2.md` limite `useGames` à :

- la liste des jeux ;
- la requête de recherche ;
- les jeux filtrés ;
- la récupération d’un jeu par son ID.

`playerCount` était donc une anticipation de ma part, pas une exigence de `contenuV2`.

## Que faire

- **Retirer `playerCount` et `setPlayerCount` de `useGames`**.
- `filteredGames` appelle simplement `filterGames(games, { search })`.
- Si un écran a besoin plus tard de filtrer par nombre de joueurs, ce sera un ajout localisé : soit ajouter cet état au hook, soit appeler `filterGames` avec `playerCount` côté page. Le domaine n’a pas besoin de changer.

```ts
export interface UseGamesResult {
  games: Game[];
  search: string;
  setSearch: (value: string) => void;
  filteredGames: Game[];
  getGameById: (id: ID) => Game | null;
}
```

## Plan final ajusté

1. Créer `src/presentation/hooks/useGames.ts` — sans `playerCount`.
2. Créer `src/presentation/hooks/usePlayer.ts`.
3. Créer `src/presentation/hooks/useMatch.ts`.
4. **Aucun fichier de test ajouté** et aucune étape de test dans le plan.
5. Vérifier avec `npm run typecheck`, `npm run lint` et `npm run build`.

Les autres points confirmés restent inchangés (injection du repository via `getContainer()` par défaut, `addPlayer(name)` avec id généré, fin automatique après `addRound`/`updateRound`/`addEvent`, génération native des id et dates). Aucun fichier n’a été modifié.

---

## User

concernant playercount je dis pas que je le veux pas, je veux juste comprendre pourquoi tu veux l'ajouter ici et pour quelle raison/ fonctionnalité? ça aurait quel impact pour el code?  

---

## Assistant

## Pourquoi je l’avais mis dans `useGames`

Deux éléments du projet le suggèrent :

1. **Le domaine le prévoit déjà** : `filterGames` dans `src/domain/rules/gameRules.ts` a la signature :
   ```ts
   filterGames(games, { search?: string; playerCount?: number })
   ```
   et filtre sur `participants.min` / `participants.max`. `contenuV2.md` le décrit même (ligne 69) comme « filtre les jeux en fonction du nombre de joueurs ».
2. **`useGames` est le hook du catalogue et du filtrage** (ligne 170) : il est décrit comme le point d’accès des pages catalogue/détail aux jeux et au filtrage. C’est donc l’endroit naturel pour exposer ce critère aux écrans, plutôt que de laisser une page appeler `filterGames` elle-même.

## Pour quelle fonctionnalité concrète

Cela servirait à **filtrer le catalogue selon le nombre de joueurs**, par exemple :

- sur `GamesPage` / `MatchSetupPage` : l’utilisateur indique « on joue à 4 » et la liste ne montre que les jeux compatibles (`min ≤ 4 ≤ max`) ;
- combiné avec la recherche texte : « jeux contenant *tarot* jouables à 4 ».

Sans ce critère, seul le filtre texte est exposé par `useGames`.

## Impact sur le code si on le garde

Uniquement dans `useGames.ts`, et c’est très localisé :

```ts
const [playerCount, setPlayerCount] = useState<number | undefined>(undefined);

const filteredGames = useMemo(
  () => filterGames(games, { search, playerCount }),
  [games, search, playerCount],
);
```

- **Contrat du hook** : ajoute `playerCount: number | undefined` et `setPlayerCount` à `UseGamesResult`.
- **Comportement** : `undefined` = pas de filtre ; une valeur invalide (non entière, `< 1`) fait renvoyer `[]` par `filterGames` ; un nombre valide filtte selon `participants.min/max`.
- **Aucun impact** sur les repositories, les règles, `gameRules.ts`, `container.ts` ou les autres hooks. Les tests existants de `filterGames` couvrent déjà ce cas.
- **Aucun impact sur les écrans** qui n’utilisent pas ces champs : ils peuvent simplement les ignorer.
- **Inconvénient** : `contenuV2.md` ne liste pour `useGames` que « requête de recherche / jeux filtrés », donc c’est une anticipation de ma part (même si le domaine est prêt). Si on le retire maintenant, l’ajouter plus tard est additif et sans rupture dans le contrat du hook.

Les deux options sont cohérentes :

- **le garder** : le hook expose tout le potentiel déjà implémenté dans `filterGames` ;
- **le retirer** : le hook reste strictement aligné sur la liste de `contenuV2`, et le filtre par nombre de joueurs pourra être ajouté quand un écran en aura réellement besoin.

Aucun fichier n’a été modifié. Dites-moi laquelle des deux vous préférez.

---

## User

et le playercount ne serait pas utilisé ailleurs? parce que si c'est basé que sur les filtres il y en aura bien plus plus tard, et il risque d'y avoir toute sorte de filtres basé sur autre chose que les jeux (joueurs par exemple, ou historique de parties) donc c'est pour ça, j'essaie de voir au long terme

---

## Assistant

## `playerCount` est déjà utilisé ailleurs — mais pas comme « filtre global »

Oui, il existe déjà indépendamment de `useGames` :

- `canStartMatch(game, playerCount)` dans `matchRules` vérifie qu’une partie peut démarrer avec ce nombre de joueurs ; c’est exposé par `useMatch.canStartMatch`.
- Sur un écran de préparation de partie, le sélecteur « nombre de joueurs » peut donc servir à deux choses distinctes :
  1. filtrer le catalogue des jeux compatibles (`useGames`) ;
  2. valider le démarrage via `createMatch` / `canStartMatch` (`useMatch`).
- Pour l’historique, un éventuel filtre « parties à 4 » porterait sur `match.players.length` : c’est un critère propre aux parties, pas le même que `game.participants` dans `useGames`. Même nom, objets métier différents.

`playerCount` dans `useGames` n’est donc pas une tentative de filtre universel : c’est un critère propre à l’entité `Game` (`participants.min/max`).

## Vision long terme : filtres par entité, pas de moteur générique

Les filtres futurs n’auront pas tous la même forme :

| Domaine | Critères probables | Où les définir | Hook consommateur |
|---|---|---|---|
| Jeux | recherche texte, nombre de joueurs, futurs critères de fiche | `filterGames(games, GamesQuery)` dans `gameRules` | `useGames` |
| Joueurs | nom, etc. | futur `filterPlayers(players, PlayersQuery)` dans `playerRules` | `usePlayer` |
| Parties / historique | statut, dates, jeu, joueurs, nombre de joueurs, nb de manches… | futur `filterMatches(matches, MatchesQuery)` dans `matchRules` ou un fichier de règles dédié | `useMatch` (sur ses listes) |

Points clés pour que ça tienne dans le temps :

- **Un objet de critères typé par entité** (`GamesQuery`, `PlayersQuery`, `MatchesQuery`) et une fonction pure par entité. `filterGames` fonctionne déjà comme ça avec `{ search?, playerCount? }` ; lui ajouter des champs plus tard est additif.
- **Un filtre transverse comme « parties jouées par X »** reste un critère de `MatchesQuery` (`playerId`), traité par `filterMatches` sur `match.players`. `useMatch` n’a pas besoin de dépendre de `usePlayer`.
- **Pas de moteur de filtres générique/DSL** (`Filter<T>`, registre de prédicats, etc.) : les critères sont différents par entité et le domaine est constitué de fonctions pures simples. L’introduire maintenant complexifierait sans besoin réel. On pourra factoriser seulement si une duplication concrète apparaît.
- **Les hooks ne partagent pas d’état de filtre global** : chaque écran compose les hooks dont il a besoin. Si `useGames` accumule beaucoup de critères, sa forme pourra évoluer vers un objet `query` + `setQuery` plutôt qu’une multiplication de `setX`.

## Ce que cela implique pour `useGames`

- **Garder `playerCount` maintenant** : c’est un critère réel de `Game`, déjà supporté et testé côté domaine ; l’exposer dans `useGames` évite qu’un écran appelle `filterGames` directement.
- **Le retirer maintenant** : le hook reste strictement sur `search`, et l’ajouter plus tard ne casserait rien (ajout de champs au retour du hook).

Dans les deux cas, le plan d’implémentation est identique et sans tests ajoutés. Aucun fichier n’a été modifié.

---

## User

ok alors si on revient sur le chemin initial, je valide ce que tu avais proposé, comme dit je ne valide pas l'ajout de test mais par contre j'autorise playercount, implémente le code en ne touchant qu'aux fichiers concernés et rien d'autres, quand tu as fini, fais une liste des fichiers modiifiés/crés/supprimés

---

## Assistant

Implémentation terminée, sans aucun test ajouté.

## Fichiers créés
- `src/presentation/hooks/useGames.ts` — catalogue, recherche, filtre `playerCount`, jeux filtrés, `getGameById`.
- `src/presentation/hooks/usePlayer.ts` — liste des joueurs et `addPlayer(name)` avec génération d’id.
- `src/presentation/hooks/useMatch.ts` — listes, chargement, démarrage, manches, événements, pause/reprise, fin manuelle/abandon, fin automatique après manche ou événement, état calculé.

## Fichiers supprimés
- `src/presentation/hooks/useGame.tsx` (placeholder)
- `src/presentation/hooks/usePlayer.tsx` (placeholder)
- `src/presentation/hooks/useMatch.tsx` (placeholder)

## Fichiers modifiés
- Aucun.

## Vérifications
- `npm run typecheck` : OK
- `npm run lint` : OK
- `npm run build` : OK
