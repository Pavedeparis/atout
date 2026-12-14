**US01 : Rechercher un jeu par nom :** En tant que joueur, je veux rechercher un jeu par son nom  dans la bibliothèque afin de trouver rapidement ses règles et sa fiche. 
Critères d’acceptation :
- Etant donné que je suis sur la bibliothèque de jeux, quand je saisis un nom, alors la liste filtre en affichant les jeux correspondants (sans prendre en compte les majuscules ni les accents). 

**US02a : Consulter les règles d’un jeu :** En tant que joueur, je veux consulter les règles de base d’un jeu (y compris en milieu de partie), afin de trancher sur un doute.
Critères d’acceptation :
- Etant donné que j’ai sélectionné un jeu, quand j’ouvre la section des règles, alors les règles s’affichent à l’écran. 

**US02b : Consulter les règles pendant la partie :** En tant que joueur, je veux consulter les règles du jeu actif en cours de partie afin de trancher un litige sans quitter ma partie.
- Étant donné que je suis en cours de partie, quand j’ouvre les règles du jeu actif puis que je reviens à la partie, alors mes manches et mes scores sont inchangés.

**US03 : Filtrer les jeux :** En tant que joueur, je veux filtrer les jeux en fonction du nombre de joueurs afin de trouver un jeu adapté à notre groupe. 
Critères d’acceptation :
- Etant donné que je suis dans la bibliothèque, quand je paramètre un filtre (nombre de joueurs), alors la liste des jeux compatibles s’affiche. 

**US04 : Activer des variantes de règles :** En tant que joueur, je veux voir les différentes variantes possibles d’un jeu, afin de choisir celles à activer pour la partie.
Critères d’acceptation :
- Etant donné que je configure une partie, quand j’affiche les variantes du jeu, alors la liste des variantes disponibles s’affiche. 
- Etant donné que je sélectionne une variante, quand je lance la partie, alors la variante choisie est prise en compte. 

**US05 : Découverte de jeux :** En tant que joueur, je veux voir des jeux similaires à celui que j’ai sélectionné afin de découvrir de nouveaux jeux.
Critères d’acceptation :
- Etant donné que je consulte un jeu, quand j’affiche les jeux similaires, alors une liste d’autres jeux apparaît. 
- Etant donné que je clique sur un jeu similaire, quand la sélection est faite, alors la fiche de ce jeu s’affiche. 

**US06 : Créer un jeu personnalisé :** En tant que joueur, je veux créer un jeu personnalisé en indiquant les informations nécessaires, afin d’enregistrer nos parties sur un jeu absent de la bibliothèque. 
Critères d’acceptation :
- Etant donné que je remplis le formulaire d’un ajout d’un jeu (avec toutes les informations nécessaires), quand je valide avec des informations valides, alors le jeu est enregistré et visible dans la bibliothèque. 

**US07 : Ajouter des joueurs locaux :** En tant que joueur, je veux ajouter des joueurs locaux avec un pseudo afin de les sélectionner rapidement pour la partie. 
Critères d’acceptation :
- Etant donné que je suis sur l’écran d’ajout de joueur, quand je saisis un pseudo et valide, alors le joueur apparaît dans la liste des joueurs disponibles. 

**US08 : Créer et utiliser des groupes de joueurs :** En tant que joueur, je veux créer des groupes de joueurs récurrents, afin d’ajouter tous les membres en une seule fois au lancement d’une partie. 
Critères d’acceptation :
- Etant donné que j’ai créé un groupe, quand j’indique un nom et je choisis des joueurs, alors le groupe est sauvegardé. 
- Etant donné que je prépare une partie, quand je choisis un groupe existant, alors ses membres sont ajoutés à la sélection. 

**US09 : Configurer et lancer une partie :** En tant que joueur, je veux créer et lancer une partie en choisissant un jeu et des joueurs locaux afin de démarrer le suivi des scores. 
Critères d’acceptation : 
- Etant donné que j’ai choisi un jeu et un nombre de joueurs autorisé, quand je lance la partie, alors la partie démarre et s’enregistre. 
- Étant donné que le nombre de joueurs est inférieur au minimum ou supérieur au maximum du jeu, quand je tente de lancer la partie, alors le lancement est bloqué et un message d'alerte s'affiche.

