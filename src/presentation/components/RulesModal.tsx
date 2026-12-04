import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Game } from '../../domain/entities';
import { GameRulesContent } from './GameRulesContent';

export interface RulesModalProps {
  game: Game;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modale des règles du jeu actif.
 * Elle est rendue dans un portail à côté du formulaire de manche : fermer la
 * modale ne démonte donc pas la saisie en cours.
 */
export function RulesModal({ game, isOpen, onClose }: RulesModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="modal__header">
          <h2 id={titleId}>Règles — {game.name}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="modal__close"
            aria-label="Fermer les règles"
            onClick={onClose}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div className="modal__body">
          <GameRulesContent game={game} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
