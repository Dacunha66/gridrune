import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { CrashGuard } from './components/CrashScreen';
import { watchErrors } from './game/errorReport';
// Fonts are shipped with the game (no request to Google; SIL Open Font License), latin letters incl. ä ö ü ß.
import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/grenze-gotisch/latin-800.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-800.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '@fontsource/inter/latin-900.css';
import './styles.css';
// Heller Modus (Test): only active with the class theme-light on <html> (src/game/theme.ts).
import './theme-light.auto.css';
import './theme-light.css';
import { initTheme } from './game/theme';
import { fixStandaloneHeight } from './fullHeight';
import favicon from './assets/favicon.png';
import touchIcon from './assets/apple-touch-icon.png';

// GridRune icons for the browser tab and the iPhone/iPad home screen (bundled into the single HTML file).
for (const [rel, href] of [['icon', favicon], ['apple-touch-icon', touchIcon]]) {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  document.head.appendChild(link);
}

fixStandaloneHeight();
initTheme();
// Fehlersammlung: errors in the game are reported to the admin (no personal data).
watchErrors();

// Start picture: shown for at least 3 seconds from opening the page, then it fades out. The game loads behind it.
const splash = document.querySelector<HTMLElement>('#root .splash');
if (splash) {
  document.body.appendChild(splash);
  const hold = Math.max(0, 3000 - performance.now());
  setTimeout(() => {
    splash.classList.add('splash-gone');
    setTimeout(() => splash.remove(), 500);
  }, hold);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashGuard>
      <App />
    </CrashGuard>
  </StrictMode>,
);

// PWA: on the website, a service worker keeps the game on the device (fast start, opens without internet).
// Not in the single-file version for the hosted preview and not during development.
if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Without the service worker the game simply works as a normal website.
    });
  });
}
