import { Icon } from './Icon';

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
    <button className="back" type="button" onClick={onClick}>
      <Icon name="arrow-left" size={19} />
      {label}
    </button>
  );
}
