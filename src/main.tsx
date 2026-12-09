import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './presentation/styles/index.css'
import App from './presentation/App.tsx'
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
