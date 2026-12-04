import type { Match } from '../entities';

/**
 * Contrat d'accès et de sauvegarde des parties (en cours, terminées, etc.).
 * Indépendant de la technologie de stockage et des hooks React.
 */
export interface MatchRepository {
  save(match: Match): void;
  findById(id: string): Match | null;
  /**
   * Parties en cours, de la plus récente à la plus ancienne.
   * Le départage des dates identiques se fait par identifiant croissant.
   */
  findAllInProgress(): Match[];
  findInProgress(): Match | null;
  findAll(): Match[];
}