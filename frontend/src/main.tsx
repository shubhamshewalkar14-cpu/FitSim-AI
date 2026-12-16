import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './index.css';

try {
  document.documentElement.dataset.theme = localStorage.getItem('fitsim-theme') === 'light' ? 'light' : 'dark';
} catch { /* Default dark theme remains available without preference storage. */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </StrictMode>
);
