# Stockage local du projet

**Session ID:** ses_d6c2abc2cffeGdDaKWfWA4UGC1
**Created:** 20/12/2026 15:22:37
**Updated:** 20/12/2026 15:56:46

---

## User

comment gérer le stockage local pour le projet

---

## Assistant

## État actuel du projet

Le domaine V2 est prêt : les 3 ports existent (`GameRepository`, `MatchRepository`, `PlayerRepository`), mais `src/infrastructure/storage/` ne contient qu'un `placeholder.ts` et `src/container.ts` est vide. Une ancienne implémentation V1 existe dans l'historique Git (commit `505787e`), mais elle ne correspond plus aux types V2 (`gameSnapshot`, `schemaVersion`, `paused`, `JsonGameRepository`…).

## Principe à respecter (ADR 06 et 07)

- Le domaine ne touche jamais `localStorage` : il ne connaît que les interfaces des ports.
- L'infrastructure fournit les implémentations et un petit adaptateur de stockage.
- `container.ts` assemble le tout ; rien n'est lu au moment de l'import.

## Plan de fichiers proposé

**1. `src/infrastructure/storage/StorageLike.ts`**
Interface minimale `getItem` / `setItem` (un faux stockage mémoire suffit pour les tests).

**2. `src/infrastructure/storage/storageClient.ts`**
- préfixe de clés, par ex. `atout:v2:` (à trancher, voir plus bas) ;
- `createMemoryStorage()` : stockage de secours ;
- `resolveStorage()` : `localStorage` si accessible, sinon mémoire (try/catch car certains navigateurs lèvent une exception) ;
- `createStorageClient(store)` avec `readJson(key, fallback, guard)` et `writeJson(key, value): boolean` :
  - JSON corrompu, donnée absente ou garde rejetée → `fallback`, jamais d'exception ;
  - quota plein ou `setItem` qui échoue → `false`, l'application ne plante pas.

**3. `src/infrastructure/storage/LocalStorageMatchRepository.ts`** (implémente `MatchRepository`)
- clé `matches` ; lecture de la liste, filtrage des entrées invalides ;
- garde minimale : `id` non vide, `status` dans `playing | paused | finished | abandoned`, `schemaVersion === 1`, `gameSnapshot` présent ;
- `save(match)` : remplace si l'`id` existe, sinon ajoute (après `createMatch`, la partie est déjà complète) ;
- `findById(id)` → `Match | null` ;
- `findPlaying()` → statut `playing` seulement ; `findPaused()` → `paused` ; `findFinished()` → `finished` ;
- `findAll()` → toutes sauf `abandoned` (règle de `contenuV2.md`) ;
- aucun calcul de score, aucun import de `domain/rules`.

**4. `src/infrastructure/storage/LocalStoragePlayerRepository.ts`**
- clé `players` ; garde `id` non vide + `name` chaîne ;
- `findById`, `findAll`, et `save` / `update` (sémantique à trancher).

**5. `src/infrastructure/data/JsonGameRepository.ts`**
- lit `games.json` (`{ games: [...] }`), renvoie des copies (`structuredClone`) pour que l'extérieur ne mute pas le catalogue ;
- `findAll()`, `findById()` (→ `null` si inconnu) ;
- option : appeler `validateGame` au chargement pour signaler une fiche invalide tôt.

**6. `src/container.ts`**
- `createContainer(store = resolveStorage())` retourne `{ gameRepository, matchRepository, playerRepository }` ;
- `getContainer()` paresseux et singleton.

**7. Tests colocalisés** (Vitest, stockage mémoire injecté)
- `storageClient` : préfixe, aller-retour JSON, clé corrompue → fallback, garde, stockage qui lève ;
- repositories : `save` puis `findById`, mise à jour sur place, filtres par statut, `abandoned` exclu de `findAll`, partie inexistante → `null`, entrée corrompue ignorée ;
- `JsonGameRepository` : catalogue non vide, `findById` inconnu → `null` ;
- `container` : assemblage correct.

## Points à trancher avant d'écrire le code

