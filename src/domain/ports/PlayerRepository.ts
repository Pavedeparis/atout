import type { Player } from '../entities';

/**
 * Contrat d'accès et de sauvegarde des profils de joueurs locaux.
 * Indépendant du mécanisme de persistance (localStorage, API, etc.).
 */
export interface PlayerRepository {
  findAll(): Player[];
  findById(id: string): Player | null;
  /** Sauvegarde le joueur. Renvoie `false` si l'écriture a échoué. */
  save(player: Player): boolean;
}