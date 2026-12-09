import { useCallback, useMemo, useState } from 'react';
import type { CardSuit, Profile } from '../../domain/entities';
import { DEFAULT_CARD_SUIT } from '../../domain/entities';
import type { ProfileRepository } from '../../domain/ports/ProfileRepository';
import { useOptionalContainer } from '../useContainer';

/** Pseudo proposé tant que l'utilisateur n'en a pas choisi un. */
export const DEFAULT_PROFILE_PSEUDO = 'Alex';

export interface UseProfileOptions {
  profileRepository?: ProfileRepository;
}

export interface UseProfileResult {
  /** Pseudo affiché sur la carte du carnet. */
  pseudo: string;
  /** Famille de cartes affichée sur la carte du carnet. */
  suit: CardSuit;
  /** Première lettre du pseudo, en majuscule. */
  initial: string;
  /** Enregistre un pseudo et une famille de cartes, si le pseudo est valide. */
  saveProfile: (pseudo: string, suit: CardSuit) => boolean;
}

/**
 * Charge et met à jour le profil local. Aucun compte distant : seul le pseudo
 * et la famille de cartes sont conservés, dans le stockage de l'appareil.
 */
export function useProfile(options: UseProfileOptions = {}): UseProfileResult {
  const container = useOptionalContainer();
  const profileRepository = useMemo(
    () => options.profileRepository ?? container?.profileRepository,
    [options.profileRepository, container],
  );

  if (!profileRepository) {
    throw new Error(
      'useProfile nécessite un ProfileRepository (option ou ContainerProvider).',
    );
  }

  const [profile, setProfile] = useState<Profile>(
    () =>
      profileRepository.get() ?? {
        pseudo: DEFAULT_PROFILE_PSEUDO,
        suit: DEFAULT_CARD_SUIT,
      },
  );

  const saveProfile = useCallback(
    (nextPseudo: string, suit: CardSuit): boolean => {
      const trimmed = nextPseudo.trim().replace(/\s+/g, ' ');

      if (!trimmed) {
        return false;
      }

      const nextProfile: Profile = { pseudo: trimmed, suit };

      if (!profileRepository.save(nextProfile)) {
        return false;
      }

      setProfile(nextProfile);
      return true;
    },
    [profileRepository],
  );

  const initial = profile.pseudo.trim().charAt(0).toUpperCase() || 'A';

  return {
    pseudo: profile.pseudo,
    suit: profile.suit,
    initial,
    saveProfile,
  };
}
