import { useCallback, useMemo, useState } from 'react';
import type { Game } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import { filterGames } from '../../domain/rules/gameRules';
import { useOptionalContainer } from '../useContainer';

export interface UseGamesOptions {
  gameRepository?: GameRepository;
  /** Requête initiale, utilisée quand la bibliothèque est ouverte depuis l'accueil. */
  initialSearchQuery?: string;
}

export interface UseGamesResult {
  games: Game[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  playerCount: number | null;
  setPlayerCount: (playerCount: number | null) => void;
  filteredGames: Game[];
  getGameById: (id: string) => Game | null;
}

/**
 * Expose le catalogue de jeux et le filtrage réactif de la bibliothèque.
 * Le filtrage est délégué à `filterGames` : aucune règle n'est dupliquée ici.
 */
export function useGames(options: UseGamesOptions = {}): UseGamesResult {
  const container = useOptionalContainer();
  const gameRepository = useMemo(
    () => options.gameRepository ?? container?.gameRepository,
    [options.gameRepository, container],
  );

  if (!gameRepository) {
    throw new Error(
      'useGames nécessite un GameRepository (option ou ContainerProvider).',
    );
  }

  const [games] = useState<Game[]>(() => gameRepository.findAll());
  const [searchQuery, setSearchQuery] = useState(
    () => options.initialSearchQuery ?? '',
  );
  const [playerCount, setPlayerCountState] = useState<number | null>(null);

  const setPlayerCount = useCallback((count: number | null) => {
    setPlayerCountState(
      typeof count === 'number' && Number.isInteger(count) && count > 0
        ? count
        : null,
    );
  }, []);

  const filteredGames = useMemo(
    () => filterGames(games, searchQuery, playerCount),
    [games, searchQuery, playerCount],
  );

  const getGameById = useCallback(
    (id: string) => gameRepository.findById(id),
    [gameRepository],
  );

  return {
    games,
    searchQuery,
    setSearchQuery,
    playerCount,
    setPlayerCount,
    filteredGames,
    getGameById,
  };
}
