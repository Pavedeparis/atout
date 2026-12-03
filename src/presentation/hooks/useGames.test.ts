import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { JsonGameRepository } from '../../infrastructure/data/JsonGameRepository';
import { useGames } from './useGames';

const gameRepository = new JsonGameRepository();

describe('useGames', () => {
  it('expose le catalogue complet', () => {
    const { result } = renderHook(() => useGames({ gameRepository }));

    expect(result.current.games).toHaveLength(4);
    expect(result.current.filteredGames).toHaveLength(4);
  });

  it('filtre sans tenir compte de la casse ni des accents', () => {
    const { result } = renderHook(() => useGames({ gameRepository }));

    act(() => {
      result.current.setSearchQuery('president');
    });

    expect(result.current.filteredGames.map((game) => game.name)).toEqual([
      'Président',
    ]);

    act(() => {
      result.current.setSearchQuery('PAPAYOO');
    });

    expect(result.current.filteredGames.map((game) => game.name)).toEqual([
      'Papayoo',
    ]);
  });

  it('renvoie une liste vide quand aucun jeu ne correspond', () => {
    const { result } = renderHook(() => useGames({ gameRepository }));

    act(() => {
      result.current.setSearchQuery('jeu-inexistant');
    });

    expect(result.current.filteredGames).toEqual([]);
  });

  it('retrouve un jeu par identifiant', () => {
    const { result } = renderHook(() => useGames({ gameRepository }));

    expect(result.current.getGameById('scopa')?.name).toBe('Scopa');
    expect(result.current.getGameById('inconnu')).toBeNull();
  });
});
