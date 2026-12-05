import { useMemo } from 'react';
import type { Game, Match } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import { getContainer } from '../../container';

export interface InProgressMatchEntry {
  match: Match;
  game: Game;
}

export interface UseInProgressMatchesOptions {
  matchRepository?: MatchRepository;
  gameRepository?: GameRepository;
}

/**
 * Charge les parties en cours avec leur jeu, de la plus récente à la plus
 * ancienne. Les parties dont le jeu n'est plus disponible sont ignorées : la
 * bannière ne doit jamais proposer une reprise impossible.
 */
export function useInProgressMatches(
  options: UseInProgressMatchesOptions = {},
): InProgressMatchEntry[] {
  const matchRepository = useMemo(
    () => options.matchRepository ?? getContainer().matchRepository,
    [options.matchRepository],
  );
  const gameRepository = useMemo(
    () => options.gameRepository ?? getContainer().gameRepository,
    [options.gameRepository],
  );

  return useMemo(() => {
    const entries: InProgressMatchEntry[] = [];

    for (const match of matchRepository.findAllInProgress()) {
      // La copie embarquée dans la partie garantit qu'une reprise reste
      // possible même si le jeu a été retiré du catalogue.
      const game =
        match.game_snapshot ?? gameRepository.findById(match.game_id);

      if (game) {
        entries.push({ match, game });
      }
    }

    return entries;
  }, [gameRepository, matchRepository]);
}