1. **Préfixe des clés** : je recommande `atout:v2:` plutôt que `atout:v1:`. Les données V1 stockées dans le navigateur ont une forme incompatible ; un nouveau préfixe évite de les relire ou de les mélanger. `Match.schemaVersion` servira ensuite aux futures migrations (aujourd'hui : refuser/migrer si ≠ 1).
2. **`PlayerRepository.save` vs `update`** : `contenuV2.md` dit `save` = créer, `update` = modifier, alors que l'ancienne trace disait « les deux font la même chose ». Trois options : upsert pour les deux (le plus simple), `save` crée seulement / `update` modifie seulement (que faire si l'id existe déjà ou manque ?), ou upsert silencieux. Le port ne dit rien de ce cas d'erreur.
3. **Données invalides dans un tableau** : je recommande de filtrer les entrées invalides une par une (plutôt que de tout rejeter), pour ne pas perdre les parties valides à cause d'une seule ligne corrompue.
4. **`JsonGameRepository`** : valider les fiches avec `validateGame` au démarrage (plus sûr, mais l'infrastructure importe alors une règle du domaine) ou faire une lecture simple typée.

Côté limites, `localStorage` (~5 Mo, mono-onglet) suffit pour le MVP : chaque `Match` contient son `gameSnapshot` et ses manches, ce qui reste petit.

Je suis en mode Plan : je n'ai rien modifié. Dis-moi tes choix sur ces 4 points et bascule sur un agent d'implémentation pour que je crée ces fichiers.

---

## User

à quoi sert le préfixe des clés? explique le point 2 à trancher je comprends pas bien, et ensuite donnes les choses à faire minimales dans le cadre d'un mvp

---

## Assistant

## 1. À quoi sert le préfixe des clés ?

`localStorage` est un espace de stockage **partagé par toutes les pages du même site** (même origine : protocole + domaine + port). Les clés sont de simples chaînes de caractères, sans dossiers ni hiérarchie.

Sans préfixe, on écrirait :

- `matches`
- `players`

Risques :
- une autre application ou un autre script sur le même domaine qui utilise aussi la clé `players` écraserait tes données ;
- impossible de distinguer facilement les clés de l'application des autres ;
- si le modèle change (V1 → V2), les anciennes données ont la même clé et sont relues par erreur.

Avec le préfixe `atout:v2:`, les clés deviennent `atout:v2:matches` et `atout:v2:players`. C'est juste une convention de nommage. Son intérêt concret : changer `v2` en `v3` plus tard « isole » les nouvelles données des anciennes, sans avoir à deviner quelles clés supprimer. Pour le MVP, c'est une simple constante dans `storageClient.ts`.

## 2. Point 2 expliqué : `save` contre `update` pour un joueur

Un joueur est `{ id: 'p1', name: 'Ada' }`. Le port prévoit deux méthodes :

- `save(player)` : prévue pour **créer** un joueur ;
- `update(player)` : prévue pour **modifier** un joueur existant.

L'ambiguïté vient des cas « anormaux » :

| Appel | Cas normal | Cas qui pose question |
|---|---|---|
| `save(p1)` | p1 n'existe pas → on l'ajoute | p1 existe déjà → on remplace ? on refuse ? on ignore ? |
| `update(p1)` | p1 existe → on remplace son nom | p1 n'existe pas → on le crée ? on refuse ? on ignore ? |

Trois comportements possibles :

- **A. Upsert pour les deux** : `save` et `update` font exactement la même chose — si l'`id` existe on remplace, sinon on ajoute. Aucun cas ne plante, code le plus simple.
- **B. Rôles stricts** : `save` refuse un `id` déjà présent, `update` refuse un `id` inconnu (il faudrait lever une erreur ou ne rien faire). Plus rigoureux, mais l'interface devra gérer ces erreurs.
- **C. Mixte** : `save` = upsert, `update` = remplace seulement si l'`id` existe (sinon ne fait rien).

Ma recommandation pour le MVP : **A**. Les méthodes ne renvoient rien (`void`), l'interface n'a pas encore de gestion d'erreur, et en pratique elle appellera `save` pour un nouveau joueur et `update` pour un existant. Que les deux soient tolérantes évite les plantages inutiles.

## 3. Minimum à faire pour le MVP

1. **`StorageLike.ts`** : interface `getItem` / `setItem`.
2. **`storageClient.ts`** : préfixe `atout:v2:`, `createMemoryStorage`, `resolveStorage` (try/catch + repli mémoire), `createStorageClient` avec `readJson(key, fallback, guard)` et `writeJson` (retourne `false` si échec, ne lève jamais).
3. **`LocalStorageMatchRepository.ts`** : `save` (upsert par id), `findById`, `findPlaying`, `findPaused`, `findFinished`, `findAll` (exclut `abandoned`). Garde minimale à la lecture : `id`, `status` valide, `schemaVersion === 1`, `gameSnapshot` présent ; entrées invalides ignorées.
4. **`LocalStoragePlayerRepository.ts`** : `save` et `update` (même upsert), `findById`, `findAll` ; garde `id` non vide + `name` texte.
5. **`JsonGameRepository.ts`** : lit `games.json`, renvoie des copies, `findAll`, `findById` (→ `null` si inconnu).
6. **`container.ts`** : `createContainer(store)` + `getContainer()` paresseux ; supprimer `placeholder.ts`.
7. **Tests minimaux** : aller-retour `save`/`findById`, clé corrompue → repli `[]`, filtres par statut, `abandoned` exclu de `findAll`, joueur inconnu → `null`, catalogue chargé.

**À ne pas faire pour le MVP** : moteur de migration (juste refuser `schemaVersion ≠ 1`), synchronisation entre onglets, export/import, message d'erreur quota dans l'UI, validation exhaustive de chaque champ d'une partie stockée. Les hooks et écrans viendront après et consommeront simplement `getContainer()`.

Tout cela reste un plan : je n'ai rien modifié.

---

## User

pour le save et update player on part sur upsert pour les deux, est-ce qu'il faut changer qqch au code actuel? 

---

## Assistant

Non, rien à changer dans le code actuel.

- **`src/domain/ports/PlayerRepository.ts`** : les signatures sont déjà bonnes (`save(player): void`, `update(player): void`). L'upsert est un comportement d'implémentation, pas un changement de contrat.
- **Aucune implémentation n'existe encore** dans `infrastructure/storage/`, et rien n'appelle ces méthodes aujourd'hui (hooks et pages sont vides). Il n'y a donc aucun code à adapter.
- Le jour où on écrira `LocalStoragePlayerRepository`, il suffira d'avoir une seule méthode privée `upsert(player)` (remplace si l'`id` existe, sinon ajoute) appelée par `save` et `update`.

