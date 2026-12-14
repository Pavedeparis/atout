# Fiche d'utilisation — modèle de données du compteur de score

*Guide pour comprendre le modèle et ajouter de nouveaux jeux — version du 10 décembre 2026*

## À quoi sert ce modèle

Ce modèle décrit, sous forme de données JSON, comment compter les points de n'importe quel jeu : cartes, dés, jeux d'ambiance, jeux à paris, jeux sans points. Ajouter un jeu ne demande pas d'écrire du code : il suffit d'écrire sa **fiche de jeu** dans le fichier `games.json`, en respectant les types définis dans `types.ts`.

Ce guide explique les principes du modèle, détaille chaque brique, puis donne une méthode pas à pas pour ajouter un jeu, avec un exemple complet et une liste de vérifications.

## Les trois principes à retenir

**1. Le compteur n'est pas un moteur de jeu.** La mécanique (lancer les dés, jouer les cartes, attaquer) se passe sur la table. La fiche décrit seulement ce qu'une feuille de score noterait : qui a fait combien, qui a gagné la manche, qui est éliminé. Si vous vous demandez « comment modéliser cette action de jeu ? », la bonne question est plutôt « qu'est-ce que cette action change sur la feuille de score ? ».

**2. Rien de calculable n'est stocké.** Les scores, le classement et certains tags sont recalculés à partir des saisies. On n'écrit jamais un total dans les données : on écrit les réponses des joueurs, et l'app en déduit tout le reste.

