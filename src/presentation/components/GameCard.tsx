import type { CSSProperties } from 'react';
import type { Game } from '../../domain/entities';
import {
  formatEndCondition,
  formatPlayerRange,
  SCORING_KIND_LABELS,
} from '../gameLabels';
import { gameAccent, gameSuit } from '../gameVisuals';
import { GameSuitBadge } from './GameSuitBadge';
import { Icon } from './Icon';

export interface GameCardProps {
  game: Game;
  onSelect: (gameId: string) => void;
}

/** Carte de jeu en liste, utilisée dans la bibliothèque. */
export function GameCard({ game, onSelect }: GameCardProps) {
  return (
    <button
      type="button"
      className="game-item"
      onClick={() => onSelect(game.id)}
    >
      <GameSuitBadge
        game={game}
        className="game-emblem"
        accent
      />
      <span className="game-item-copy">
        <span className="eyebrow">{SCORING_KIND_LABELS[game.scoring_kind]}</span>
        <strong className="game-item__title">{game.name}</strong>
        <span className="game-meta">
          <span>
            <Icon name="people" size={15} />
            {formatPlayerRange(game.players_min, game.players_max)}
          </span>
          <span>
            <Icon name="book" size={15} />
            {formatEndCondition(game)}
          </span>
        </span>
      </span>
      <Icon name="chevron-right" />
    </button>
  );
}

export interface PlayingCardProps {
  game: Game;
  onSelect: (gameId: string) => void;
  /** Carte mise en avant dans le carrousel. */
  active?: boolean;
  style?: CSSProperties;
  ariaLabel?: string;
}

/** Carte de jeu façon carte à jouer, utilisée sur l'accueil. */
export function PlayingCard({
  game,
  onSelect,
  active = false,
  style,
  ariaLabel,
}: PlayingCardProps) {
  const suit = gameSuit(game);

  return (
    <button
      type="button"
      className={`playing-card accent-${gameAccent(game)}${
        active ? ' active' : ''
      }`}
      style={style}
      onClick={() => onSelect(game.id)}
      aria-label={ariaLabel ?? `Ouvrir la fiche de ${game.name}`}
    >
      <span className="card-corner">
        {suit}
      </span>
      <span className="card-suit" aria-hidden="true">
        {suit}
      </span>
      <span className="card-copy">
        <small>{SCORING_KIND_LABELS[game.scoring_kind]}</small>
        <strong>{game.name}</strong>
        <em>{formatEndCondition(game)}</em>
      </span>
    </button>
  );
}
