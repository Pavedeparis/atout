import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  Entry,
  Field,
  FieldPhase,
  Game,
  ID,
  NumOrParam,
  ParamValue,
  Player,
} from '../../domain/entities';
import {
  FIELD_PHASE_LABELS,
  formatRankLabel,
  resolveNumericValue,
} from '../gameLabels';
import { Button } from './Button';
import { HierarchyOrderInput } from './HierarchyOrderInput';

export interface FieldsFormProps {
  fields: readonly Field[];
  players: readonly Player[];
  /** Fiche du jeu, pour retrouver les valeurs par défaut des paramètres. */
  game?: Game;
  /** Valeurs des paramètres de la partie pour résoudre les bornes. */
  params?: Readonly<Record<ID, ParamValue>>;
  /** Joueurs proposés pour les champs exclusifs (ex. joueurs encore en jeu). */
  activePlayerIds?: readonly string[];
  initialEntries?: readonly Entry[];
  disabled?: boolean;
  autoFocus?: boolean;
  formId?: string;
  hideSubmit?: boolean;
  submitLabel?: string;
  /** Réinitialise la saisie après un `onSubmit` réussi (défaut : false). */
  resetOnSuccess?: boolean;
  onCancel?: () => void;
  onSubmit: (entries: Entry[]) => boolean;
  className?: string;
}

interface DraftState {
  text: Record<string, string>;
  booleans: Record<string, boolean>;
  exclusive: Record<string, string>;
  order: Record<string, string[]>;
  ranks: Record<string, Record<string, string>>;
}

function textKey(fieldId: ID, targetId?: ID): string {
  return targetId === undefined ? fieldId : `${fieldId}::${targetId}`;
}

function findEntry(
  entries: readonly Entry[],
  fieldId: ID,
  targetId?: ID,
): Entry | undefined {
  return entries.find(
    (entry) => entry.fieldId === fieldId && entry.targetId === targetId,
  );
}

function buildInitialDraft(
  fields: readonly Field[],
  players: readonly Player[],
  activePlayerIds: readonly string[] | undefined,
  initialEntries: readonly Entry[] | undefined,
): DraftState {
  const draft: DraftState = {
    text: {},
    booleans: {},
    exclusive: {},
    order: {},
    ranks: {},
  };
  const entries = initialEntries ?? [];
  const applyDefaults = initialEntries === undefined;
  const allowedExclusiveIds =
    activePlayerIds === undefined ? null : new Set(activePlayerIds);

  for (const field of fields) {
    switch (field.kind) {
      case 'number':
      case 'note': {
        if (field.scope === 'round') {
          const entry = findEntry(entries, field.id);
          if (
            entry !== undefined &&
            (typeof entry.value === 'number' ||
              typeof entry.value === 'string')
          ) {
            draft.text[textKey(field.id)] = String(entry.value);
          } else if (
            applyDefaults &&
            field.kind === 'number' &&
            field.default !== undefined
          ) {
            draft.text[textKey(field.id)] = String(field.default);
          }
        } else {
          for (const player of players) {
            const entry = findEntry(entries, field.id, player.id);
            if (
              entry !== undefined &&
              (typeof entry.value === 'number' ||
                typeof entry.value === 'string')
            ) {
              draft.text[textKey(field.id, player.id)] = String(entry.value);
            } else if (
              applyDefaults &&
              field.kind === 'number' &&
              field.default !== undefined
            ) {
              draft.text[textKey(field.id, player.id)] = String(field.default);
            }
          }
        }
        break;
      }
      case 'boolean': {
        for (const player of players) {
          const entry = findEntry(entries, field.id, player.id);
          draft.booleans[textKey(field.id, player.id)] = entry?.value === true;
        }
        break;
      }
      case 'exclusive': {
        const entry = findEntry(entries, field.id);
        let value = '';
        if (entry !== undefined) {
          value = typeof entry.value === 'string' ? entry.value : '';
        }
        if (
          allowedExclusiveIds !== null &&
          value !== '' &&
          !allowedExclusiveIds.has(value)
        ) {
          value = '';
        }
        draft.exclusive[field.id] = value;
        break;
      }
      case 'rank': {
        if (field.allowTies === true) {
          const ranks: Record<string, string> = {};
          for (const player of players) {
            const entry = findEntry(entries, field.id, player.id);
            if (
              entry !== undefined &&
              typeof entry.value === 'number' &&
              Number.isFinite(entry.value)
            ) {
              ranks[player.id] = String(entry.value);
            }
          }
          if (applyDefaults && field.optional !== true) {
            players.forEach((player, index) => {
              ranks[player.id] = String(index + 1);
            });
          }
          draft.ranks[field.id] = ranks;
        } else {
          const order = players
            .map((player, index) => {
              const entry = findEntry(entries, field.id, player.id);
              return {
                id: player.id,
                index,
                rank:
                  entry !== undefined &&
                  typeof entry.value === 'number' &&
                  Number.isFinite(entry.value)
                    ? entry.value
                    : undefined,
              };
            })
            .sort((first, second) => {
              if (
                first.rank !== undefined &&
                second.rank !== undefined &&
                first.rank !== second.rank
              ) {
                return first.rank - second.rank;
              }
              if (first.rank !== undefined && second.rank === undefined) {
                return -1;
              }
              if (first.rank === undefined && second.rank !== undefined) {
                return 1;
              }
              return first.index - second.index;
            })
            .map((item) => item.id);
          draft.order[field.id] = order;
        }
        break;
      }
      default: {
        const exhaustiveCheck: never = field;
        return exhaustiveCheck;
      }
    }
  }

  return draft;
}

