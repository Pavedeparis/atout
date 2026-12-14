import type { Game } from '../entities';

export interface GameRepository {
  findAll(): Game[];
  findById(id: string): Game | null;
}
