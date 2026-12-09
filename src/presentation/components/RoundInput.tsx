import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  CriteriaRoundInput,
  Game,
  Player,
  RoundInput as RoundInputPayload,
  WinnerRoundInput,
} from '../../domain/entities';
import { Button } from './Button';
import { HierarchyOrderInput } from './HierarchyOrderInput';

export interface RoundInputProps {
  game: Game;
  players: readonly Player[];
  activePlayerIds?: readonly string[];
  disabled?: boolean;
  initialInput?: RoundInputPayload | null;
  title?: string;
  submitLabel?: string;
  formId?: string;
  hideSubmit?: boolean;
  autoFocus?: boolean;
  onCancel?: () => void;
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
  if (!initialInput || game.scoring_kind !== 'points') {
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

function initialHierarchyOrder(
  game: Game,
  players: readonly Player[],
  initialInput: RoundInputPayload | null | undefined,
): string[] {
  const seatOrder = players.map((player) => player.id);

  if (!initialInput || game.scoring_kind !== 'hierarchy') {
    return seatOrder;
  }

  const input = initialInput as Record<string, number>;
  const ranked = players
    .filter((player) => typeof input[player.id] === 'number')
    .sort((a, b) => (input[a.id] ?? 0) - (input[b.id] ?? 0));
  const rankedIds = ranked.map((player) => player.id);

  return [...rankedIds, ...seatOrder.filter((id) => !rankedIds.includes(id))];
}

export function RoundInput({
  game,
  players,
  activePlayerIds,
  disabled = false,
  initialInput,
  title = 'Nouvelle manche',
  submitLabel = 'Valider la manche',
  formId,
  hideSubmit = false,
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
  const [hierarchyOrder, setHierarchyOrder] = useState<string[]>(() =>
    initialHierarchyOrder(game, players, initialInput),
  );
  const titleId = useId();
  const generatedFormId = useId();
  const resolvedFormId = formId ?? generatedFormId;
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    const firstField = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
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

  const selectedWinnerId = winnerPlayers.some(
    (player) => player.id === winnerId,
  )
    ? winnerId
    : '';

  const criteria = game.criteria ?? [];

  function reset() {
    setValues({});
    setCriteriaValues({});
    setWinnerId('');
    setHierarchyOrder(players.map((player) => player.id));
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
      case 'points': {
        const input: Record<string, number> = {};
        for (const player of players) {
          input[player.id] = toNumber(values[player.id]);
        }
        return input;
      }

      case 'hierarchy': {
        const input: Record<string, number> = {};
        hierarchyOrder.forEach((playerId, index) => {
          input[playerId] = index + 1;
        });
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
        <div className="section-head">
          <h2 id={titleId}>{title}</h2>
        </div>
        <p className="rules__empty">Aucun participant disponible.</p>
      </section>
    );
  }

  return (
    <section
      className={`round-input round-input--${game.scoring_kind}`}
      aria-labelledby={titleId}
    >
      <div className="section-head">
        <h2 id={titleId}>{title}</h2>
      </div>

      <form
        ref={formRef}
        id={resolvedFormId}
        className="round-input__form"
        onSubmit={handleSubmit}
      >
        {game.scoring_kind === 'points' && (
          <div className="round-inputs">
            {players.map((player) => {
              const inputId = `${resolvedFormId}-${player.id}`;

              return (
                <label key={player.id} className="round-input__player">
                  <span>{player.name}</span>
                  <input
                    id={inputId}
                    type="number"
                    inputMode="numeric"
                    value={values[player.id] ?? ''}
                    disabled={disabled}
                    required
                    placeholder="0"
                    aria-label={`Points de ${player.name}`}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [player.id]: event.target.value,
                      }))
                    }
                  />
                </label>
              );
            })}
          </div>
        )}

        {game.scoring_kind === 'hierarchy' && (
          <HierarchyOrderInput
            players={players}
            order={hierarchyOrder}
            onChange={setHierarchyOrder}
            disabled={disabled}
          />
        )}

        {game.scoring_kind === 'winner' && (
          <fieldset className="round-input__winner" disabled={disabled}>
            <legend>Vainqueur de la manche</legend>

            {winnerPlayers.length === 0 ? (
              <p className="rules__empty">Aucun joueur actif.</p>
            ) : (
              <div className="choice-grid">
                {winnerPlayers.map((player) => (
                  <label
                    key={player.id}
                    className={`choice${selectedWinnerId === player.id ? ' selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name={`${resolvedFormId}-winner`}
                      value={player.id}
                      checked={selectedWinnerId === player.id}
                      disabled={disabled}
                      required
                      onChange={() => setWinnerId(player.id)}
                    />
                    {player.name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {game.scoring_kind === 'criteria' && (
          <div className="criteria-input-wrapper">
            <table className="criteria-input">
              <caption className="visually-hidden">
                Saisie des critères de la manche
              </caption>
              <thead>
                <tr>
                  <th scope="col">Joueur</th>
                  {criteria.map((criterion) => (
                    <th scope="col" key={criterion.id}>
                      {criterion.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {players.map((player) => (
                  <tr key={player.id}>
                    <th scope="row">{player.name}</th>

                    {criteria.map((criterion) => {
                      const rawValue =
                        criteriaValues[player.id]?.[criterion.id];

                      if (criterion.attribution === 'each') {
                        return (
                          <td key={criterion.id}>
                            <label className="criteria-input__check">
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
                            </label>
                          </td>
                        );
                      }

                      return (
                        <td key={criterion.id}>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            aria-label={`${criterion.label} — ${player.name}`}
                            value={
                              typeof rawValue === 'string' ? rawValue : '0'
                            }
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

        {(!hideSubmit || onCancel) && (
          <div className="round-input__actions">
            {!hideSubmit && (
              <Button type="submit" disabled={disabled}>
                {submitLabel}
              </Button>
            )}
            {onCancel && (
              <Button variant="secondary" onClick={onCancel}>
                Annuler
              </Button>
            )}
          </div>
        )}
      </form>
    </section>
  );
}
