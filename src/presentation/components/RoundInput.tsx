import { useId } from 'react';
import type {
  Entry,
  Game,
  ID,
  ParamValue,
  Player,
  Round,
} from '../../domain/entities';
import { FieldsForm } from './FieldsForm';

export interface RoundInputProps {
  game: Game;
  players: readonly Player[];
  /** Valeurs des paramètres de la partie pour résoudre les bornes. */
  params?: Readonly<Record<ID, ParamValue>>;
  /** Joueurs proposés pour les champs exclusifs (ex. joueurs actifs). */
  activePlayerIds?: readonly string[];
  disabled?: boolean;
  /** Manche existante à corriger : fournit ses entrées initiales. */
  initialRound?: Pick<Round, 'entries'> | null;
  /** Surcharge explicite des entrées initiales. */
  initialEntries?: readonly Entry[];
  title?: string;
  submitLabel?: string;
  formId?: string;
  hideSubmit?: boolean;
  /** Réinitialise le formulaire après un `onSubmit` réussi (défaut : true). */
  resetOnSuccess?: boolean;
  autoFocus?: boolean;
  className?: string;
  onCancel?: () => void;
  /** Reçoit les entrées de la manche ; renvoie `true` si elle est acceptée. */
  onSubmit: (entries: Entry[]) => boolean;
}

/**
 * Saisie d'une manche, pilotée par `game.fields` : chaque champ du domaine
 * (nombre, case, joueur désigné, classement, note ; par joueur ou par manche ;
 * avant ou après la manche) est rendu par le formulaire générique `FieldsForm`.
 */
export function RoundInput({
  game,
  players,
  params,
  activePlayerIds,
  disabled = false,
  initialRound,
  initialEntries,
  title = 'Nouvelle manche',
  submitLabel = 'Valider la manche',
  formId,
  hideSubmit = false,
  resetOnSuccess = true,
  autoFocus = false,
  className,
  onCancel,
  onSubmit,
}: RoundInputProps) {
  const titleId = useId();
  const entries = initialEntries ?? initialRound?.entries;

  return (
    <section
      className={['round-input', className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
    >
      <div className="section-head">
        <h2 id={titleId}>{title}</h2>
      </div>

      <FieldsForm
        fields={game.fields}
        players={players}
        game={game}
        params={params}
        activePlayerIds={activePlayerIds}
        initialEntries={entries}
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
