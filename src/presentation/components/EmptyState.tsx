export interface EmptyStateProps {
  suit: string;
  title: string;
  text: string;
}

/** État vide illustré, dans l'esprit du carnet de table. */
export function EmptyState({ suit, title, text }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span aria-hidden="true">{suit}</span>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
