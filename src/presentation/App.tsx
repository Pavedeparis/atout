import { useState } from 'react';
import {
  BottomNav,
  DEFAULT_BOTTOM_NAV_ITEMS,
} from './components/BottomNav';
import type { MainTab, Screen } from './navigation';
import { isMainTab } from './navigation';
import { GamePage } from './pages/GamePage';
import { GamesPage } from './pages/GamesPage';
import { HomePage } from './pages/HomePage';
import { MatchPage } from './pages/MatchPage';
import { MatchSetupPage } from './pages/MatchSetupPage';
import { MatchesPage } from './pages/MatchesPage';
import { ResultPage } from './pages/ResultPage';

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lastMainTab, setLastMainTab] = useState<MainTab>('home');
  const [libraryQuery, setLibraryQuery] = useState('');

  const isTabScreen = isMainTab(screen.name);
  const showNav = isTabScreen || screen.name === 'game';
  const usesAppLayout = isTabScreen || screen.name === 'match';
  const activeTab: MainTab = isMainTab(screen.name)
    ? screen.name
    : lastMainTab;

  function goMain(tab: MainTab) {
    setLastMainTab(tab);
    setScreen({ name: tab });
  }

  function searchLibrary(query: string) {
    setLibraryQuery(query);
    goMain('library');
  }

  function openGame(gameId: string) {
    setScreen({ name: 'game', gameId });
  }

  const shellClassName = [
    'phone-shell',
    showNav ? 'with-nav' : '',
    usesAppLayout ? 'with-app-layout' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="app-stage">
      <div className={shellClassName}>
        {screen.name === 'home' && (
          <HomePage
            onOpenGame={openGame}
            onResumeMatch={(matchId) =>
              setScreen({ name: 'match', matchId })
            }
            onOpenLibrary={() => goMain('library')}
            onOpenMatches={() => goMain('matches')}
            onSearch={searchLibrary}
          />
        )}

        {screen.name === 'library' && (
          <GamesPage
            onOpenGame={openGame}
            initialQuery={libraryQuery}
            onQueryChange={setLibraryQuery}
          />
        )}

        {screen.name === 'matches' && (
          <MatchesPage
            onOpenMatch={(matchId) =>
              setScreen({ name: 'result', matchId })
            }
            onResumeMatch={(matchId) =>
              setScreen({ name: 'match', matchId })
            }
          />
        )}

        {screen.name === 'game' && (
          <GamePage
            gameId={screen.gameId}
            onBack={() => goMain(lastMainTab)}
            onSetupMatch={() =>
              setScreen({ name: 'setup', gameId: screen.gameId })
            }
          />
        )}

        {screen.name === 'setup' && (
          <MatchSetupPage
            gameId={screen.gameId}
            replayMatch={screen.replayMatch}
            onBack={() =>
              setScreen({ name: 'game', gameId: screen.gameId })
            }
            onMatchStarted={(matchId) =>
              setScreen({ name: 'match', matchId })
            }
          />
        )}

        {screen.name === 'match' && (
          <MatchPage
            matchId={screen.matchId}
            onBack={() => goMain(lastMainTab)}
            onFinish={(matchId) =>
              setScreen({ name: 'result', matchId })
            }
          />
        )}

        {screen.name === 'result' && (
          <ResultPage
            matchId={screen.matchId}
            onHome={() => goMain('home')}
            onReplay={(replayMatch) =>
              setScreen({
                name: 'setup',
                gameId: replayMatch.gameId,
                replayMatch,
              })
            }
          />
        )}

        {showNav && (
          <BottomNav
            items={DEFAULT_BOTTOM_NAV_ITEMS}
            active={activeTab}
            onNavigate={goMain}
          />
        )}
      </div>
    </div>
  );
}

export default App;
