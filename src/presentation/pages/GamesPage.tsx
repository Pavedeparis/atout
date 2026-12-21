import { useEffect, useState } from 'react';
import { formatGameCount } from '../gameLabels';
import { useGames } from '../hooks/useGames';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { GameCard } from '../components/GameCard';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlaceholderPanel } from '../components/PlaceholderPanel';
import { SegmentedTabs } from '../components/SegmentedTabs';

export interface GamesPageProps {
  onOpenGame: (gameId: string) => void;
  initialQuery?: string;
  onQueryChange?: (query: string) => void;
}

type GamesTab = 'all' | 'favorites' | 'cards' | 'dice' | 'board';

const TABS = [
  { id: 'all', label: 'Général' },
  { id: 'favorites', label: 'Favoris' },
  { id: 'cards', label: 'Cartes' },
  { id: 'dice', label: 'Dés' },
  { id: 'board', label: 'Société' },
] as const satisfies readonly { id: GamesTab; label: string }[];

const TAB_SUITS: Record<Exclude<GamesTab, 'all'>, string> = {
  favorites: '♥',
  cards: '♠',
  dice: '♦',
  board: '♣',
};

export function GamesPage({
  onOpenGame,
  initialQuery,
  onQueryChange,
}: GamesPageProps) {
  const {
    games,
    search,
    setSearch,
    playerCount,
    setPlayerCount,
    filteredGames,
  } = useGames();
  const [tab, setTab] = useState<GamesTab>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (initialQuery !== undefined) {
      setSearch(initialQuery);
    }
  }, [initialQuery, setSearch]);

  const maxPlayers = games.reduce(
    (maximum, game) => Math.max(maximum, game.participants.max),
    1,
  );
  const playerOptions = Array.from(
    { length: maxPlayers },
    (_, index) => index + 1,
  );
  const hasActiveFilter =
    search.trim().length > 0 || playerCount !== undefined;
  const statusMessage =
    filteredGames.length === 0
      ? hasActiveFilter
        ? 'Aucun jeu ne correspond à votre recherche.'
        : 'Aucun jeu n’est disponible.'
      : formatGameCount(filteredGames.length);

  function handleSearchChange(value: string) {
    setSearch(value);
    onQueryChange?.(value);
  }

  function resetFilters() {
    setSearch('');
    setPlayerCount(undefined);
    onQueryChange?.('');
  }

  return (
    <main className="screen library-screen">
      <div className="screen__header">
        <PageIntro
          title="Bibliothèque"
          subtitle="Trouvez le jeu parfait pour chaque table."
        />

        <div className="search-box">
          <Icon name="search" size={19} />
          <label className="visually-hidden" htmlFor="library-search">
            Rechercher un jeu
          </label>
          <input
            id="library-search"
            type="search"
            value={search}
            placeholder="Rechercher un jeu…"
            autoComplete="off"
            aria-controls="game-results"
            onChange={(event) => handleSearchChange(event.target.value)}
          />
        </div>

        <div className="filters">
          <label>
            Joueurs
            <select
              value={playerCount ?? ''}
              aria-controls="game-results"
              onChange={(event) => {
                const value = event.target.value;
                setPlayerCount(value === '' ? undefined : Number(value));
              }}
            >
              <option value="">Tous</option>
              {playerOptions.map((count) => (
                <option key={count} value={count}>
                  {count} {count > 1 ? 'joueurs' : 'joueur'}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="filter-tile"
            aria-haspopup="dialog"
            onClick={() => setFiltersOpen(true)}
          >
            <Icon name="settings" size={16} />
            Filtres
          </button>
          <button
            type="button"
            className="filter-reset"
            disabled={!hasActiveFilter}
            onClick={resetFilters}
          >
            <Icon name="undo" size={16} />
            Réinitialiser
          </button>
        </div>

        <SegmentedTabs
          items={TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Catégories de jeux"
          variant="group"
          className="library-tabs"
        />
      </div>

      <div className="screen__body" id="game-results">
        {tab !== 'all' ? (
          <PlaceholderPanel
            suit={TAB_SUITS[tab]}
            title={
              tab === 'favorites'
                ? 'Favoris indisponibles'
                : 'Catégorie indisponible'
            }
            text={
              tab === 'favorites'
                ? 'Les favoris ne sont pas encore gérés par l’application.'
                : 'Le catalogue ne classe pas encore les jeux par catégorie.'
            }
          />
        ) : (
          <>
            <p className="results-label" role="status" aria-live="polite">
              <strong>{statusMessage}</strong>
            </p>

            {filteredGames.length > 0 ? (
              <ul className="game-collection">
                {filteredGames.map((game) => (
                  <li key={game.id}>
                    <GameCard game={game} onSelect={onOpenGame} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                suit="♣"
                title="Aucun jeu sur la table"
                text={
                  hasActiveFilter
                    ? 'Élargissez la recherche ou le nombre de joueurs.'
                    : 'Le registre est vide pour le moment.'
                }
              />
            )}
          </>
        )}
      </div>

      {filtersOpen && (
        <BottomSheet
          title="Filtres avancés"
          onClose={() => setFiltersOpen(false)}
        >
          <p className="sheet-copy">
            Les filtres avancés (durée, matériel, mécaniques) ne sont pas encore
            disponibles. Le filtre par nombre de joueurs est actif sur cette
            page.
          </p>
          <Button variant="secondary" onClick={() => setFiltersOpen(false)}>
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