Seul point non-code : `docs/03-production/00-exigences/contenuV2.md` (lignes 49-50) dit encore « `save` : crée un joueur » / « `update` : modifie un joueur existant ». On pourra reformuler en « ajoute ou remplace par id » pour que la spec reste alignée (les traces IA sont historiques, on n'y touche pas).

Je reste en mode Plan : aucune modification effectuée.

---

## User

tout est bon pour moi alors, lance la génération du stockage local en respectant ce que tu as dit que t'allais faire

---

## Assistant

Le stockage local est en place et tout est vert.

## Fichiers créés / modifiés

| Fichier | Rôle |
|---|---|
| `src/infrastructure/storage/StorageLike.ts` | Contrat minimal `getItem` / `setItem` |
| `src/infrastructure/storage/storageClient.ts` | Préfixe `atout:v2:`, stockage mémoire de secours, `resolveStorage()` protégé, `readJson` avec repli si absent/corrompu/rejeté par la garde, `writeJson` qui renvoie `false` sans lever |
| `src/infrastructure/storage/LocalStorageMatchRepository.ts` | `save` (upsert par id), `findById`, `findPlaying`, `findPaused`, `findFinished`, `findAll` (exclut `abandoned`) ; garde minimale (`id`, statut valide, `schemaVersion === 1`, `gameSnapshot` présent), entrées invalides ignorées une par une |
| `src/infrastructure/storage/LocalStoragePlayerRepository.ts` | `save` et `update` = même upsert par id, `findById`, `findAll` |
| `src/infrastructure/data/JsonGameRepository.ts` | Lecture de `games.json`, copies via `structuredClone`, `findAll`, `findById` → `null` si inconnu |
| `src/container.ts` | `createContainer(store)` + `getContainer()` paresseux |
| `docs/03-production/00-exigences/contenuV2.md` | `save`/`update` joueur décrits comme upsert |
| `src/infrastructure/storage/placeholder.ts` | Supprimé |

## Tests ajoutés (colocalisés)

- `storageClient.test.ts` : préfixe, aller-retour, clé corrompue, garde, stockage qui échoue.
- `LocalStorageMatchRepository.test.ts` : sauvegarde/relecture, remplacement, filtres par statut, `abandoned` exclu de `findAll`, données corrompues, entrées invalides.
- `LocalStoragePlayerRepository.test.ts` : upsert (`save` et `update`), joueur inconnu, données corrompues.
- `JsonGameRepository.test.ts` : catalogue, `findById`, copies protégées, catalogue invalide refusé.
- `container.test.ts` : assemblage, partage du stockage, singleton.

## Vérifications

- `npm run typecheck` : OK
- `npm run lint` : OK
- `npm run test:run` : **10 fichiers, 353 tests passent** (327 avant, +26)
- `npm run build` : OK
