choix des emplacements vitests à cote des endroits qu'ils testent 

src/
├── domain/
│   ├── entities/
│   │   ├── types.ts
│   │   └── index.ts
│   ├── ports/
│   │   ├── GameRepository.ts
│   │   ├── PlayerRepository.ts
│   │   └── MatchRepository.ts
│   └── rules/
│       ├── gameRules.ts
│       ├── gameRules.test.ts       # Tests unitaires purs (pas de DOM ni localStorage)
│       ├── roundInput.ts
│       ├── roundInput.test.ts      # Validation des 4 modes (points, hierarchy, criteria, winner)
│       ├── scoring.ts
│       ├── scoring.test.ts         # Calculs de manche, totaux, fin de partie, classement
│       ├── matchRules.ts
│       └── matchRules.test.ts      # Création, ajout/modification de manche, fin de partie
│
├── infrastructure/
│   ├── data/
│   │   ├── games.json
│   │   ├── JsonGameRepository.ts
│   │   └── JsonGameRepository.test.ts
│   └── storage/
│       ├── storageClient.ts
│       ├── storageClient.test.ts
│       ├── LocalStorageMatchRepository.ts
│       ├── LocalStorageMatchRepository.test.ts
│       ├── LocalStoragePlayerRepository.ts
│       └── LocalStoragePlayerRepository.test.ts
│
├── presentation/
│   ├── hooks/
│   │   ├── useGames.ts
│   │   ├── useGames.test.ts
│   │   ├── usePlayers.ts
│   │   ├── usePlayers.test.ts
│   │   ├── useMatch.ts
│   │   └── useMatch.test.ts
│   ├── components/
│   │   ├── GameCard.tsx
│   │   ├── GameCard.test.tsx
│   │   ├── RulesModal.tsx
│   │   ├── RulesModal.test.tsx
│   │   ├── PlayerSelector.tsx
│   │   ├── PlayerSelector.test.tsx
│   │   ├── RoundInput.tsx
│   │   ├── RoundInput.test.tsx
│   │   ├── ScoreTable.tsx
│   │   └── ScoreTable.test.tsx
│   └── pages/
│       ├── HomePage.tsx
│       ├── HomePage.test.tsx
│       ├── SetupPage.tsx
│       ├── SetupPage.test.tsx
│       ├── MatchPage.tsx
│       └── MatchPage.test.tsx
│
├── setupTests.ts                   # Charge @testing-library/jest-dom/vitest et nettoie localStorage
├── container.ts
├── App.tsx
└── App.test.tsx                    # Parcours complet (accueil -> setup -> manche -> fin)
