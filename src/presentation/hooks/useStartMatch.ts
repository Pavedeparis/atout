import { useCallback, useMemo, useState } from 'react';
import type { Game, Match } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import { createMatch } from '../../domain/rules/matchRules';
import { useOptionalContainer } from '../useContainer';
import { defaultNewId, defaultNow, getErrorMessage } from './hookDefaults';

export interface StartMatchParams {
  gameId: string;
  playerIds: readonly string[];
  plannedRounds?: number | null;
}

export interface UseStartMatchOptions {
  gameRepository?: GameRepository;
  matchRepository?: MatchRepository;
  now?: () => string;
  newId?: () => string;
}

export interface UseStartMatchResult {
  startNewMatch: (params: StartMatchParams) => Match | null;
  error: string | null;
}

/**
 * Crée et persiste une nouvelle partie.
 * Ce hook est volontairement séparé de `useMatch` : l'écran de préparation ne
 * doit jamais charger une partie existante par inadvertance.
 */
export function useStartMatch(
  options: UseStartMatchOptions = {},
): UseStartMatchResult {
  const container = useOptionalContainer();
  const gameRepository = useMemo(
    () => options.gameRepository ?? container?.gameRepository,
    [options.gameRepository, container],
  );
  const matchRepository = useMemo(
    () => options.matchRepository ?? container?.matchRepository,
    [options.matchRepository, container],
  );

  if (!gameRepository || !matchRepository) {
    throw new Error(
      'useStartMatch nécessite les repositories (options ou ContainerProvider).',
    );
  }

  const now = options.now ?? defaultNow;
  const newId = options.newId ?? defaultNewId;
  const [error, setError] = useState<string | null>(null);

  const startNewMatch = useCallback(
    (params: StartMatchParams): Match | null => {
      try {
        const game: Game | null = gameRepository.findById(params.gameId);

        if (!game) {
          setError(`Jeu introuvable : "${params.gameId}".`);
          return null;
        }

        const match = createMatch({
          id: newId(),
          game,
          playerIds: params.playerIds,
          startedAt: now(),
          plannedRounds: params.plannedRounds ?? null,
        });

        let saved = false;

        try {
          saved = matchRepository.save(match);
        } catch (cause) {
          setError(getErrorMessage(cause));
          return null;
        }

        if (!saved) {
          setError(
            'La partie n’a pas pu être sauvegardée. Vérifiez l’espace de stockage du navigateur.',
          );
          return null;
        }

        setError(null);
        return match;
      } catch (cause) {
        setError(getErrorMessage(cause));
        return null;
      }
    },
    [gameRepository, matchRepository, newId, now],
  );

  return { startNewMatch, error };
}
