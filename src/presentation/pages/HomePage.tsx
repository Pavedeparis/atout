import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Game } from '../../domain/entities';
import { useGames } from '../hooks/useGames';
import { useMatchHistory } from '../hooks/useMatchHistory';
import { useResumableMatches } from '../hooks/useResumableMatches';
import { useSwipe } from '../hooks/useSwipe';
import { gameSuit } from '../gameVisuals';
import { pickRandomGame, selectRecentGames } from '../homeSelectors';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlayingCard } from '../components/GameCard';
import { RandomGameCard } from '../components/RandomGameCard';
import { ResumeMatchBanner } from '../components/ResumeMatchBanner';
import { SectionHead } from '../components/SectionHead';

export interface HomePageProps {
  onOpenGame: (gameId: string) => void;
  onResumeMatch: (matchId: string) => void;
  onOpenLibrary: () => void;
  onOpenMatches: () => void;
  onOpenProfile: () => void;
  onSearch: (query: string) => void;
  onOpenDiscovery: () => void;
}

type HomeSheet = 'join' | null;

export function HomePage({
  onOpenGame,
  onResumeMatch,
  onOpenLibrary,
  onOpenMatches,
  onOpenProfile,
  onSearch,
  onOpenDiscovery,
}: HomePageProps) {
  const { games } = useGames();
  const resumableMatches = useResumableMatches();
  const history = useMatchHistory();
  const [query, setQuery] = useState('');
  const [cardIndex, setCardIndex] = useState(0);
  const [randomGame, setRandomGame] = useState<Game | null>(null);
  const [sheet, setSheet] = useState<HomeSheet>(null);

  const visibleRandomGame =
    randomGame && games.some((game) => game.id === randomGame.id)
      ? randomGame
      : null;

  const recentGames = useMemo(
    () => selectRecentGames(history, games),
    [games, history],
  );

  const activeIndex =
    recentGames.length === 0
      ? 0
      : Math.min(cardIndex, recentGames.length - 1);
  const activeGame = recentGames[activeIndex] ?? null;

  const carouselSwipe = useSwipe({
    onSwipeLeft: () =>
      setCardIndex((value) =>
        Math.min(recentGames.length - 1, value + 1),
      ),
    onSwipeRight: () =>
      setCardIndex((value) => Math.max(0, value - 1)),
  });

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(query.trim());
  }

  function drawRandomGame() {
    const nextGame = pickRandomGame(games);
    if (nextGame) {
      setRandomGame(nextGame);
    }
  }

  return (
    <main className="screen home-screen">
      <div className="screen__header">
        <div className="brand-row">
          <div className="brand-mark">
            <span aria-hidden="true">♠</span>
            <strong>Atout</strong>
          </div>
          <button
            type="button"
            className="avatar-button"
            aria-label="Ouvrir le profil"
            onClick={onOpenProfile}
          >
            A
          </button>
        </div>
        <PageIntro
          label="Le carnet de la table"
          title="À vous de jouer"
          subtitle="Comptez moins. Jouez davantage."
        />
      </div>

      <div className="screen__body">
        <form className="search-box" role="search" onSubmit={handleSearch}>
          <Icon name="search" size={19} />
          <label className="visually-hidden" htmlFor="home-search">
            Rechercher un jeu
          </label>
          <input
            id="home-search"
            type="search"
            value={query}
            placeholder="Rechercher un jeu…"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" aria-label="Lancer la recherche">
            <Icon name="chevron-right" size={18} />
          </button>
        </form>

        <Button
          variant="secondary"
          className="home-join-button"
          aria-haspopup="dialog"
          onClick={() => setSheet('join')}
        >
          <Icon name="qr" size={19} />
          Rejoindre
        </Button>

        {sheet === 'join' && (
          <BottomSheet
            eyebrow="Rejoindre une table"
            title="Entrer dans la partie"
            onClose={() => setSheet(null)}
          >
            <p className="sheet-copy" id="join-unavailable">
              La jonction par code ou QR code nécessitera un serveur. Cette
              fonction est dessinée mais reste inactive dans le MVP local.
            </p>
            <label className="sheet-field">
              <span>Code de la table</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Aucun code disponible"
                aria-describedby="join-unavailable"
                disabled
              />
            </label>
            <Button
              variant="secondary"
              aria-describedby="join-unavailable"
              disabled
            >
              <Icon name="qr" size={19} />
              Scanner un QR code
            </Button>
            <Button
              className="sheet-primary-gap"
              aria-describedby="join-unavailable"
              disabled
            >
              Rejoindre la table
            </Button>
          </BottomSheet>
        )}

        <section>
          <SectionHead
            title="Jeux récents"
            action="Bibliothèque"
            onAction={onOpenLibrary}
          />
          {recentGames.length > 0 ? (
            <>
              <ul
                className="carousel"
                role="group"
                aria-label="Jeux récents"
                onPointerDown={carouselSwipe.onPointerDown}
                onClickCapture={carouselSwipe.onClickCapture}
              >
                {recentGames.map((game, index) => {
                  const offset = index - activeIndex;

                  return (
                    <li key={game.id}>
                      <PlayingCard
                        game={game}
                        active={offset === 0}
                        style={{
                          transform: `translateX(${offset * 82}%) rotate(${
                            offset * 4
                          }deg) scale(${offset === 0 ? 1 : 0.9})`,
                          zIndex: 20 - Math.abs(offset),
                        }}
                        ariaLabel={
                          offset === 0
                            ? `Ouvrir la fiche de ${game.name}`
                            : `Afficher ${game.name}`
                        }
                        onSelect={(gameId) => {
                          if (offset === 0) {
                            onOpenGame(gameId);
                          } else {
                            setCardIndex(index);
                          }
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
              <div className="carousel-controls">
                <button
                  type="button"
                  aria-label="Jeu précédent"
                  disabled={activeIndex === 0}
                  onClick={() =>
                    setCardIndex((value) => Math.max(0, value - 1))
                  }
                >
                  <Icon name="arrow-left" />
                </button>
                <div className="dots" aria-hidden="true">
                  {recentGames.map((game) => (
                    <span
                      key={game.id}
                      className={
                        game.id === activeGame?.id ? 'active' : undefined
                      }
                    />
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Jeu suivant"
                  disabled={activeIndex === recentGames.length - 1}
                  onClick={() =>
                    setCardIndex((value) =>
                      Math.min(recentGames.length - 1, value + 1),
                    )
                  }
                >
                  <Icon name="chevron-right" />
                </button>
              </div>
              {activeGame && (
                <Button onClick={() => onOpenGame(activeGame.id)}>
                  <span>Nouvelle partie</span>
                  <span className="button-suit" aria-hidden="true">
                    {gameSuit(activeGame)}
                  </span>
                </Button>
              )}
            </>
          ) : (
            <EmptyState
              suit="♣"
              title="Aucun jeu au registre"
              text="La bibliothèque est vide pour le moment."
            />
          )}
        </section>

        <button type="button" className="quiz-card" onClick={onOpenDiscovery}>
          <div className="sheet-symbol red" aria-hidden="true">?</div>
          <span>Quel jeu est fait pour vous ?</span>
          <Icon name="chevron-right" size={20} />
        </button>

        {games.length > 0 && (
          <RandomGameCard
            game={visibleRandomGame}
            canDraw={games.length > 0}
            onDraw={drawRandomGame}
            onOpen={onOpenGame}
          />
        )}
        <section>
          <SectionHead
            title="Parties en cours"
            action={resumableMatches.length > 0 ? 'Tout voir' : undefined}
            onAction={onOpenMatches}
          />
          {resumableMatches.length > 0 ? (
            <ResumeMatchBanner
              matches={resumableMatches}
              onResume={onResumeMatch}
            />
          ) : (
            <p className="leader-note">
              <Icon name="clock" size={16} />
              Aucune table en attente : la prochaine donne vous attend.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
