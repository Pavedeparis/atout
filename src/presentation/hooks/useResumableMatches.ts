import { useMemo } from 'react';
import type { Game, Match } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import { useOptionalContainer } from '../useContainer';

export interface ResumableMatchEntry {
  match: Match;
  game: Game;
}

export interface UseResumableMatchesOptions {
  matchRepository?: MatchRepository;
  gameRepository?: GameRepository;
}

/**
 * Charge les parties reprenables (en cours ou en pause) avec leur jeu, de la
 * plus récente à la plus ancienne. Les parties dont le jeu n'est plus disponible
 * sont ignorées : la bannière ne doit jamais proposer une reprise impossible.
 */
export function useResumableMatches(
  options: UseResumableMatchesOptions = {},
): ResumableMatchEntry[] {
  const container = useOptionalContainer();
  const matchRepository = useMemo(
    () => options.matchRepository ?? container?.matchRepository,
    [options.matchRepository, container],
  );
  const gameRepository = useMemo(
    () => options.gameRepository ?? container?.gameRepository,
    [options.gameRepository, container],
  );

  if (!matchRepository || !gameRepository) {
    throw new Error(
      'useResumableMatches nécessite les repositories (options ou ContainerProvider).',
    );
  }

  return useMemo(() => {
    const entries: ResumableMatchEntry[] = [];

    for (const match of matchRepository.findAllResumable()) {
      const game = gameRepository.findById(match.game_id);

      if (game) {
        entries.push({ match, game });
      }
    }

    return entries;
  }, [gameRepository, matchRepository]);
}
