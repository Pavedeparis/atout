# Règles métier jeux et matchs

**Session ID:** ses_d8bb109cfffetHToQIutB2iHr0
**Created:** 14/12/2026 12:27:41
**Updated:** 14/12/2026 13:45:12

---

## User

Règles de la session :
- Objectif unique : créer les règles métier pour les jeux, les matchs, le comptage de score et les tours. Avant toute chose, lis le fichier contenuV2.md pour comprendre la requête dans son contexte et résume en 10 lignes ce que tu as compris, liste les ambiguïtés et pose-moi des questions et attends ma réponse avant d’écrire du code. 
- Hors périmètre : tout le reste 
- Fichier référentiel : contenuV2.md (ne n’inspire pas de contenuV1.md)
- Fichiers que tu peux modifier : gameRules, matchRules , scoringRules, roundRules
- Fichiers interdits : tout le reste (notamment types.ts qui est vérrouillé).
Surtout il ne faut pas inventer ni fichier, ni type, ni dépendance, ni règle métier.  Si tu dois supposer quelque chose, tu écris « HYPOTHÈSE: » et tu t'arrêtes. Tu ne refactorises rien que je n'ai pas demandé. 

---

## Assistant

I'll start by reading the reference file to understand the request.

---

## Assistant

Now let me examine the existing (empty) rules files and the locked types.

---

## Assistant

Let me check the rest of the domain layer and any existing usage of the rules, to avoid inventing signatures.

---

## Assistant

## Ce que j’ai compris (10 lignes)

1. Le périmètre est strictement limité à `gameRules.ts`, `matchRules.ts`, `roundRules.ts` et `scoringRules.ts` ; `types.ts` et tout le reste sont figés.
2. `gameRules` doit normaliser le texte pour la recherche, puis filtrer les jeux, notamment par nombre de joueurs, avec une signature annoncée `filterGames(games, query)`.
3. `matchRules` doit vérifier qu’une partie peut démarrer, créer une partie, gérer les transitions `playing/paused/finished/abandoned`, et contrôler le nombre de joueurs ainsi que `min < max`.
4. Le nombre de manches doit passer par `Params` ; le modèle V2 ne prévoit pas de champ dédié dans `Match`.
5. `roundRules` doit valider les saisies de manche selon les critères de la fiche, avec `validateRound` et `updateRound`.
6. `scoringRules` doit calculer les mouvements de compteurs d’une manche, détecter la fin de partie et produire le classement final.
7. Le modèle est piloté par les données de `Game` : `participants`, `params`, `roundPlan`, `tracks`, `fields`, `scoring`, `checks`, `end`, `ranking`.
8. `Match` porte l’état : `params`, `players`, `rounds`, `entries`, `events`, `finalEntries`, `status`, `startedAt`, `endReason`.
9. Les règles doivent rester pures et génériques, sans UI, sans stockage et sans dépendance d’infrastructure.
10. `types.ts` ne définit ni les signatures, ni la stratégie d’erreur ; `ComputedState` est le seul type d’état calculé existant.

---

## Ambiguïtés et questions

### 1. Contrat commun des quatre fichiers
Aucune signature n’est fournie à part `filterGames(games, query)`.

- Fonctions pures et immuables retournant de nouveaux objets, ou mutations ?
- Erreurs : exception, booléen, tableau de messages, ou objet résultat ?
- Les identifiants et dates sont-ils injectés (`id`, `startedAt`, `updatedAt`) pour rester déterministes, ou générés dans les règles ?
- Peut-on définir des types locaux non exportés (par exemple pour un résultat de validation), ou faut-il n’utiliser que les types de `types.ts` ?

**HYPOTHÈSE proposée :** fonctions pures et immuables ; `id` et `startedAt` reçus par `createMatch` ; `updatedAt` reçu par les transitions ; erreurs par exception ; `validateRound` retourne une liste de messages. À confirmer.

### 2. `filterGames` et normalisation
La phrase décrit à la fois une recherche texte et un filtrage par nombre de joueurs, mais la signature ne montre qu’un `query`.

- `query` est-il :
  - **A.** un texte de recherche, avec un troisième paramètre optionnel pour le nombre de joueurs ;
  - **B.** un objet `{ text?: string; playerCount?: number }` ;
  - **C.** uniquement le texte, le filtre joueurs étant une autre fonction ?
- La recherche porte-t-elle sur `name` seulement, ou aussi `id` et `description` ?
- `normalizeText` doit-il être exporté ?
- Les tirets et apostrophes doivent-ils être **remplacés par un espace** (pour que `trou-du-cul` corresponde à `trou du cul`) ou **supprimés** ?
- Les bornes de joueurs sont-elles inclusives (`min <= n <= max`) ?

