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
import { defaultNewId, defaultNow, getErrorMessage } from './hookDefaults';

export interface UseMatchOptions {
  /**
   * Partie à afficher. Sans identifiant, aucune partie n'est chargée
   * automatiquement : l'écran de préparation crée la sienne explicitement.
   */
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

/**
 * Résout le jeu d'une partie : la copie embarquée dans la partie prime sur le
 * catalogue, afin que les règles restent stables même si le catalogue change.
 */
function resolveGame(
  match: Match,
  gameRepository: GameRepository,
): Game | null {
  return match.game_snapshot ?? gameRepository.findById(match.game_id);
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

  const game = resolveGame(match, gameRepository);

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
    (match: Match): Game | null => resolveGame(match, gameRepository),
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

  const game = useMemo(
    () => (state.match ? resolveGame(state.match, gameRepository) : null),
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
    startNewMatch,
    submitRound,
    editRound,
    eliminatePlayer,
    endMatchManually,
  };
}
