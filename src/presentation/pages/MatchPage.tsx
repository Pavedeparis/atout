import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MatchStatus, Player } from '../../domain/entities';
import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { ScoreTable } from '../components/ScoreTable';
import { RoundInput } from '../components/RoundInput';
import { RulesModal } from '../components/RulesModal';
import { formatMatchError } from '../errorMessages';
import { formatRounds } from '../gameLabels';

export interface MatchPageProps {
  matchId: string;
  onBack: () => void;
  onFinish: (matchId: string) => void;
}

const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  in_progress: 'Partie en cours',
  paused: 'Partie en pause',
  finished: 'Partie terminée',
  abandoned: 'Partie abandonnée',
};

/**
 * Écran de partie : scores, saisie des manches, règles et éliminations.
 * La page assemble les composants et délègue toutes les règles au hook
 * `useMatch` et au domaine ; elle ne calcule ni score ni classement.
 */
export function MatchPage({ matchId, onBack, onFinish }: MatchPageProps) {
  const {
    match,
    game,
    totals,
    error,
    submitRound,
    editRound,
    eliminatePlayer,
    endMatchManually,
  } = useMatch({ matchId });
  const { players } = usePlayers();
  const [rulesOpen, setRulesOpen] = useState(false);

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
    // au montage reste consultable sur place.
    if (previous === 'in_progress' && match.status === 'finished') {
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

  const activePlayerIds = useMemo(
    () =>
      orderedParticipants
        .filter((participant) => participant.active !== false)
        .map((participant) => participant.player_id),
    [orderedParticipants],
  );

  const closeRules = useCallback(() => setRulesOpen(false), []);

  if (!match || !game) {
    return (
      <main className="page match-page">
        <button type="button" className="link-button" onClick={onBack}>
          <span aria-hidden="true">←</span> Retour à la bibliothèque
        </button>
        <h1>Partie introuvable</h1>
        <p>{error ?? 'Cette partie n’existe pas ou n’est plus disponible.'}</p>
      </main>
    );
  }

  const isInProgress = match.status === 'in_progress';
  const errorMessage = error
    ? formatMatchError(error, matchPlayers, game)
    : null;
  const eliminationEnabled =
    game.ranking_mode === 'elimination' ||
    game.end_condition === 'last_active_player';
  const activeCount = activePlayerIds.length;
  const canEliminate = isInProgress && activeCount > 1;

  const roundsLabel =
    match.planned_rounds !== null
      ? `${formatRounds(match.rounds.length)} sur ${match.planned_rounds}`
      : formatRounds(match.rounds.length);

  return (
    <main className="page match-page">
      <button type="button" className="link-button" onClick={onBack}>
        <span aria-hidden="true">←</span> Retour à la bibliothèque
      </button>

      <header className="match-page__header">
        <div className="match-page__title-row">
          <h1>{game.name}</h1>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setRulesOpen(true)}
          >
            Règles
          </button>
        </div>
        <p className="match-page__status">{MATCH_STATUS_LABELS[match.status]}</p>
        <p className="match-page__intro">
          {match.rounds.length === 0
            ? 'Aucune manche n’a encore été jouée.'
            : `${roundsLabel}.`}
        </p>
      </header>

      {errorMessage && (
        <p className="form-error" role="alert">
          {errorMessage}
        </p>
      )}

      <ScoreTable
        game={game}
        match={match}
        players={matchPlayers}
        totals={totals}
        onEditRound={editRound}
      />

      {isInProgress ? (
        <>
          <RoundInput
            key={match.id}
            game={game}
            players={matchPlayers}
            activePlayerIds={
              game.scoring_kind === 'winner' ? activePlayerIds : undefined
            }
            onSubmit={submitRound}
          />

          {eliminationEnabled && (
            <section
              className="match-eliminations"
              aria-labelledby="match-eliminations-title"
            >
              <h2 id="match-eliminations-title">Éliminations</h2>
              <p className="match-page__intro">
                Un joueur éliminé ne peut plus remporter de manche. La partie se
                termine lorsqu’il ne reste qu’un joueur actif.
              </p>

              <ul className="match-eliminations__list">
                {orderedParticipants.map((participant) => {
                  const name =
                    matchPlayers.find(
                      (player) => player.id === participant.player_id,
                    )?.name ?? participant.player_id;
                  const isActive = participant.active !== false;

                  return (
                    <li key={participant.player_id} className="match-player">
                      <span className="match-player__name">{name}</span>
                      {isActive ? (
                        <button
                          type="button"
                          className="button button--secondary"
                          disabled={!canEliminate}
                          onClick={() =>
                            eliminatePlayer(participant.player_id)
                          }
                        >
                          Éliminer
                        </button>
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

          <section
            className="match-actions"
            aria-labelledby="match-actions-title"
          >
            <h2 id="match-actions-title">Fin de partie</h2>
            <p className="match-page__intro">
              La fin est automatique lorsque la condition du jeu est remplie.
              Vous pouvez aussi clôturer la partie à tout moment.
            </p>
            <button
              type="button"
              className="button button--secondary"
              onClick={endMatchManually}
            >
              Terminer la partie
            </button>
          </section>
        </>
      ) : (
        <section className="match-finished" aria-labelledby="match-finished-title">
          <h2 id="match-finished-title">Partie terminée</h2>
          <p className="match-page__intro">
            Le classement final est disponible.
          </p>
          <button
            type="button"
            className="button button--primary"
            onClick={() => onFinish(match.id)}
          >
            Voir le résultat
          </button>
        </section>
      )}

      <RulesModal game={game} isOpen={rulesOpen} onClose={closeRules} />
    </main>
  );
}