### 3. `canStartMatch`
Le nom exact n’est pas donné, seul le comportement est décrit.

- Signature attendue : `canStartMatch(game, playerCount)` ?
- Retour : `boolean`, ou résultat avec raison du refus ?
- `playerCount` est-il un `number`, ou une `string` venant d’un input HTML à parser strictement comme entier ?
- Que faire si la fiche elle-même est incohérente (`min > max`) ?

### 4. `createMatch`
- Entrées exactes : `{ id, game, players, params, startedAt }` ? Ou seulement `gameId` + un `Game` séparé ?
- `params` : `Record` complet obligatoire, ou partiel complété avec les valeurs `default` de la fiche ?
- Faut-il valider chaque paramètre (`number` avec min/max, `boolean`, `choice` dans ses options) ?
- « Saisir le nombre de manches à travers `Params` » : simple stockage, ou validation d’un paramètre précis ? Si précis, lequel (`nbManches` ? celui référencé par `end.roundCount` ?) ?
- Vérifie-t-on l’unicité des `players.id` et la validité des noms ?
- État initial : `status: 'playing'`, `rounds: []`, `events: []`, `finalEntries: []`, `updatedAt` absent, `endReason` absent ?
- « Vérifier que min est < à max » : cela concerne uniquement `participants`, ou aussi les `params`, `tracks` et `fields` ? Est-ce une validation de fiche séparée ?
- La ligne 86 de `contenuV2.md` est incomplète : « les parties finished et ». Que devait-elle dire ?

### 5. Transitions `pauseMatch` / `resumeMatch` / `finishMatch` / `abandonMatch`
- Transition invalide : exception, no-op, ou résultat d’erreur ?
- `updatedAt` est-il mis à jour automatiquement ou fourni en paramètre ?
- `finishMatch` met-il `endReason: 'manual'` par défaut ? Comment produit-on `'auto'` depuis une fin détectée par `scoringRules` ?
- `abandonMatch` doit-il renseigner `endReason` ?
- Une partie `finished` ou `abandoned` est-elle définitivement non modifiable (`validateRound`/`updateRound` refusés) ?

### 6. Cycle de vie des manches
`contenuV2.md` cite `validateRound` et `updateRound`, mais aucune fonction de création de manche.

- Qui crée `Round { n, entries, startedAt }` ?
  - **A.** `validateRound` crée et ajoute la manche à partir des entrées ;
  - **B.** `updateRound` crée la manche si elle n’existe pas ;
  - **C.** une fonction `addRound` supplémentaire est attendue, bien que non listée ;
  - **D.** l’UI crée la manche, les règles ne font que valider.
- `updateRound` remplace-t-il le `Round` entier ou seulement ses `entries` ? Exige-t-il que le `n` existe déjà ?
- `Round.n` doit-il être consécutif depuis 1 ? Trie-t-on les manches par `n` ou par ordre du tableau ?
- `dealerId`, `cards` et `roundPlan.cardsPerRound` (formule en `string`) sont-ils dans le périmètre ? Qui les calcule ?
- Le mode `roundPlan.mode: 'live'` est-il dans le périmètre ? Si oui, où stocke-t-on les ajustements directs, puisqu’il n’y a pas de `Round` ?

### 7. `validateRound`
- « Type de round » signifie-t-il `Field.kind` ? Le modèle V2 n’a plus les anciens modes de round.
- Règles de validation à confirmer :
  - `number` : valeur finie, entière, min/max inclusifs, `NumOrParam` résolu ;
  - `boolean` : booléen strict ;
  - `rank` : entier de 1 à N, un rang par joueur, unicité si `allowTies: false`, doublons autorisés sinon ;
  - `exclusive` : `targetId` absent, `value` = id du joueur désigné ou `null`, `required` respecté ;
  - `note` : chaîne ;
  - `scope: 'player'` : `targetId` obligatoire et connu ; `scope: 'round'` : `targetId` absent ;
  - `optional` : absence tolérée ; champ obligatoire absent = erreur ;
  - doublons `fieldId + targetId`, `fieldId` inconnu, entrées hors phase.
- `validateRound` doit-il aussi évaluer les `checks` (voir question 8) ?
- Retour attendu : `boolean`, `string[]`, ou objet avec erreurs/avertissements ?
- Faut-il exiger tous les champs obligatoires de la phase visée, ou seulement valider les entrées fournies ?

### 8. `checks.expr` — point bloquant
Aucun parseur ni dépendance n’existe. `Check.expr` est une chaîne dont le langage n’est pas défini dans `contenuV2.md`.

