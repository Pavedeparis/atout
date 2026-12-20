import type { GameRepository } from './domain/ports/GameRepository';
import type { MatchRepository } from './domain/ports/MatchRepository';
import type { PlayerRepository } from './domain/ports/PlayerRepository';
import { JsonGameRepository } from './infrastructure/data/JsonGameRepository';
import { LocalStorageMatchRepository } from './infrastructure/storage/LocalStorageMatchRepository';
import { LocalStoragePlayerRepository } from './infrastructure/storage/LocalStoragePlayerRepository';
import type { StorageLike } from './infrastructure/storage/StorageLike';
import { resolveStorage } from './infrastructure/storage/storageClient';

export interface Container {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
}

/**
 * Compose les implémentations concrètes autour d'un stockage partagé.
 * La factory est utilisée par les tests avec un faux StorageLike.
 */
export function createContainer(
  store: StorageLike = resolveStorage(),
): Container {
  return {
    gameRepository: new JsonGameRepository(),
    matchRepository: new LocalStorageMatchRepository(store),
    playerRepository: new LocalStoragePlayerRepository(store),
  };
}

let singleton: Container | null = null;

/**
 * Conteneur paresseux de l'application.
 * Rien n'est évalué à l'import : le stockage n'est résolu qu'au premier appel.
 */
export function getContainer(): Container {
  if (singleton === null) {
    singleton = createContainer();
  }

  return singleton;
}
