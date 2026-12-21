import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './presentation/styles/index.css';
import App from './presentation/App';
import { ErrorBoundary } from './presentation/components/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