- Les `checks` sont-ils dans le périmètre de cette étape ?
- Si non : je les ignore et `ComputedState.checkFailures` reste vide. Confirmer que ce n’est pas considéré comme une règle métier manquante.
- Si oui :
  - quelle grammaire exacte ?
  - quelles variables (`all.<champ>`, `round.cards`, etc.) ?
  - que faire si `round.cards` est absent ?
  - comment distinguer `error` bloquant et `warning` non bloquant ?

### 9. `scoringRules` — API et calcul
- API attendue : une fonction principale `computeMatchState(game, match): ComputedState`, ou plusieurs fonctions séparées (`computeRoundScores`, `computeTotals`, `isMatchOver`, `computeRanking`) ?
- `Scoring.custom` : aucun registre n’existe dans `types.ts`. Le jeu Scopa contient quatre `scorerId` personnalisés.
  - **A.** ignorer ces règles (score 0) ;
  - **B.** lever une erreur ;
  - **C.** implémenter les `scorerId` connus, mais il faut alors la règle métier exacte ;
  - **D.** ajouter un registre en paramètre, ce qui implique un nouveau type.
- Valeur absente : `add` ajoute 0 ? `set` ignore la règle ou remet à 0 ?
- Source `boolean` : `true` = 1 et `false` = 0 ?
- `rankTable` : `points[rank - 1]`, et hors bornes = 0 ou erreur ?
- `exclusiveBonus` : points au joueur désigné uniquement, 0 aux autres ?
- Champ `scope: 'round'` utilisé dans une règle par joueur : même valeur pour tous, ou interdit ?
- `track.min` / `track.max` : les totaux sont-ils bornés (clampés), ou ces bornes sont-elles seulement informatives ?
- `Scoring.kind: 'none'` avec des `tracks` : les totaux valent-ils les valeurs initiales ?
- Les règles de `scoring.rules` s’appliquent-elles dans l’ordre du tableau (important pour `set` puis `add`) ?

### 10. Fin de partie
- `roundCount` : compte-t-on `rounds.length` ou `max(n)` ? `perPlayer` = `n × nombre de joueurs` (tous, ou seulement les non-éliminés) ?
- `trackThreshold` : évalué sur les totaux courants ; `any`/`all` incluent-ils les éliminés ? La comparaison est-elle inclusive ?
- `lastStanding` : repose-t-il uniquement sur les `events` `eliminated`/`returned`, ou une élimination est-elle automatique quand un track atteint son minimum ?
- Plusieurs conditions de `end` : OR ?
- `end: []` : aucune fin automatique, fin manuelle uniquement ?
- `ComputedState.finished` reflète-t-il seulement les conditions automatiques, ou aussi `match.status === 'finished'` ?

### 11. Classement
- Égalités : même position (`1, 1, 3`) ou positions séquentielles (`1, 1, 2`) ?
- Le tableau `ranking` doit-il être trié par position croissante ?
- `countExclusive` : compte-t-on les `Round.entries` du champ `exclusive` dont la `value` désigne le joueur ?
- `countRank` : compte-t-on les entrées `rank` du joueur dont la valeur vaut `rank` ?
- `lastStanding` : avec plusieurs survivants, le `fallback` s’applique-t-il à tous les joueurs ou seulement aux survivants ? Sans `fallback`, quel classement ?
- `finalField` : lit-on `finalEntries` ? Que faire d’une valeur manquante ?
- `manual` : classement vide, ou tous les joueurs à la position 1 ?
- `tieBreak` : appliqué récursivement aux groupes à égalité ; si l’égalité persiste, même position ?

### 12. `events` et `finalEntries`
- Les fonctions de création d’événements (`eliminated`, `returned`, `note`) sont-elles dans le périmètre ? Elles ne sont pas listées dans `contenuV2.md`.
- Qui remplit et valide `finalEntries` ? `finishMatch` doit-il les recevoir en paramètre ?
- `ComputedState.eliminated` : rejoue-t-on les événements dans l’ordre du tableau, ou les trie-t-on par `at`/`round` ? Un `returned` annule-t-il bien une élimination ?
- Un événement référençant un joueur inconnu est-il ignoré ou rejeté ?

### 13. Vérification et conventions
- Puis-je créer des fichiers de test ? Les fichiers autorisés sont uniquement les quatre fichiers de règles, donc je suppose que non.
- Messages d’erreur en français ? Noms de fonctions en anglais, comme `types.ts` ?

---

## Incohérences constatées dans le référentiel

