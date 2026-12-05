/**
 * Valeurs par défaut injectables dans les hooks.
 * Les tests fournissent des versions déterministes.
 */

export function defaultNow(): string {
  return new Date().toISOString();
}

export function defaultNewId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Transforme une exception inconnue en message affichable. */
export function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Une erreur inattendue est survenue.';
}
