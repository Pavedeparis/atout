import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Container } from '../container';
import { createContainer } from '../container';
import { ContainerContext } from './ContainerContext';

export interface ContainerProviderProps {
  children: ReactNode;
  /** Conteneur explicite, utilisé par les tests avec un stockage mémoire. */
  container?: Container;
}

/**
 * Fournit le conteneur à tout l'arbre React.
 * Sans conteneur explicite, l'application compose le sien une seule fois.
 */
export function ContainerProvider({
  children,
  container,
}: ContainerProviderProps) {
  const value = useMemo(
    () => container ?? createContainer(),
    [container],
  );

  return (
    <ContainerContext.Provider value={value}>
      {children}
    </ContainerContext.Provider>
  );
}
