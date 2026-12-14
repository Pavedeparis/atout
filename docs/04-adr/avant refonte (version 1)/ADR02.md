# ADR 02 — Une structure en couches

## Statut
Accepté.

## Contexte
Le projet mélange trois responsabilités : les règles du jeu, l'accès aux données et l'affichage. Si tout était dans les mêmes fichiers, un changement d'affichage pourrait casser une règle, et les tests deviendraient difficiles.

## Décision
On range le code en trois dossiers, plus deux fichiers à la racine :

```text
src/
├── domain/            # le cœur : types, règles, contrats
│   ├── entities/      # les types métier
│   ├── ports/         # les interfaces d'accès aux données
│   └── rules/         # les calculs et les transitions
├── infrastructure/    # les détails techniques
│   └── data/          # lecture de games.json
├── presentation/      # l'interface React
│   ├── components/    # composants réutilisables
│   ├── hooks/         # état et actions
│   └── pages/         # écrans
├── container.ts       # assemble les dépendances
└── App.tsx            # navigation entre les écrans
```

La règle de dépendance est simple : `presentation → domain ← infrastructure`.
Le domaine ne connaît ni React ni `localStorage`. L'infrastructure dépend du domaine (elle implémente ses interfaces), jamais l'inverse.

## Conséquences
**Positives :**
- chaque partie du code a une place claire ;
- le domaine se teste sans navigateur ;
- on peut changer le stockage sans toucher aux écrans.

**Négatives :**
- un peu plus de fichiers à créer ;
- la règle de dépendance doit être respectée à la main.

## Alternatives écartées
- **Tout dans `src/`** : rapide au début, illisible ensuite.
- **Tout dans le domaine** : le domaine dépendrait du navigateur, donc serait intestable.
