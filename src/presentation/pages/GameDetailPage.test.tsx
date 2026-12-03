import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameDetailPage } from './GameDetailPage';

describe('GameDetailPage', () => {
  it('affiche les métadonnées et les règles d’un jeu connu', () => {
    render(<GameDetailPage gameId="papayoo" onBack={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Papayoo',
    );
    expect(screen.getByText('3 à 8 joueurs')).toBeInTheDocument();
    expect(screen.getByText('Points')).toBeInTheDocument();
    expect(
      screen.getByText(/Accumuler le moins de points possible/),
    ).toBeInTheDocument();
    expect(screen.getByText('Matériel')).toBeInTheDocument();
    expect(screen.getByText('Déroulement')).toBeInTheDocument();
  });

  it('met en forme le nombre de manches selon le nombre de joueurs', () => {
    render(<GameDetailPage gameId="papayoo" onBack={vi.fn()} />);

    expect(
      screen.getByText('3 à 4 joueurs : 3 manches'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('5 à 6 joueurs : 2 manches'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('7 à 8 joueurs : 1 manche'),
    ).toBeInTheDocument();
  });

  it('affiche les critères de score dans un tableau', () => {
    render(<GameDetailPage gameId="scopa" onBack={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Scopa',
    );

    const table = screen.getByRole('table');

    expect(
      within(table).getByText('Carte (majorité de cartes ramassées)'),
    ).toBeInTheDocument();
    expect(within(table).getByText('Settebello (7 de Deniers)')).toBeInTheDocument();
    expect(
      within(table).getAllByText(/Majorité/).length,
    ).toBeGreaterThan(0);
    expect(within(table).getByText('Par unité')).toBeInTheDocument();
  });

  it('gère un identifiant inconnu avec un message et un retour', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();

    render(<GameDetailPage gameId="jeu-inconnu" onBack={onBack} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Jeu introuvable',
    );

    await user.click(
      screen.getByRole('button', { name: /Retour à la bibliothèque/ }),
    );

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('revient à la bibliothèque depuis une fiche connue', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();

    render(<GameDetailPage gameId="president" onBack={onBack} />);

    await user.click(
      screen.getByRole('button', { name: /Retour à la bibliothèque/ }),
    );

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
