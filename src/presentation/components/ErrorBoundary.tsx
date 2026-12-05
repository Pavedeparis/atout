import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Filet de sécurité global : une erreur de rendu (par exemple un catalogue
 * `games.json` invalide ou un stockage local inaccessible) affiche un écran
 * explicite au lieu de laisser l'application blanche.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      'Erreur non récupérée dans l’application :',
      error,
      info.componentStack,
    );
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): ReactNode {
    const { error } = this.state;

    if (!error) {
      return this.props.children;
    }

    return (
      <main className="page error-page">
        <h1>L’application n’a pas pu démarrer</h1>
        <p className="form-error" role="alert">
          {error.message || 'Une erreur inattendue est survenue.'}
        </p>
        <p>
          Le catalogue de jeux ou le stockage local semble invalide. Rechargez
          l’application ; si le problème persiste, vérifiez le fichier
          <code> games.json</code>.
        </p>
        <button
          type="button"
          className="button button--primary"
          onClick={this.handleReload}
        >
          Recharger l’application
        </button>
      </main>
    );
  }
}
