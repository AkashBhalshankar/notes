import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Splash: public/splash-init.js marks the first launch of each day as 'slow' before first paint, so the whole
// animation plays (about 3.3 s). Other launches and Reduce motion fade out quickly.
const splash = document.getElementById('splash');
if (splash) {
  const slow = document.documentElement.dataset.splash === 'slow';
  requestAnimationFrame(() => setTimeout(() => { splash.style.opacity = '0'; setTimeout(() => splash.remove(), 300); }, slow ? 3700 : 350));
}