**US10 : Saisir les scores manche par manche :** En tant que joueur, je veux saisir les points manche par manche pour chaque joueur, afin de calculer les scores totaux et le classement. 
Critères d’acceptation :
- Etant donné qu’une partie est en cours, quand je saisis les scores d’une manche et valide, alors les scores totaux des joueurs sont mis à jour. 

**US11 : Corriger le score d’une manche précédente :** En tant que joueur, je veux pouvoir modifier le score d’une manche précédente en cas d’erreur de saisie, afin de garder les scores justes. 
Critères d’acceptation :
- Etant donné qu’au moins une manche a été saisie, quand je modifie le score d’une manche précédente et je valide, alors le score de la manche et le total du joueur sont mis à jour. 
- Etant donné que j’annule la modification, quand je quitte l’édition, alors les scores précédents restent inchangés. 

**US12 : Suivre le tour et le sens du jeu :** En tant que joueur, je veux que l’application m’indique visuellement le tour en cours et le sens du jeu afin de ne pas perdre le fil de la partie. 
Critères d’acceptation :
- Etant donné qu’une partie est en cours, quand la partie s’affiche, alors le joueur dont c’est le tour et le sens du jeu sont visibles à l’écran. 
- Etant donné que le tour passe au joueur suivant, quand l’action est effectuée, alors l’indicateur du joueur actif change. 

**US13 : Détecter la fin de partie et afficher le classement :** En tant que joueur, je veux être averti lorsqu’un joueur atteint le score cible ou la fin prévue, afin de clôturer la partie et afficher le classement final. 
Critères d’acceptation :
- Etant donné qu’un joueur atteint ou dépasse le score cible, quand la manche est validée, alors une notification de fin de partie apparaît avec le vainqueur et le classement. 
- Etant donné que la fin de partie est validée, quand la partie est clôturée, alors elle est marquée comme terminée. 

**US14 : Partager la saisie des scores sur plusieurs appareils :** En tant que joueur je veux permettre aux autres joueurs de saisir leurs propres points depuis leur appareil afin de répartir la saisie. 
Critères d’acceptation :
- Etant donné qu’une partie est en cours, quand j’active le partage de la saisie, alors les joueurs peuvent saisir des scores pour la partie.
- Etant donné qu’un autre joueur saisit une manche, quand la saisie est validée alors les scores mis à jour sont visibles. 

**US15 : Sauvegarder automatiquement la partie :** En tant que joueur, je veux que la partie soit automatiquement sauvegardée à chaque manche afin de ne rien perdre si l’application se ferme par accident. 
Critères d’acceptation :
- Etant donné qu’une manche est validée, quand la sauvegarde automatique s’exécute, alors les données de la manche sont enregistrées. 
- Etant donné qu’une partie était en cours quand l’application a été fermée, quand je rouvre l’application, alors cette partie est proposée à la reprise avec toutes les manches déjà enregistrées.

**US16 : Mettre en pause et reprendre une partie :** En tant que joueur, je veux pouvoir mettre une partie en pause puis la reprendre ultérieurement, afin d’interrompre une partie sans perdre les scores. 
Critères d’acceptation :
- Etant donné qu’une partie est en cours, quand je la mets en pause, alors son état passe en pause en gardant les scores actuels. 
- Etant donné qu’une partie est en pause, quand je clique pour la reprendre alors la partie redevient active. 

**US17 : Abandonner une partie :** En tant que joueur, je veux pouvoir abandonner une partie en cours de route, afin de la clore si nous arrêtons avant la fin prévue. 
Critères d’acceptation :
- Etant donné qu’une partie est en cours, quand je choisis d’abandonner la partie et confirme, alors la partie est marquée comme abandonnée et n’apparaît plus dans les parties actives. 
- Etant donné que j’annule l’abandon, quand je ferme la confirmation, alors la partie continue normalement. 

**US18 : Ajouter ou retirer un joueur en cours de partie :** En tant que joueur, je veux pouvoir ajouter ou retirer un joueur en cours de partie, afin d’adapter la partie en direct.
Critères d’acceptation :
- Étant donné qu’une partie est en cours, quand je retire ou ajoute un joueur en respectant les bornes min/max du jeu, alors la liste des participants actifs est mise à jour tout en conservant les manches passées.

