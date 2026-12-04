import { useState } from 'react';
import './App.css';
import { GamesPage } from './presentation/pages/GamesPage';
import { GameDetailPage } from './presentation/pages/GameDetailPage';
import { MatchSetupPage } from './presentation/pages/MatchSetupPage';
import { MatchPage } from './presentation/pages/MatchPage';
import { ResultPage } from './presentation/pages/ResultPage';

/**
 * Écran courant de l'application.
 * Une union discriminée interdit l'état incohérent « fiche sans identifiant ».
 */
type Screen =
  | { name: 'library' }
  | { name: 'detail'; gameId: string }
  | { name: 'setup'; gameId: string }
  | { name: 'match'; matchId: string }
  | { name: 'result'; matchId: string };

/**
 * Racine de l'application : navigation locale entre la bibliothèque, la fiche,
 * la préparation, la partie et le résultat. Aucune logique métier ni accès aux
 * données ici : les pages passent par les hooks.
 */
function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'library' });

  return (
    <div className="app-shell">
      {screen.name === 'library' && (
        <GamesPage
          onOpenGame={(gameId) => setScreen({ name: 'detail', gameId })}
          onResumeMatch={(matchId) => setScreen({ name: 'match', matchId })}
        />
      )}

      {screen.name === 'detail' && (
        <GameDetailPage
          gameId={screen.gameId}
          onBack={() => setScreen({ name: 'library' })}
          onSetupMatch={() =>
            setScreen({ name: 'setup', gameId: screen.gameId })
          }
        />
      )}

      {screen.name === 'setup' && (
        <MatchSetupPage
          gameId={screen.gameId}
          onBack={() => setScreen({ name: 'detail', gameId: screen.gameId })}
          onMatchStarted={(matchId) => setScreen({ name: 'match', matchId })}
        />
      )}

      {screen.name === 'match' && (
        <MatchPage
          matchId={screen.matchId}
          onBack={() => setScreen({ name: 'library' })}
          onFinish={(matchId) => setScreen({ name: 'result', matchId })}
        />
      )}

      {screen.name === 'result' && (
        <ResultPage
          matchId={screen.matchId}
          onHome={() => setScreen({ name: 'library' })}
          onReplay={(gameId) => setScreen({ name: 'setup', gameId })}
        />
      )}
    </div>
  );
}

export default App;