function buildEntries(
  fields: readonly Field[],
  players: readonly Player[],
  draft: DraftState,
): Entry[] {
  const entries: Entry[] = [];

  for (const field of fields) {
    switch (field.kind) {
      case 'number': {
        if (field.scope === 'round') {
          const raw = draft.text[textKey(field.id)] ?? '';
          if (raw.trim() !== '') {
            entries.push({ fieldId: field.id, value: Number(raw) });
          }
        } else {
          for (const player of players) {
            const raw = draft.text[textKey(field.id, player.id)] ?? '';
            if (raw.trim() !== '') {
              entries.push({
                fieldId: field.id,
                targetId: player.id,
                value: Number(raw),
              });
            }
          }
        }
        break;
      }
      case 'note': {
        if (field.scope === 'round') {
          const raw = draft.text[textKey(field.id)] ?? '';
          if (raw.trim() !== '') {
            entries.push({ fieldId: field.id, value: raw });
          }
        } else {
          for (const player of players) {
            const raw = draft.text[textKey(field.id, player.id)] ?? '';
            if (raw.trim() !== '') {
              entries.push({
                fieldId: field.id,
                targetId: player.id,
                value: raw,
              });
            }
          }
        }
        break;
      }
      case 'boolean': {
        for (const player of players) {
          const checked =
            draft.booleans[textKey(field.id, player.id)] === true;
          if (field.optional === true) {
            if (checked) {
              entries.push({
                fieldId: field.id,
                targetId: player.id,
                value: true,
              });
            }
          } else {
            entries.push({
              fieldId: field.id,
              targetId: player.id,
              value: checked,
            });
          }
        }
        break;
      }
      case 'exclusive': {
        const selected = draft.exclusive[field.id] ?? '';
        if (selected !== '') {
          entries.push({ fieldId: field.id, value: selected });
        } else if (field.optional === true) {
          entries.push({ fieldId: field.id, value: null });
        }
        break;
      }
      case 'rank': {
        if (field.allowTies === true) {
          const ranks = draft.ranks[field.id] ?? {};
          for (const player of players) {
            const raw = (ranks[player.id] ?? '').trim();
            if (raw !== '') {
              entries.push({
                fieldId: field.id,
                targetId: player.id,
                value: Number(raw),
              });
            }
          }
        } else {
          const order =
            draft.order[field.id] ?? players.map((player) => player.id);
          order.forEach((playerId, index) => {
            entries.push({
              fieldId: field.id,
              targetId: playerId,
              value: index + 1,
            });
          });
        }
        break;
      }
      default: {
        const exhaustiveCheck: never = field;
        return exhaustiveCheck;
      }
    }
  }

  return entries;
}

