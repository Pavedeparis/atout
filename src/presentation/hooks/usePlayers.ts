import { useCallback, useMemo, useRef, useState } from 'react';
import type { Player } from '../../domain/entities';
import type { PlayerRepository } from '../../domain/ports/PlayerRepository';
import { normalizeText } from '../../domain/rules/gameRules';
import { useOptionalContainer } from '../useContainer';
import { defaultNewId, getErrorMessage } from './hookDefaults';

export interface UsePlayersOptions {
  playerRepository?: PlayerRepository;
  newId?: () => string;
}

export interface UsePlayersResult {
  players: Player[];
  /** Dernière erreur de validation ou de sauvegarde, le cas échéant. */
  error: string | null;
  /** Renvoie le joueur créé, le joueur existant en cas de doublon, ou null si le nom est vide. */
  addPlayer: (name: string) => Player | null;
}

/**
 * Charge et crée les joueurs locaux.
 * L'anti-doublon ignore la casse, les accents et les espaces superflus.
 */
export function usePlayers(options: UsePlayersOptions = {}): UsePlayersResult {
  const container = useOptionalContainer();
  const playerRepository = useMemo(
    () => options.playerRepository ?? container?.playerRepository,
    [options.playerRepository, container],
  );

  if (!playerRepository) {
    throw new Error(
      'usePlayers nécessite un PlayerRepository (option ou ContainerProvider).',
    );
  }

  const newId = options.newId ?? defaultNewId;

  const [players, setPlayers] = useState<Player[]>(() =>
    playerRepository.findAll(),
  );
  const [error, setError] = useState<string | null>(null);
  const playersRef = useRef<Player[]>(players);

  const addPlayer = useCallback(
    (name: string): Player | null => {
      const displayName = name.trim().replace(/\s+/g, ' ');
      const normalizedName = normalizeText(displayName);

      if (!normalizedName) {
        setError('Le nom du joueur ne peut pas être vide.');
        return null;
      }

      const existing =
        playersRef.current.find(
          (player) => normalizeText(player.name) === normalizedName,
        ) ??
        playerRepository
          .findAll()
          .find((player) => normalizeText(player.name) === normalizedName);

      if (existing) {
        return existing;
      }

      const player: Player = { id: newId(), name: displayName };
      let saved = false;

      try {
        saved = playerRepository.save(player);
      } catch (cause) {
        setError(getErrorMessage(cause));
        return null;
      }

      if (!saved) {
        setError(
          'Le joueur n’a pas pu être sauvegardé. Vérifiez l’espace de stockage du navigateur.',
        );
        return null;
      }

      const nextPlayers = [...playersRef.current, player];
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);
      setError(null);

      return player;
    },
    [newId, playerRepository],
  );

  return { players, addPlayer, error };
}
