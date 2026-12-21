import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {
  ComputedState,
  Entry,
  Game,
  Match,
  Round,
} from '../../domain/entities';
import { formatMatchError, getErrorMessage } from '../errorMessages';
import {
  MATCH_STATUS_LABELS,
  formatEndCondition,
  resolveNumericValue,
} from '../gameLabels';
import { useMatch } from '../hooks/useMatch';
import type { UseMatchResult } from '../hooks/useMatch';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { MatchHistory } from '../components/MatchHistory';
import { PageIntro } from '../components/PageIntro';
import { RoundInput } from '../components/RoundInput';
import { RulesModal } from '../components/RulesModal';
import { SegmentedTabs } from '../components/SegmentedTabs';

export interface MatchPageProps {
  matchId: string;
  onBack: () => void;
  onFinish: (matchId: string) => void;
}

type MatchSheet = 'rules' | 'abandon' | 'menu' | null;
type MatchView = 'entry' | 'history' | 'scores';

const MATCH_VIEWS = [
  { id: 'entry', label: 'Saisie' },
  { id: 'history', label: 'Historique' },
  { id: 'scores', label: 'Scores' },
] as const satisfies readonly { id: MatchView; label: string }[];

function formatObjective(
  game: Game,
  match: Match,
  isOngoing: boolean,
  nextRoundNumber: number,
): string {
  const onlyCondition = game.end.length === 1 ? game.end[0] : null;
  const roundCondition =
    onlyCondition?.kind === 'roundCount' ? onlyCondition : null;

  if (roundCondition !== null) {
    const n = roundCondition.n;
    let total: number | null = null;

    if (typeof n === 'number') {
      total = n;
    } else if ('perPlayer' in n) {
      total = n.perPlayer * match.players.length;
    } else {
      total = resolveNumericValue(n, match.params, game) ?? null;
    }

    if (total !== null) {
      const shown = isOngoing
        ? Math.min(nextRoundNumber, total)
        : Math.min(match.rounds.length, total);
      return `Manche ${shown} / ${total}`;
    }

    return `Manche ${isOngoing ? nextRoundNumber : match.rounds.length}`;
  }

  return formatEndCondition(game, match.params);
}

export function MatchPage({ matchId, onBack, onFinish }: MatchPageProps) {
  const api = useMatch();
  const { loadMatch } = api;

  useLayoutEffect(() => {
    loadMatch(matchId);
  }, [loadMatch, matchId]);

  if (!api.match || !api.computedState) {
    return (
      <main className="screen match-page">
        <header className="screen__header">
          <button
            className="icon-button"
            type="button"
            aria-label="Retour"
            onClick={onBack}
          >
            <Icon name="arrow-left" />
          </button>
        </header>
        <div className="screen__body match-page__body match-page__missing">
          <PageIntro
            title="Partie introuvable"
            subtitle="Cette partie n’existe pas ou n’est plus disponible."
          />
        </div>
      </main>
    );
  }

  return (
    <MatchScreen
      key={api.match.id}
      match={api.match}
      computedState={api.computedState}
      api={api}
      onBack={onBack}
      onFinish={onFinish}
    />
  );
}

interface MatchScreenProps {
  match: Match;
  computedState: ComputedState;
  api: UseMatchResult;
  onBack: () => void;
  onFinish: (matchId: string) => void;
}

