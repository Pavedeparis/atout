import type { Game } from '../../domain/entities';
import { formatPlayerRange, SCORING_KIND_LABELS } from '../gameLabels';

export interface GameCardProps {
  game: Game;
  onSelect: (gameId: string) => void;
}

/**
 * Carte résumé d'un jeu. Le composant est un vrai bouton : il est donc
 * focusable et activable au clavier sans code supplémentaire.
 */
export function GameCard({ game, onSelect }: GameCardProps) {
  return (
    <button
      type="button"
      className="game-card"
      onClick={() => onSelect(game.id)}
    >
      <span className="game-card__name">{game.name}</span>
      <span className="game-card__meta">
        {formatPlayerRange(game.players_min, game.players_max)}
      </span>
      <span className="game-card__kind">
        {SCORING_KIND_LABELS[game.scoring_kind]}
      </span>
    </button>
  );
}
