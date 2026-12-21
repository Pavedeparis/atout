import { useId, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Match, Player } from '../../domain/entities';
import { formatMatchError, getErrorMessage } from '../errorMessages';
import { formatPlayerRange } from '../gameLabels';
import { useGames } from '../hooks/useGames';
import { useMatch } from '../hooks/useMatch';
import { usePlayer } from '../hooks/usePlayer';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { GameSuitBadge } from '../components/GameSuitBadge';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlayerSelector } from '../components/PlayerSelector';

export interface MatchSetupPageProps {
  gameId: string;
  onBack: () => void;
  onMatchStarted: (matchId: string) => void;
  /** Partie terminée dont on reprend la table : même jeu, mêmes joueurs. */
  replayMatch?: Match;
}

export function MatchSetupPage({
  gameId,
  onBack,
  onMatchStarted,
  replayMatch,
}: MatchSetupPageProps) {
  const { getGameById } = useGames();
  const { players, addPlayer } = usePlayer();
  const { canStartMatch, startMatch } = useMatch();
  const game = useMemo(() => getGameById(gameId), [getGameById, gameId]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (!game || !replayMatch) {
      return [];
    }

    const knownIds = new Set(players.map((player) => player.id));
    return replayMatch.players
      .map((player) => player.id)
      .filter((playerId) => knownIds.has(playerId))
      .slice(0, game.participants.max);
  });
  const [error, setError] = useState<string | null>(null);
  const reasonId = useId();

  if (!game) {
    return (
      <main className="screen detail-screen detail-screen--error">
        <BackButton onClick={onBack} label="Retour" />
        <h1>Jeu introuvable</h1>
        <p className="subtitle">
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  const currentGame = game;
  const playerCount = selectedIds.length;
  const canSubmit = canStartMatch(currentGame, playerCount);
  const countMessage = canSubmit
    ? null
    : playerCount === 0
      ? `Sélectionnez au moins ${currentGame.participants.min} ${
          currentGame.participants.min > 1 ? 'joueurs' : 'joueur'
        } pour lancer la partie.`
      : `Ce jeu se joue avec ${formatPlayerRange(
          currentGame.participants.min,
          currentGame.participants.max,
        )}.`;

  function handleToggle(playerId: string) {
    setError(null);
    setSelectedIds((current) => {
      if (current.includes(playerId)) {
        return current.filter((id) => id !== playerId);
      }
      if (current.length >= currentGame.participants.max) {
        return current;
      }
      return [...current, playerId];
    });
  }

  function handleAddPlayer(name: string): Player | null {
    try {
      const player = addPlayer(name);
      setError(null);
      setSelectedIds((current) =>
        current.includes(player.id) ||
        current.length >= currentGame.participants.max
          ? current
          : [...current, player.id],
      );
      return player;
    } catch (caught) {
      setError(getErrorMessage(caught));
      return null;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    const selectedPlayers = selectedIds
      .map((playerId) => players.find((player) => player.id === playerId))
      .filter((player): player is Player => player !== undefined);

    try {
      const match = startMatch({ game: currentGame, players: selectedPlayers });
      onMatchStarted(match.id);
    } catch (caught) {
      setError(formatMatchError(getErrorMessage(caught), players, currentGame));
    }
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
          <strong>{game.name}</strong>
        </div>
        <span className="flow-step">Table</span>
      </div>

      <PageIntro
        title="Préparer la partie"
        subtitle={`${formatPlayerRange(
          game.participants.min,
          game.participants.max,
        )} · choisissez les joueurs dans l’ordre des places.`}
      />

      <div className="setup-form">
        <PlayerSelector
          players={players}
          selectedIds={selectedIds}
          min={game.participants.min}
          max={game.participants.max}
          onTogglePlayer={handleToggle}
          onAddPlayer={handleAddPlayer}
        />

        <form className="setup-form__actions" onSubmit={handleSubmit}>
          {countMessage !== null && (
            <p id={reasonId} className="form-message" role="status">
              {countMessage}
            </p>
          )}
          {error !== null && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="setup-submit"
            disabled={!canSubmit}
            aria-describedby={countMessage !== null ? reasonId : undefined}
          >
            Ouvrir la table
            <GameSuitBadge game={game} className="button-suit" />
          </Button>
        </form>
      </div>
    </main>
  );
}
