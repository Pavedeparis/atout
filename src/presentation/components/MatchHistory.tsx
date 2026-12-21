import { useEffect, useRef, useState } from 'react';
import type {
  Entry,
  Field,
  ID,
  Match,
  Player,
  Round,
} from '../../domain/entities';
import { formatEntryValue, formatRounds } from '../gameLabels';
import { Button } from './Button';
import { RoundInput } from './RoundInput';

function formatEntryLabel(
  entry: Entry,
  fieldsById: ReadonlyMap<ID, Field>,
  nameOf: (playerId: ID) => string,
): string {
  const field = fieldsById.get(entry.fieldId);

  if (!field) {
    const value =
      entry.value === null || entry.value === undefined
        ? '—'
        : String(entry.value);
    return `${entry.fieldId} : ${value}`;
  }

  return `${field.label} : ${formatEntryValue(field, entry.value, nameOf)}`;
}

export interface MatchHistoryProps {
  match: Match;
  /** Participants, dans l'ordre des sièges (défaut : `match.players`). */
  players?: readonly Player[];
  /**
   * Corrige une manche existante. L'action n'est proposée que pour une partie
   * en cours ou en pause ; sans callback, l'historique reste en lecture seule.
   */
  onEditRound?: (round: Round) => boolean;
}

/**
 * Historique des manches, toujours déplié. Chaque manche peut être corrigée
 * depuis sa ligne. Le composant affiche les saisies telles qu'enregistrées et
 * ne calcule aucun score : les totaux et le classement viennent du domaine.
 */
export function MatchHistory({
  match,
  players,
  onEditRound,
}: MatchHistoryProps) {
  const [editingRoundNumber, setEditingRoundNumber] = useState<number | null>(
    null,
  );
  const editButtonRefs = useRef(new Map<number, HTMLButtonElement>());
  const focusAfterEdit = useRef<number | null>(null);
  const participants = players ?? match.players;
  const game = match.gameSnapshot;
  const fieldsById = new Map(game.fields.map((field) => [field.id, field]));
  const orderedRounds = [...match.rounds].sort((a, b) => a.n - b.n);
  const canEdit =
    (match.status === 'playing' || match.status === 'paused') &&
    onEditRound !== undefined;
  const editingRound =
    editingRoundNumber === null
      ? null
      : (orderedRounds.find((round) => round.n === editingRoundNumber) ??
        null);

  useEffect(() => {
    if (editingRoundNumber !== null) {
      return;
    }

    const roundNumber = focusAfterEdit.current;
    if (roundNumber === null) {
      return;
    }

    focusAfterEdit.current = null;
    editButtonRefs.current.get(roundNumber)?.focus();
  }, [editingRoundNumber]);

  function closeEditor(returnFocusTo: number | null) {
    focusAfterEdit.current = returnFocusTo;
    setEditingRoundNumber(null);
  }

  function handleEditSubmit(round: Round, entries: Entry[]): boolean {
    if (!onEditRound) {
      return false;
    }

    const saved = onEditRound({ ...round, entries });
    if (saved) {
      closeEditor(round.n);
    }
    return saved;
  }

  if (participants.length === 0) {
    return (
      <section className="match-history" aria-label="Historique des manches">
        <p className="match-history__count">
          Aucun participant dans cette partie.
        </p>
      </section>
    );
  }

  const playerNames = new Map<ID, string>();
  for (const player of match.players) {
    playerNames.set(player.id, player.name);
  }
  for (const player of participants) {
    playerNames.set(player.id, player.name);
  }
  const nameOf = (playerId: ID) => playerNames.get(playerId) ?? playerId;
  const participantIds = new Set(participants.map((player) => player.id));

  return (
    <section className="match-history" aria-label="Historique des manches">
      <p className="match-history__count">
        {orderedRounds.length === 0
          ? 'Aucune manche jouée pour le moment.'
          : `${formatRounds(orderedRounds.length)} enregistrée${
              orderedRounds.length > 1 ? 's' : ''
            }`}
      </p>

      {editingRound && canEdit && (
        <RoundInput
          key={`edit-round-${editingRound.n}`}
          game={game}
          players={participants}
          params={match.params}
          initialRound={editingRound}
          title={`Corriger la manche ${editingRound.n}`}
          submitLabel="Enregistrer la manche"
          autoFocus
          onCancel={() => closeEditor(editingRound.n)}
          onSubmit={(entries) => handleEditSubmit(editingRound, entries)}
        />
      )}

      {orderedRounds.length > 0 && (
        <ul className="match-history__list">
          {orderedRounds.map((round) => {
            const roundMetaEntries: Entry[] = [];
            const entriesByTarget = new Map<ID, Entry[]>();

            for (const entry of round.entries) {
              if (entry.targetId === undefined) {
                roundMetaEntries.push(entry);
                continue;
              }

              const existing = entriesByTarget.get(entry.targetId);
              if (existing) {
                existing.push(entry);
              } else {
                entriesByTarget.set(entry.targetId, [entry]);
              }
            }

            const targetIds = [
              ...participants
                .map((player) => player.id)
                .filter((playerId) => entriesByTarget.has(playerId)),
              ...[...entriesByTarget.keys()].filter(
                (playerId) => !participantIds.has(playerId),
              ),
            ];
            const metaParts: string[] = [];

            if (round.dealerId !== undefined) {
              metaParts.push(`Donneur : ${nameOf(round.dealerId)}`);
            }
            if (round.cards !== undefined) {
              metaParts.push(
                `${round.cards} ${round.cards > 1 ? 'cartes' : 'carte'}`,
              );
            }

            const hasEntries =
              roundMetaEntries.length > 0 || targetIds.length > 0;

            return (
              <li key={round.n} className="match-history__round">
                <div className="match-history__round-head">
                  <strong>Manche {round.n}</strong>
                  {canEdit && (
                    <Button
                      variant="link"
                      className="match-history__edit"
                      aria-label={`Corriger la manche ${round.n}`}
                      ref={(node) => {
                        if (node) {
                          editButtonRefs.current.set(round.n, node);
                        } else {
                          editButtonRefs.current.delete(round.n);
                        }
                      }}
                      onClick={() => setEditingRoundNumber(round.n)}
                    >
                      Corriger
                    </Button>
                  )}
                </div>

                {metaParts.length > 0 && (
                  <p className="match-history__round-meta">
                    {metaParts.join(' · ')}
                  </p>
                )}

                {roundMetaEntries.length > 0 && (
                  <p className="match-history__meta">
                    {roundMetaEntries
                      .map((entry) =>
                        formatEntryLabel(entry, fieldsById, nameOf),
                      )
                      .join(' · ')}
                  </p>
                )}

                {targetIds.length > 0 && (
                  <ul className="match-history__scores">
                    {targetIds.map((targetId) => (
                      <li key={targetId}>
                        <span>{nameOf(targetId)}</span>
                        <b>
                          {(entriesByTarget.get(targetId) ?? [])
                            .map((entry) =>
                              formatEntryLabel(entry, fieldsById, nameOf),
                            )
                            .join(' · ')}
                        </b>
                      </li>
                    ))}
                  </ul>
                )}

                {!hasEntries && (
                  <p className="match-history__meta">
                    Aucune saisie enregistrée pour cette manche.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
