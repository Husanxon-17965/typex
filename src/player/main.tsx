import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Placeholder from setup.ps1. Claude Code replaces this in Phase 1 (see PLAN.md).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main style={{ minHeight: '100vh', margin: 0, display: 'grid', placeItems: 'center', background: '#000', color: '#2BE4F3', fontFamily: 'system-ui' }}>
      <h1>TYPE X player: setup OK. Claude will build the rest.</h1>
    </main>
  </StrictMode>,
);
