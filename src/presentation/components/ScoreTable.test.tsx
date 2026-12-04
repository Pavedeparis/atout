import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Game, Match, Player } from '../../domain/entities';
import { ScoreTable } from './ScoreTable';

const game: Game = {
  id: 'papayoo',
  source: 'builtin',
  name: 'Papayoo',
  players_min: 2,
  players_max: 8,
  rules: null,
  scoring_kind: 'points',
  winning_direction: 'lowest',
  target_score: null,
  end_condition: 'rounds',
  ranking_mode: 'score',
};

const players: Player[] = [
  { id: 'p1', name: 'Alice' },
  { id: 'p2', name: 'Bob' },
];

const totals = { p1: 15, p2: 21 };

function makeMatch(status: Match['status'] = 'in_progress'): Match {
  return {
    id: 'm1',
    game_id: 'papayoo',
    status,
    started_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:01:00.000Z',
    planned_rounds: null,
    participants: [
      { player_id: 'p1', seat: 1, active: true, elimination_order: null },
      { player_id: 'p2', seat: 2, active: true, elimination_order: null },
    ],
    rounds: [
      { position: 1, input: { p1: 10, p2: 20 } },
      { position: 2, input: { p1: 5, p2: 1 } },
    ],
  };
}

function renderTable(
  options: {
    status?: Match['status'];
    onEditRound?: (position: number, input: unknown) => boolean;
  } = {},
) {
  return render(
    <ScoreTable
      game={game}
      match={makeMatch(options.status)}
      players={players}
      totals={totals}
      onEditRound={options.onEditRound}
    />,
  );
}

function renderCustomTable(
  customGame: Game,
  match: Match,
  onEditRound: (position: number, input: unknown) => boolean,
) {
  return render(
    <ScoreTable
      game={customGame}
      match={match}
      players={players}
      totals={{ p1: 0, p2: 0 }}
      onEditRound={onEditRound}
    />,
  );
}

describe('ScoreTable', () => {
  it('affiche les manches, les totaux et une action de modification', () => {
    renderTable({ onEditRound: vi.fn() });

    expect(screen.getByRole('rowheader', { name: '1' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: '2' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Total' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Modifier la manche 1' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Modifier la manche 2' }),
    ).toBeInTheDocument();
  });

  it('préremplit la manche puis enregistre la correction', async () => {
    const user = userEvent.setup();
    const onEditRound = vi.fn(() => true);

    renderTable({ onEditRound });

    await user.click(
      screen.getByRole('button', { name: 'Modifier la manche 1' }),
    );

    const aliceInput = screen.getByLabelText('Points de Alice');
    expect(aliceInput).toHaveValue(10);

    await user.clear(aliceInput);
    await user.type(aliceInput, '42');
    await user.click(
      screen.getByRole('button', { name: 'Enregistrer la manche' }),
    );

    expect(onEditRound).toHaveBeenCalledWith(1, { p1: 42, p2: 20 });
    expect(screen.queryByLabelText('Points de Alice')).not.toBeInTheDocument();
  });

  it('annule la modification et rend le focus au bouton d’origine', async () => {
    const user = userEvent.setup();
    const onEditRound = vi.fn(() => true);

    renderTable({ onEditRound });

    await user.click(
      screen.getByRole('button', { name: 'Modifier la manche 2' }),
    );
    expect(screen.getByLabelText('Points de Alice')).toHaveValue(5);

    await user.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(onEditRound).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Points de Alice')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Modifier la manche 2' }),
    ).toHaveFocus();
  });

  it('reste en lecture seule quand la partie est terminée', () => {
    renderTable({ status: 'finished', onEditRound: vi.fn() });

    expect(
      screen.queryByRole('button', { name: /Modifier la manche/ }),
    ).not.toBeInTheDocument();
  });

  it('reste en lecture seule sans callback de modification', () => {
    renderTable();

    expect(
      screen.queryByRole('button', { name: /Modifier la manche/ }),
    ).not.toBeInTheDocument();
  });

  it('ouvre l’édition au clavier et place le focus sur le premier champ', async () => {
    const user = userEvent.setup();

    renderTable({ onEditRound: vi.fn(() => true) });

    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Modifier la manche 1' }),
    ).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(screen.getByLabelText('Points de Alice')).toHaveFocus();
  });

  it('préremplit et enregistre une manche par critères', async () => {
    const user = userEvent.setup();
    const onEditRound = vi.fn(() => true);
    const criteriaGame: Game = {
      ...game,
      id: 'scopa',
      name: 'Scopa',
      scoring_kind: 'criteria',
      winning_direction: 'highest',
      criteria: [
        { id: 'tricks', label: 'Plis', points: 1, attribution: 'most' },
        { id: 'bonus', label: 'Bonus', points: 2, attribution: 'each' },
      ],
    };
    const criteriaMatch: Match = {
      ...makeMatch(),
      game_id: 'scopa',
      rounds: [
        {
          position: 1,
          input: {
            p1: { tricks: 3, bonus: true },
            p2: { tricks: 1, bonus: false },
          },
        },
      ],
    };

    renderCustomTable(criteriaGame, criteriaMatch, onEditRound);

    await user.click(
      screen.getByRole('button', { name: 'Modifier la manche 1' }),
    );
    expect(screen.getByLabelText('Plis — Alice')).toHaveValue(3);
    expect(screen.getByLabelText('Bonus — Alice')).toBeChecked();

    const tricksInput = screen.getByLabelText('Plis — Alice');
    await user.clear(tricksInput);
    await user.type(tricksInput, '5');
    await user.click(
      screen.getByRole('button', { name: 'Enregistrer la manche' }),
    );

    expect(onEditRound).toHaveBeenCalledWith(1, {
      p1: { tricks: 5, bonus: true },
      p2: { tricks: 1, bonus: false },
    });
  });

  it('préremplit et enregistre une manche avec vainqueur', async () => {
    const user = userEvent.setup();
    const onEditRound = vi.fn(() => true);
    const winnerGame: Game = {
      ...game,
      id: 'bataille',
      name: 'Bataille',
      scoring_kind: 'winner',
      winning_direction: 'highest',
      target_score: 1,
      end_condition: 'target_score',
    };
    const winnerMatch: Match = {
      ...makeMatch(),
      game_id: 'bataille',
      rounds: [{ position: 1, input: { winner_id: 'p1' } }],
    };

    renderCustomTable(winnerGame, winnerMatch, onEditRound);

    await user.click(
      screen.getByRole('button', { name: 'Modifier la manche 1' }),
    );
    expect(screen.getByRole('radio', { name: 'Alice' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Bob' }));
    await user.click(
      screen.getByRole('button', { name: 'Enregistrer la manche' }),
    );

    expect(onEditRound).toHaveBeenCalledWith(1, { winner_id: 'p2' });
  });
});
