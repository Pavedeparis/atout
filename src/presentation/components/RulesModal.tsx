import type { Game } from '../../domain/entities';
import { BottomSheet } from './BottomSheet';
import { GameRulesContent } from './GameRulesContent';

export interface RulesModalProps {
  game: Game;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Feuille des règles du jeu actif.
 * Elle est rendue dans un portail à côté du formulaire de manche : fermer la
 * feuille ne démonte donc pas la saisie en cours.
 */
export function RulesModal({ game, isOpen, onClose }: RulesModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <BottomSheet
      eyebrow="Aide de table"
      title={`Règles · ${game.name}`}
      onClose={onClose}
    >
      <div className="sheet-rules-content">
        <GameRulesContent game={game} />
      </div>
      <button type="button" className="secondary-button" onClick={onClose}>
        Reprendre la partie
      </button>
    </BottomSheet>
  );
}
