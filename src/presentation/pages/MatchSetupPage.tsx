import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Match, Player } from '../../domain/entities';
import { canStartMatch, getExpectedRoundsCount } from '../../domain/rules/gameRules';
import { findInProgressDuplicate } from '../../domain/rules/matchRules';
import { useGames } from '../hooks/useGames';
import { usePlayers } from '../hooks/usePlayers';
import { useStartMatch } from '../hooks/useStartMatch';
import { useInProgressMatches } from '../hooks/useInProgressMatches';
import { PlayerSelector } from '../components/PlayerSelector';
import { formatMatchError } from '../errorMessages';
import { formatRounds } from '../gameLabels';

export interface MatchSetupPageProps {
  gameId: string;
  onBack: () => void;
  onMatchStarted: (matchId: string) => void;
}

/**
 * Préparation d'une partie : choix des joueurs (dans l'ordre de clic, qui
 * définit les places) et, pour les jeux à manches « choisies », saisie du
 * nombre de manches. Assemblage uniquement : les règles viennent du domaine
 * (`canStartMatch`, `getExpectedRoundsCount`) et la création de `useMatch`.
 */
export function MatchSetupPage({ gameId, onBack, onMatchStarted }: MatchSetupPageProps) {
  const { getGameById } = useGames();
  const { players, addPlayer, error: playerError } = usePlayers();
  const { startNewMatch, error } = useStartMatch();
  const inProgressMatches = useInProgressMatches();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [roundsText, setRoundsText] = useState('');
  const [manualEnd, setManualEnd] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<Match | null>(null);
  const roundsInputId = useId();
  const reasonId = useId();

  const game = getGameById(gameId);

  if (game === null) {
    return (
      <main className="page setup-page">
        <button type="button" className="link-button" onClick={onBack}>
          <span aria-hidden="true">←</span> Retour
        </button>
        <h1>Jeu introuvable</h1>
        <p>
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  const playerCount = selectedIds.length;
  const playersMax = game.players_max;
  const check = canStartMatch(game, playerCount);

  // Le nombre de manches n'est saisi que pour les jeux « chosen » (décision portée par la partie).
  const roundLimit = game.rules?.round_limit;
  const chosen = roundLimit?.type === 'chosen' ? roundLimit : null;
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

    const duplicate = findInProgressDuplicate(
      inProgressMatches.map((entry) => entry.match),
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
    <main className="page setup-page">
      <button type="button" className="link-button" onClick={onBack}>
        <span aria-hidden="true">←</span> Retour à la fiche
      </button>

      <header className="setup-page__header">
        <h1>Nouvelle partie : {game.name}</h1>
        <p className="setup-page__intro">
          Sélectionnez les joueurs dans l’ordre des places, puis lancez la
          partie.
        </p>
      </header>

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
            <>
              <div className="field field--end-mode">
                <label>
                  <input
                    type="checkbox"
                    checked={manualEnd}
                    onChange={(event) => setManualEnd(event.target.checked)}
                  />
                  Fin manuelle (sans nombre de manches prévu)
                </label>
              </div>

              {!manualEnd && (
                <div className="field field--rounds">
                  <label htmlFor={roundsInputId}>Nombre de manches</label>
                  <input
                    id={roundsInputId}
                    type="number"
                    inputMode="numeric"
                    min={roundsMin}
                    max={roundsMax}
                    value={roundsText}
                    onChange={(event) => setRoundsText(event.target.value)}
                  />
                </div>
              )}
            </>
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

          <button
            type="submit"
            className="button button--primary"
            disabled={!canSubmit}
            aria-describedby={message !== null ? reasonId : undefined}
          >
            Lancer la partie
          </button>
        </form>

        {duplicateMatch && (
          <section
            className="setup-duplicate"
            aria-labelledby="setup-duplicate-title"
            role="alert"
          >
            <h2 id="setup-duplicate-title">
              Une partie identique est déjà en cours
            </h2>
            <p className="setup-duplicate__message">
              {game.name} est déjà en cours avec {selectedNames}
              {duplicateMatch.rounds.length > 0
                ? ` (${formatRounds(duplicateMatch.rounds.length)} jouée${
                    duplicateMatch.rounds.length > 1 ? 's' : ''
                  })`
                : ''}
              . Reprendre cette partie ou en démarrer une nouvelle ?
            </p>
            <div className="setup-duplicate__actions">
              <button
                type="button"
                className="button button--primary"
                onClick={handleResumeDuplicate}
              >
                Reprendre la partie
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={handleStartAnyway}
              >
                Démarrer quand même
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => setDuplicateMatch(null)}
              >
                Annuler
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
