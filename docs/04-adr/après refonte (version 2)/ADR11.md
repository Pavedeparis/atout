# ADR-011 : Recalculer l'état d'une partie à partir des saisies

## Statut

Accepté, prolonge l'ADR 04 sur les règles pures

## Contexte

Pendant une partie, l'application doit afficher les totaux, l'évolution des scores manche par manche, les joueurs éliminés et le classement. Deux approches sont possibles : conserver ces valeurs et les mettre à jour à chaque saisie, ou les recalculer à partir de ce que l'utilisateur a réellement entré. La refonte permet de corriger une manche déjà jouée et d'ajouter des événements en cours de partie. Avec des valeurs conservées, il faudrait défaire puis refaire les calculs à chaque correction, avec le risque de ne plus savoir quelle version est la bonne.

## Décision

La partie ne conserve que les faits : les paramètres choisis, les saisies de chaque manche, les événements et les valeurs de fin de partie. Les totaux, l'historique, les éliminations et le classement sont recalculés à la demande à partir de ces faits. Le fichier des types du domaine précise d'ailleurs que cet état est calculé et jamais stocké. La fonction computeMatchState produit l'ensemble, et isEndConditionReached vérifie de la même façon si la partie est terminée. Le hook useMatch garde le résultat en mémoire pour éviter de recalculer à chaque affichage, puis enregistre la partie après chaque modification. Corriger une manche revient donc à la remplacer, puis à recalculer toute la partie.

**Alternative écartée :** conserver les totaux et les mettre à jour à chaque manche. C'est plus rapide à lire, mais cela crée deux sources de vérité : les saisies d'un côté, les totaux de l'autre. La moindre erreur de mise à jour fausse durablement la partie, et corriger une manche passée devient compliqué.

## Conséquences

**Ce que ça nous facilite :**

- les saisies restent la seule source de vérité 
- corriger ou supprimer une manche déjà jouée ne demande aucun rattrapage 
- les règles restent simples à tester, sans stockage ni navigateur 
- le classement et la fin de partie correspondent toujours aux saisies 
- les futures statistiques pourront se déduire des mêmes données

**Ce que ça nous coûte :**

- toute la partie est recalculée à chaque modification, ce qui devient sensible si les manches et les joueurs se multiplient 
- le calcul doit rester stable : rejouer les mêmes saisies doit toujours donner le même résultat 
- aucun total n'est disponible sans recalculer la partie 
- l'historique n'existe qu'en mémoire et devra être reconstruit pour des statistiques globales