- `FieldValue` mentionne `cards → string[]`, mais `Field` ne contient pas de `kind: 'cards'` : je l’ignore sauf indication contraire.
- `Check.expr` n’a ni grammaire ni parseur.
- `Scoring.custom` n’a pas de registre de fonctions.
- `RoundPlan.mode: 'live'` n’a pas de stockage d’ajustements associé.
- `Round.cards` est optionnel, mais un `check` de `games.json` l’utilise.
- `Game.gameSnapshot` est commenté dans `types.ts` : je ne le réintroduis pas.

Je n’écris aucun code tant que tu n’as pas répondu, au moins aux questions 1, 2, 6, 7, 8 et 9, qui sont bloquantes.

---

## User

1. hypothèse validée, 
2. B un objet qui évoluera au fil des filtres qui s'ajouteront, la recherche ne porte que sur name, tirets et apostrohes remplacés par un espoace, oui 
3. la signature de creatematch doit correspndre au types.ts params peut être partiellement complété, min < max concerne tout, j'ai sauvegardé le fichier contenuVé pour afficher els phrases incomplètes (L86)
5. updateAt est mis à jour à chaque fois qu'il y a une modification sur la partie, finished et abandonned ne sont pas modifiables
6. round trié par ordre n
8. tou tce qui existe qui utilise le langage .expr ne doit pas figurer dans leprojet parce que ce ne sera pas utilisé, 
9. pour lemvp il n'y aura pas d'API
Honnêtement toutes ses questions je n'ai pas trop d'idée parce que je n'arrive pas à avoir la vision du code, je te proposes de me faire tes propositoins de choix et mentionnée les alternatives qui ont été ignorées et je valide ou non

---

## Assistant

## Partie 1/3 — `gameRules.ts` et `matchRules.ts`

### `gameRules.ts`

```ts
export function normalizeText(text: string): string;

export function filterGames(
  games: readonly Game[],
  query: { search?: string; playerCount?: number }
): Game[];
```

- `normalizeText` : minuscules, suppression des accents, remplacement des tirets et apostrophes (`'`, `’`, `-`) par un espace, espaces compactés, trim.
- `filterGames` : recherche uniquement sur `name`, par sous-chaîne normalisée.
- `playerCount` : filtre inclusif `participants.min <= playerCount <= participants.max`.
- Si `playerCount` est fourni mais n’est pas un entier positif, aucun jeu ne correspond.
- Sans filtre : copie du tableau, ordre du catalogue conservé.
- Alternatives écartées : recherche sur `id`/`description`, suppression des tirets au lieu du remplacement, fonctions séparées recherche/nombre de joueurs.

**Point à valider :** `playerCount` invalide ⇒ résultat vide, ou filtre ignoré ?

### `matchRules.ts`

```ts
export function canStartMatch(game: Game, playerCount: number): boolean;

export function createMatch(input: {
  id: ID;
  game: Game;
  players: Player[];
  params?: Record<ID, ParamValue>;
  startedAt: string;
}): Match;

export function pauseMatch(match: Match, updatedAt: string): Match;
export function resumeMatch(match: Match, updatedAt: string): Match;
export function finishMatch(
  match: Match,
  updatedAt: string,
  endReason?: 'auto' | 'manual'
): Match;
export function abandonMatch(match: Match, updatedAt: string): Match;
```

**`canStartMatch`**
- `playerCount` doit être un entier fini, dans les bornes inclusives de `participants`.
- Retourne `false` si les bornes de la fiche sont incohérentes.
- Alternative écartée : retourner un objet avec la raison du refus, ou accepter une `string`.

**`createMatch`**
- `params` partiel : fusion avec les `default`, clé inconnue rejetée.
- Validation des paramètres : type respecté, bornes respectées.
- Validation des bornes « partout » : `participants`, paramètres numériques, `tracks`, champs `number`, `end.roundCount`.
- `min <= max` (égalité autorisée), car la consigne explicite est « jamais min > max ».
- `players` : identifiants uniques et non vides, noms non vides, nombre validé par `canStartMatch`.
- État initial : `status: 'playing'`, `rounds: []`, `events: []`, `finalEntries: []`, `updatedAt: startedAt`, pas de `endReason`.
- Aucune manche créée automatiquement.
- Alternatives écartées : créer une première manche vide, autoriser les paramètres inconnus, générer `id`/`startedAt` dans la règle.

**Transitions**
- Statut invalide ⇒ exception avec message français.
- `pauseMatch` : `playing → paused`.
- `resumeMatch` : `paused → playing`.
- `finishMatch` : `playing` ou `paused → finished`, `endReason` par défaut `'manual'`.
- `abandonMatch` : `playing` ou `paused → abandoned`, pas de `endReason`.
- `updatedAt` mis à jour à chaque transition.
- `finished` et `abandoned` sont terminales : toute modification ultérieure échoue.
- `paused` reste modifiable pour les manches.
- `matchRules` ne termine pas automatiquement la partie : `scoringRules` détecte la fin, l’appelant utilise `finishMatch(..., 'auto')`.

