import { useCallback, useState } from 'react';
import { getContainer } from '../../container';
import type { Player } from '../../domain/entities';
import type { PlayerRepository } from '../../domain/ports/PlayerRepository';

export interface UsePlayerResult {
  players: Player[];
  addPlayer: (name: string) => Player;
}

/**
 * Liste des joueurs et ajout d'un nouveau joueur.
 */
export function usePlayer(
  playerRepository: PlayerRepository = getContainer().playerRepository,
): UsePlayerResult {
  const [players, setPlayers] = useState<Player[]>(() =>
    playerRepository.findAll(),
  );

  const addPlayer = useCallback(
    (name: string): Player => {
      const trimmedName = name.trim();
      if (trimmedName === '') {
        throw new Error('Le nom du joueur doit être non vide.');
      }

      const player: Player = {
        id: crypto.randomUUID(),
        name: trimmedName,
      };

      playerRepository.save(player);
      setPlayers(playerRepository.findAll());
      return player;
    },
    [playerRepository],
  );

  return { players, addPlayer };
}
