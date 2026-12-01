import { describe, expect, it } from 'vitest';
import { JsonGameRepository } from './JsonGameRepository';

describe('JsonGameRepository', () => {
  it('charge les 4 jeux modèles et retourne null pour un id inexistant', () => {
    const repo = new JsonGameRepository();
    const games = repo.findAll();

    console.log('JsonGameRepository games:', games.map((g) => g.id));

    expect(games).toHaveLength(4);
    expect(repo.findById('inexistant')).toBeNull();
  });
});