**Helper partagé proposé**
```ts
// dans gameRules.ts, importé par les autres fichiers de règles
export function resolveNumOrParam(
  value: NumOrParam,
  params: Record<ID, ParamValue>
): number;
```
- Alternative écartée : dupliquer ce helper dans chaque fichier.

### Points à valider pour cette partie

1. `min <= max` ou strictement `min < max` ?
2. `playerCount` invalide ⇒ aucun résultat, ou filtre ignoré ?
3. Une partie `paused` autorise-t-elle `updateRound` maintenant, ou seulement `playing` ?
4. `createMatch` démarre-t-il avec `rounds: []` ou une première manche vide ?
5. `updatedAt` vaut-il `startedAt` à la création, ou reste-t-il absent ?
6. Le helper `resolveNumOrParam` peut-il vivre dans `gameRules.ts` ?

Valide ou corrige ces points. Ensuite je passe à `roundRules.ts`, puis à `scoringRules.ts`.

---

## User

playercount invalide, le résultat est vide (donc prévenir la cause), au lieu de mettre resolvenumorparam, le mettre dans un fichier à part si justement plusieurs autres focnitons risquent d'être utilisées dans d'autres fichiers de règles? 
point 1: min <=max
point 2 : deja dit plus haut, 
point 3 : seulement playing, creatematch commence avec rounds:[]
updatedat vaut startedat à la création


---

## Assistant

## Partie 2/3 — fichier partagé et `roundRules.ts`

### Fichier partagé

Créer un fichier supplémentaire sort du périmètre initial. Si tu l’autorises, je propose `src/domain/rules/ruleUtils.ts` contenant uniquement des helpers purs réellement partagés :

```ts
export function resolveNumOrParam(
  value: NumOrParam,
  params: Record<ID, ParamValue>
): number;

export function findEntry(
  round: Round,
  fieldId: ID,
  targetId?: ID
): Entry | undefined;
```

- `resolveNumOrParam` : utilisé par `matchRules`, `roundRules` et `scoringRules`.
- `findEntry` : utilisé par `roundRules` et `scoringRules`.
- Alternatives : garder ces helpers dans `gameRules.ts` sans nouveau fichier, ou les dupliquer.

**À valider :** autorises-tu ce fichier et ce nom ?

### `roundRules.ts`

```ts
export function validateRound(
  game: Game,
  match: Match,
  round: Round
): string[];

export function updateRound(
  game: Game,
  match: Match,
  round: Round,
  updatedAt: string
): Match;
```

**`validateRound`**
- Fonction pure, retourne des messages d’erreur en français ; tableau vide = manche valide.
- `round.n` : entier positif.
- Champ inconnu : erreur.
- Doublon `fieldId + targetId` : erreur.
- `number` : nombre fini, bornes `min`/`max` inclusives ; décimales acceptées.
- `boolean` : booléen strict.
- `exclusive` : `targetId` absent, `value` = identifiant d’un joueur ou `null` ; `required: true` impose un joueur.
- `rank` : entier de 1 à N, une entrée par joueur ; si `allowTies: false`, rangs uniques de 1 à N ; si `true`, doublons autorisés.
- `note` : chaîne.
- `scope: 'player'` : `targetId` obligatoire et connu ; `scope: 'round'` : `targetId` absent.
- Champ non `optional` : toutes les entrées attendues doivent être présentes.
- Champ `optional` : absence tolérée.
- `default` : non appliqué automatiquement ; sert au préremplissage côté UI.
- Ne valide pas `dealerId`, `cards`, `cardsPerRound`, `checks`, ni le mode `live`.

**`updateRound`**
- Autorisé uniquement si `match.status === 'playing'`.
- Valide la manche candidate ; si erreurs, exception avec les messages.
- Upsert par `n` : remplace la manche existante, sinon l’ajoute.
- Trie ensuite `rounds` par `n` croissant.
- Met à jour `match.updatedAt`.
- Conserve `startedAt`/`endedAt` de la manche.
- Ne calcule pas les scores et ne termine pas la partie.

**Alternatives écartées**
- `validateRound` qui ajoute la manche.
- Une fonction `addRound` séparée.
- Validation partielle limitée aux entrées fournies.
- Application automatique des valeurs `default`.
- Validation des champs `before` et `after` séparément.

### Points à valider

