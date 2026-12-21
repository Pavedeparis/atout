import type { ComponentPropsWithRef } from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'link'
  | 'danger'
  | 'icon';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /** Style visuel du bouton : action principale, secondaire ou navigation. */
  variant?: ButtonVariant;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'primary-button',
  secondary: 'secondary-button',
  link: 'text-action',
  danger: 'danger-button',
  icon: 'icon-button',
};

/**
 * Bouton réutilisable : centralise les classes de style et le `type` par défaut.
 * Les attributs HTML standards (dont `ref`) sont transmis tels quels.
 */
export function Button({
  variant = 'primary',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[VARIANT_CLASSES[variant], className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
