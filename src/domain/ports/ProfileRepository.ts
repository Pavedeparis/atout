import type { Profile } from '../entities';

/**
 * Contrat d'accès au profil local.
 * Indépendant du mécanisme de persistance (localStorage, API, etc.).
 */
export interface ProfileRepository {
  get(): Profile | null;
  save(profile: Profile): boolean;
}
