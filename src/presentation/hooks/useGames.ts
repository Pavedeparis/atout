import { useCallback, useMemo, useState } from 'react';
import type { Game } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import { filterGames } from '../../domain/rules/gameRules';
import { getContainer } from '../../container';

export interface UseGamesOptions {
  gameRepository?: GameRepository;
}

export interface UseGamesResult {
  games: Game[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filteredGames: Game[];
  getGameById: (id: string) => Game | null;
}

/**
 * Expose le catalogue de jeux et le filtrage réactif de la bibliothèque.
 * Le filtrage est délégué à `filterGames` : aucune règle n'est dupliquée ici.
 */
export function useGames(options: UseGamesOptions = {}): UseGamesResult {
  const gameRepository = useMemo(
    () => options.gameRepository ?? getContainer().gameRepository,
    [options.gameRepository],
  );

  const [games] = useState<Game[]>(() => gameRepository.findAll());
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGames = useMemo(
    () => filterGames(games, searchQuery),
    [games, searchQuery],
  );

  const getGameById = useCallback(
    (id: string) => gameRepository.findById(id),
    [gameRepository],
  );

  return {
    games,
    searchQuery,
    setSearchQuery,
    filteredGames,
    getGameById,
  };
}
