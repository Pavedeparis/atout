# ADR-012 : Isoler le stockage derrière des contrats

## Statut

Accepté, remplace l'ADR 07 sur la sauvegarde locale

## Contexte

L'application doit garder les parties et les joueurs après un rechargement, sans serveur. Le stockage du navigateur peut cependant manquer, être bloqué en navigation privée ou refuser une écriture faute de place. Les écrans ne doivent pas avoir à connaître ces détails, et les tests ne doivent pas dépendre d'un vrai navigateur. Trois choses doivent être conservées : le catalogue des jeux, les parties et les joueurs.

## Décision

Le domaine définit trois contrats d'accès aux données : un pour le catalogue, un pour les parties, un pour les joueurs. La couche infrastructure fournit les implémentations : le catalogue est lu dans le fichier des jeux, les parties et les joueurs sont enregistrés dans le stockage local. Un conteneur assemble ces implémentations autour d'un stockage commun, avec une version de secours en mémoire lorsque le stockage du navigateur n'est pas disponible. Un petit adaptateur commun gère le préfixe des clés, la conversion en JSON, les valeurs de repli et les vérifications à la lecture. Les repositories restent synchrones et ne contiennent aucun calcul de score.

**Alternative écartée :** appeler directement le stockage du navigateur dans les hooks. Cela demanderait moins de fichiers, mais le domaine deviendrait impossible à tester sans navigateur et la conversion des données serait répétée à plusieurs endroits. Une bibliothèque de persistance a également été écartée : elle ajouterait une dépendance et des notions supplémentaires pour un besoin local qui reste simple.

## Conséquences

**Ce que ça nous facilite :**

- les règles et les hooks se testent avec un stockage en mémoire, sans navigateur
- le stockage pourra être remplacé plus tard sans toucher au domaine ni aux écrans
- le préfixe des clés, les vérifications et le traitement des données abîmées sont regroupés au même endroit
- aucune dépendance supplémentaire n'est nécessaire

**Ce que ça nous coûte :**

- la conversion des données et les migrations de version restent à écrire à la main
- quand le stockage du navigateur est indisponible, l'application bascule en mémoire sans le signaler : les données disparaissent au rechargement
- chaque sauvegarde relit puis réécrit l'ensemble des parties, ce qui alourdit le travail à mesure que l'historique grandit
- une écriture refusée, par exemple quand le stockage est plein, n'est pas remontée à l'utilisateur
- rien n'est prévu pour synchroniser plusieurs onglets ouverts en même temps