import { useCallback, useMemo, useState } from 'react';
import { getContainer } from '../../container';
import type {
  ComputedState,
  Game,
  GameEvent,
  ID,
  Match,
  ParamValue,
  Player,
  Round,
} from '../../domain/entities';
import type { MatchRepository } from '../../domain/ports/MatchRepository';
import { addEvent as addEventRule } from '../../domain/rules/eventRules';
import {
  abandonMatch,
  canStartMatch as canStartMatchRule,
  createMatch,
  finishMatch,
  finishMatchIfOver,
  pauseMatch,
  resumeMatch,
} from '../../domain/rules/matchRules';
import {
  addRound as addRoundRule,
  updateRound as updateRoundRule,
  validateRound as validateRoundRule,
} from '../../domain/rules/roundRules';
import { computeMatchState } from '../../domain/rules/scoringRules';

export type NewRound = Omit<Round, 'n'>;

export type NewGameEvent =
  | { kind: 'eliminated'; playerId: ID; round?: number }
  | { kind: 'returned'; playerId: ID; round?: number }
  | { kind: 'note'; text: string; round?: number };

export interface StartMatchInput {
  game: Game;
  players: Player[];
  params?: Record<ID, ParamValue>;
}

export interface MatchLists {
  playing: Match[];
  paused: Match[];
  finished: Match[];
  all: Match[];
}

export interface UseMatchResult {
  match: Match | null;
  computedState: ComputedState | null;
  lists: MatchLists;

  refreshLists: () => void;
  loadMatch: (id: ID) => Match | null;

  canStartMatch: (game: Game, playerCount: number) => boolean;
  startMatch: (input: StartMatchInput) => Match;

  validateRound: (round: Round) => string[];
  addRound: (input: NewRound) => Match;
  updateRound: (round: Round) => Match;
  addEvent: (input: NewGameEvent) => Match;

  pause: () => Match;
  resume: () => Match;
  finish: () => Match;
  abandon: () => Match;
}

function readLists(matchRepository: MatchRepository): MatchLists {
  return {
    playing: matchRepository.findPlaying(),
    paused: matchRepository.findPaused(),
    finished: matchRepository.findFinished(),
    all: matchRepository.findAll(),
  };
}

function buildGameEvent(input: NewGameEvent, id: ID, at: string): GameEvent {
  if (input.kind === 'note') {
    return { id, at, round: input.round, kind: 'note', text: input.text };
  }

  if (input.kind === 'eliminated') {
    return {
      id,
      at,
      round: input.round,
      kind: 'eliminated',
      playerId: input.playerId,
    };
  }

  return {
    id,
    at,
    round: input.round,
    kind: 'returned',
    playerId: input.playerId,
  };
}

/**
 * Organisation du cycle de vie d'une partie : listes, chargement, démarrage,
 * déroulement (manches, événements, pause/reprise) et fin.
 */
export function useMatch(
  matchRepository: MatchRepository = getContainer().matchRepository,
): UseMatchResult {
  const [match, setMatch] = useState<Match | null>(null);
  const [lists, setLists] = useState<MatchLists>(() =>
    readLists(matchRepository),
  );

  const computedState = useMemo(
    () => (match === null ? null : computeMatchState(match)),
    [match],
  );

  const refreshLists = useCallback(() => {
    setLists(readLists(matchRepository));
  }, [matchRepository]);

  const loadMatch = useCallback(
    (id: ID): Match | null => {
      const found = matchRepository.findById(id);
      setMatch(found);
      return found;
    },
    [matchRepository],
  );

  const persist = useCallback(
    (next: Match) => {
      matchRepository.save(next);
      setMatch(next);
      setLists(readLists(matchRepository));
    },
    [matchRepository],
  );

  const mutateCurrent = useCallback(
    (
      transform: (current: Match, updatedAt: string) => Match,
      options?: { autoFinish?: boolean },
    ): Match => {
      if (match === null) {
        throw new Error('Aucune partie chargée.');
      }

      const updatedAt = new Date().toISOString();
      const transformed = transform(match, updatedAt);
      const next = options?.autoFinish
        ? finishMatchIfOver(transformed, updatedAt)
        : transformed;

      persist(next);
      return next;
    },
    [match, persist],
  );

  const canStartMatch = useCallback(
    (game: Game, playerCount: number): boolean =>
      canStartMatchRule(game, playerCount),
    [],
  );

  const startMatch = useCallback(
    (input: StartMatchInput): Match => {
      const startedAt = new Date().toISOString();
      const created = createMatch({
        id: crypto.randomUUID(),
        game: input.game,
        players: input.players,
        params: input.params,
        startedAt,
      });

      persist(created);
      return created;
    },
    [persist],
  );

  const validateRound = useCallback(
    (round: Round): string[] => {
      if (match === null) {
        throw new Error('Aucune partie chargée.');
      }

      return validateRoundRule(match, round);
    },
    [match],
  );

  const addRound = useCallback(
    (input: NewRound): Match =>
      mutateCurrent(
        (current, updatedAt) =>
          addRoundRule(
            current,
            { ...input, n: current.rounds.length + 1 },
            updatedAt,
          ),
        { autoFinish: true },
      ),
    [mutateCurrent],
  );

  const updateRound = useCallback(
    (round: Round): Match =>
      mutateCurrent(
        (current, updatedAt) => updateRoundRule(current, round, updatedAt),
        { autoFinish: true },
      ),
    [mutateCurrent],
  );

  const addEvent = useCallback(
    (input: NewGameEvent): Match =>
      mutateCurrent(
        (current, updatedAt) =>
          addEventRule(
            current,
            buildGameEvent(input, crypto.randomUUID(), updatedAt),
            updatedAt,
          ),
        { autoFinish: true },
      ),
    [mutateCurrent],
  );

  const pause = useCallback(
    (): Match =>
      mutateCurrent((current, updatedAt) => pauseMatch(current, updatedAt)),
    [mutateCurrent],
  );

  const resume = useCallback(
    (): Match =>
      mutateCurrent((current, updatedAt) => resumeMatch(current, updatedAt)),
    [mutateCurrent],
  );

  const finish = useCallback(
    (): Match =>
      mutateCurrent((current, updatedAt) => finishMatch(current, updatedAt)),
    [mutateCurrent],
  );

  const abandon = useCallback(
    (): Match =>
      mutateCurrent((current, updatedAt) => abandonMatch(current, updatedAt)),
    [mutateCurrent],
  );

  return {
    match,
    computedState,
    lists,
    refreshLists,
    loadMatch,
    canStartMatch,
    startMatch,
    validateRound,
    addRound,
    updateRound,
    addEvent,
    pause,
    resume,
    finish,
    abandon,
  };
}
