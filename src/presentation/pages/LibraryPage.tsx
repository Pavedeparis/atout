import { useGames } from '../hooks/useGames';
import { GameCard } from '../components/GameCard';
import { formatGameCount } from '../gameLabels';

export interface LibraryPageProps {
  onOpenGame: (gameId: string) => void;
}

/**
 * Bibliothèque de jeux : recherche textuelle, filtre par nombre de joueurs
 * et ouverture d'une fiche. Le filtrage est entièrement délégué au hook.
 */
export function LibraryPage({ onOpenGame }: LibraryPageProps) {
  const {
    games,
    searchQuery,
    setSearchQuery,
    playerCount,
    setPlayerCount,
    filteredGames,
  } = useGames();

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

  return (
    <main className="page library-page">
      <header className="library-page__header">
        <h1>Bibliothèque de jeux</h1>
        <p className="library-page__intro">
          Choisissez un jeu pour consulter ses règles.
        </p>

        <div className="library-filters">
          <div className="field field--search">
            <label htmlFor="game-search">Rechercher un jeu</label>
            <input
              id="game-search"
              type="search"
              value={searchQuery}
              placeholder="Papayoo, Président, Scopa…"
              autoComplete="off"
              aria-controls="game-list"
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="field field--players">
            <label htmlFor="player-count">Nombre de joueurs</label>
            <select
              id="player-count"
              value={playerCount ?? ''}
              aria-controls="game-list"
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
          </div>
        </div>

        <p className="library-page__count" role="status">
          {statusMessage}
        </p>
      </header>

      <ul id="game-list" className="game-grid">
        {filteredGames.map((game) => (
          <li key={game.id}>
            <GameCard game={game} onSelect={onOpenGame} />
          </li>
        ))}
      </ul>
    </main>
  );
}
