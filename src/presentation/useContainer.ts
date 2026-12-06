import { useContext } from 'react';
import type { Container } from '../container';
import { ContainerContext } from './ContainerContext';

/**
 * Conteneur courant, ou `null` hors provider.
 * Les hooks l'utilisent pour rester testables avec des repositories injectés.
 */
export function useOptionalContainer(): Container | null {
  return useContext(ContainerContext);
}

/** Conteneur obligatoire : à réserver aux composants qui ne peuvent pas fonctionner sans. */
export function useContainer(): Container {
  const container = useOptionalContainer();

  if (container === null) {
    throw new Error(
      'Aucun conteneur disponible : enveloppez l’application dans <ContainerProvider>.',
    );
  }

  return container;
}
