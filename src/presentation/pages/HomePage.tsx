import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Game, Match } from '../../domain/entities';
import { useGames } from '../hooks/useGames';
import { useMatch } from '../hooks/useMatch';
import { gameSuit } from '../gameVisuals';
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
  onSearch: (query: string) => void;
}

function sortByMostRecent(matches: readonly Match[]): Match[] {
  const timestamp = (match: Match) =>
    Date.parse(match.updatedAt ?? match.startedAt) || 0;

  return [...matches].sort((first, second) => timestamp(second) - timestamp(first));
}

export function HomePage({
  onOpenGame,
  onResumeMatch,
  onOpenLibrary,
  onOpenMatches,
  onSearch,
}: HomePageProps) {
  const { games } = useGames();
  const { lists } = useMatch();
  const [query, setQuery] = useState('');
  const [cardIndex, setCardIndex] = useState(0);
  const [randomGame, setRandomGame] = useState<Game | null>(null);

  const recentGames = useMemo(() => {
    const seen = new Set<string>();
    const recent: Game[] = [];

    for (const match of sortByMostRecent(lists.finished)) {
      if (seen.has(match.gameId)) {
        continue;
      }

      const game = games.find((candidate) => candidate.id === match.gameId);
      if (!game) {
        continue;
      }

      seen.add(game.id);
      recent.push(game);
    }

    const source = recent.length > 0 ? recent : games;
    return source.slice(0, 6);
  }, [games, lists.finished]);

  const resumableMatches = useMemo(
    () => sortByMostRecent([...lists.playing, ...lists.paused]),
    [lists.playing, lists.paused],
  );

  const activeIndex =
    recentGames.length === 0
      ? 0
      : Math.min(cardIndex, recentGames.length - 1);
  const activeGame = recentGames[activeIndex] ?? null;
  const visibleRandomGame =
    randomGame && games.some((game) => game.id === randomGame.id)
      ? randomGame
      : null;

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(query.trim());
  }

  function drawRandomGame() {
    if (games.length === 0) {
      return;
    }

    const index = Math.min(
      games.length - 1,
      Math.floor(Math.random() * games.length),
    );
    setRandomGame(games[index] ?? null);
  }

  return (
    <main className="screen home-screen">
      <div className="screen__header">
        <div className="brand-row">
          <div className="brand-mark">
            <span aria-hidden="true">♠</span>
            <strong>Atout</strong>
          </div>
        </div>
        <PageIntro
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
          <button type="submit" aria-label="Rechercher">
            <Icon name="chevron-right" size={18} />
          </button>
        </form>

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
                      className={game.id === activeGame?.id ? 'active' : undefined}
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
                  Nouvelle partie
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
