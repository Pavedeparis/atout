import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Match, Player } from '../../domain/entities';
import { canStartMatch, getExpectedRoundsCount } from '../../domain/rules/gameRules';
import { findResumableDuplicate } from '../../domain/rules/matchRules';
import { selectReplayPlayerIds } from '../matchHistorySelectors';
import { useGames } from '../hooks/useGames';
import { usePlayers } from '../hooks/usePlayers';
import { useStartMatch } from '../hooks/useStartMatch';
import { useResumableMatches } from '../hooks/useResumableMatches';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { GameSuitBadge } from '../components/GameSuitBadge';
import { PageIntro } from '../components/PageIntro';
import { PlayerSelector } from '../components/PlayerSelector';
import { formatMatchError } from '../errorMessages';
import { formatPlayerRange, formatRounds } from '../gameLabels';

export interface MatchSetupPageProps {
  gameId: string;
  onBack: () => void;
  onMatchStarted: (matchId: string) => void;
  /** Partie terminée dont on reprend la table : même jeu, mêmes joueurs. */
  replayMatch?: Match;
}

/**
 * Préparation d'une partie : choix des joueurs (dans l'ordre de clic, qui
 * définit les places) et, pour les jeux à manches « choisies », saisie du
 * nombre de manches. Assemblage uniquement : les règles viennent du domaine
 * (`canStartMatch`, `getExpectedRoundsCount`) et la création de `useMatch`.
 */
