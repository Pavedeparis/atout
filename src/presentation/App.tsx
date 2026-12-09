import { useState } from 'react';
import { BottomNav } from './components/BottomNav';
import type { MainTab, Screen } from './navigation';
import { isMainTab } from './navigation';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FriendsPage } from './pages/FriendsPage';
import { GameDetailPage } from './pages/GameDetailPage';
import { GamesPage } from './pages/GamesPage';
import { GlossaryPage } from './pages/GlossaryPage';
import { HomePage } from './pages/HomePage';
import { MatchPage } from './pages/MatchPage';
import { MatchSetupPage } from './pages/MatchSetupPage';
import { MatchesPage } from './pages/MatchesPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultPage } from './pages/ResultPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lastMainTab, setLastMainTab] = useState<MainTab>('home');
  const [libraryQuery, setLibraryQuery] = useState('');

  const isTabScreen = isMainTab(screen.name);
  const showNav = isTabScreen || screen.name === 'detail';
  const usesAppLayout = isTabScreen || screen.name === 'match';
  const activeTab: MainTab = isMainTab(screen.name) ? screen.name : lastMainTab;

  function goMain(tab: MainTab) {
    setLastMainTab(tab);
    setScreen({ name: tab });
  }

  function searchLibrary(query: string) {
    setLibraryQuery(query);
    setLastMainTab('library');
    setScreen({ name: 'library' });
  }

  function openGame(gameId: string) {
    setScreen({ name: 'detail', gameId });
  }

  function backToProfile() {
    setScreen({ name: 'profile' });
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
            onResumeMatch={(matchId) => setScreen({ name: 'match', matchId })}
            onOpenLibrary={() => goMain('library')}
            onOpenMatches={() => goMain('matches')}
            onOpenProfile={() => goMain('profile')}
            onSearch={searchLibrary}
            onOpenDiscovery={() => setScreen({ name: 'discovery' })}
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
            onOpenMatch={(matchId) => setScreen({ name: 'result', matchId })}
            onResumeMatch={(matchId) => setScreen({ name: 'match', matchId })}
          />
        )}

        {screen.name === 'profile' && (
          <ProfilePage
            onOpenSettings={() => setScreen({ name: 'settings' })}
            onOpenFriends={() => setScreen({ name: 'friends' })}
            onOpenFavorites={() => setScreen({ name: 'favorites' })}
            onOpenGlossary={() => setScreen({ name: 'glossary' })}
          />
        )}

        {screen.name === 'detail' && (
          <GameDetailPage
            gameId={screen.gameId}
            onBack={() => setScreen({ name: lastMainTab })}
            onSetupMatch={() =>
              setScreen({ name: 'setup', gameId: screen.gameId })
            }
          />
        )}

        {screen.name === 'setup' && (
          <MatchSetupPage
            gameId={screen.gameId}
            replayMatch={screen.replayMatch}
            onBack={() => setScreen({ name: 'detail', gameId: screen.gameId })}
            onMatchStarted={(matchId) => setScreen({ name: 'match', matchId })}
          />
        )}

        {screen.name === 'match' && (
          <MatchPage
            matchId={screen.matchId}
            onBack={() => goMain(lastMainTab)}
            onFinish={(matchId) => setScreen({ name: 'result', matchId })}
          />
        )}

        {screen.name === 'result' && (
          <ResultPage
            matchId={screen.matchId}
            onHome={() => goMain('home')}
            onReplay={(replayMatch) =>
              setScreen({
                name: 'setup',
                gameId: replayMatch.game_id,
                replayMatch,
              })
            }
          />
        )}

        {screen.name === 'discovery' && (
          <DiscoveryPage onBack={() => goMain('home')} />
        )}

        {screen.name === 'settings' && <SettingsPage onBack={backToProfile} />}
        {screen.name === 'friends' && <FriendsPage onBack={backToProfile} />}
        {screen.name === 'favorites' && <FavoritesPage onBack={backToProfile} />}
        {screen.name === 'glossary' && <GlossaryPage onBack={backToProfile} />}

        {showNav && <BottomNav active={activeTab} onNavigate={goMain} />}
      </div>
    </div>
  );
}

export default App;
