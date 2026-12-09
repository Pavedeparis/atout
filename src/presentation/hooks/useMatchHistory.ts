import { useMemo } from 'react';
import type { Game, Match } from '../../domain/entities';
import { useOptionalContainer } from '../useContainer';

export interface MatchHistoryEntry {
  match: Match;
  game: Game;
}

/**
 * Lecture seule des parties terminées, de la plus récente à la plus ancienne.
 * Aucun calcul de score n'est fait ici : les pages qui affichent le classement
 * utilisent les règles existantes de `domain/rules`.
 */
export function useMatchHistory(): MatchHistoryEntry[] {
  const container = useOptionalContainer();

  if (!container) {
    throw new Error(
      'useMatchHistory nécessite un ContainerProvider (ou un conteneur explicite).',
    );
  }

  const { gameRepository, matchRepository } = container;

  return useMemo(() => {
    const entries: MatchHistoryEntry[] = [];

    for (const match of matchRepository.findAll()) {
      if (match.status !== 'finished') {
        continue;
      }

      const game = gameRepository.findById(match.game_id);

      if (game) {
        entries.push({ match, game });
      }
    }

    return entries.sort(
      (a, b) =>
        Date.parse(b.match.updated_at) - Date.parse(a.match.updated_at),
    );
  }, [gameRepository, matchRepository]);
}
