import type {
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
}

export interface SegmentedTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /**
   * `tablist` expose de vrais onglets avec panneaux associés ; `group` expose
   * des boutons à bascule sans panneau, pour les vues montées conditionnellement.
   */
  variant?: 'tablist' | 'group';
  /** Préfixe des identifiants `*-tab` / `*-panel` (ex. `match`, `history`). */
  idPrefix?: string;
  className?: string;
  onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onClickCapture?: (event: ReactMouseEvent<HTMLDivElement>) => void;
}

/**
 * Barre de vues segmentée partagée par la partie, le carnet, la bibliothèque
 * et les amis. Elle gère la navigation clavier des onglets et laisse chaque
 * page décider du contenu affiché.
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  variant = 'tablist',
  idPrefix,
  className,
  onPointerDown,
  onClickCapture,
}: SegmentedTabsProps<T>) {
  const isTablist = variant === 'tablist';

  function tabId(item: SegmentedTabItem<T>): string {
    return `${idPrefix ? `${idPrefix}-` : ''}${item.id}`;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!isTablist) {
      return;
    }

    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }

    event.preventDefault();
    const index = items.findIndex((item) => item.id === value);
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const next = items[(index + offset + items.length) % items.length];

    if (!next) {
      return;
    }

    onChange(next.id);
    document.getElementById(`${tabId(next)}-tab`)?.focus();
  }

  return (
    <div
      className={['segmented', className].filter(Boolean).join(' ')}
      role={isTablist ? 'tablist' : 'group'}
      aria-label={ariaLabel}
      onKeyDown={isTablist ? handleKeyDown : undefined}
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
    >
      {items.map((item) => {
        const selected = value === item.id;
        const id = tabId(item);

        return (
          <button
            key={item.id}
            id={isTablist ? `${id}-tab` : undefined}
            type="button"
            role={isTablist ? 'tab' : undefined}
            aria-selected={isTablist ? selected : undefined}
            aria-controls={isTablist ? `${id}-panel` : undefined}
            aria-pressed={isTablist ? undefined : selected}
            tabIndex={isTablist ? (selected ? 0 : -1) : undefined}
            className={selected ? 'active' : ''}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
