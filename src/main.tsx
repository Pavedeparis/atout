import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './presentation/components/ErrorBoundary.tsx'
import { ContainerProvider } from './presentation/ContainerProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ContainerProvider>
        <App />
      </ContainerProvider>
    </ErrorBoundary>
  </StrictMode>,
)