**3. Une brique, une question.** Chaque partie de la fiche répond à une seule question (que demander ? comment calculer ? quand s'arrêter ?). Les jeux diffèrent par le contenu des briques, jamais par leur organisation.

## Organisation des fichiers

Le fichier `types.ts` définit la forme des données. On ne le modifie que pour faire évoluer le modèle lui-même.

Le fichier `games.json` contient la bibliothèque, un objet en trois parties :

```json
{
  "facets": [ ... ],
  "tags":   [ ... ],
  "games":  [ ... ]
}
```

Les **facettes** sont les questions de classement (« Avec quel matériel ? »), les **tags** sont les réponses possibles (« Dés »), et les **games** sont les fiches de jeux. Pour ajouter un jeu, on ajoute une fiche dans `games`, et éventuellement de nouveaux tags.

## Le déroulé d'une manche

Tous les jeux suivent le même enchaînement. Comprendre cet ordre, c'est comprendre où va chaque règle :

1. **Demander avant** : l'app pose les questions de phase `before` (les paris, les annonces).
2. **Vérifier avant** : elle contrôle les `checks` de phase `before`.
3. **Jouer** : la manche se déroule sur la table, l'app n'intervient pas.
4. **Demander après** : elle pose les questions de phase `after` (points, plis, gagnant).
5. **Vérifier après** : elle contrôle les `checks` de phase `after`.
6. **Calculer** : elle applique les règles de `scoring`, qui font bouger les compteurs (`tracks`).
7. **Tester la fin** : si une condition de `end` est vraie, la partie s'arrête.
8. **Classer** : `ranking` donne le classement à tout moment.

Un jeu simple saute la plupart des étapes. Un jeu où l'on note seulement le gagnant demande une seule chose, ne vérifie rien, ne calcule rien et classe au nombre de victoires.

## Les trois sortes de règles

Le mot « règle » recouvre trois choses différentes dans le modèle :

| Sorte | Qui la lit | Où elle se trouve | Exemple |
| --- | --- | --- | --- |
| Règles de comptage | L'app, qui les exécute | `fields`, `checks`, `scoring`, `end`, `ranking` | « Le total de la manche doit faire 250 » |
| Variantes | L'app | `variants` | « Partie longue : cible à 21 points » |
| Règles pour les joueurs | Les joueurs | `catalogs` | « On peut poser un +2 sur un +2 » |

Le test pour savoir où ranger une règle : **si elle change le calcul du score**, c'est une règle de comptage ou une variante. **Sinon**, c'est une entrée de catalogue.

## Anatomie d'une fiche de jeu

| Champ | Question à laquelle il répond |
| --- | --- |
| `id` | Quel est l'identifiant technique du jeu ? |
| `name` | Quel nom afficher ? |
| `description` | Comment présenter le jeu en une phrase ? |
| `tagIds` | Comment classer le jeu ? |
| `participants` | Combien de joueurs, seuls ou en équipes ? |
| `params` | Quelles valeurs peut-on régler ? |
| `variants` | Quelles façons de jouer propose-t-on ? |
| `valueTables` | Combien vaut chaque carte ? |
| `roundPlan` | Comment la partie avance-t-elle ? |
| `tracks` | Quels compteurs chaque joueur a-t-il ? |
| `fields` | Que demande-t-on à chaque manche ? |
| `scoring` | Comment les réponses deviennent-elles des points ? |
| `checks` | Quelles saisies sont incohérentes ? |
| `allowedEvents` | Quels événements peut-on signaler en cours de partie ? |
| `end` | Quand la partie s'arrête-t-elle seule ? |
| `finalFields` | Que demande-t-on à la toute fin ? |
| `ranking` | Qui gagne ? |
| `catalogs` | Quels textes les joueurs consultent-ils ? |

Tous les champs sont obligatoires sauf `description`. Quand une brique ne sert pas, on met une liste vide `[]` (ou `{ "kind": "none" }` pour `scoring`).

## Les briques en détail

### Identité et classement

`id` doit être unique dans la bibliothèque, en minuscules et sans espaces (`"skull-king"`). Il ne doit plus jamais changer une fois des parties enregistrées, car celles-ci y font référence. `name` peut, lui, être modifié librement.

`tagIds` liste les identifiants des tags choisis à la main. On n'y met **jamais** un tag qui possède une `derivation` : ces tags (« Paris », « En équipes », « Le plus bas gagne »…) sont calculés automatiquement à partir de la fiche.

### participants

```json
"participants": { "mode": "individual", "min": 2, "max": 8 }
```

`mode` vaut `individual` (chacun pour soi), `fixedTeams` (équipes formées au début, avec `teamSize`) ou `roundTeams` (équipes recomposées à chaque manche). Ce champ n'est pas de l'affichage : il valide le lancement de la partie et détermine si les scores appartiennent aux joueurs ou aux équipes.

### params et variants

Un **paramètre** est une valeur réglable : score cible, nombre de vies, choix du paquet. Il a un type (`number`, `boolean`, `choice`) et une valeur par défaut. Ailleurs dans la fiche, on y fait référence avec `{ "param": "cible" }` au lieu d'écrire un nombre en dur.

Une **variante** est une façon de jouer nommée, choisie au lancement. Elle peut fixer des valeurs de paramètres (`params`) et remplacer des briques entières (`overrides`). Attention : un remplacement est total. Si une variante remplace `fields`, elle doit redonner **tous** les champs, pas seulement celui qui change.

```json
{ "id": "longue", "label": "Partie longue", "params": { "cible": 21 } }
```

### valueTables

Une table associe un nom de carte à sa valeur. Elle sert aux champs de type `cards` : le joueur coche ses cartes et l'app additionne.

```json
{ "id": "dutch-classique", "label": "Dutch classique",
  "values": { "As": 1, "Dame": 12, "Roi rouge": 0 } }
```

### roundPlan

`mode` vaut `rounds` (partie découpée en manches) ou `live` (pas de manches, les compteurs bougent en direct avec des boutons). Un jeu en une seule manche est un jeu en `rounds` qui s'arrête après une manche.

`cardsPerRound` est une formule qui donne le nombre de cartes distribuées à chaque manche (`"round.n"` : 1 carte, puis 2, puis 3). `dealer` indique qui distribue ensuite : `none`, `rotate`, `winner` ou `loser`.

### tracks

Un compteur cumulé par joueur (ou par équipe) : « Points », « Vies ». `initial` est la valeur de départ, `min` et `max` des bornes optionnelles, `liveButtons` les boutons rapides du mode direct. Un jeu peut n'avoir aucun compteur.

### fields

Les questions posées à chaque manche. Chaque champ a un `id`, un `label` et un `kind` :

| kind | Usage | Valeur saisie |
| --- | --- | --- |
| `number` | Points, plis, cartes restantes, bonus | Un nombre |
| `boolean` | « A dit Dutch » | Oui / non |
| `cards` | Cartes en main, additionnées via une table | Une liste de cartes |
| `exclusive` | Un seul joueur désigné (gagnant, « qui a le 7 de deniers ») | Un joueur, ou personne |
| `rank` | Classement de la manche | Un rang par joueur |
| `note` | Texte libre | Du texte |

`scope` vaut `player` (une valeur par joueur) ou `round` (une seule pour la manche). `phase` vaut `before` pour les paris et `after` par défaut. `optional: true` rend la saisie facultative.

### scoring et formules

`{ "kind": "none" }` signifie qu'on garde les saisies sans calculer de points. Sinon, `scoring` contient une liste de règles, chacune faisant bouger un compteur :

```json
{ "track": "pts", "op": "add", "from": { "kind": "field", "field": "points" } }
```

La valeur (`from`) peut venir de cinq sources :

- `field` : la valeur d'un champ du joueur, avec un multiplicateur optionnel ;
- `rankTable` : des points selon le rang (`points[0]` pour le premier) ;
- `exclusiveBonus` : des points pour le joueur désigné par un champ `exclusive` ;
- `formula` : une formule ;
- `custom` : une fonction écrite en code, en dernier recours.

Les formules utilisent ces variables :

| Variable | Sens |
| --- | --- |
| `me.<champ>` | Valeur du champ pour le joueur courant |
| `all.<champ>` | Somme du champ sur tous les joueurs de la manche |
| `min.<champ>` / `max.<champ>` | Plus petite / plus grande valeur dans la manche |
| `won.<champ>` | 1 si le champ `exclusive` désigne le joueur courant |
| `track.<compteur>` | Valeur actuelle du compteur du joueur |
| `param.<param>` | Valeur d'un paramètre |
| `round.n` | Numéro de la manche |
| `round.cards` | Nombre de cartes distribuées |
| `players` | Nombre de joueurs encore en jeu |

Fonctions disponibles : `abs()`, `mod()`, `min()`, `max()`, la condition `cond ? a : b`, les comparaisons `==`, `!=`, `<`, `>`, et les opérateurs `and`, `or`.

```
me.plis == me.pari ? 20 * me.pari : -10 * abs(me.plis - me.pari)
```

### checks

Une contrainte que la saisie doit respecter. `expr` est une formule qui doit être vraie, `phase` dit quand la vérifier, et `severity` vaut `error` (bloque la validation) ou `warning` (avertit seulement).

```json
{ "id": "total250", "label": "Le total de la manche doit faire 250",
  "expr": "all.points == 250", "phase": "after", "severity": "error" }
```

### allowedEvents

Les événements que les joueurs peuvent signaler à la main pendant la partie : `eliminated` (un joueur est éliminé), `returned` (il revient en jeu), `catalog` (une entrée de catalogue est ajoutée, retirée ou utilisée) et `note`. L'élimination n'est jamais automatique : elle est toujours signalée.

### end et finalFields

Les conditions de fin automatique. La partie s'arrête dès que l'une d'elles est vraie, et la fin manuelle reste toujours possible.

- `roundCount` : après un nombre de manches, fixe (`10`), réglable (`{ "param": "n" }`) ou une par joueur (`{ "perPlayer": 1 }`) ;
- `trackThreshold` : quand un compteur franchit un seuil, pour un joueur (`any`) ou pour tous (`all`) ;
- `lastStanding` : quand il ne reste qu'un joueur non éliminé.

`finalFields` contient les questions posées une seule fois, à la fin (par exemple les cartes restantes quand on arrête une partie avant sa fin officielle).

### ranking

| kind | Le vainqueur est… |
| --- | --- |
| `track` | Le plus haut (`desc`) ou le plus bas (`asc`) sur un compteur |
| `countExclusive` | Celui qui a gagné le plus de manches |
| `countRank` | Celui qui a eu le plus souvent un rang donné |
| `lastStanding` | Le dernier survivant, avec un `fallback` en cas de fin manuelle |
| `finalField` | Le meilleur sur un champ de fin de partie |
| `manual` | Désigné par les joueurs |

`tieBreak` permet d'ajouter un second critère pour départager les égalités.

### catalogs

Des listes de textes pour les joueurs : règles maison, contrats, rôles. L'app les affiche et les compte dans les statistiques, mais ne les applique jamais. `editableDuringGame: true` permet d'ajouter des entrées en cours de partie.

## Ajouter un jeu pas à pas

Répondez à ces questions dans l'ordre. Chaque réponse remplit une brique.

1. **Qui joue ?** Nombre minimum et maximum, seuls ou en équipes → `participants`.
2. **Qu'est-ce qui est réglable ?** Score cible, vies, paquet → `params`. Existe-t-il plusieurs façons de compter ? → `variants`.
3. **Comment la partie avance-t-elle ?** Par manches ou en direct, nombre de cartes variable, qui distribue → `roundPlan`.
4. **Que cumule-t-on ?** Des points, des vies, rien → `tracks`.
5. **Que note-t-on à chaque manche ?** Avant de jouer et après → `fields`. Les cartes ont-elles une valeur ? → `valueTables`.
6. **Comment ces notes deviennent-elles des points ?** → `scoring`. Essayez d'abord `field`, `rankTable` ou `exclusiveBonus`, et réservez `formula` aux cas qui en ont vraiment besoin.
7. **Qu'est-ce qui serait une erreur de saisie ?** → `checks`.
8. **Peut-on être éliminé ou revenir ?** → `allowedEvents`.
9. **Quand la partie s'arrête-t-elle ?** → `end`. Faut-il demander quelque chose à la fin ? → `finalFields`.
10. **Qui gagne ?** → `ranking`.
11. **Quelles règles les joueurs doivent-ils connaître sans que l'app les calcule ?** → `catalogs`.
12. **Comment le classer ?** Choisissez les tags existants, et créez-en de nouveaux si besoin → `tagIds`.

## Exemple complet : le Huit américain

Un jeu de défausse : le premier qui pose toutes ses cartes gagne la manche, les autres comptent la valeur des cartes qui leur restent. Le plus bas total gagne quand quelqu'un atteint le seuil. Les valeurs ci-dessous sont un exemple, à adapter aux règles de votre groupe.

```json
{
  "id": "huit-americain",
  "name": "Huit américain",
  "description": "On compte la valeur des cartes restantes. Le plus bas gagne.",
  "tagIds": ["cartes-classiques", "defausse", "chill", "famille", "moyenne"],
  "participants": { "mode": "individual", "min": 2, "max": 6 },
  "params": [
    { "kind": "number", "id": "seuil", "label": "Score de fin", "default": 200 }
  ],
  "variants": [],
  "valueTables": [
    {
      "id": "huit-americain",
      "label": "Valeurs du Huit américain",
      "values": { "As": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7,
                  "8": 50, "9": 9, "10": 10, "Valet": 10, "Dame": 10, "Roi": 10 }
    }
  ],
  "roundPlan": { "mode": "rounds", "dealer": "rotate" },
  "tracks": [{ "id": "pts", "label": "Points", "initial": 0 }],
  "fields": [
    { "kind": "exclusive", "id": "vainqueur", "label": "A vidé sa main", "required": true },
    { "kind": "cards", "id": "main", "label": "Cartes restantes", "scope": "player", "valueTable": "huit-americain" }
  ],
  "scoring": {
    "kind": "rules",
    "rules": [{ "track": "pts", "op": "add", "from": { "kind": "field", "field": "main" } }]
  },
  "checks": [
    { "id": "mainVide", "label": "Le vainqueur ne doit plus avoir de cartes",
      "expr": "won.vainqueur ? me.main == 0 : true", "phase": "after", "severity": "error" }
  ],
  "allowedEvents": ["note"],
  "end": [{ "kind": "trackThreshold", "track": "pts", "when": "atLeast",
             "value": { "param": "seuil" }, "scope": "any" }],
  "finalFields": [],
  "ranking": { "kind": "track", "track": "pts", "order": "asc",
               "tieBreak": { "kind": "countExclusive", "field": "vainqueur" } },
  "catalogs": [
    { "id": "regles-maison", "label": "Règles maison", "editableDuringGame": false,
      "entries": [{ "id": "as", "label": "L'As", "text": "Un As fait sauter le tour du joueur suivant." }] }
  ]
}
```

Ce que montre cet exemple :

- le champ `exclusive` note le gagnant de la manche sans lui donner de points ;
- le champ `cards` évite au joueur de faire l'addition lui-même ;
- le `check` utilise une condition dans une formule pour ne contrôler que le gagnant ;
- le `tieBreak` départage deux joueurs à égalité par leur nombre de manches gagnées ;
- la règle de l'As est dans un catalogue, car elle change la façon de jouer mais pas le comptage ;
- les tags « Le plus bas gagne » et « Valeur des cartes » n'apparaissent pas dans `tagIds` : ils seront calculés automatiquement.

## Ajouter un tag ou une facette

Pour créer un tag, ajoutez-le dans la liste `tags` de la bibliothèque :

```json
{ "id": "bluff", "facetId": "mecanique", "label": "Bluff" }
```

`facetId` doit désigner une facette existante. `parentId` (optionnel) range le tag sous un autre tag **de la même facette**, ce qui crée une hiérarchie (« Plis à éviter » sous « Plis »). Ne donnez une `derivation` qu'à un tag qui peut vraiment se déduire de la structure de la fiche.

Créez une nouvelle facette seulement si elle répond à une question de classement qui n'existe pas encore. Dans le doute, utilisez la facette « Tags libres ».

## Liste de vérifications

Avant d'ajouter une fiche, vérifiez que :

- l'`id` du jeu est unique et ne contient ni espace ni majuscule ;
- chaque `tagIds` existe dans `tags` et n'a pas de `derivation` ;
- un seul tag au maximum vient d'une facette où `multiple` vaut `false` ;
- chaque `{ "param": ... }` désigne un paramètre déclaré dans `params` ;
- chaque `track`, `field` et `valueTable` cité ailleurs est bien déclaré ;
- chaque formule n'utilise que des champs, compteurs et paramètres qui existent ;
- chaque variante qui remplace une brique la redonne en entier ;
- le fichier passe la vérification de types (`npx tsc --noEmit`).

## Erreurs fréquentes

**Modéliser la mécanique au lieu du score.** Il n'existe pas de champ « lancer de dés » ni « carte jouée » : notez seulement ce que la mécanique produit.

**Écrire des totaux.** On ne saisit jamais un score cumulé, seulement ce qui s'est passé dans la manche. L'app fait le cumul.

**Mettre une règle de jeu dans le scoring.** Si une règle ne change pas les points, elle va dans un catalogue.

**Écrire une formule quand une brique simple suffit.** `field`, `rankTable` et `exclusiveBonus` sont plus lisibles et moins fragiles qu'une formule.

**Modifier l'`id` d'un jeu existant.** Les parties déjà enregistrées ne le retrouveraient plus.

**Oublier la fin manuelle.** Inutile d'ajouter une condition « manuelle » dans `end` : la fin manuelle est toujours proposée. Une liste `end` vide veut dire « la partie se termine quand les joueurs le décident ».
