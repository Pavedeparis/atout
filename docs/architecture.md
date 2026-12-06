# Atout : architecture de l'interface (UI)

## Accueil 
Point d'entrée om on peut lancer, rejoindre ou reprendre une partie récente et affichage des jeux récents

* **1.1 Barre de recherche** (champ de saisie) : Sélectionnée (focus) dès le lancement de l'application (_À compléter : cible de la recherche (jeux seulement ? parties ?)._)

* **1.2 Bouton « Nouvelle partie »** (action) : _À compléter : ouvre-t-il la bibliothèque ou directement un choix de jeu ?_

* **1.3 Bouton « Rejoindre »** (action) : Ouvre la fenêtre de jonction (voir niveau 3, §A)

* **1.4 Section « Parties en cours »** (liste + lien) : Affiche les parties en cours. Un bouton « Tout voir » donne la liste complète. _À compléter : nombre de cartes affichées, contenu d'une carte._

* **1.5 Section « Jeux récents »** (liste + lien) : Affiche les derniers jeux joués. Un bouton mène à la bibliothèque (2)

* **1.6 Section « Découverte d'un jeu »** (action) : Suggestion d'un jeu à découvrir en fonctions de plusieurs questions

## Bibliothèque
Recherche d'un jeu (avec filtres principaux et filtres avancés), générateur d'un jeu aléatoire et affichage de tous les jeux dans la bibliothèque pour lire ses règles et lancer une partie

* **2.1 Barre de recherche** (champ de saisie) : Sélectionné (focus) à l'affichage de la page, filtre la liste sans tenir compte des accents ni des majuscules pour afficher les jeux correspondant au texte saisi

* **2.2 Filtres principaux** (sélecteurs) : Filtres sélectionnables directement. _À compléter : liste des filtres principaux (nombre de joueurs, durée, type de comptage…)._ 

* **2.3 Bouton « Filtres spécifiques »** (action) : Ouvre les filtres avancés. _À compléter : contenu et présentation (panneau, page, fenêtre)._

Les filtres s'appliquent à l'onglet sélectionné.

* **2.4 Liste des jeux** (liste de cartes + lien) : Une carte par jeu (nom, plage de joueurs, mode de comptage). Un clic ouvre la page du jeu. Message clair si aucun résultat.
* * **2.4.1 Onglet Général** (onglet) : liste des tous les jeux de manière générale
* * **2.4.2 Onglet Favoris** (onglet) : liste des jeux favoris 
* * **2.4.3 Onglet Cartes** (onglet) : liste des jeux de cartes 
* * **2.4.4 Onglet Dés** (onglet) : liste des jeux de dés
* * **2.4.5 Onglet Société** (onglet) : liste des jeux de société 


* **2.5 Page d'un jeu** (écran) : 
* * **2.5.1 Bouton retour** (action) : retour à la page précédente 
* * **2.5.1 Onglet Règles** (onglet) : Règles descriptives de base du jeu
* * **2.5.2 Onglet Variantes** (onglet) : Liste des variantes possibles. _À compléter : comment une variante se sélectionne._
* * **2.5.3 Onglet Glossaire** (onglet) : Vocabulaire propre au jeu. _À compléter : source des définitions._
* * **2.5.4 Bouton « Adapter »** (action, hors onglet) : Ouvre les paramètres de la partie (variantes, nombre de manches, score cible…).
* * **2.5.5 Bouton « Lancer la partie »** (action, hors onglet) : Mène à la préparation de partie : choix des joueurs, nombre de manches
Les deux boutons (2.5.4 et 2.5.5) restent visibles quel que soit l'onglet ouvert.

## Historique
Planifier, revoir ses parties et en modifier, suivre ses statistiques de jeux

* **3.1 Onglet Historique** (onglet) : Liste des parties terminées. Chaque carte affiche la partie, avec à gauche **mon rang** (mon classement) sur cette partie. _À compléter : informations de la carte (jeu, date, joueurs), détail d'une partie._ 

* **3.2 Onglet Agenda** (onglet) : Pour les groupes et les événements. Permet de planifier des parties. _À compléter : vue (mois, liste), création d'un événement, lien avec les groupes de la destination 4._

## Statistiques
* **4.1 Nombre de victoires** : 
* **4.2 Nombre de parties jouées** :
* **4.3 Taux de victoires** :
* **4.4 Graphe d'activité** :
* **4.5 Jeu le plus joué** :

