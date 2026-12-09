import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { MatchStatus, Player } from '../../domain/entities';
import { getExpectedRoundsCount } from '../../domain/rules/gameRules';
import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { MatchHistory } from '../components/MatchHistory';
import { RoundInput } from '../components/RoundInput';
import { RulesModal } from '../components/RulesModal';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { formatMatchError } from '../errorMessages';
import { formatEndCondition, MATCH_STATUS_LABELS } from '../gameLabels';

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

/**
 * Écran de partie : trois vues (saisie de la manche, historique corrigeable et
 * scores par joueur) avec validation fixée en bas pendant la saisie. La page
 * assemble les composants et délègue toutes les règles au hook `useMatch` et au
 * domaine ; elle ne calcule ni score ni classement.
 */
export function MatchPage({ matchId, onBack, onFinish }: MatchPageProps) {
  const {
    match,
    game,
    totals,
    standings,
    error,
    submitRound,
    editRound,
    eliminatePlayer,
    endMatchManually,
    pauseMatch,
    resumeMatch,
    abandonMatch,
  } = useMatch({ matchId });
  const { players } = usePlayers();
  const [sheet, setSheet] = useState<MatchSheet>(null);
  const [view, setView] = useState<MatchView>(() =>
    match?.status === 'finished' || match?.status === 'abandoned'
      ? 'scores'
      : 'entry',
  );
  const roundFormId = useId();
  // Une partie ouverte depuis la bannière est déjà une demande de reprise :
  // on la réactive avant le premier rendu visible. La pause effectuée depuis
  // cet écran, elle, laisse le panneau d'actions affiché.
  const resumeOnOpen = useRef(match?.status === 'paused');

  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const previousStatus = useRef<MatchStatus | null>(match?.status ?? null);
  useEffect(() => {
    if (!match) {
      return;
    }

    const previous = previousStatus.current;
    previousStatus.current = match.status;

    // Ne rediriger que sur une vraie transition : une partie déjà terminée
    // au montage reste consultable sur place. Une reprise de partie en pause
    // peut aussi déclencher la fin si sa condition était déjà remplie.
    if (
      previous !== null &&
      previous !== 'finished' &&
      match.status === 'finished'
    ) {
      onFinishRef.current(match.id);
    }
  }, [match]);

  const orderedParticipants = useMemo(
    () =>
      [...(match?.participants ?? [])].sort((a, b) => a.seat - b.seat),
    [match],
  );

  const matchPlayers = useMemo<Player[]>(() => {
    const playerNames = new Map(
      players.map((player) => [player.id, player.name]),
    );

    return orderedParticipants.map((participant) => ({
      id: participant.player_id,
      name: playerNames.get(participant.player_id) ?? participant.player_id,
    }));
  }, [orderedParticipants, players]);

  const playerNameById = useMemo(
    () => new Map(matchPlayers.map((player) => [player.id, player.name])),
    [matchPlayers],
  );

  const activePlayerIds = useMemo(
    () =>
      orderedParticipants
        .filter((participant) => participant.active !== false)
        .map((participant) => participant.player_id),
    [orderedParticipants],
  );

  // La vue Scores suit le classement calculé par le domaine, avec l'ordre des
  // sièges comme départage lorsque plusieurs joueurs partagent un rang.
  const scoreOrderedParticipants = useMemo(() => {
    const rankByPlayer = new Map(
      standings.map((standing) => [standing.player_id, standing.rank]),
    );

    return [...orderedParticipants].sort((a, b) => {
      const rankA = rankByPlayer.get(a.player_id);
      const rankB = rankByPlayer.get(b.player_id);

      if (rankA === undefined || rankB === undefined) {
        if (rankA === rankB) {
          return a.seat - b.seat;
        }
        return rankA === undefined ? 1 : -1;
      }

      return rankA === rankB ? a.seat - b.seat : rankA - rankB;
    });
  }, [orderedParticipants, standings]);

  const closeSheet = useCallback(() => setSheet(null), []);

  const confirmAbandon = useCallback(() => {
    if (abandonMatch()) {
      setSheet(null);
    }
  }, [abandonMatch]);

  useLayoutEffect(() => {
    if (!resumeOnOpen.current) {
      return;
    }

    resumeOnOpen.current = false;

    if (match?.status === 'paused') {
      resumeMatch();
    }
  }, [match, resumeMatch]);

  if (!match || !game) {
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
          <h1>Partie introuvable</h1>
          <p className="subtitle">
            {error ?? 'Cette partie n’existe pas ou n’est plus disponible.'}
          </p>
        </div>
      </main>
    );
  }

  const isInProgress = match.status === 'in_progress';
  const isOngoing = isInProgress || match.status === 'paused';
  const errorMessage = error
    ? formatMatchError(error, matchPlayers, game)
    : null;
  const eliminationEnabled =
    game.ranking_mode === 'elimination' ||
    game.end_condition === 'last_active_player';
  const activeCount = activePlayerIds.length;
  const canEliminate = activeCount > 1;
  const nextRoundNumber = match.rounds.length + 1;

  const expectedRounds =
    game.end_condition === 'rounds'
      ? (match.planned_rounds ??
        getExpectedRoundsCount(game, orderedParticipants.length))
      : null;

  const shownRound = isOngoing
    ? Math.min(nextRoundNumber, expectedRounds ?? nextRoundNumber)
    : Math.min(match.rounds.length, expectedRounds ?? match.rounds.length);

  const objectivePill = (() => {
    switch (game.end_condition) {
      case 'rounds':
        return expectedRounds !== null
          ? `Manche ${shownRound} / ${expectedRounds}`
          : `Manche ${shownRound}`;
      case 'target_score':
        return game.target_score !== null
          ? `${game.target_score} points`
          : formatEndCondition(game);
      case 'last_active_player':
        return `${activeCount} ${activeCount > 1 ? 'vies' : 'vie'}`;
      case 'manual':
        return formatEndCondition(game);
      default: {
        const exhaustiveCheck: never = game.end_condition;
        return exhaustiveCheck;
      }
    }
  })();

  const leaderId =
    match.rounds.length > 0 ? (standings[0]?.player_id ?? null) : null;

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
            <span className="eyebrow">
              {MATCH_STATUS_LABELS[match.status]}
            </span>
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
                players={matchPlayers}
                activePlayerIds={
                  game.scoring_kind === 'winner'
                    ? activePlayerIds
                    : undefined
                }
                title={`Manche ${nextRoundNumber}`}
                formId={roundFormId}
                hideSubmit
                onSubmit={submitRound}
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
                    {orderedParticipants.map((participant) => {
                      const name =
                        playerNameById.get(participant.player_id) ??
                        participant.player_id;
                      const isActive = participant.active !== false;

                      return (
                        <li
                          key={participant.player_id}
                          className="match-player"
                        >
                          <span className="match-player__name">{name}</span>
                          {isActive ? (
                            <Button
                              variant="secondary"
                              disabled={!canEliminate}
                              aria-describedby="elimination-hint"
                              onClick={() =>
                                eliminatePlayer(participant.player_id)
                              }
                            >
                              Éliminer
                            </Button>
                          ) : (
                            <span className="badge badge--eliminated">
                              Éliminé
                            </span>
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
            game={game}
            match={match}
            players={matchPlayers}
            onEditRound={editRound}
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
            {scoreOrderedParticipants.map((participant) => {
              const isActive = participant.active !== false;
              const isLeader = participant.player_id === leaderId;
              const name =
                playerNameById.get(participant.player_id) ??
                participant.player_id;

              return (
                <li
                  key={participant.player_id}
                  className={`player-card${isLeader ? ' player-card--leader' : ''}`}
                >
                  <span className="player-card__name">{name}</span>
                  <span className="player-card__score">
                    <b>{totals[participant.player_id] ?? 0}</b>
                    <small>pts</small>
                  </span>
                  <span className="player-card__meta">
                    {!isActive
                      ? 'Éliminé'
                      : isLeader
                        ? 'En tête'
                        : `Siège ${participant.seat}`}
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
            <Button onClick={resumeMatch}>Reprendre la partie</Button>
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
            <Button onClick={onBack}>Retour au carnet</Button>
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
        <BottomSheet
          eyebrow={MATCH_STATUS_LABELS[match.status]}
          title="Menu de la partie"
          onClose={closeSheet}
        >
          <div className="sheet-actions">
            {match.status === 'paused' && (
              <Button
                onClick={() => {
                  resumeMatch();
                  closeSheet();
                }}
              >
                Reprendre la partie
              </Button>
            )}

            {isInProgress && (
              <Button
                variant="secondary"
                onClick={() => {
                  pauseMatch();
                  closeSheet();
                }}
              >
                Mettre en pause
              </Button>
            )}

            {isOngoing && (
              <Button
                variant="secondary"
                onClick={() => {
                  endMatchManually();
                  closeSheet();
                }}
              >
                Terminer la partie
              </Button>
            )}

            {isOngoing && (
              <Button
                variant="danger"
                onClick={() => setSheet('abandon')}
              >
                Abandonner la partie
              </Button>
            )}

            {match.status === 'finished' && (
              <Button onClick={() => onFinish(match.id)}>
                Voir le résultat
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
        <BottomSheet
          eyebrow="Fermer la table"
          title="Abandonner la partie ?"
          onClose={closeSheet}
        >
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
