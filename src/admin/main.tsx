import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import '../ui/ui.css';
import './admin.css';
import { App } from './App';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing in admin.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
