import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  CriteriaRoundInput,
  Game,
  Player,
  RoundInput as RoundInputPayload,
  WinnerRoundInput,
} from '../../domain/entities';
import { resolveRankLabel } from '../../domain/rules/scoringRules';
import { ATTRIBUTION_LABELS, formatPoints } from '../gameLabels';

export interface RoundInputProps {
  game: Game;
  /** Participants de la partie, dans l'ordre des sièges. */
  players: readonly Player[];
  /** Identifiants encore actifs, utilisé pour filtrer les vainqueurs possibles. */
  activePlayerIds?: readonly string[];
  disabled?: boolean;
  /**
   * Manche existante à préremplir. Le parent doit changer la `key` du
   * composant pour charger une autre manche.
   */
  initialInput?: RoundInputPayload | null;
  /** Titre de la section ; « Nouvelle manche » par défaut. */
  title?: string;
  /** Libellé du bouton de validation ; « Valider la manche » par défaut. */
  submitLabel?: string;
  /** Place le focus sur le premier champ au montage. */
  autoFocus?: boolean;
  /** Affiche un bouton « Annuler » lorsque fourni. */
  onCancel?: () => void;
  /**
   * Renvoie `true` lorsque la manche a été acceptée : le formulaire est alors
   * réinitialisé. En cas d'échec, la saisie est conservée pour correction.
   */
  onSubmit: (input: RoundInputPayload) => boolean;
}

type FieldValues = Record<string, string>;
type CriteriaValues = Record<string, Record<string, string | boolean>>;

