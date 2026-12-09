import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import '../ui/ui.css';
import { App } from './App';
import { unlockAudioOnGesture } from '../lib/sound';

unlockAudioOnGesture();

const root = document.getElementById('root');
if (!root) throw new Error('#root missing in index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