1. `updateRound` sert-il bien d’upsert pour créer la première manche ?
2. Les champs `number` acceptent-ils les décimales, ou seulement les entiers ?
3. Une manche doit-elle être complète (tous les champs non `optional`) pour être validée ?
4. `rank` avec `allowTies: true` : doublons autorisés, valeurs toujours comprises entre 1 et N ?
5. `exclusive` : bien `value = id du joueur`, `targetId` absent ?
6. Le fichier `ruleUtils.ts` est-il autorisé ?

Valide ou corrige ces points. Ensuite je passe à `scoringRules.ts`.

---

## User

point 6 : j'autorise utilrules.ts, point 1. oui, 2. si tu demandes number en faisant référence aux nb de manches alors que des entiers, parce que les number vont dépendre du contexte dans lequel ils sont (pour des scores des décimales pourraient etre accepté ça se trouve), 3. oui, 4. oui, 5. je ne sais pas, 

---

## Assistant

## Partie 3a/3 — `scoringRules.ts` : calcul des scores

Pour `exclusive`, je m’appuie sur le commentaire explicite de `types.ts` : `value` = identifiant du joueur, `targetId` absent. Sauf objection, c’est acté. Je retiens le nom `ruleUtils.ts` (tu as écrit `utilrules.ts`).

### API proposée

```ts
export function computeMatchState(game: Game, match: Match): ComputedState;
export function isMatchOver(game: Game, match: Match): boolean;
```

- `computeMatchState` calcule tout : `totals`, `history`, `eliminated`, `ranking`, `finished`, `checkFailures`.
- `isMatchOver` ne traite que les conditions automatiques de `end`.
- Alternatives écartées : exposer séparément `computeRoundScores`, `computeTotals`, `computeRanking`.

### Calcul

- Départ : valeurs initiales des `tracks` pour chaque joueur, `params` résolus.
- Manches triées par `n` croissant.
- Pour chaque manche, règles de `scoring.rules` appliquées dans l’ordre du tableau.
- `add` ajoute, `set` remplace.
- Après toutes les règles d’une manche, chaque track est borné par `min`/`max` résolus.
- `history` contient les valeurs après chaque manche, sans entrée initiale.
- `Scoring.kind: 'none'` : totaux = valeurs initiales ; `history` répète ces valeurs après chaque manche.

### Sources de score

- `field` : valeur de l’entrée pour le joueur ; `multiplier` par défaut à 1.
- `boolean` : `true` = 1, `false` = 0.
- `rankTable` : `points[rank - 1]` ; rang hors bornes ou absent = 0.
- `exclusiveBonus` : points au joueur désigné, 0 aux autres ; `null` = 0 pour tous.
- Champ `scope: 'round'` utilisé dans une règle par joueur : même valeur appliquée à tous les joueurs.
- Valeur absente : `add` ajoute 0 ; `set` laisse le total courant inchangé.

### `Scoring.custom`

Trois choix possibles, aucun registre externe :

1. **Ignorer** les règles `custom` (0 point). Scopa reste jouable mais incomplet.
2. **Lever une erreur** explicite. Scopa devient bloqué.
3. **Coder en dur les quatre `scorerId` Scopa** : majorité de cartes, majorité de Denari, Sette Bello, Primiera. Scopa complet, mais ajout de règles non décrites dans `contenuV2.md`.

Je recommande **1** pour rester strictement dans le périmètre, avec la limitation Scopa documentée. Alternative recommandée si tu préfères éviter tout score faux : **2**.

### Points à valider

1. API : `computeMatchState` + `isMatchOver`, ou fonctions séparées ?
2. Valeur absente : `add` = 0 et `set` = inchangé ?
3. Champ `round` appliqué à tous les joueurs ?
4. Bornes des tracks : clamp après chaque manche ?
5. `Scoring.custom` : option 1, 2 ou 3 ?
6. `history` sans valeur initiale ?

Valide ou corrige. Ensuite je termine avec la fin de partie et le classement.

---

## User

je comprends pas tous les choix que ej deois faire, explique de manière concise en quelques lignes chaque option

---

## Assistant

Voici chaque choix expliqué simplement.

### 1. API de `scoringRules`

- **A. Une fonction principale** `computeMatchState` renvoie tout (totaux, historique, classement, fin). `isMatchOver` sert seulement à tester la fin.
  → L’UI appelle une seule fois, moins de risques d’incohérence.
- **B. Plusieurs fonctions séparées** (`computeTotals`, `computeRanking`, etc.).
  → Plus souple, mais l’UI doit les appeler dans le bon ordre.

**Recommandation : A.**

### 2. Valeur absente dans une règle de score

Exemple : une règle dit « ajoute les points de la manche au compteur ».
- `add` : si la valeur manque, on ajoute **0** (rien ne bouge).
- `set` : si la valeur manque, deux choix :
  - **A. remettre le compteur à 0** ;
  - **B. garder la valeur actuelle**.

