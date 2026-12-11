import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Fade the splash out once the first frame is painted.
const splash = document.getElementById('splash');
if (splash) requestAnimationFrame(() => setTimeout(() => { splash.style.opacity = '0'; setTimeout(() => splash.remove(), 300); }, 350));
