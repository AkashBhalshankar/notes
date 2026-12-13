import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/index.css';
import { startSplashSnapshot } from './features/pwa/splashSnapshot';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Splash: public/splash-init.js marks the first launch of each day as 'slow' before first paint, so the whole
// animation plays (about 3.3 s) and the name and tagline stay readable for over a second. Other launches play it at double speed;
// Reduce motion shows the finished splash. Every version holds long enough to read the name and tagline.
const splash = document.getElementById('splash');
if (splash) {
  const slow = document.documentElement.dataset.splash === 'slow';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hold = slow ? 4600 : calm ? 1000 : 1700;
  // Tap anywhere to skip.
  let done = false;
  const hide = () => { if (done) return; done = true; splash.style.opacity = '0'; setTimeout(() => splash.remove(), 300); };
  splash.addEventListener('pointerdown', hide);
  requestAnimationFrame(() => setTimeout(hide, hold));
}
startSplashSnapshot();