export function MatchSetupPage({
  gameId,
  onBack,
  onMatchStarted,
  replayMatch,
}: MatchSetupPageProps) {
  const { getGameById } = useGames();
  const { players, addPlayer, error: playerError } = usePlayers();
  const { startNewMatch, error } = useStartMatch();
  const resumableMatches = useResumableMatches();

  const game = getGameById(gameId);

  // Le nombre de manches n'est saisi que pour les jeux « chosen » (décision portée par la partie).
  const roundLimit = game?.rules?.round_limit;
  const chosen = roundLimit?.type === 'chosen' ? roundLimit : null;

  // Rejouer une table : restaurer les joueurs dans l'ordre des places,
  // ainsi que le nombre de manches choisi si le jeu en demande un.
  const replayPlayerIds = replayMatch
    ? selectReplayPlayerIds(
        replayMatch,
        players.map((player) => player.id),
        game?.players_max ?? Number.MAX_SAFE_INTEGER,
      )
    : [];
  const replayPlannedRounds = replayMatch?.planned_rounds ?? null;

  const [selectedIds, setSelectedIds] = useState<string[]>(replayPlayerIds);
  const [roundsText, setRoundsText] = useState(() =>
    replayPlannedRounds === null ? '' : String(replayPlannedRounds),
  );
  const [manualEnd, setManualEnd] = useState(
    () => replayMatch !== undefined && replayMatch.planned_rounds === null,
  );
  const [duplicateMatch, setDuplicateMatch] = useState<Match | null>(null);
  const reasonId = useId();

  if (game === null) {
    return (
      <main className="screen setup-screen">
        <button
          className="icon-button"
          type="button"
          aria-label="Retour"
          onClick={onBack}
        >
          <Icon name="arrow-left" />
        </button>
        <h1>Jeu introuvable</h1>
        <p className="subtitle">
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  const playerCount = selectedIds.length;
  const playersMax = game.players_max;
  const check = canStartMatch(game, playerCount);

  const roundsMin = chosen?.min ?? 1;
  const roundsMax = chosen?.max;

  let plannedRounds: number | null = null;
  let roundsProblem: string | null = null;
  if (chosen !== null && !manualEnd) {
    const trimmedRounds = roundsText.trim();
    if (trimmedRounds === '') {
      roundsProblem = 'Indiquez le nombre de manches.';
    } else if (!/^\d+$/.test(trimmedRounds)) {
      roundsProblem =
        roundsMax !== undefined
          ? `Le nombre de manches doit être un entier entre ${roundsMin} et ${roundsMax}.`
          : `Le nombre de manches doit être un entier d'au moins ${roundsMin}.`;
    } else {
      const value = Number(trimmedRounds);
      if (
        !Number.isInteger(value) ||
        value < roundsMin ||
        (roundsMax !== undefined && value > roundsMax)
      ) {
        roundsProblem =
          roundsMax !== undefined
            ? `Le nombre de manches doit être un entier entre ${roundsMin} et ${roundsMax}.`
            : `Le nombre de manches doit être un entier d'au moins ${roundsMin}.`;
      } else {
        plannedRounds = value;
      }
    }
  }

  const expectedRounds =
    chosen === null && check.valid
      ? getExpectedRoundsCount(game, playerCount)
      : null;

  // La raison est toujours affichée : effectif insuffisant, trop élevé ou manches invalides.
  const countMessage = check.valid
    ? null
    : playerCount === 0
      ? `Sélectionnez au moins ${game.players_min} ${
          game.players_min > 1 ? 'joueurs' : 'joueur'
        } pour lancer la partie.`
      : (check.reason ?? null);
  const message = countMessage ?? roundsProblem;

  const canSubmit = check.valid && roundsProblem === null;
  const selectedNames = selectedIds
    .map(
      (playerId) =>
        players.find((player) => player.id === playerId)?.name ?? playerId,
    )
    .join(', ');
  const duplicateStateLabel =
    duplicateMatch?.status === 'paused' ? 'en pause' : 'en cours';

  function handleToggle(playerId: string) {
    setDuplicateMatch(null);
    setSelectedIds((current) => {
      if (current.includes(playerId)) {
        return current.filter((id) => id !== playerId);
      }
      if (current.length >= playersMax) {
        return current;
      }
      return [...current, playerId];
    });
  }

  function handleAddPlayer(name: string): Player | null {
    const player = addPlayer(name);
    if (player !== null) {
      // Création à la volée : le joueur est sélectionné d'office (sans dépasser le maximum).
      setDuplicateMatch(null);
      setSelectedIds((current) =>
        current.includes(player.id) || current.length >= playersMax
          ? current
          : [...current, player.id],
      );
    }
    return player;
  }

  function startMatch() {
    const match = startNewMatch({
      gameId,
      playerIds: selectedIds,
      plannedRounds,
    });
    if (match) {
      onMatchStarted(match.id);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    const duplicate = findResumableDuplicate(
      resumableMatches.map((entry) => entry.match),
      gameId,
      selectedIds,
    );

    if (duplicate) {
      setDuplicateMatch(duplicate);
      return;
    }

    startMatch();
  }

  function handleResumeDuplicate() {
    if (duplicateMatch) {
      onMatchStarted(duplicateMatch.id);
    }
  }

  function handleStartAnyway() {
    setDuplicateMatch(null);
    startMatch();
  }

  return (
    <main className="screen setup-screen">
      <div className="flow-header">
        <button
          className="icon-button"
          type="button"
          aria-label="Retour à la fiche"
          onClick={onBack}
        >
          <Icon name="arrow-left" />
        </button>
        <div>
          <p className="eyebrow">Mise en place</p>
          <strong>{game.name}</strong>
        </div>
        <span className="flow-step">Table</span>
      </div>

      <PageIntro
        label="Autour de la table"
        title="Préparer la partie"
        subtitle={`${formatPlayerRange(game.players_min, game.players_max)} · choisissez les joueurs dans l’ordre des places.`}
      />

      <div className="setup-form">
        <PlayerSelector
          players={players}
          selectedIds={selectedIds}
          min={game.players_min}
          max={playersMax}
          onTogglePlayer={handleToggle}
          onAddPlayer={handleAddPlayer}
        />

        <form className="setup-form__actions" onSubmit={handleSubmit}>
          {chosen !== null && (
            <section className="setup-options">
              <div className="section-head">
                <h2>Objectif de la partie</h2>
              </div>
              <label className="setting-row">
                <span>
                  <strong>Fin manuelle</strong>
                  <small>Sans nombre de manches prévu</small>
                </span>
                <input
                  type="checkbox"
                  checked={manualEnd}
                  onChange={(event) => setManualEnd(event.target.checked)}
                />
              </label>

              {!manualEnd && (
                <label className="setting-row">
                  <span>
                    <strong>Nombre de manches</strong>
                    <small>
                      {roundsMax !== undefined
                        ? `Entre ${roundsMin} et ${roundsMax}`
                        : `Au moins ${roundsMin}`}
                    </small>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={roundsMin}
                    max={roundsMax}
                    value={roundsText}
                    onChange={(event) => setRoundsText(event.target.value)}
                  />
                </label>
              )}
            </section>
          )}

          {expectedRounds !== null && (
            <p className="form-hint">Manches prévues : {expectedRounds}</p>
          )}

          {message !== null && (
            <p id={reasonId} className="form-message" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {formatMatchError(error, players, game)}
            </p>
          )}
          {playerError && (
            <p className="form-error" role="alert">
              {playerError}
            </p>
          )}

          <Button
            type="submit"
            className="setup-submit"
            disabled={!canSubmit}
            aria-describedby={message !== null ? reasonId : undefined}
          >
            Ouvrir la table
            <GameSuitBadge game={game} className="button-suit" />
          </Button>
        </form>

        {duplicateMatch && (
          <section
            className="setup-duplicate"
            aria-labelledby="setup-duplicate-title"
            role="alert"
          >
            <p className="eyebrow">Table déjà ouverte</p>
            <h2 id="setup-duplicate-title">
              Une partie identique est déjà {duplicateStateLabel}
            </h2>
            <p className="setup-duplicate__message">
              {game.name} est déjà {duplicateStateLabel} avec {selectedNames}
              {duplicateMatch.rounds.length > 0
                ? ` (${formatRounds(duplicateMatch.rounds.length)} jouée${
                    duplicateMatch.rounds.length > 1 ? 's' : ''
                  })`
                : ''}
              . Reprendre cette partie ou en démarrer une nouvelle ?
            </p>
            <div className="setup-duplicate__actions">
              <Button onClick={handleResumeDuplicate}>
                Reprendre la partie
              </Button>
              <Button variant="secondary" onClick={handleStartAnyway}>
                Démarrer quand même
              </Button>
              <Button variant="link" onClick={() => setDuplicateMatch(null)}>
                Annuler
              </Button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
