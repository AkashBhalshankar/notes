import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Splash: the first launch of each day plays the whole 1.5 s animation. Other launches (and Reduce motion) fade out quickly.
const splash = document.getElementById('splash');
if (splash) {
  const today = new Date().toDateString();
  let full = false;
  try {
    full = localStorage.getItem('a1-splash-day') !== today && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    localStorage.setItem('a1-splash-day', today);
  } catch { /* storage blocked: use the quick splash */ }
  requestAnimationFrame(() => setTimeout(() => { splash.style.opacity = '0'; setTimeout(() => splash.remove(), 300); }, full ? 1600 : 350));
}
