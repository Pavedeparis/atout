import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { createContainer } from './container';
import { ContainerProvider } from './presentation/ContainerProvider';
import { createMemoryStorage } from './infrastructure/storage/storageClient';
import { createMatch } from './domain/rules/matchRules';

describe('App — parcours V10', () => {
  it('recherche un jeu, ouvre sa fiche puis revient à la bibliothèque', async () => {
    const user = userEvent.setup();
    const container = createContainer(createMemoryStorage());

    render(
      <ContainerProvider container={container}>
        <App />
      </ContainerProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Bibliothèque de jeux',
    );

    await user.type(screen.getByLabelText('Rechercher un jeu'), 'president');
    await user.click(screen.getByRole('button', { name: /Président/ }));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Président',
    );

    await user.click(
      screen.getByRole('button', { name: /Retour à la bibliothèque/ }),
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Bibliothèque de jeux',
    );
  });

  it('reprend directement une partie en pause ouverte depuis la bannière', async () => {
    const user = userEvent.setup();
    const container = createContainer(createMemoryStorage());
    const game = container.gameRepository.findById('papayoo')!;
    const match = createMatch({
      id: 'paused-match',
      game,
      playerIds: ['p1', 'p2', 'p3'],
      startedAt: '2026-01-01T00:00:00.000Z',
    });

    container.matchRepository.save({ ...match, status: 'paused' });

    render(
      <ContainerProvider container={container}>
        <App />
      </ContainerProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Reprendre' }));

    expect(
      container.matchRepository.findById('paused-match')?.status,
    ).toBe('in_progress');
    expect(
      screen.queryByRole('heading', { name: 'Partie en pause' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Partie en cours')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Papayoo',
    );
  });
});
