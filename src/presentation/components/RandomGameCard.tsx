import { useId } from 'react';
import type { Game } from '../../domain/entities';
import { gameSuit } from '../gameVisuals';
import { Button } from './Button';
import { Icon } from './Icon';

export interface RandomGameCardProps {
  /** Jeu tiré au sort, ou `null` tant qu'aucun tirage n'a été fait. */
  game: Game | null;
  /** Faux lorsqu'aucun jeu ne correspond aux filtres en cours. */
  canDraw: boolean;
  onDraw: () => void;
  onOpen: (gameId: string) => void;
}

/**
 * Carte de tirage aléatoire : elle affiche le jeu choisi au lieu d'ouvrir
 * directement sa fiche. L'utilisateur décide ensuite de la consulter.
 */
export function RandomGameCard({
  game,
  canDraw,
  onDraw,
  onOpen,
}: RandomGameCardProps) {
  const openHintId = useId();

  return (
    <section
      className="random-card"
      data-suit={game ? gameSuit(game) : '♣'}
    >
      <div className="random-card__copy" aria-live="polite">
        <p className="eyebrow">Le hasard de la table</p>
        <h2>{game ? game.name : 'Tirez un jeu au sort'}</h2>
      </div>

      <div className="random-card__actions">
        <Button variant="secondary" onClick={onDraw} disabled={!canDraw}>
          <Icon name="shuffle" size={16} />
          {game ? 'Retirer' : 'Tirer un jeu'}
        </Button>
        <Button
          onClick={() => game && onOpen(game.id)}
          disabled={!game}
          aria-describedby={!game ? openHintId : undefined}
        >
          Ouvrir la fiche
          <Icon name="chevron-right" size={16} />
        </Button>
        <span className="visually-hidden" id={openHintId}>
          Tirez d’abord un jeu au sort.
        </span>
      </div>
    </section>
  );
}
