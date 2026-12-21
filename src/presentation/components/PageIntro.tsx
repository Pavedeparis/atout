export interface PageIntroProps {
  label: string;
  title: string;
  subtitle?: string;
}

/** En-tête de page commun : surtitre, titre et sous-titre. */
export function PageIntro({ label, title, subtitle }: PageIntroProps) {
  return (
    <header className="page-intro">
      <div>
        <p className="eyebrow">{label}</p>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
    </header>
  );
}
