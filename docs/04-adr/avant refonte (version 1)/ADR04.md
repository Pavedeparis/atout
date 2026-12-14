# ADR 04 — Des règles pures et immuables

## Statut
Accepté.

## Contexte
Les scores dépendent de l'historique des manches. Si une fonction modifiait la partie qu'elle reçoit, une correction de manche pourrait laisser des scores faux, et les tests deviendraient difficiles à écrire.

## Décision
Les fonctions du domaine sont **pures** et **immuables** :
- elles ne modifient jamais leurs arguments ;
- elles renvoient toujours un **nouvel** objet ;
- elles ne créent ni date ni identifiant : `id`, `startedAt`, `updatedAt` sont reçus en paramètres.

## Conséquences
**Positives :**
- résultats prévisibles et faciles à tester (`next !== previous`) ;
- correction d'une manche sans effet de bord ;
- les totaux sont toujours recalculés depuis `match.rounds`, donc jamais désynchronisés.

**Négatives :**
- on crée plus d'objets (négligeable à cette échelle) ;
- il faut penser à fournir la date à l'appel.

## Alternatives écartées
- **Modifier la partie en place** : plus rapide à écrire, mais provoque des bugs silencieux.
- **`new Date()` dans le domaine** : rend les tests non déterministes.
