import type { Match } from '../entities';

/**
 * Contrat d'accès et de sauvegarde des parties (en cours, terminées, etc.).
 * Indépendant de la technologie de stockage et des hooks React.
 */
export interface MatchRepository {
  /** Sauvegarde la partie. Renvoie `false` si l'écriture a échoué. */
  save(match: Match): boolean;
  findById(id: string): Match | null;
  /**
   * Parties en cours, de la plus récente à la plus ancienne.
   * Le départage des dates identiques se fait par identifiant croissant.
   */
  findAllInProgress(): Match[];
  findInProgress(): Match | null;
  /**
   * Parties reprenables (en cours ou en pause), de la plus récente à la plus
   * ancienne. Le départage des dates identiques se fait par identifiant croissant.
   */
  findAllResumable(): Match[];
  findAll(): Match[];
}