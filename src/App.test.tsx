import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

describe('App — parcours V10', () => {
  it('recherche un jeu, ouvre sa fiche puis revient à la bibliothèque', async () => {
    const user = userEvent.setup();

    render(<App />);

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
});