**Recommandation : B pour `set`**, pour éviter d’effacer un score par accident.

### 3. Champ saisi une seule fois pour la manche

Exemple : « bonus collectif = 5 », saisi pour toute la manche.
- **A. Appliquer 5 à chaque joueur.**
- **B. Refuser ce cas** (erreur), car le modèle ne précise pas quoi en faire.

**Recommandation : A.** Aucun jeu actuel n’utilise ce cas.

### 4. Bornes des compteurs (`track.min` / `track.max`)

Exemple : un compteur « vies » avec `min: 0`.
- **A. Bloquer à 0** : les vies ne descendent jamais sous 0.
- **B. Ne pas bloquer** : le compteur peut afficher -1, -2…

**Recommandation : A**, en bloquant après chaque manche. Si plusieurs règles touchent le même compteur dans la manche, on additionne tout puis on borne à la fin.

### 5. Règles `custom` (Scopa)

- **A. Ignorer** : Scopa compte seulement les Scopa, pas les majorités de cartes/Denari, Sette Bello ni Primiera. Le jeu reste utilisable, mais le score est incomplet.
- **B. Lever une erreur** : Scopa ne peut pas être compté, mais on n’affiche jamais un faux score.
- **C. Coder les quatre règles Scopa en dur** : Scopa fonctionne complètement, mais j’ajoute des règles spécifiques non décrites dans `contenuV2.md`.

**Recommandation : A** pour rester strictement dans le périmètre. Choisis **C** si tu veux Scopa complet dès le MVP.

### 6. Historique (`history`)

- **A. Seulement après chaque manche** : `[valeur après manche 1, valeur après manche 2, …]`.
- **B. Ajouter la valeur initiale au début** : `[valeur de départ, après manche 1, …]`.

**Recommandation : A**, conformément au commentaire de `types.ts` : « valeur après chaque manche ».

Tu peux simplement répondre : **« OK pour tes recommandations »**, ou indiquer les changements, par exemple : `1B, 2A, 5C`.

---

## User

1. A, 2. B, 3. A, 4.il faudrait pouvoir l'adapter et faire les deux, que ça dépendent du jeu (ex. le jeu 12:30 de dé autorise le svaleurs négatives, skyjo aussi mais des fois faut juste arriver à 0 et jamais en dessous), 5. C, 6. A , à part ça tout est ok, tu peux lancer l'implémentation  

---

## Assistant

## Implémentation terminée

Fichiers créés/modifiés :

- `src/domain/rules/ruleUtils.ts` *(nouveau, autorisé)*
- `src/domain/rules/gameRules.ts`
- `src/domain/rules/matchRules.ts`
- `src/domain/rules/roundRules.ts`
- `src/domain/rules/scoringRules.ts`

### Comportements appliqués

- `filterGames(games, query)` avec `query = { search?, playerCount? }` :
  - recherche uniquement sur `name` ;
  - accents, casse, tirets et apostrophes ignorés ;
  - `playerCount` inclusif ;
  - `playerCount` invalide ⇒ `[]`.
- `createMatch` :
  - `params` partiel complété avec les `default` ;
  - clé de paramètre inconnue refusée ;
  - validation des types et bornes ;
  - contrôle `min <= max` sur participants, paramètres, tracks, champs et `roundCount` ;
  - `rounds: []`, `updatedAt: startedAt`.
- Transitions :
  - `playing → paused`, `paused → playing` ;
  - `playing|paused → finished|abandoned` ;
  - `finished` et `abandoned` terminales ;
  - `updatedAt` mis à jour à chaque transition.
- `validateRound` :
  - validation par `Field.kind` (`number`, `boolean`, `exclusive`, `rank`, `note`) ;
  - `scope`, `targetId`, doublons, champs inconnus, champs obligatoires ;
  - `rank` avec ou sans égalités ;
  - `exclusive` : `value` = id joueur, `targetId` absent ;
  - nombres décimaux acceptés pour les scores, entiers requis pour les rangs.
- `updateRound` :
  - uniquement en `playing` ;
  - upsert par `n`, tri croissant ;
  - validation avant enregistrement.
- `computeMatchState` / `isMatchOver` :
  - calcul des totaux et de l’historique ;
  - règles `scoring` dans l’ordre ;
  - `none`, `field`, `rankTable`, `exclusiveBonus`, `custom` ;
  - règles Scopa codées en dur ;
  - bornage via `track.min`/`track.max` : sans borne, les négatifs restent possibles ; avec `min: 0`, arrêt à 0 ;
  - conditions de fin `roundCount`, `trackThreshold`, `lastStanding` ;
  - classement `track`, `countExclusive`, `countRank`, `lastStanding`, `finalField`, `manual` ;
  - égalités au même rang, `tieBreak` récursif.

