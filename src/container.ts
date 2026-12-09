import type { GameRepository } from './domain/ports/GameRepository';
import type { MatchRepository } from './domain/ports/MatchRepository';
import type { PlayerRepository } from './domain/ports/PlayerRepository';
import type { ProfileRepository } from './domain/ports/ProfileRepository';
import { JsonGameRepository } from './infrastructure/data/JsonGameRepository';
import { LocalStorageMatchRepository } from './infrastructure/storage/LocalStorageMatchRepository';
import { LocalStoragePlayerRepository } from './infrastructure/storage/LocalStoragePlayerRepository';
import { LocalStorageProfileRepository } from './infrastructure/storage/LocalStorageProfileRepository';
import type { StorageLike } from './infrastructure/storage/StorageLike';
import { resolveStorage } from './infrastructure/storage/storageClient';

export interface Container {
  gameRepository: GameRepository;
  matchRepository: MatchRepository;
  playerRepository: PlayerRepository;
  profileRepository: ProfileRepository;
}

/**
 * Compose les implémentations concrètes autour d'un stockage partagé.
 * L'application l'utilise via `ContainerProvider` ; les tests peuvent passer
 * un faux `StorageLike`.
 */
export function createContainer(
  store: StorageLike = resolveStorage(),
): Container {
  return {
    gameRepository: new JsonGameRepository(),
    matchRepository: new LocalStorageMatchRepository(store),
    playerRepository: new LocalStoragePlayerRepository(store),
    profileRepository: new LocalStorageProfileRepository(store),
  };
}
