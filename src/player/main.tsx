import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import '../ui/ui.css';
import { App } from './App';
import { watchTheme } from '../realtime/theme';
import { applyTheme, getTheme } from '../ui/theme';
import { unlockAudioOnGesture } from '../lib/sound';

unlockAudioOnGesture();

// Colour theme: the last one seen on this device at once, then whatever the admin has set.
applyTheme(getTheme());
watchTheme(applyTheme);

const root = document.getElementById('root');
if (!root) throw new Error('#root missing in index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