### Hors périmètre volontairement non implémenté

- Les `checks` et tout le langage `.expr` ne sont jamais lus ; `checkFailures` reste vide.
- Le mode `live` n’est pas traité.
- Les événements et `finalEntries` ne sont pas créés/validés ; le scoring lit simplement ce qui existe déjà.
- Aucun fichier de test créé.

### Vérification

- Compilation isolée des cinq fichiers de règles : **OK**.
- `npm run lint` : **OK**.
- `npm run typecheck` global : échoue uniquement sur des fichiers hors périmètre déjà manquants (`container.ts`, pages/composants de présentation), sans erreur dans `src/domain/rules`.

---

## User

est-ce qu'il faudrait que je change des choses dans mon contenuV2.md pour qu'il reflète des choix faits ici? pour mieux détailler ? 

---

## Assistant

Oui, mais tu n’as pas besoin de tout réécrire. Le code est plus précis que `contenuV2.md` sur plusieurs points ; si tu ne les documentes pas, une prochaine implémentation risque de diverger.

## 1. Indispensable : le code contredit déjà le document

- **Ajouter `ruleUtils.ts`** dans la section `rules/` : helpers purs partagés `resolveNumOrParam` et `findEntry`.
- **`filterGames(games, query)`** : préciser que `query` est un objet `{ search?, playerCount? }`, que la recherche porte uniquement sur `name`, et que `playerCount` invalide renvoie `[]`.
- **Remplacer `min < max` par `min <= max`** : l’égalité est autorisée. Ce contrôle concerne participants, paramètres, tracks, champs et `roundCount`.
- **`createMatch`** : documenter la signature `{ id, game, players, params?, startedAt }`, les `params` partiels complétés par les `default`, le rejet des paramètres inconnus, et l’état initial `rounds: []`, `updatedAt: startedAt`.
- **`updateRound`** : préciser qu’elle n’est autorisée qu’en `playing`, qu’elle fait un upsert par `n`, puis trie les manches.
- **`scoringRules`** : documenter l’API réelle `computeMatchState(game, match)` et `isMatchOver(game, match)`.
- **Bornes des tracks** : préciser que `track.min`/`track.max` pilotent le bornage. Sans borne, les valeurs négatives sont autorisées ; avec `min: 0`, le compteur s’arrête à 0.
- **`Scoring.custom`** : documenter que les quatre règles Scopa sont codées en dur, sans registre extensible pour le MVP.
- **`checks` et `.expr`** : écrire noir sur blanc qu’ils sont abandonnés et que les règles ne les lisent jamais. `ComputedState.checkFailures` reste toujours vide.

## 2. Recommandé : évite les ambiguïtés futures

- **`validateRound`** : retourne `string[]` (vide = valide), exige une manche complète et ne valide pas les champs `dealerId`, `cards` ou `cardsPerRound`.
- **`exclusive`** : `value` contient l’identifiant du joueur, `targetId` doit être absent. `required: true` impose un joueur.
- **`rank`** : entier de 1 à N, une entrée par joueur ; `allowTies: false` interdit les doublons, `true` les autorise.
- **Nombres** : les champs `number` et paramètres acceptent les décimales ; seuls les rangs, le nombre de joueurs et `roundCount` doivent être entiers.
- **Valeurs absentes** : `add` ajoute 0 ; `set` laisse le compteur inchangé.
- **Classement** : documenter les égalités au même rang, le `tieBreak` récursif, le comportement de `lastStanding` avec `fallback`, et `manual` qui renvoie un classement vide.
- **`history`** : contient les valeurs après chaque manche, sans valeur initiale.

## 3. À planifier séparément

- **Supprimer réellement `.expr`** de `types.ts` et `games.json` : aujourd’hui les règles l’ignorent, mais les champs existent encore. C’est un changement hors périmètre des fichiers de règles.
- **Mode `live`** : non traité par les règles actuelles.
- **Événements et `finalEntries`** : les règles les lisent mais ne les créent/valident pas. Si `lastStanding` doit fonctionner, il faudra une fonction ou un hook pour ajouter les événements d’élimination/retour.
- **Tests** : aucun test créé, faute de fichiers autorisés.

Le plus utile serait d’ajouter une petite sous-section « Contrats des fonctions de règles » avec les signatures, puis une sous-section « Règles de validation et de calcul » avec les points ci-dessus. Je peux te préparer le texte exact à coller dans `contenuV2.md` si tu veux, sans modifier le fichier.
