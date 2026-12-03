import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LibraryPage } from './LibraryPage';

describe('LibraryPage', () => {
  it('affiche les quatre jeux du catalogue et le compte', () => {
    render(<LibraryPage onOpenGame={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Bibliothèque de jeux',
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByRole('status')).toHaveTextContent('4 jeux');
  });

  it('filtre la liste sans tenir compte de la casse ni des accents', async () => {
    const user = userEvent.setup();

    render(<LibraryPage onOpenGame={vi.fn()} />);

    const search = screen.getByLabelText('Rechercher un jeu');

    await user.type(search, 'president');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: /Président/ }),
    ).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'PAPAYOO');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Papayoo/ })).toBeInTheDocument();
  });

  it('affiche un message quand aucun jeu ne correspond', async () => {
    const user = userEvent.setup();

    render(<LibraryPage onOpenGame={vi.fn()} />);

    await user.type(
      screen.getByLabelText('Rechercher un jeu'),
      'jeu-inexistant',
    );

    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Aucun jeu ne correspond à votre recherche.',
    );
  });

  it('filtre selon le nombre de joueurs', async () => {
    const user = userEvent.setup();

    render(<LibraryPage onOpenGame={vi.fn()} />);

    await user.selectOptions(
      screen.getByLabelText('Nombre de joueurs'),
      '7',
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Papayoo/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Bataille corse/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('2 jeux');
  });

  it('ouvre un jeu au clic sur sa carte', async () => {
    const user = userEvent.setup();
    const onOpenGame = vi.fn();

    render(<LibraryPage onOpenGame={onOpenGame} />);

    await user.click(screen.getByRole('button', { name: /Scopa/ }));

    expect(onOpenGame).toHaveBeenCalledWith('scopa');
  });
});
