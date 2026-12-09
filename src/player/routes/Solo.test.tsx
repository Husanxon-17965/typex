import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { loadSoloSettings } from '../../lib/soloStore';
import type { SoloResultData } from '../solo/soloResult';
import { SoloPlay } from './SoloPlay';
import { SoloResult } from './SoloResult';
import { SoloSetup } from './SoloSetup';

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Where />} />
        <Route path="/solo" element={<SoloSetup />} />
        <Route path="/solo/play" element={<SoloPlay />} />
        <Route path="/solo/result" element={<SoloResult />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

describe('Solo setup', () => {
  it('remembers the selection and shows it in the ready line', () => {
    renderAt('/solo');
    fireEvent.click(screen.getByRole('radio', { name: /hard/i }));
    fireEvent.click(screen.getByRole('radio', { name: '30s' }));
    fireEvent.click(screen.getByRole('radio', { name: 'UZ' }));
    expect(loadSoloSettings()).toMatchObject({ difficulty: 'hard', duration: 30, lang: 'uz' });
    expect(screen.getByText(/Hard · 30 seconds · O'zbekcha/)).toBeInTheDocument();
  });

  it('Enter starts typing', () => {
    renderAt('/solo');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getAllByTestId('where').at(-1)).toHaveTextContent('/solo/play');
  });
});

describe('Solo typing', () => {
  function currentText(): string {
    return (document.querySelector('.rt')?.textContent ?? '').replace(/​/g, '');
  }

  it('correct keys advance; a wrong letter turns red and Backspace fixes it', () => {
    renderAt('/solo/play');
    const text = currentText();
    expect(text.length).toBeGreaterThan(500);
    act(() => {
      fireEvent.keyDown(window, { key: text[0] });
    });
    expect(document.querySelector('.rt-typed')?.textContent).toBe(text[0]);
    // get to a letter (a one-letter first word puts a space next), then type it wrong
    let p = 1;
    if (text[1] === ' ') {
      act(() => {
        fireEvent.keyDown(window, { key: ' ' });
      });
      p = 2;
    }
    act(() => {
      fireEvent.keyDown(window, { key: text[p] === '~' ? '^' : '~' });
    });
    expect(document.querySelector('.rt-wrong')?.textContent).toBe(text[p]);
    act(() => {
      fireEvent.keyDown(window, { key: 'Backspace' });
    });
    expect(document.querySelector('.rt-wrong')).toBeNull();
    // the start hint is gone (look at the hint only: race texts can contain the same words)
    expect(document.querySelector('.solo-play__hint')).toBeNull();
  });

  it('Tab restarts with a new text, Esc goes back to setup', () => {
    renderAt('/solo/play');
    const before = currentText();
    act(() => {
      fireEvent.keyDown(window, { key: before[0] });
      fireEvent.keyDown(window, { key: 'Tab' });
    });
    expect(document.querySelector('.rt-typed')).toBeNull();
    expect(currentText()).not.toBe(before);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getAllByTestId('where').at(-1)).toHaveTextContent('/solo');
  });

  it('ignores Ctrl combos', () => {
    renderAt('/solo/play');
    const text = currentText();
    act(() => {
      fireEvent.keyDown(window, { key: text[0], ctrlKey: true });
    });
    expect(document.querySelector('.rt-typed')).toBeNull();
  });
});

describe('Solo result', () => {
  it('redirects to setup without a result', () => {
    renderAt('/solo/result');
    expect(screen.getAllByTestId('where').at(-1)).toHaveTextContent('/solo');
  });

  it('shows the stored result', () => {
    const r: SoloResultData = {
      settings: { difficulty: 'average', duration: 60, lang: 'en' },
      stats: { wpm: 82.3, raw: 86, acc: 97.2, score: 80, correct: 412, wrong: 9, keys: 421, elapsedMs: 60000, consistency: 81, finished: false },
      samples: [
        { t: 1, wpm: 60, raw: 70 },
        { t: 2, wpm: 70, raw: 80 },
      ],
      errors: [12, 31],
      slowest: [{ key: 'p', avg: 310, samples: 4 }],
      heat: { p: 3 },
      rank: 'Machine',
      isPb: true,
      pbDiff: 5,
      testsToday: 4,
    };
    window.sessionStorage.setItem('typex.solo.last', JSON.stringify(r));
    renderAt('/solo/result');
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByText(/NEW PERSONAL BEST \(\+5\)/)).toBeInTheDocument();
    expect(screen.getByText('Machine')).toBeInTheDocument();
    expect(screen.getByText('412 / 9')).toBeInTheDocument();
    expect(screen.getByText('P · 0.31s')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /2 errors/ })).toBeInTheDocument();
    window.sessionStorage.clear();
  });
});
