import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Player } from '../../domain/entities';
import { canStartMatch, getExpectedRoundsCount } from '../../domain/rules/gameRules';
import { useGames } from '../hooks/useGames';
import { usePlayers } from '../hooks/usePlayers';
import { useMatch } from '../hooks/useMatch';
import { PlayerSelector } from '../components/PlayerSelector';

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
  const { players, addPlayer } = usePlayers();
  const { startNewMatch, error } = useMatch();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [roundsText, setRoundsText] = useState('');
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
  if (chosen !== null) {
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

  function handleToggle(playerId: string) {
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
      setSelectedIds((current) =>
        current.includes(player.id) || current.length >= playersMax
          ? current
          : [...current, player.id],
      );
    }
    return player;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    const match = startNewMatch({
      gameId,
      playerIds: selectedIds,
      plannedRounds,
    });
    if (match) {
      onMatchStarted(match.id);
    }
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
              {error}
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
      </div>
    </main>
  );
}
