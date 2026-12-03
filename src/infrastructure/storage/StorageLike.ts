/**
 * Contrat minimal de stockage clé/valeur.
 * `localStorage` le satisfait ; un faux stockage en mémoire suffit pour les tests.
 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
