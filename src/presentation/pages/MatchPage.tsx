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
import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { ScoreTable } from '../components/ScoreTable';
import { RoundInput } from '../components/RoundInput';
import { RulesModal } from '../components/RulesModal';
import { formatMatchError } from '../errorMessages';
import { formatRounds, MATCH_STATUS_LABELS } from '../gameLabels';

export interface MatchPageProps {
  matchId: string;
  onBack: () => void;
  onFinish: (matchId: string) => void;
}

interface AbandonConfirmationProps {
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation inline, sans modale, pour ne pas masquer le contexte de jeu.
 * Le bouton destructeur reçoit le focus à l'ouverture.
 */
function AbandonConfirmation({
  onConfirm,
  onCancel,
}: AbandonConfirmationProps) {
  const titleId = useId();

  return (
    <div
      className="match-confirmation"
      role="alertdialog"
      aria-labelledby={titleId}
    >
      <h3 id={titleId}>Abandonner cette partie ?</h3>
      <p>
        Les scores restent consultables, mais la partie ne pourra plus être
        reprise ni modifiée.
      </p>
      <div className="match-confirmation__actions">
        <Button className="button--danger" onClick={onConfirm} autoFocus>
          Oui, abandonner
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </div>
  );
}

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
    pauseMatch,
    resumeMatch,
    abandonMatch,
  } = useMatch({ matchId });
  const { players } = usePlayers();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [abandonConfirmOpen, setAbandonConfirmOpen] = useState(false);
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

  const activePlayerIds = useMemo(
    () =>
      orderedParticipants
        .filter((participant) => participant.active !== false)
        .map((participant) => participant.player_id),
    [orderedParticipants],
  );

  const closeRules = useCallback(() => setRulesOpen(false), []);

  const confirmAbandon = useCallback(() => {
    if (abandonMatch()) {
      setAbandonConfirmOpen(false);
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
      <main className="page match-page">
        <BackButton onClick={onBack} />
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
  const canEliminate = activeCount > 1;
  const abandonConfirmation = abandonConfirmOpen ? (
    <AbandonConfirmation
      onConfirm={confirmAbandon}
      onCancel={() => setAbandonConfirmOpen(false)}
    />
  ) : null;

  const roundsLabel =
    match.planned_rounds !== null
      ? `${formatRounds(match.rounds.length)} sur ${match.planned_rounds}`
      : formatRounds(match.rounds.length);

  return (
    <main className="page match-page">
      <BackButton onClick={onBack} />

      <header className="match-page__header">
        <div className="match-page__title-row">
          <h1>{game.name}</h1>
          <Button variant="secondary" onClick={() => setRulesOpen(true)}>
            Règles
          </Button>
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

      {isInProgress && (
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
                        <Button
                          variant="secondary"
                          disabled={!canEliminate}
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

          <section
            className="match-actions"
            aria-labelledby="match-actions-title"
          >
            <h2 id="match-actions-title">Gérer la partie</h2>
            <p className="match-page__intro">
              La fin est automatique lorsque la condition du jeu est remplie.
              Vous pouvez aussi mettre la partie en pause, la clôturer ou
              l’abandonner.
            </p>
            <div className="match-actions__buttons">
              <Button variant="secondary" onClick={pauseMatch}>
                Mettre en pause
              </Button>
              <Button variant="secondary" onClick={endMatchManually}>
                Terminer la partie
              </Button>
              <Button
                variant="secondary"
                className="button--danger"
                onClick={() => setAbandonConfirmOpen(true)}
                disabled={abandonConfirmOpen}
              >
                Abandonner la partie
              </Button>
            </div>
            {abandonConfirmation}
          </section>
        </>
      )}

      {match.status === 'paused' && (
        <section className="match-paused" aria-labelledby="match-paused-title">
          <h2 id="match-paused-title">Partie en pause</h2>
          <p className="match-page__intro">
            La saisie des manches est suspendue. Reprenez la partie pour
            continuer, ou abandonnez-la si vous ne souhaitez pas la terminer.
          </p>
          <div className="match-actions__buttons">
            <Button onClick={resumeMatch}>Reprendre la partie</Button>
            <Button variant="secondary" onClick={onBack}>
              Retour à la bibliothèque
            </Button>
            <Button
              variant="secondary"
              className="button--danger"
              onClick={() => setAbandonConfirmOpen(true)}
              disabled={abandonConfirmOpen}
            >
              Abandonner la partie
            </Button>
          </div>
          {abandonConfirmation}
        </section>
      )}

      {match.status === 'abandoned' && (
        <section
          className="match-abandoned"
          aria-labelledby="match-abandoned-title"
        >
          <h2 id="match-abandoned-title">Partie abandonnée</h2>
          <p className="match-page__intro">
            Cette partie a été clôturée avant sa fin. Les scores restent
            consultables, mais la partie ne peut plus être reprise ni modifiée.
          </p>
          <Button onClick={onBack}>Retour à la bibliothèque</Button>
        </section>
      )}

      {match.status === 'finished' && (
        <section
          className="match-finished"
          aria-labelledby="match-finished-title"
        >
          <h2 id="match-finished-title">Partie terminée</h2>
          <p className="match-page__intro">
            Le classement final est disponible.
          </p>
          <Button onClick={() => onFinish(match.id)}>Voir le résultat</Button>
        </section>
      )}

      <RulesModal game={game} isOpen={rulesOpen} onClose={closeRules} />
    </main>
  );
}
