import { useCallback, useMemo, useRef, useState } from 'react';
import type { Player } from '../../domain/entities';
import type { PlayerRepository } from '../../domain/ports/PlayerRepository';
import { normalizeText } from '../../domain/rules/gameRules';
import { getContainer } from '../../container';
import { defaultNewId } from './hookDefaults';

export interface UsePlayersOptions {
  playerRepository?: PlayerRepository;
  newId?: () => string;
}

export interface UsePlayersResult {
  players: Player[];
  /** Renvoie le joueur créé, le joueur existant en cas de doublon, ou null si le nom est vide. */
  addPlayer: (name: string) => Player | null;
}

/**
 * Charge et crée les joueurs locaux.
 * L'anti-doublon ignore la casse, les accents et les espaces superflus.
 */
export function usePlayers(options: UsePlayersOptions = {}): UsePlayersResult {
  const playerRepository = useMemo(
    () => options.playerRepository ?? getContainer().playerRepository,
    [options.playerRepository],
  );
  const newId = options.newId ?? defaultNewId;

  const [players, setPlayers] = useState<Player[]>(() =>
    playerRepository.findAll(),
  );
  const playersRef = useRef<Player[]>(players);

  const addPlayer = useCallback(
    (name: string): Player | null => {
      const displayName = name.trim().replace(/\s+/g, ' ');
      const normalizedName = normalizeText(displayName);

      if (!normalizedName) {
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

      try {
        playerRepository.save(player);
      } catch {
        return null;
      }

      const nextPlayers = [...playersRef.current, player];
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      return player;
    },
    [newId, playerRepository],
  );

  return { players, addPlayer };
}
