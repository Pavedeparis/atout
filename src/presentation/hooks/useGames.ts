import { useCallback, useMemo, useState } from 'react';
import { getContainer } from '../../container';
import type { Game, ID } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import { filterGames } from '../../domain/rules/gameRules';

export interface UseGamesResult {
  games: Game[];
  search: string;
  setSearch: (value: string) => void;
  playerCount: number | undefined;
  setPlayerCount: (value: number | undefined) => void;
  filteredGames: Game[];
  getGameById: (id: ID) => Game | null;
}

/**
 * Accès aux jeux et au filtrage pour les pages de catalogue et de détail.
 */
export function useGames(
  gameRepository: GameRepository = getContainer().gameRepository,
): UseGamesResult {
  const games = useMemo(() => gameRepository.findAll(), [gameRepository]);
  const [search, setSearch] = useState('');
  const [playerCount, setPlayerCount] = useState<number | undefined>(undefined);

  const filteredGames = useMemo(
    () => filterGames(games, { search, playerCount }),
    [games, search, playerCount],
  );

  const getGameById = useCallback(
    (id: ID) => gameRepository.findById(id),
    [gameRepository],
  );

  return {
    games,
    search,
    setSearch,
    playerCount,
    setPlayerCount,
    filteredGames,
    getGameById,
  };
}
