import type { Game } from '../entities';

/**
 * Contrat d'accès au catalogue de jeux, indépendant de la source de données.
 * Peut être étendu ultérieurement (ex. filtrage ou jeux personnalisés) sans
 * casser les méthodes de base findAll et findById.
 */
export interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}