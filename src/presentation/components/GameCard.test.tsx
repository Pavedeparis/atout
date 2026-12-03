import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Game } from '../../domain/entities';
import { GameCard } from './GameCard';

const sampleGame: Game = {
  id: 'papayoo',
  source: 'builtin',
  name: 'Papayoo',
  players_min: 3,
  players_max: 8,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'lowest',
  target_score: null,
  end_condition: 'rounds',
  ranking_mode: 'score',
};

describe('GameCard', () => {
  it('affiche le nom, la plage de joueurs et le mode de comptage', () => {
    render(<GameCard game={sampleGame} onSelect={vi.fn()} />);

    const card = screen.getByRole('button', { name: /Papayoo/ });

    expect(card).toHaveTextContent('Papayoo');
    expect(card).toHaveTextContent('3 à 8 joueurs');
    expect(card).toHaveTextContent('Points');
  });

  it('appelle onSelect avec l’identifiant au clic', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<GameCard game={sampleGame} onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /Papayoo/ }));

    expect(onSelect).toHaveBeenCalledWith('papayoo');
  });

  it('est activable au clavier', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<GameCard game={sampleGame} onSelect={onSelect} />);

    await user.tab();
    expect(screen.getByRole('button', { name: /Papayoo/ })).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledWith('papayoo');
  });
});
