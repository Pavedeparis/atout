export interface BottomNavItem<T extends string = string> {
  id: T;
  label: string;
  /** Signe de carte décoratif (♠ ♦ ♣ ♥). */
  symbol: string;
}

/** Quatre destinations de la V16, à passer telles quelles ou à adapter. */
export const DEFAULT_BOTTOM_NAV_ITEMS = [
  { id: 'home', symbol: '♠', label: 'Accueil' },
  { id: 'library', symbol: '♦', label: 'Bibliothèque' },
  { id: 'matches', symbol: '♣', label: 'Parties' },
  { id: 'profile', symbol: '♥', label: 'Profil' },
] as const satisfies readonly BottomNavItem[];

export interface BottomNavProps<T extends string = string> {
  items: readonly BottomNavItem<T>[];
  active: T;
  onNavigate: (tab: T) => void;
  ariaLabel?: string;
}

/**
 * Navigation basse réutilisable : une famille de carte par destination.
 * Le parent fournit les destinations et décide de la navigation.
 */
export function BottomNav<T extends string = string>({
  items,
  active,
  onNavigate,
  ariaLabel = 'Navigation principale',
}: BottomNavProps<T>) {
  return (
    <nav
      className="bottom-nav"
      style={{
        gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, 1fr)`,
      }}
      aria-label={ariaLabel}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`${item.id}${active === item.id ? ' active' : ''}`}
          aria-current={active === item.id ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
        >
          <span aria-hidden="true">{item.symbol}</span>
          <small>{item.label}</small>
        </button>
      ))}
    </nav>
  );
}
