import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Game, Match, RoundInput, Standing } from '../../domain/entities';
import type { GameRepository } from '../../domain/ports/GameRepository';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import { getContainer } from '../../container';
import {
  addRound,
  createMatch,
  eliminateParticipant,
  finishMatch,
  updateRound,
} from '../../domain/rules/matchRules';
import {
  computeMatchRanking,
  computeTotals,
  isMatchOver as isMatchOverRule,
} from '../../domain/rules/scoringRules';
import { defaultNewId, defaultNow } from './hookDefaults';

export interface UseMatchOptions {
  /** Partie à afficher. Sans identifiant, la dernière partie en cours est reprise. */
  matchId?: string;
  gameRepository?: GameRepository;
  matchRepository?: MatchRepository;
  now?: () => string;
  newId?: () => string;
}

export interface StartMatchParams {
  gameId: string;
  playerIds: readonly string[];
  plannedRounds?: number | null;
}

export interface UseMatchResult {
  match: Match | null;
  game: Game | null;
  totals: Record<string, number>;
  standings: Standing[];
  matchOver: boolean;
  inProgressMatch: Match | null;
  error: string | null;
  startNewMatch: (params: StartMatchParams) => Match | null;
  submitRound: (input: RoundInput) => boolean;
  editRound: (position: number, input: RoundInput) => boolean;
  eliminatePlayer: (playerId: string) => boolean;
  endMatchManually: () => boolean;
}

interface MatchState {
  match: Match | null;
  inProgressMatch: Match | null;
  error: string | null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Une erreur inattendue est survenue.';
}

function loadState(
  matchId: string | undefined,
  gameRepository: GameRepository,
  matchRepository: MatchRepository,
): MatchState {
  const inProgressMatch = matchRepository.findInProgress();

  if (matchId) {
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

  if (!inProgressMatch) {
    return { match: null, inProgressMatch: null, error: null };
  }

  const game = gameRepository.findById(inProgressMatch.game_id);

  return {
    match: inProgressMatch,
    inProgressMatch,
    error: game ? null : `Jeu introuvable : "${inProgressMatch.game_id}".`,
  };
}

/**
 * Orchestre le cycle de vie d'une partie.
 * Les calculs et transitions restent dans `domain/rules` ; le hook ne fait que
 * les enchaîner, générer les identifiants/dates et persister le résultat.
 */
export function useMatch(options: UseMatchOptions = {}): UseMatchResult {
  const gameRepository = useMemo(
    () => options.gameRepository ?? getContainer().gameRepository,
    [options.gameRepository],
  );
  const matchRepository = useMemo(
    () => options.matchRepository ?? getContainer().matchRepository,
    [options.matchRepository],
  );
  const now = options.now ?? defaultNow;
  const newId = options.newId ?? defaultNewId;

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
      matchRef.current = next;

      try {
        matchRepository.save(next);
      } catch (error) {
        setState({
          match: next,
          inProgressMatch: matchRepository.findInProgress(),
          error: getErrorMessage(error),
        });
        return false;
      }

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

  const startNewMatch = useCallback(
    (params: StartMatchParams): Match | null => {
      try {
        const game = gameRepository.findById(params.gameId);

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

        return commit(match) ? match : null;
      } catch (error) {
        setError(getErrorMessage(error));
        return null;
      }
    },
    [commit, gameRepository, newId, now, setError],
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

  const gameId = state.match?.game_id ?? null;
  const game = useMemo(
    () => (gameId ? gameRepository.findById(gameId) : null),
    [gameId, gameRepository],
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
    startNewMatch,
    submitRound,
    editRound,
    eliminatePlayer,
    endMatchManually,
  };
}
