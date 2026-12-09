import type { ReactNode } from 'react';

export interface PlaceholderPanelProps {
  suit?: string;
  title: string;
  text: string;
  children?: ReactNode;
}

/**
 * Emplacement réservé pour une fonction décrite dans l'architecture mais
 * absente du code actuel. Aucun comportement métier n'est simulé ici.
 */
export function PlaceholderPanel({
  suit = '♣',
  title,
  text,
  children,
}: PlaceholderPanelProps) {
  return (
    <div className="empty-state placeholder-panel">
      <span aria-hidden="true">{suit}</span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
