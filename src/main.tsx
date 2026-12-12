import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App, fixInitialAddress } from './App';
import { loadSettings } from './lib/settings';
import './styles/app.css';

// Apply the saved theme before the first paint to avoid a flash.
document.documentElement.className = 't-' + loadSettings().theme;

fixInitialAddress();

// The page arrives pre-rendered for search engines; the app then renders it afresh with the
// visitor's own settings (rotation, codes first) and replaces it on its first render, so it
// stays on screen until then and there is nothing to hydrate against.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Pick up new versions without a manual cache clear: check when the app is
// opened or brought back to the front, and every hour while it stays open.
// With autoUpdate the page reloads itself once the new version is ready.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 60 * 60 * 1000);
  }
});
