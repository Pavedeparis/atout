import { useState } from 'react';
import './App.css';
import { LibraryPage } from './presentation/pages/LibraryPage';
import { GameDetailPage } from './presentation/pages/GameDetailPage';

/**
 * Écran courant de l'application.
 * Une union discriminée interdit l'état incohérent « fiche sans identifiant ».
 */
type Screen =
  | { name: 'library' }
  | { name: 'detail'; gameId: string };

/**
 * Racine de l'application : navigation locale entre la bibliothèque et la fiche.
 * Aucune logique métier ni accès aux données ici : les pages passent par les hooks.
 */
function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'library' });

  return (
    <div className="app-shell">
      {screen.name === 'library' ? (
        <LibraryPage
          onOpenGame={(gameId) => setScreen({ name: 'detail', gameId })}
        />
      ) : (
        <GameDetailPage
          gameId={screen.gameId}
          onBack={() => setScreen({ name: 'library' })}
        />
      )}
    </div>
  );
}

export default App;
