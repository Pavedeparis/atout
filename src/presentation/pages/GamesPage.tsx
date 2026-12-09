import { useState } from 'react';
import { useGames } from '../hooks/useGames';
import { useSwipe } from '../hooks/useSwipe';
import { formatGameCount } from '../gameLabels';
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
  /** Remonte la saisie pour que la requête survive à la navigation. */
  onQueryChange?: (query: string) => void;
}

type GamesTab = 'all' | 'favorites' | 'cards' | 'dice' | 'board';

const TABS: { id: GamesTab; label: string }[] = [
  { id: 'all', label: 'Général' },
  { id: 'favorites', label: 'Favoris' },
];

/**
 * Bibliothèque de jeux : recherche, filtres et ouverture d'une fiche.
 * Les onglets de catégorie et les filtres avancés restent des emplacements
 * réservés car le domaine ne porte pas encore ces informations.
 */
export function GamesPage({
  onOpenGame,
  initialQuery = '',
  onQueryChange,
}: GamesPageProps) {
  const {
    games,
    searchQuery,
    setSearchQuery,
    playerCount,
    setPlayerCount,
    filteredGames,
  } = useGames({ initialSearchQuery: initialQuery });
  const [tab, setTab] = useState<GamesTab>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const tabIndex = TABS.findIndex((item) => item.id === tab);
  const tabSwipe = useSwipe({
    onSwipeLeft: () => {
      const next = TABS[tabIndex + 1];
      if (next) {
        setTab(next.id);
      }
    },
    onSwipeRight: () => {
      const previous = TABS[tabIndex - 1];
      if (previous) {
        setTab(previous.id);
      }
    },
  });

  const maxPlayers = games.reduce(
    (maximum, game) => Math.max(maximum, game.players_max),
    1,
  );
  const playerOptions = Array.from(
    { length: maxPlayers },
    (_, index) => index + 1,
  );
  const hasActiveFilter = searchQuery.trim().length > 0 || playerCount !== null;
  const statusMessage =
    filteredGames.length === 0
      ? hasActiveFilter
        ? 'Aucun jeu ne correspond à votre recherche.'
        : 'Aucun jeu n’est disponible.'
      : formatGameCount(filteredGames.length);

  function resetFilters() {
    setSearchQuery('');
    setPlayerCount(null);
    onQueryChange?.('');
  }

  return (
    <main className="screen library-screen">
      <div className="screen__header">
        <PageIntro
          label={formatGameCount(games.length)}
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
            value={searchQuery}
            placeholder="Rechercher un jeu…"
            autoComplete="off"
            aria-controls="game-results"
            onChange={(event) => {
              setSearchQuery(event.target.value);
              onQueryChange?.(event.target.value);
            }}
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
                setPlayerCount(value === '' ? null : Number(value));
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
          onPointerDown={tabSwipe.onPointerDown}
          onClickCapture={tabSwipe.onClickCapture}
        />
      </div>

      <div className="screen__body" id="game-results">
        {tab !== 'all' ? (
          <PlaceholderPanel
            suit={tab === 'favorites' ? '♥' : tab === 'dice' ? '♠' : '♣'}
            title="Filtre en préparation"
            text="Le catalogue ne porte pas encore la catégorie ni les favoris. Cet onglet est réservé à la prochaine version du registre."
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
          eyebrow="Filtres spécifiques"
          title="Affiner la sélection"
          onClose={() => setFiltersOpen(false)}
        >
          <p className="sheet-copy">
            Les filtres avancés (durée, matériel, mécaniques) ne sont pas encore
            portés par le catalogue. Le filtre par nombre de joueurs est déjà
            actif sur cette page.
          </p>
          <div className="sheet-symbol" aria-hidden="true">
            ♦
          </div>
          <Button variant="secondary" onClick={() => setFiltersOpen(false)}>
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}