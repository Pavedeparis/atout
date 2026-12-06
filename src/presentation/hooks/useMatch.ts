import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Game, Match, RoundInput, Standing } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import {
  abandonMatch as abandonMatchRule,
  addRound,
  eliminateParticipant,
  finishMatch,
  pauseMatch as pauseMatchRule,
  resumeMatch as resumeMatchRule,
  updateRound,
} from '../../domain/rules/matchRules';
import {
  computeMatchRanking,
  computeTotals,
  isMatchOver as isMatchOverRule,
} from '../../domain/rules/scoringRules';
import { useOptionalContainer } from '../useContainer';
import { defaultNow, getErrorMessage } from './hookDefaults';

export interface UseMatchOptions {
  /**
   * Partie à afficher. Sans identifiant, aucune partie n'est chargée
   * automatiquement : l'écran de préparation crée la sienne explicitement.
   */
  matchId?: string;
  gameRepository?: GameRepository;
  matchRepository?: MatchRepository;
  now?: () => string;
}

export interface UseMatchResult {
  match: Match | null;
  game: Game | null;
  totals: Record<string, number>;
  standings: Standing[];
  matchOver: boolean;
  inProgressMatch: Match | null;
  error: string | null;
  submitRound: (input: RoundInput) => boolean;
  editRound: (position: number, input: RoundInput) => boolean;
  eliminatePlayer: (playerId: string) => boolean;
  endMatchManually: () => boolean;
  pauseMatch: () => boolean;
  resumeMatch: () => boolean;
  abandonMatch: () => boolean;
}

interface MatchState {
  match: Match | null;
  inProgressMatch: Match | null;
  error: string | null;
}

function loadState(
  matchId: string | undefined,
  gameRepository: GameRepository,
  matchRepository: MatchRepository,
): MatchState {
  const inProgressMatch = matchRepository.findInProgress();

  if (!matchId) {
    return { match: null, inProgressMatch, error: null };
  }

  const match = matchRepository.findById(matchId);

  if (!match) {
    return {
      match: null,
      inProgressMatch,
      error: `Partie introuvable : "${matchId}".`,
    };
  }

  const game = gameRepository.findById(match.game_id);

  return {
    match,
    inProgressMatch,
    error: game ? null : `Jeu introuvable : "${match.game_id}".`,
  };
}

/**
 * Orchestre le cycle de vie d'une partie.
 * Les calculs et transitions restent dans `domain/rules` ; le hook ne fait que
 * les enchaîner, générer les identifiants/dates et persister le résultat.
 */
