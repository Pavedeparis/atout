import type { MainTab } from '../navigation';

const ITEMS: { tab: MainTab; symbol: string; label: string }[] = [
  { tab: 'home', symbol: '♠', label: 'Accueil' },
  { tab: 'library', symbol: '♦', label: 'Bibliothèque' },
  { tab: 'matches', symbol: '♣', label: 'Parties' },
  { tab: 'profile', symbol: '♥', label: 'Profil' },
];

export interface BottomNavProps {
  active: MainTab;
  onNavigate: (tab: MainTab) => void;
}

/** Navigation principale : quatre destinations, une famille de carte par onglet. */
export function BottomNav({ active, onNavigate }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {ITEMS.map((item) => (
        <button
          key={item.tab}
          type="button"
          className={`${item.tab} ${active === item.tab ? 'active' : ''}`}
          aria-current={active === item.tab ? 'page' : undefined}
          onClick={() => onNavigate(item.tab)}
        >
          <span aria-hidden="true">{item.symbol}</span>
          <small>{item.label}</small>
        </button>
      ))}
    </nav>
  );
}
