import type { Entry, ID, NumOrParam, ParamValue, Round } from '../entities';

export function resolveNumOrParam(
  value: NumOrParam,
  params: Record<ID, ParamValue>,
): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Valeur numérique invalide.');
    }
    return value;
  }

  const resolved = params[value.param];
  if (typeof resolved !== 'number' || !Number.isFinite(resolved)) {
    throw new Error(
      `Paramètre numérique introuvable ou invalide : "${value.param}".`,
    );
  }
  return resolved;
}

export function findEntry(
  round: Round,
  fieldId: ID,
  targetId?: ID,
): Entry | undefined {
  return round.entries.find(
    (entry) => entry.fieldId === fieldId && entry.targetId === targetId,
  );
}
