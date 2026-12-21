import { useEffect, useId, useRef, useState } from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import type { Player } from '../../domain/entities';
import { formatRankLabel } from '../gameLabels';

export interface HierarchyOrderInputProps {
  players: readonly Player[];
  /** Identifiants des joueurs, du premier au dernier rang. */
  order: readonly string[];
  onChange: (order: string[]) => void;
  /** Libellés des rangs (ex. Président, Vice-président…), optionnels. */
  rankLabels?: readonly string[];
  /** Consigne affichée au-dessus de la liste. */
  hint?: string;
  disabled?: boolean;
}

const DEFAULT_HINT =
  'L’ordre de la liste définit le classement. Glissez un joueur ou utilisez les flèches haut et bas.';

function moveItem(
  order: readonly string[],
  from: number,
  to: number,
): string[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= order.length ||
    to >= order.length
  ) {
    return [...order];
  }

  const next = [...order];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * Classement d'une manche par glisser-déposer. L'ordre de la liste définit les
 * rangs : le premier élément est premier. Les flèches haut et bas permettent de
 * réordonner au clavier.
 */
export function HierarchyOrderInput({
  players,
  order,
  onChange,
  rankLabels,
  hint = DEFAULT_HINT,
  disabled = false,
}: HierarchyOrderInputProps) {
  const hintId = useId();
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const orderRef = useRef<string[]>([...order]);
  const dragRef = useRef<{ pointerId: number; playerId: string } | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );

  useEffect(() => {
    orderRef.current = [...order];
  }, [order]);

  useEffect(() => () => cleanupRef.current?.(), []);

  function commit(next: string[]) {
    orderRef.current = next;
    onChange(next);
  }

  function announce(playerId: string, position: number) {
    setAnnouncement(
      `${playerNames.get(playerId) ?? playerId} : rang ${formatRankLabel(
        position + 1,
        rankLabels,
      )}`,
    );
  }

  function moveBy(playerId: string, offset: number) {
    if (disabled) {
      return;
    }

    const current = orderRef.current;
    const index = current.indexOf(playerId);
    const nextIndex = index + offset;

    if (index < 0 || nextIndex < 0 || nextIndex >= current.length) {
      return;
    }

    commit(moveItem(current, index, nextIndex));
    announce(playerId, nextIndex);
  }

  function handlePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    playerId: string,
  ) {
    if (disabled) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    cleanupRef.current?.();
    dragRef.current = { pointerId: event.pointerId, playerId };
    setDraggingId(playerId);

    function cleanup() {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
      cleanupRef.current = null;
    }

    function handleMove(moveEvent: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || moveEvent.pointerId !== drag.pointerId) {
        return;
      }

      const current = orderRef.current;
      const from = current.indexOf(drag.playerId);

      if (from < 0) {
        return;
      }

      let to = from;
      for (let index = 0; index < current.length; index += 1) {
        const node = itemRefs.current.get(current[index]);
        if (!node) {
          continue;
        }

        const rect = node.getBoundingClientRect();
        if (
          moveEvent.clientY >= rect.top &&
          moveEvent.clientY <= rect.bottom
        ) {
          to = index;
          break;
        }
      }

      if (to !== from) {
        commit(moveItem(current, from, to));
      }
    }

    function finish(upEvent: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || upEvent.pointerId !== drag.pointerId) {
        return;
      }

      dragRef.current = null;
      setDraggingId(null);
      cleanup();

      const index = orderRef.current.indexOf(drag.playerId);
      if (index >= 0) {
        announce(drag.playerId, index);
      }
    }

    function cancel() {
      dragRef.current = null;
      setDraggingId(null);
      cleanup();
    }

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', cancel);
    cleanupRef.current = cleanup;
  }

  function handleKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    playerId: string,
  ) {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveBy(playerId, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveBy(playerId, 1);
    }
  }

  return (
    <div className="hierarchy-order">
      <p className="hierarchy-order__hint" id={hintId}>
        {hint}
      </p>

      <ol className="hierarchy-order__list" aria-describedby={hintId}>
        {order.map((playerId, index) => {
          const name = playerNames.get(playerId) ?? playerId;
          const isDragging = draggingId === playerId;

          return (
            <li
              key={playerId}
              ref={(node) => {
                if (node) {
                  itemRefs.current.set(playerId, node);
                } else {
                  itemRefs.current.delete(playerId);
                }
              }}
              className={`hierarchy-order__item${
                isDragging ? ' is-dragging' : ''
              }`}
            >
              <span className="hierarchy-order__rank">
                {formatRankLabel(index + 1, rankLabels)}
              </span>
              <span className="hierarchy-order__name">{name}</span>
              <button
                type="button"
                className="hierarchy-order__handle"
                aria-label={`Déplacer ${name}, actuellement ${formatRankLabel(
                  index + 1,
                  rankLabels,
                )}`}
                aria-describedby={hintId}
                disabled={disabled}
                onPointerDown={(event) =>
                  handlePointerDown(event, playerId)
                }
                onKeyDown={(event) => handleKeyDown(event, playerId)}
              >
                <span aria-hidden="true">⠿</span>
              </button>
            </li>
          );
        })}
      </ol>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
