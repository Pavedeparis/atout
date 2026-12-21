import { useId } from 'react';
import type {
  Entry,
  Game,
  ID,
  ParamValue,
  Player,
} from '../../domain/entities';
import { FieldsForm } from './FieldsForm';

export interface FinalFieldsInputProps {
  game: Game;
  players: readonly Player[];
  params?: Readonly<Record<ID, ParamValue>>;
  activePlayerIds?: readonly string[];
  /** Entrées déjà enregistrées dans `match.finalEntries`. */
  initialEntries?: readonly Entry[];
  disabled?: boolean;
  autoFocus?: boolean;
  title?: string;
  submitLabel?: string;
  formId?: string;
  hideSubmit?: boolean;
  resetOnSuccess?: boolean;
  className?: string;
  onCancel?: () => void;
  onSubmit: (entries: Entry[]) => boolean;
}

/**
 * Saisie de fin de partie, pilotée par `game.finalFields`.
 * Ne rend rien si le jeu ne demande aucune question finale.
 */
export function FinalFieldsInput({
  game,
  players,
  params,
  activePlayerIds,
  initialEntries,
  disabled = false,
  autoFocus = false,
  title = 'Fin de partie',
  submitLabel = 'Enregistrer la fin de partie',
  formId,
  hideSubmit = false,
  resetOnSuccess = false,
  className,
  onCancel,
  onSubmit,
}: FinalFieldsInputProps) {
  const titleId = useId();

  if (game.finalFields.length === 0) {
    return null;
  }

  return (
    <section
      className={['round-input', 'final-fields-input', className]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={titleId}
    >
      <div className="section-head">
        <h2 id={titleId}>{title}</h2>
      </div>

      <FieldsForm
        fields={game.finalFields}
        players={players}
        game={game}
        params={params}
        activePlayerIds={activePlayerIds}
        initialEntries={initialEntries}
        disabled={disabled}
        autoFocus={autoFocus}
        formId={formId}
        hideSubmit={hideSubmit}
        submitLabel={submitLabel}
        resetOnSuccess={resetOnSuccess}
        onCancel={onCancel}
        onSubmit={onSubmit}
        className="round-input__form"
      />
    </section>
  );
}
