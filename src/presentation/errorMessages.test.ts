import { describe, expect, it } from 'vitest';
import type { Game, Player } from '../domain/entities';
import { formatMatchError } from './errorMessages';

const game: Game = {
  id: 'criteria-game',
  source: 'custom',
  name: 'Jeu à critères',
  players_min: 2,
  players_max: 4,
  rules: null,
  scoring_kind: 'criteria',
  winning_direction: 'highest',
  target_score: null,
  end_condition: 'manual',
  ranking_mode: 'score',
  criteria: [
    { id: 'tricks', label: 'Plis', points: 1, attribution: 'most' },
  ],
};

const players: Player[] = [{ id: 'p1', name: 'Alice' }];

describe('formatMatchError', () => {
  it('remplace les identifiants de joueurs et de critères par leurs libellés', () => {
    const message =
      'Critère "tricks" du joueur "p1" : entier positif ou nul attendu.';

    expect(formatMatchError(message, players, game)).toBe(
      'Critère "Plis" du joueur "Alice" : entier positif ou nul attendu.',
    );
  });

  it('laisse inchangé un message sans identifiant connu', () => {
    const message = 'La partie est déjà terminée.';

    expect(formatMatchError(message, players, game)).toBe(message);
  });
});