**US19 : Consulter l’historique des parties terminées :** En tant que joueur, je veux consulter l’historique de mes anciennes parties terminées afin de revoir les dates, les scores et les classements. 
Critères d’acceptation :
- Etant donné que des parties sont à l’état de terminée, quand j’ouvre l’historique, alors elles s’affichent avec le nom du jeu, la date et le classement. 

**US20 : Consulter mes statistiques de victoires et duels :** En tant que joueur, je veux voir mon pourcentage de victoires par jeu et mon bilan face à un adversaire donné, afin de suivre mes performances. 
Critères d’acceptation :
- Etant donné que j’ai joué des parties terminées, quand j’affiche mes statistiques par jeu, alors le pourcentage de victoires par jeu et mon bilan face à un autre joueurs s’affichent. 

**US21 : Débloquer des trophées :** En tant que joueur, je veux débloquer des trophées selon des objectifs, afin d’ajouter du fun à mes parties.
Critères d’acceptation :
- Etant donné qu’une condition de trophée est remplie à la fin d’une partie, quand la partie se termine, alors le trophée est débloqué. 
- Etant donné que j’ai débloqué un trophée, quand je consulte mes trophées, alors il apparait comme débloqué. 
- Etant donné que la possibilité d’avoir des trophées existe quand je consulte la bibliothèque de trophées, alors les conditions d’obtention sont affichées. 

**US22 : Créer un compte utilisateur en ligne :** En tant que joueur, je veux créer un compte en ligne afin de synchroniser mes parties et préférences sur plusieurs appareils. 
- Etant donné que je suis sur l’écran de création de compte, quand je saisis mes informations et valide, alors mon compte est créé. 
- Étant donné que je me connecte à mon compte sur un autre appareil, quand la synchronisation s’effectue, alors je retrouve mes parties et préférences.

**US23 : Personnaliser le thème :** En tant que joueur, je veux choisir le thème de l’interface, afin d’adapter l’interface à mes préférences.
Critères d’acceptation :
- Etant donné que je suis dans les paramètres d’affichage, quand je sélectionne un thème, alors l’apparence de l’interface change. 
- Etant donné qu’un thème a été choisi, quand je relance l’application, alors le thème reste sélectionné. 

**US24 : Ajouter ou supprimer un jeu/variante en favori :** En tant que joueur, je veux ajouter/retirer en favori un jeu (ou une variante), afin d’y accéder plus rapidement. 
Critères d’acceptation :
- Étant donné que je consulte la fiche d'un jeu ou d'une de ses variantes, quand je l'ajoute aux favoris, alors l'élément est marqué comme favori et apparaît dans ma liste de favoris. 
- Étant donné qu'un jeu/ variante est déjà dans mes favoris, quand je le retire des favoris, alors il n'est plus marqué comme favori et disparaît de ma liste de favoris.  
- Étant donné que j'ai modifié mes favoris, quand je recharge l'application, alors la liste des favoris conservés correspond à mes derniers ajouts et retraits.

**US25 : Masquer les fonctionnalités inutilisées :** En tant que joueur, je veux pouvoir masquer les sections secondaires que je n’utilise pas (ex. statistiques, variantes), afin de garder une interface épurée. 
Critères d’acceptation : 
- Etant donné que je désactive une option dans les paramètres d’affichage, quand je navigue dans l’application, alors la section correspondante est masquée. 

### Priorisation MOSCOW et BACKLOG

| | MUST | SHOULD | COULD | WON’T |
| :--- | :--- | :--- | :--- | :--- |
| **Trouver un jeu** | US01 | US03 | | US05, US24 |
| **Comprendre et adapter un jeu** | US02a | US02b | US04 | US06 |
| **Configurer et lancer une partie** | US07, US09 | US08 | | |
| **Jouer et compter** | US10 | US11, US12, US18 | | |
| **Interrompre ou conclure une partie** | US13, US15 | US16, US17 | | |
| **Historique et statistiques** | | US19 | US20 | US21 |
| **Espace personnel** | | | | US23, US25 |
| **Jouer en réseau** | | | | US14, US22 |