## Amis
Gérer ses amis et ses groupes de jeu

* **4.1 Bouton « Ajouter un ami »** (action, hors onglet) : _À compléter : par pseudo, par code, par QR code ?_
* **4.2 Bouton « Ajouter un groupe »** (action, hors onglet) : Sélectionner des amis
* **4.3 Onglet Amis** (onglet) : Liste des amis. Chaque carte d'ami affiche des statistiques de jeu (ex. parties jouées). 
* **4.4 Onglet Groupes d'amis** (onglet) : Liste des groupes. Chaque carte de groupe affiche des statistiques de jeu (ex. parties jouées).

## Glossaire


## Profil
Affichage de toutes les informations du profil, paramètres, gérer ses préférences, affichage des jeux favoris

* **6.1 Informations sur le profil** : pseudo
* **6.2 Jeux favoris** (liste de cartes) : affichage des jeux préférés enregistrés pour aller plus vite 
* **6.3 Paramètres de l'application** (bouton) : thèmes de l'application, gérer ses données stockées

--- 

## Fenêtres et éléments transverses

### A. Fenêtre « Rejoindre » (depuis 1.3)

Permet de rejoindre une table. Deux voies :

* A.1 : **Entrer un code** : Le code est affiché sur le téléphone principal (celui qui héberge la partie)
* A.2 : **Scanner un QR code** : Scan du QR code affiché sur le téléphone principal
* A.3 : Bouton « Rejoindre la table » : Valide la jonction une fois le code saisi ou le QR code scanné

### B. Éléments répétés

| Élément | Où | Description |
|---|---|---|
| Carte de jeu | 1.5, 2.4 | _à compléter_ |
| Carte de partie en cours | 1.4 | _à compléter_ |
| Carte de partie terminée | 3.2 | _à compléter_ |
| Carte d'ami / de groupe | 4.2, 4.3 | _à compléter_ |

---

## Parcours principaux

| Parcours | Étapes |
|---|---|
| Lancer une partie depuis la bibliothèque | 2 Bibliothèque → 2.5 page d'un jeu → (2.5.4 Adapter) → 2.5.5 Lancer la partie → choix des joueurs → partie |
| Lancer une partie depuis l'accueil | 1.2 Nouvelle partie → choix du jeu → … _(à préciser)_ |
| Reprendre une partie | 1.4 Parties en cours → carte → partie |
| Rejoindre une partie d'un ami | 1.3 Rejoindre → code ou QR code → « Rejoindre la table » |
| Planifier une partie | 3.1 Agenda → nouvel événement (groupe, jeu, date) |

---

## Idées pour l'esthétisme et l'UI
* Affichage de la carte profil avec une grande carte avec le nom 
* Affichage de cartes pour chaque joueur, amis etc, et qu'on puisse avoir la carte vu de face, on clique ça la focus sur le centre de la page et on peut la flip 
* Avoir 4 onglets pour avoir une couleur (famille de carte) par onglet et quand l'onglet est actif, la couleur est en fond de tout, un peu transparent 

---

## Points d'attention

1. **Fonctions réseau.** « Rejoindre », « Amis » et les groupes partagés supposent que plusieurs appareils communiquent. Or le MVP est local, sans serveur ni compte (ADR06), et la priorisation classe le partage multi-appareils (US14) et le compte en ligne (US22) en « Won't ». Ces écrans peuvent être dessinés dès maintenant, mais ne pourront fonctionner qu'avec un backend. À décider : les construire en maquette seulement, ou les repousser après le MVP.
2. **Amis et groupes.** Les groupes de joueurs locaux (US08) existent dans la priorisation, mais les « amis » (comptes d'autres personnes) n'y figurent pas. À clarifier : un ami est-il un simple pseudo local, ou un compte réel ?
3. **Glossaire, agenda, découverte de jeu.** Ces trois fonctions n'ont pas de user story dans le backlog actuel. Il faudra les ajouter avant de les planifier dans la feuille de route.
4. **Navigation.** L'application navigue aujourd'hui par un état local à deux écrans (ADR09). Quatre destinations et des onglets internes justifieront probablement un routeur : ce sera à réévaluer.
5. **Variantes.** Elles correspondent à US04 (priorité « Could »).