function PlayerInput({
  field,
  player,
  value,
  disabled,
  min,
  max,
  onChange,
}: {
  field: Extract<Field, { kind: 'number' | 'note' }>;
  player: Player;
  value: string;
  disabled: boolean;
  min?: number;
  max?: number;
  onChange: (value: string) => void;
}) {
  const isNumber = field.kind === 'number';
  return (
    <label>
      <span>{player.name}</span>
      <input
        type={isNumber ? 'number' : 'text'}
        inputMode={isNumber ? 'decimal' : undefined}
        step={isNumber ? 'any' : undefined}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        required={field.optional !== true}
        placeholder={
          isNumber && field.kind === 'number' && field.default !== undefined
            ? String(field.default)
            : isNumber
              ? '0'
              : undefined
        }
        aria-label={`${field.label} — ${player.name}`}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/**
 * Formulaire générique de saisie pour une liste de champs du domaine
 * (`number`, `boolean`, `exclusive`, `rank`, `note`) :
 * - `scope: player` demande une valeur par joueur ;
 * - `scope: round` demande une seule valeur pour la manche ;
 * - les champs sont regroupés par phase (`before` / `after`).
 *
 * Le composant produit uniquement des `Entry[]` ; il ne valide aucune règle
 * métier (bornes, complétude, classement) : c'est le rôle de `validateRound`.
 */
export function FieldsForm({
  fields,
  players,
  game,
  params,
  activePlayerIds,
  initialEntries,
  disabled = false,
  autoFocus = false,
  formId,
  hideSubmit = false,
  submitLabel = 'Valider',
  resetOnSuccess = false,
  onCancel,
  onSubmit,
  className,
}: FieldsFormProps) {
  const generatedFormId = useId();
  const resolvedFormId = formId ?? generatedFormId;
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<DraftState>(() =>
    buildInitialDraft(fields, players, activePlayerIds, initialEntries),
  );

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    const firstField = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
    );
    firstField?.focus();
  }, [autoFocus]);

  const phases = useMemo(() => {
    const result: { phase: FieldPhase; fields: Field[] }[] = [];

    for (const phase of ['before', 'after'] as const) {
      const phaseFields = fields.filter(
        (field) => (field.phase ?? 'after') === phase,
      );
      if (phaseFields.length > 0) {
        result.push({ phase, fields: phaseFields });
      }
    }

    return result;
  }, [fields]);

  function resolveBound(value: NumOrParam | undefined): number | undefined {
    return value === undefined
      ? undefined
      : resolveNumericValue(value, params, game);
  }

  function setText(fieldId: ID, targetId: ID | undefined, value: string) {
    setDraft((current) => ({
      ...current,
      text: { ...current.text, [textKey(fieldId, targetId)]: value },
    }));
  }

  function setBoolean(fieldId: ID, targetId: ID, value: boolean) {
    setDraft((current) => ({
      ...current,
      booleans: {
        ...current.booleans,
        [textKey(fieldId, targetId)]: value,
      },
    }));
  }

  function setExclusive(fieldId: ID, value: string) {
    setDraft((current) => ({
      ...current,
      exclusive: { ...current.exclusive, [fieldId]: value },
    }));
  }

  function setRank(fieldId: ID, targetId: ID, value: string) {
    setDraft((current) => ({
      ...current,
      ranks: {
        ...current.ranks,
        [fieldId]: { ...(current.ranks[fieldId] ?? {}), [targetId]: value },
      },
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) {
      return;
    }

    const success = onSubmit(buildEntries(fields, players, draft));
    if (success && resetOnSuccess) {
      setDraft(
        buildInitialDraft(fields, players, activePlayerIds, undefined),
      );
    }
  }

  function renderFieldControl(field: Field) {
    switch (field.kind) {
      case 'number':
      case 'note': {
        if (field.scope === 'round') {
          const isNumber = field.kind === 'number';
          const value = draft.text[textKey(field.id)] ?? '';
          return (
            <div
              className={`round-inputs round-inputs--single${
                isNumber ? '' : ' round-inputs--note'
              }`}
            >
              <label>
                <span>{isNumber ? 'Valeur' : 'Texte'}</span>
                <input
                  type={isNumber ? 'number' : 'text'}
                  inputMode={isNumber ? 'decimal' : undefined}
                  step={isNumber ? 'any' : undefined}
                  min={isNumber ? resolveBound(field.min) : undefined}
                  max={isNumber ? resolveBound(field.max) : undefined}
                  value={value}
                  disabled={disabled}
                  required={field.optional !== true}
                  placeholder={
                    isNumber && field.kind === 'number' && field.default !== undefined
                      ? String(field.default)
                      : isNumber
                        ? '0'
                        : undefined
                  }
                  aria-label={field.label}
                  onChange={(event) =>
                    setText(field.id, undefined, event.target.value)
                  }
                />
              </label>
            </div>
          );
        }

        return (
          <div
            className={`round-inputs${
              field.kind === 'note' ? ' round-inputs--note' : ''
            }`}
          >
            {players.map((player) => (
              <PlayerInput
                key={player.id}
                field={field}
                player={player}
                value={draft.text[textKey(field.id, player.id)] ?? ''}
                disabled={disabled}
                min={
                  field.kind === 'number'
                    ? resolveBound(field.min)
                    : undefined
                }
                max={
                  field.kind === 'number'
                    ? resolveBound(field.max)
                    : undefined
                }
                onChange={(value) => setText(field.id, player.id, value)}
              />
            ))}
          </div>
        );
      }

      case 'boolean':
        return (
          <div className="choice-grid">
            {players.map((player) => {
              const key = textKey(field.id, player.id);
              const checked = draft.booleans[key] === true;
              return (
                <label
                  key={player.id}
                  className={`choice${checked ? ' selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    aria-label={`${field.label} — ${player.name}`}
                    onChange={(event) =>
                      setBoolean(field.id, player.id, event.target.checked)
                    }
                  />
                  {player.name}
                </label>
              );
            })}
          </div>
        );

      case 'exclusive': {
        const options = activePlayerIds
          ? players.filter((player) => activePlayerIds.includes(player.id))
          : players;
        const selected = draft.exclusive[field.id] ?? '';
        const groupName = `${resolvedFormId}-${field.id}-exclusive`;

        return (
          <div className="choice-grid" role="radiogroup" aria-label={field.label}>
            {options.map((player) => (
              <label
                key={player.id}
                className={`choice${selected === player.id ? ' selected' : ''}`}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={player.id}
                  checked={selected === player.id}
                  disabled={disabled}
                  onChange={() => setExclusive(field.id, player.id)}
                />
                {player.name}
              </label>
            ))}
            {field.optional === true && (
              <label
                className={`choice${selected === '' ? ' selected' : ''}`}
              >
                <input
                  type="radio"
                  name={groupName}
                  value=""
                  checked={selected === ''}
                  disabled={disabled}
                  onChange={() => setExclusive(field.id, '')}
                />
                Personne
              </label>
            )}
          </div>
        );
      }

      case 'rank': {
        if (field.allowTies !== true) {
          const order =
            draft.order[field.id] ?? players.map((player) => player.id);
          return (
            <HierarchyOrderInput
              players={players}
              order={order}
              rankLabels={field.labels}
              disabled={disabled}
              onChange={(nextOrder) =>
                setDraft((current) => ({
                  ...current,
                  order: { ...current.order, [field.id]: nextOrder },
                }))
              }
            />
          );
        }

        const ranks = draft.ranks[field.id] ?? {};
        return (
          <div className="round-inputs round-inputs--ranks">
            {players.map((player) => (
              <label key={player.id}>
                <span>{player.name}</span>
                <select
                  value={ranks[player.id] ?? ''}
                  disabled={disabled}
                  aria-label={`${field.label} — ${player.name}`}
                  onChange={(event) =>
                    setRank(field.id, player.id, event.target.value)
                  }
                >
                  {field.optional === true && <option value="">—</option>}
                  {players.map((_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {formatRankLabel(index + 1, field.labels)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        );
      }

      default: {
        const exhaustiveCheck: never = field;
        return exhaustiveCheck;
      }
    }
  }

  function renderFieldHint(field: Field) {
    if (field.kind === 'number') {
      const min = resolveBound(field.min);
      const max = resolveBound(field.max);
      const parts: string[] = [];

      if (min !== undefined && max !== undefined) {
        parts.push(`Entre ${min} et ${max}`);
      } else if (min !== undefined) {
        parts.push(`Minimum ${min}`);
      } else if (max !== undefined) {
        parts.push(`Maximum ${max}`);
      }

      return parts.length > 0 ? (
        <p className="field-block__hint">{parts.join(' · ')}</p>
      ) : null;
    }

    if (field.kind === 'rank' && field.allowTies === true) {
      return (
        <p className="field-block__hint">
          Les ex æquo sont autorisés (classement de compétition).
        </p>
      );
    }

    return null;
  }

  if (players.length === 0) {
    return <p className="rules__empty">Aucun participant disponible.</p>;
  }

  return (
    <form
      ref={formRef}
      id={resolvedFormId}
      className={['round-input__form', className].filter(Boolean).join(' ')}
      onSubmit={handleSubmit}
      noValidate
    >
      {fields.length === 0 ? (
        <p className="rules__empty">Aucune saisie demandée.</p>
      ) : (
        <div className="fields-form__phases">
          {phases.map(({ phase, fields: phaseFields }) => (
            <div key={phase} className="fields-form__phase">
              {phases.length > 1 && (
                <p className="eyebrow fields-form__phase-title">
                  {FIELD_PHASE_LABELS[phase]}
                </p>
              )}
              {phaseFields.map((field) => (
                <fieldset key={field.id} className="field-block">
                  <legend className="field-block__legend">
                    <span>{field.label}</span>
                    {field.optional === true && <small>Facultatif</small>}
                  </legend>
                  {renderFieldControl(field)}
                  {renderFieldHint(field)}
                </fieldset>
              ))}
            </div>
          ))}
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
  );
}