function toNumber(value: string | undefined): number {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function initialFieldValues(
  game: Game,
  players: readonly Player[],
  initialInput: RoundInputPayload | null | undefined,
): FieldValues {
  if (
    !initialInput ||
    (game.scoring_kind !== 'points' && game.scoring_kind !== 'hierarchy')
  ) {
    return {};
  }

  const input = initialInput as Record<string, number>;
  const values: FieldValues = {};

  for (const player of players) {
    const value = input[player.id];
    if (typeof value === 'number' && Number.isFinite(value)) {
      values[player.id] = String(value);
    }
  }

  return values;
}

function initialCriteriaValues(
  game: Game,
  players: readonly Player[],
  initialInput: RoundInputPayload | null | undefined,
): CriteriaValues {
  if (!initialInput || game.scoring_kind !== 'criteria') {
    return {};
  }

  const input = initialInput as CriteriaRoundInput;
  const values: CriteriaValues = {};

  for (const player of players) {
    const playerValues = input[player.id];
    if (!playerValues) {
      continue;
    }

    const next: Record<string, string | boolean> = {};
    for (const criterion of game.criteria ?? []) {
      const value = playerValues[criterion.id];

      if (criterion.attribution === 'each') {
        next[criterion.id] = value === true;
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        next[criterion.id] = String(value);
      } else {
        next[criterion.id] = '0';
      }
    }
    values[player.id] = next;
  }

  return values;
}

function initialWinnerId(
  game: Game,
  initialInput: RoundInputPayload | null | undefined,
): string {
  if (!initialInput || game.scoring_kind !== 'winner') {
    return '';
  }

  const winnerId = (initialInput as WinnerRoundInput).winner_id;
  return typeof winnerId === 'string' ? winnerId : '';
}

/**
 * Formulaire de saisie d'une manche, adapté au mode de comptage du jeu.
 * Le composant construit uniquement le payload ; la validation et le calcul
 * restent dans `domain/rules`.
 */
export function RoundInput({
  game,
  players,
  activePlayerIds,
  disabled = false,
  initialInput,
  title = 'Nouvelle manche',
  submitLabel = 'Valider la manche',
  autoFocus = false,
  onCancel,
  onSubmit,
}: RoundInputProps) {
  const [values, setValues] = useState<FieldValues>(() =>
    initialFieldValues(game, players, initialInput),
  );
  const [criteriaValues, setCriteriaValues] = useState<CriteriaValues>(() =>
    initialCriteriaValues(game, players, initialInput),
  );
  const [winnerId, setWinnerId] = useState(() =>
    initialWinnerId(game, initialInput),
  );
  const titleId = useId();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    const firstField = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    firstField?.focus();
  }, [autoFocus]);

  const winnerPlayers = useMemo(
    () =>
      activePlayerIds
        ? players.filter((player) => activePlayerIds.includes(player.id))
        : players,
    [activePlayerIds, players],
  );

  const ranks = useMemo(
    () => Array.from({ length: players.length }, (_, index) => index + 1),
    [players.length],
  );

  // Si le vainqueur choisi a été éliminé entre-temps, la sélection est ignorée
  // sans effet de bord : le formulaire affiche simplement aucune case cochée.
  const selectedWinnerId = winnerPlayers.some(
    (player) => player.id === winnerId,
  )
    ? winnerId
    : '';

  function reset() {
    setValues({});
    setCriteriaValues({});
    setWinnerId('');
  }

  function setCriterionValue(
    playerId: string,
    criterionId: string,
    value: string | boolean,
  ) {
    setCriteriaValues((current) => ({
      ...current,
      [playerId]: {
        ...(current[playerId] ?? {}),
        [criterionId]: value,
      },
    }));
  }

  function buildInput(): RoundInputPayload {
    switch (game.scoring_kind) {
      case 'points':
      case 'hierarchy': {
        const input: Record<string, number> = {};
        for (const player of players) {
          input[player.id] = toNumber(values[player.id]);
        }
        return input;
      }

      case 'winner': {
        return { winner_id: selectedWinnerId };
      }

      case 'criteria': {
        const input: Record<string, Record<string, number | boolean>> = {};
        for (const player of players) {
          const playerValues: Record<string, number | boolean> = {};
          for (const criterion of game.criteria ?? []) {
            const rawValue = criteriaValues[player.id]?.[criterion.id];
            playerValues[criterion.id] =
              criterion.attribution === 'each'
                ? rawValue === true
                : toNumber(typeof rawValue === 'string' ? rawValue : '0');
          }
          input[player.id] = playerValues;
        }
        return input;
      }

      default: {
        const exhaustiveCheck: never = game.scoring_kind;
        return exhaustiveCheck;
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || players.length === 0) {
      return;
    }

    const success = onSubmit(buildInput());
    if (success) {
      reset();
    }
  }

  if (players.length === 0) {
    return (
      <section className="round-input" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        <p className="rules__empty">Aucun participant disponible.</p>
      </section>
    );
  }

  return (
    <section className="round-input" aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>

      <form
        ref={formRef}
        className="round-input__form"
        onSubmit={handleSubmit}
      >
        {(game.scoring_kind === 'points' ||
          game.scoring_kind === 'hierarchy') && (
          <ul className="round-input__players">
            {players.map((player) => {
              const inputId = `${formId}-${player.id}`;
              const label =
                game.scoring_kind === 'hierarchy'
                  ? `Rang de ${player.name}`
                  : `Points de ${player.name}`;

              return (
                <li key={player.id} className="round-input__player">
                  <label htmlFor={inputId}>{label}</label>

                  {game.scoring_kind === 'hierarchy' ? (
                    <select
                      id={inputId}
                      value={values[player.id] ?? ''}
                      disabled={disabled}
                      required
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [player.id]: event.target.value,
                        }))
                      }
                    >
                      <option value="">—</option>
                      {ranks.map((rank) => (
                        <option key={rank} value={rank}>
                          {resolveRankLabel(rank)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={inputId}
                      type="number"
                      inputMode="numeric"
                      value={values[player.id] ?? ''}
                      disabled={disabled}
                      required
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [player.id]: event.target.value,
                        }))
                      }
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {game.scoring_kind === 'winner' && (
          <fieldset className="round-input__winner" disabled={disabled}>
            <legend>Vainqueur de la manche</legend>

            {winnerPlayers.length === 0 ? (
              <p className="rules__empty">Aucun joueur actif.</p>
            ) : (
              winnerPlayers.map((player) => (
                <label key={player.id}>
                  <input
                    type="radio"
                    name={`${formId}-winner`}
                    value={player.id}
                    checked={selectedWinnerId === player.id}
                    disabled={disabled}
                    required
                    onChange={() => setWinnerId(player.id)}
                  />
                  {player.name}
                </label>
              ))
            )}
          </fieldset>
        )}

        {game.scoring_kind === 'criteria' && (
          <div className="criteria-input-wrapper">
            <table className="criteria-input">
              <thead>
                <tr>
                  <th scope="col">Critère</th>
                  <th scope="col">Points</th>
                  {players.map((player) => (
                    <th key={player.id} scope="col">
                      {player.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(game.criteria ?? []).map((criterion) => (
                  <tr key={criterion.id}>
                    <th scope="row">
                      {criterion.label}
                      <span className="criteria-input__attribution">
                        {ATTRIBUTION_LABELS[criterion.attribution]}
                      </span>
                    </th>
                    <td>{formatPoints(criterion.points)}</td>
                    {players.map((player) => {
                      const rawValue =
                        criteriaValues[player.id]?.[criterion.id];

                      if (criterion.attribution === 'each') {
                        return (
                          <td key={player.id}>
                            <input
                              type="checkbox"
                              aria-label={`${criterion.label} — ${player.name}`}
                              checked={rawValue === true}
                              disabled={disabled}
                              onChange={(event) =>
                                setCriterionValue(
                                  player.id,
                                  criterion.id,
                                  event.target.checked,
                                )
                              }
                            />
                          </td>
                        );
                      }

                      const numericValue =
                        typeof rawValue === 'string' ? rawValue : '0';

                      return (
                        <td key={player.id}>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            aria-label={`${criterion.label} — ${player.name}`}
                            value={numericValue}
                            disabled={disabled}
                            onChange={(event) =>
                              setCriterionValue(
                                player.id,
                                criterion.id,
                                event.target.value,
                              )
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="round-input__actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={disabled}
          >
            {submitLabel}
          </button>
          {onCancel && (
            <button
              type="button"
              className="button button--secondary"
              onClick={onCancel}
            >
              Annuler
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
