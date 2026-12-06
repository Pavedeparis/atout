import { Button } from './Button';

export interface BackButtonProps {
  onClick: () => void;
  /** Texte affiché après la flèche. */
  label?: string;
}

/**
 * Bouton de retour commun aux écrans.
 * Il reste un simple bouton : la navigation est décidée par le parent.
 */
export function BackButton({
  onClick,
  label = 'Retour à la bibliothèque',
}: BackButtonProps) {
  return (
    <Button variant="link" onClick={onClick}>
      <span aria-hidden="true">←</span> {label}
    </Button>
  );
}
