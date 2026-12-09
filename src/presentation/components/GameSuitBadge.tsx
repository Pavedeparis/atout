import type { Game } from '../../domain/entities';
import { gameAccent, gameSuit } from '../gameVisuals';

export interface GameSuitBadgeProps {
  game: Game;
  className?: string;
  accent?: boolean;
  as?: 'span' | 'div';
}

/**
 * Pastille de jeu réutilisable, sans duplication des correspondances visuelles.
 * `gameSuit` et `gameAccent` restent la source unique dans `gameVisuals`.
 */
export function GameSuitBadge({
  game,
  className,
  accent = false,
  as: Tag = 'span',
}: GameSuitBadgeProps) {
  const classes = [
    className,
    accent ? `accent-${gameAccent(game)}` : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} aria-hidden="true">
      {gameSuit(game)}
    </Tag>
  );
}
