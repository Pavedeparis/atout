# Rapport  
Pour le détail complet, voir le [rapport écrit](./docs/MERANGER_Sarah_Dev_Log_Rapport.pdf). 
* Branche **main** correspond au cycle 1
* Branche **refonte** correspond au cycle 2 et au rendu final 

## 01 - Gestion des besoins 
- [X] **User stories** 
- [X] **Backlog**

[Fichier](./docs/01-besoins/02-user_stories.md) qui reprend les US de 01 à 25 et le backlog avec la priorisation Moscow.

## 02 - Conception

- [X] **Diagramme C4** (niveaux 1 et 2) : [image](./docs/02-conception) et [traces IA](https://claude.ai/share/81d5b840-6c2c-47a1-8b50-426eb5140440) (Claude, Sonnet 5.5, medium)

- [] **Diagramme E/A** : Non produit sous forme de diagramme E/A séparé car la priorité a été donnée aux modèles conceptuels v1/v2 (SQL/JSON) et au modèle de briques adaptées au localStorage, des brouillons de diagramme E/A ont été fait pour aider à la réflexion avant de se pencher vers l'IA pour faier le modèle de données

- [~] **Schéma DB** (SQL) pour la représentation conceptuelle du modèle 
  * Cycle 1 : [atout_mvp_v1](./docs/02-conception/atout_mvp_v1.png) et [sql_v1](./docs/02-conception/atout_mvp_v1.sql)
  * Cycle 2 : [atout_mvp_v2](./docs/02-conception/atout_mvp_v2.png) et [sql_v2](./docs/02-conception/atout_mvp_v2.sql)

## 03 - Production
Le projet a eu deux cycles : un **premier (versions V1 à V16)** qui a été trop dirigé par l'IA et un **second (étapes 1 à 7)** après la prise de conscience qui a été plus contrôlé mais n'a pas atteint un résultat satisfaisant à cause d'une mauvaise organisation durant la contrainte de temps mais permet de continuer sur cette lancée pour le développement hors-cours. 

[X] **Un peu de code de la couche métier** [/rules](./src/domain/rules/)

[X] **Maquette**
  * Fichiers Figma Make
    * **[Structure d'Atout](https://www.figma.com/make/RbWB2z0XlCsxh7XwYo0u4A/Atout--structure?t=MNCgpRdeYbRco2my-20&fullscreen=1)** inspirée du projet tel qu'il était en juin 
    * **[Apparence d'Atout](https://www.figma.com/make/Sin9n6mHGaWuwDqr43oiVt/Atout--esth%C3%A9tique?t=cTucqKfMBzyTp51r-1)** inspirée d'un style diégétique, immersif, appliqué aux jeux 
    * **[Rendu final d'Atout](https://www.figma.com/make/Rpz0LlVEhfzqUzRafNwKYn/Fusionner-les-interfaces?t=tqZCQzuiBuuGOjDm-1)** inspiré de la fusion des 2 figma make ci-dessus
  * Fichiers d'exigences 
    * [Documentation de l'interface](./docs/03-production/00-exigences/ui.md)
    * [Description de l'interface](./docs/03-production/00-exigences/architecture.md), tels que les écrans, les actions possibles, l'organisation de l'interface etc. 

- [X] ADR (quelques)
  * **Cycle 1** (ADR 01 à 09) : premières décisions, conservées comme historique. Ces ADR ont été produites par l'IA au fil des sessions du cycle 1, sans demande explicite de ma part et sans relecture critique. Elles décrivent surtout le code tel qu'il était, avec le vocabulaire du moment. Je les conserve dans leur dossier d'origine et je ne les recopie pas dans le cycle 2, pour garder une seule version de chaque décision.
    * 01 : React + TypeScript + Vite	
    * 02 : Structure en couches	
    * 03 : Arborescence et emplacement des tests
    * 04 : Règles pures et immuables 
    * 05 : Find de partie et classement
    * 06 : MVP local, sans backend	
    * 07 : Sauvegarde locale
    * 08 : Tests colocalisés
    * 09 : Navigation par état local
  * **Cycle 2** (ADR 011 et 012) : décisions de la refonte 
    * 011 :	Recalcul de l'état à partir des saisies
    * 012	: Isolation du stockage

Les ADR valides à l'heure actuelle sont : 01, 02, 04, 06, 08, 09, 11, 12. 

## 04 - Tests et vérification 
[X] **Tests** (quelques - unitaires et d'intégration) : tests unitaires pour la couche métier `/rules` seulement car ce sont des règles pures où les mêmes entrées donnent les mêmes sorties. 

## 05 - Conclusion

Ce projet confirme l’intérêt d’**Atout** comme outil local et rapide autour de la table, tout en servant de terrain d’apprentissage concret sur l’usage de l’IA en développement. Le socle de l’**Étape 1 (MVP)** est engagé avec une séparation claire entre la logique métier (`rules/`), la persistance locale et l’interface React, consolidée lors du **Cycle 2** (ports et adaptateur, tests unitaires Vitest sur les règles pures).

Le Cycle 1 a privilégié la vitesse au détriment de la vérification continue, certaines traces IA antérieures à la V8 manquent, l’UI reste basique, `localStorage` montre ses limites et la rédaction des ADR demande encore du recul pour juger de leur utilité réelle.

Ce projet a de nombreuses pistes d'évolution, en commençant par stabiliser l’exécution du compteur et la couverture de tests (stockage et intégration) avant d’envisager les étapes suivantes (historique, variantes, puis fonctions sociales), avec une piste d’exploration à plus long terme autour des *knowledge graphs* pour structurer et rapprocher les jeux. 

## 06 - Annexe
- [~] **Traces d'IA** : pas toutes, la plupart des utilisations d'opencode sont en markdown dans le dossier [docs/05-traces-IA](./docs/05-traces-IA/) et celles d'autres IA génératives sont en lien dans le rapport écrit. 

- [X] **Rapport** complet et rédigé (17 pages) sous format pdf, sinon récaputilatif rapide dans le readme si présent. 

- [X] **Specification API** (OpenAPI si API web, sinon specification des fonctions servant à l'integration couche métier/couche présentation) elle a été faite dans les fichiers contenu.md ([V1 (cycle 1)](./docs/03-production/00-exigences/contenuV1.md) et [V2 (cycle2)](./docs/03-production/00-exigences/contenuV2.md))