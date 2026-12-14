import type { Match } from '../entities';

export interface MatchRepository {
  save(match: Match): void;
  findById(id: string): Match | null;
  findPlaying(): Match[];
  findPaused(): Match[];
  findFinished(): Match[];
  findAll(): Match[];
}
