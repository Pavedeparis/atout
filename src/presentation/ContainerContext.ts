import { createContext } from 'react';
import type { Container } from '../container';

/**
 * Conteneur d'application exposé aux hooks via React.
 * Le contexte évite un singleton global : chaque arbre (application ou test)
 * possède son propre assemblage.
 */
export const ContainerContext = createContext<Container | null>(null);
