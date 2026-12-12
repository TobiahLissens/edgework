import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadSettings } from './lib/settings';
import './styles/app.css';

// Apply the saved theme before the first paint to avoid a flash.
document.documentElement.className = 't-' + loadSettings().theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
