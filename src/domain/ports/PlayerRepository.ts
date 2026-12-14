import type { Player } from '../entities';

export interface PlayerRepository {
  save(player: Player): void;
  update(player: Player): void;
  findById(id: string): Player | null;
  findAll(): Player[];
}
