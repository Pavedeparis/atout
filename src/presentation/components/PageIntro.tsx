export interface PageIntroProps {
  title: string;
  subtitle?: string;
}

/** En-tête de page commun : titre et sous-titre. */
export function PageIntro({ title, subtitle }: PageIntroProps) {
  return (
    <header className="page-intro">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
    </header>
  );
}
