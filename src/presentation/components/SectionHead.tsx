import { Icon } from './Icon';

export interface SectionHeadProps {
  title: string;
  action?: string;
  onAction?: () => void;
}

/** Titre de section avec action textuelle optionnelle. */
export function SectionHead({ title, action, onAction }: SectionHeadProps) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action && (
        <button className="text-action" type="button" onClick={onAction}>
          {action}
          <Icon name="chevron-right" size={16} />
        </button>
      )}
    </div>
  );
}
