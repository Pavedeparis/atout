# ADR 08 — Tests colocalisés avec le code

## Statut
Accepté.

## Contexte
Les tests peuvent être rangés dans un dossier `tests/` séparé ou à côté du code testé. Un dossier séparé oblige à faire des allers-retours et rend les fichiers orphelins faciles à oublier.

## Décision
Chaque fichier de test est placé **à côté** du fichier qu'il teste, avec le suffixe `.test.ts` (ou `.test.tsx` pour React).

```text
src/
├── domain/
│   └── rules/
│       ├── gameRules.ts
│       ├── gameRules.test.ts
│       ├── scoringRules.ts
│       └── scoringRules.test.ts
└── infrastructure/
    └── data/
        ├── JsonGameRepository.ts
        └── JsonGameRepository.test.ts
```

Les tests tournent avec Vitest. L'environnement `jsdom` et le fichier `setupTests.ts` sont configurés dans `vite.config.ts`, qui porte à la fois la configuration Vite et le bloc `test`.

## Conséquences
**Positives :**
- on voit tout de suite si un fichier est testé ;
- renommer ou supprimer un fichier rappelle de faire de même pour son test ;
- les tests restent proches du code qu'ils expliquent.

**Négatives :**
- les dossiers contiennent deux fois plus de fichiers ;
- il faut respecter une convention de nommage stricte (`.test.ts`).

## Alternatives écartées
- **Un dossier `tests/` global** : séparation artificielle, oublis fréquents.
