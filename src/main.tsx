import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'maplibre-gl/dist/maplibre-gl.css';
import App from './App';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/app.css';
import ErrorBoundary from './ui/ErrorBoundary';
import { applyTokens } from './ui/tokens';

applyTokens();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
