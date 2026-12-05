# ADR 05 — La fin de partie et le classement

## Statut
Accepté.

## Contexte
Les jeux ne se terminent pas tous de la même façon : certains après un nombre de manches, d'autres quand un score cible est atteint, d'autres quand il ne reste qu'un joueur. Le classement peut se faire au score ou par élimination. Le moteur doit gérer ces cas sans connaître les jeux (ADR 03).

## Décision
- La fin est décrite par `EndCondition` : `rounds`, `target_score`, `last_active_player` ou `manual`.
- Le classement est décrit par `RankingMode` : `score` ou `elimination`.
- `isGameOver` est une fonction pure qui reçoit les totaux et le nombre de manches ; `isMatchOver` lit l'état complet de la partie.
- Un score cible n'est atteint que si un **leader unique** existe. En cas d'égalité en tête, la partie continue.
- Les ex æquo partagent le même rang. Pour l'attribution `most`, `tie_policy` décide si les points sont perdus (`none`), accordés à chaque ex æquo (`shared`) ou répartis (`split`, ajouté en V15).

## Conséquences
**Positives :**
- un seul moteur couvre les quatre jeux fournis ;
- les règles de fin sont testables séparément ;
- le comportement en cas d'égalité est explicite.

**Négatives :**
- les cas d'égalité sont subtils et doivent être documentés ;
- aucun départage secondaire (par exemple la dernière manche) n'est prévu pour l'instant.

## Alternatives écartées
- **Conditions de fin codées par jeu** : contraire à ADR 03 (moteur générique).
- **Classement figé au score** : ne gère pas les jeux par élimination.