export function useMatch(options: UseMatchOptions = {}): UseMatchResult {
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
      'useMatch nécessite les repositories (options ou ContainerProvider).',
    );
  }

  const now = options.now ?? defaultNow;

  const [state, setState] = useState<MatchState>(() =>
    loadState(options.matchId, gameRepository, matchRepository),
  );
  const matchRef = useRef<Match | null>(state.match);
  const previousMatchId = useRef(options.matchId);

  useEffect(() => {
    if (previousMatchId.current === options.matchId) {
      return;
    }

    previousMatchId.current = options.matchId;
    const nextState = loadState(
      options.matchId,
      gameRepository,
      matchRepository,
    );
    matchRef.current = nextState.match;
    setState(nextState);
  }, [options.matchId, gameRepository, matchRepository]);

  const setError = useCallback((message: string | null) => {
    setState((current) => ({ ...current, error: message }));
  }, []);

  const commit = useCallback(
    (next: Match): boolean => {
      let saved = false;

      try {
        saved = matchRepository.save(next);
      } catch (error) {
        setState((current) => ({
          ...current,
          error: getErrorMessage(error),
        }));
        return false;
      }

      if (!saved) {
        setState((current) => ({
          ...current,
          error:
            'La partie n’a pas pu être sauvegardée. Vérifiez l’espace de stockage du navigateur.',
        }));
        return false;
      }

      matchRef.current = next;
      setState({
        match: next,
        inProgressMatch: matchRepository.findInProgress(),
        error: null,
      });
      return true;
    },
    [matchRepository],
  );

  const finalize = useCallback(
    (match: Match, game: Game): Match => {
      if (match.status === 'in_progress' && isMatchOverRule(game, match)) {
        return finishMatch(match, now());
      }

      return match;
    },
    [now],
  );

  const getGameForMatch = useCallback(
    (match: Match): Game | null => gameRepository.findById(match.game_id),
    [gameRepository],
  );

  const submitRound = useCallback(
    (input: RoundInput): boolean => {
      const current = matchRef.current;

      if (!current) {
        setError('Aucune partie en cours.');
        return false;
      }

      const game = getGameForMatch(current);

      if (!game) {
        setError(`Jeu introuvable : "${current.game_id}".`);
        return false;
      }

      try {
        const next = finalize(addRound(current, game, input, now()), game);
        return commit(next);
      } catch (error) {
        setError(getErrorMessage(error));
        return false;
      }
    },
    [commit, finalize, getGameForMatch, now, setError],
  );

  const editRound = useCallback(
    (position: number, input: RoundInput): boolean => {
      const current = matchRef.current;

      if (!current) {
        setError('Aucune partie en cours.');
        return false;
      }

      const game = getGameForMatch(current);

      if (!game) {
        setError(`Jeu introuvable : "${current.game_id}".`);
        return false;
      }

      try {
        const next = finalize(
          updateRound(current, game, position, input, now()),
          game,
        );
        return commit(next);
      } catch (error) {
        setError(getErrorMessage(error));
        return false;
      }
    },
    [commit, finalize, getGameForMatch, now, setError],
  );

  const eliminatePlayer = useCallback(
    (playerId: string): boolean => {
      const current = matchRef.current;

      if (!current) {
        setError('Aucune partie en cours.');
        return false;
      }

      const game = getGameForMatch(current);

      if (!game) {
        setError(`Jeu introuvable : "${current.game_id}".`);
        return false;
      }

      try {
        const next = finalize(
          eliminateParticipant(current, playerId, now()),
          game,
        );
        return commit(next);
      } catch (error) {
        setError(getErrorMessage(error));
        return false;
      }
    },
    [commit, finalize, getGameForMatch, now, setError],
  );

  const endMatchManually = useCallback((): boolean => {
    const current = matchRef.current;

    if (!current) {
      setError('Aucune partie en cours.');
      return false;
    }

    try {
      const next = finishMatch(current, now());

      if (next === current) {
        setError(null);
        return true;
      }

      return commit(next);
    } catch (error) {
      setError(getErrorMessage(error));
      return false;
    }
  }, [commit, now, setError]);

  const pauseMatch = useCallback((): boolean => {
    const current = matchRef.current;

    if (!current) {
      setError('Aucune partie en cours.');
      return false;
    }

    const game = getGameForMatch(current);

    if (!game) {
      setError(`Jeu introuvable : "${current.game_id}".`);
      return false;
    }

    // Une partie déjà arrivée à sa condition de fin ne doit pas être figée
    // artificiellement en pause : elle relève de la clôture.
    if (current.status === 'in_progress' && isMatchOverRule(game, current)) {
      setError('La partie est déjà terminée.');
      return false;
    }

    try {
      return commit(pauseMatchRule(current, now()));
    } catch (error) {
      setError(getErrorMessage(error));
      return false;
    }
  }, [commit, getGameForMatch, now, setError]);

  const resumeMatch = useCallback((): boolean => {
    const current = matchRef.current;

    if (!current) {
      setError('Aucune partie en cours.');
      return false;
    }

    const game = getGameForMatch(current);

    if (!game) {
      setError(`Jeu introuvable : "${current.game_id}".`);
      return false;
    }

    try {
      const next = finalize(resumeMatchRule(current, now()), game);
      return commit(next);
    } catch (error) {
      setError(getErrorMessage(error));
      return false;
    }
  }, [commit, finalize, getGameForMatch, now, setError]);

  const abandonMatch = useCallback((): boolean => {
    const current = matchRef.current;

    if (!current) {
      setError('Aucune partie en cours.');
      return false;
    }

    try {
      return commit(abandonMatchRule(current, now()));
    } catch (error) {
      setError(getErrorMessage(error));
      return false;
    }
  }, [commit, now, setError]);

  const game = useMemo(
    () =>
      state.match ? gameRepository.findById(state.match.game_id) : null,
    [state.match, gameRepository],
  );
  const totals = useMemo(
    () => (state.match && game ? computeTotals(game, state.match) : {}),
    [game, state.match],
  );
  const standings = useMemo(
    () =>
      state.match && game ? computeMatchRanking(game, state.match) : [],
    [game, state.match],
  );
  const matchOver = useMemo(
    () => (state.match && game ? isMatchOverRule(game, state.match) : false),
    [game, state.match],
  );

  return {
    match: state.match,
    game,
    totals,
    standings,
    matchOver,
    inProgressMatch: state.inProgressMatch,
    error: state.error,
    submitRound,
    editRound,
    eliminatePlayer,
    endMatchManually,
    pauseMatch,
    resumeMatch,
    abandonMatch,
  };
}