function MatchScreen({
  match,
  computedState,
  api,
  onBack,
  onFinish,
}: MatchScreenProps) {
  const game = match.gameSnapshot;
  const players = match.players;
  const { resume } = api;
  const [sheet, setSheet] = useState<MatchSheet>(null);
  const [view, setView] = useState<MatchView>(() =>
    match.status === 'finished' || match.status === 'abandoned'
      ? 'scores'
      : 'entry',
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const roundFormId = useId();

  const resumeOnOpen = useRef(match.status === 'paused');

  function runAction(action: () => unknown): boolean {
    try {
      action();
      setActionError(null);
      return true;
    } catch (caught) {
      setActionError(getErrorMessage(caught));
      return false;
    }
  }

  useLayoutEffect(() => {
    if (!resumeOnOpen.current) {
      return;
    }

    resumeOnOpen.current = false;
    if (match.status === 'paused') {
      try {
        resume();
      } catch {
        // La partie reste en pause ; le bouton permet de réessayer.
      }
    }
  }, [match.status, resume]);

  const previousStatus = useRef(match.status);
  useEffect(() => {
    const previous = previousStatus.current;
    previousStatus.current = match.status;

    if (previous !== 'finished' && match.status === 'finished') {
      onFinish(match.id);
    }
  }, [match.id, match.status, onFinish]);

  const isInProgress = match.status === 'playing';
  const isOngoing = isInProgress || match.status === 'paused';
  const nextRoundNumber = match.rounds.length + 1;
  const activePlayerIds = players
    .filter((player) => !computedState.eliminated.includes(player.id))
    .map((player) => player.id);
  const eliminationEnabled =
    game.ranking.kind === 'lastStanding' ||
    game.end.some((condition) => condition.kind === 'lastStanding');
  const canEliminate = activePlayerIds.length > 1;
  const errorMessage = actionError
    ? formatMatchError(actionError, players, game)
    : null;
  const objectivePill = formatObjective(
    game,
    match,
    isOngoing,
    nextRoundNumber,
  );

  const rankByPlayer = new Map(
    computedState.ranking.map((entry) => [entry.targetId, entry.position]),
  );
  const leaderIds = new Set(
    match.rounds.length > 0
      ? computedState.ranking
          .filter((entry) => entry.position === 1)
          .map((entry) => entry.targetId)
      : [],
  );
  const orderedPlayers = players
    .map((player, index) => ({ player, seat: index + 1 }))
    .sort((first, second) => {
      const firstRank = rankByPlayer.get(first.player.id);
      const secondRank = rankByPlayer.get(second.player.id);

      if (firstRank === undefined && secondRank === undefined) {
        return first.seat - second.seat;
      }
      if (firstRank === undefined) {
        return 1;
      }
      if (secondRank === undefined) {
        return -1;
      }
      return firstRank === secondRank
        ? first.seat - second.seat
        : firstRank - secondRank;
    });

  function closeSheet() {
    setSheet(null);
  }

  function handleSubmitRound(entries: Entry[]): boolean {
    return runAction(() => api.addRound({ entries }));
  }

  function handleEditRound(round: Round): boolean {
    return runAction(() => api.updateRound(round));
  }

  function handleEliminate(playerId: string) {
    runAction(() => api.addEvent({ kind: 'eliminated', playerId }));
  }

  function confirmAbandon() {
    if (runAction(api.abandon)) {
      setSheet(null);
    }
  }

  return (
    <main className="screen match-page">
      <header className="screen__header match-page__header">
        <div className="match-page__topbar">
          <button
            className="icon-button"
            type="button"
            aria-label="Retour"
            onClick={onBack}
          >
            <Icon name="arrow-left" />
          </button>

          <div className="match-page__identity">
            <p className="match-page__status">
              {MATCH_STATUS_LABELS[match.status]}
            </p>
            <strong>{game.name}</strong>
            <span className="match-pill">{objectivePill}</span>
          </div>

          <div className="match-page__actions">
            <button
              className="icon-button"
              type="button"
              aria-label="Voir les règles"
              aria-haspopup="dialog"
              onClick={() => setSheet('rules')}
            >
              <Icon name="book" />
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Menu de la partie"
              aria-haspopup="dialog"
              onClick={() => setSheet('menu')}
            >
              <Icon name="more" />
            </button>
          </div>
        </div>
      </header>

      <div className="screen__body match-page__body">
        <SegmentedTabs
          items={MATCH_VIEWS}
          value={view}
          onChange={setView}
          ariaLabel="Vues de la partie"
          idPrefix="match"
          className="match-tabs"
        />

        {errorMessage && sheet !== 'abandon' && (
          <p className="form-error" role="alert">
            {errorMessage}
          </p>
        )}

        <section
          id="match-entry-panel"
          role="tabpanel"
          aria-labelledby="match-entry-tab"
          hidden={view !== 'entry'}
        >
          {isInProgress ? (
            <>
              <RoundInput
                key={match.id}
                game={game}
                players={players}
                params={match.params}
                activePlayerIds={
                  eliminationEnabled ? activePlayerIds : undefined
                }
                title={`Manche ${nextRoundNumber}`}
                formId={roundFormId}
                hideSubmit
                onSubmit={handleSubmitRound}
              />

              {eliminationEnabled && (
                <section className="match-eliminations">
                  <div className="section-head">
                    <h2>Éliminations</h2>
                  </div>
                  <p className="match-page__intro" id="elimination-hint">
                    Un joueur éliminé ne peut plus remporter de manche. La
                    partie se termine lorsqu’il ne reste qu’un joueur actif.
                  </p>

                  <ul className="match-eliminations__list">
                    {players.map((player) => {
                      const isEliminated = computedState.eliminated.includes(
                        player.id,
                      );

                      return (
                        <li key={player.id} className="match-player">
                          <span className="match-player__name">
                            {player.name}
                          </span>
                          {isEliminated ? (
                            <span className="badge badge--eliminated">
                              Éliminé
                            </span>
                          ) : (
                            <Button
                              variant="secondary"
                              disabled={!canEliminate}
                              aria-describedby="elimination-hint"
                              onClick={() => handleEliminate(player.id)}
                            >
                              Éliminer
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <p className="match-page__intro">
              La saisie des manches est fermée pour cette partie.
            </p>
          )}
        </section>

        <section
          id="match-history-panel"
          role="tabpanel"
          aria-labelledby="match-history-tab"
          hidden={view !== 'history'}
        >
          <MatchHistory
            match={match}
            players={players}
            onEditRound={handleEditRound}
          />
        </section>

        <section
          id="match-scores-panel"
          role="tabpanel"
          aria-labelledby="match-scores-tab"
          hidden={view !== 'scores'}
        >
          <ul
            className="player-cards"
            aria-label="Joueurs dans l’ordre des scores"
          >
            {orderedPlayers.map(({ player, seat }) => {
              const isEliminated = computedState.eliminated.includes(
                player.id,
              );
              const isLeader = leaderIds.has(player.id);
              const scoreValues = game.tracks
                .map(
                  (track) => computedState.totals[player.id]?.[track.id] ?? 0,
                )
                .join(' / ');
              const scoreLabel = game.tracks
                .map((track) => track.label.toLocaleLowerCase('fr-FR'))
                .join(' · ');

              return (
                <li
                  key={player.id}
                  className={`player-card${
                    isLeader ? ' player-card--leader' : ''
                  }`}
                >
                  <span className="player-card__name">{player.name}</span>
                  {game.tracks.length > 0 && (
                    <span className="player-card__score">
                      <b>{scoreValues}</b>
                      <small>{scoreLabel}</small>
                    </span>
                  )}
                  <span className="player-card__meta">
                    {isEliminated
                      ? 'Éliminé'
                      : isLeader
                        ? 'En tête'
                        : `Siège ${seat}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {match.status === 'paused' && (
          <section className="match-paused">
            <div className="section-head">
              <h2>Partie en pause</h2>
            </div>
            <p className="match-page__intro">
              La saisie des manches est suspendue. Reprenez la partie pour
              continuer, ou gérez-la depuis le menu.
            </p>
            <Button onClick={() => runAction(api.resume)}>
              Reprendre la partie
            </Button>
          </section>
        )}

        {match.status === 'abandoned' && (
          <section className="match-abandoned">
            <div className="section-head">
              <h2>Partie abandonnée</h2>
            </div>
            <p className="match-page__intro">
              Cette partie a été clôturée avant sa fin. Les scores restent
              consultables, mais la partie ne peut plus être reprise ni
              modifiée.
            </p>
            <Button onClick={onBack}>Retour</Button>
          </section>
        )}

        {match.status === 'finished' && (
          <section className="match-finished">
            <div className="section-head">
              <h2>Partie terminée</h2>
            </div>
            <p className="match-page__intro">
              Le classement final est disponible.
            </p>
            <Button onClick={() => onFinish(match.id)}>Voir le résultat</Button>
          </section>
        )}
      </div>

      {isInProgress && view === 'entry' && (
        <footer className="match-page__footer">
          <Button type="submit" form={roundFormId}>
            Valider la manche
          </Button>
        </footer>
      )}

      <RulesModal
        game={game}
        isOpen={sheet === 'rules'}
        onClose={closeSheet}
      />

      {sheet === 'menu' && (
        <BottomSheet title="Menu de la partie" onClose={closeSheet}>
          <div className="sheet-actions">
            {match.status === 'paused' && (
              <Button
                onClick={() => {
                  if (runAction(api.resume)) {
                    closeSheet();
                  }
                }}
              >
                Reprendre la partie
              </Button>
            )}

            {isInProgress && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (runAction(api.pause)) {
                    closeSheet();
                  }
                }}
              >
                Mettre en pause
              </Button>
            )}

            {isOngoing && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (runAction(api.finish)) {
                    closeSheet();
                  }
                }}
              >
                Terminer la partie
              </Button>
            )}

            {isOngoing && (
              <Button
                variant="danger"
                onClick={() => {
                  setActionError(null);
                  setSheet('abandon');
                }}
              >
                Abandonner la partie
              </Button>
            )}

            {match.status === 'finished' && (
              <Button onClick={() => onFinish(match.id)}>
                Voir le résultat
              </Button>
            )}

            {match.status === 'abandoned' && (
              <Button variant="secondary" onClick={onBack}>
                Retour
              </Button>
            )}
          </div>

          {errorMessage && (
            <p className="form-error" role="alert">
              {errorMessage}
            </p>
          )}
        </BottomSheet>
      )}

      {sheet === 'abandon' && (
        <BottomSheet title="Abandonner la partie ?" onClose={closeSheet}>
          <div className="sheet-symbol" aria-hidden="true">
            ♠
          </div>
          <p className="sheet-copy">
            Les scores restent consultables, mais la partie ne pourra plus être
            reprise ni modifiée.
          </p>
          {errorMessage && (
            <p className="form-error" role="alert">
              {errorMessage}
            </p>
          )}
          <Button variant="danger" onClick={confirmAbandon}>
            Oui, abandonner
          </Button>
          <Button
            variant="secondary"
            className="sheet-secondary-gap"
            onClick={closeSheet}
          >
            Continuer à jouer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
