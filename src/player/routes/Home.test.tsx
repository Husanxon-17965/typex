import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { KEY_SOLO_PB, loadName, saveName } from '../../lib/storage';
import { Home } from './Home';

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
}

describe('Home', () => {
  it('shows the three modes with their links', () => {
    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/how fast are\s*your fingers\?/i);
    expect(screen.getByRole('link', { name: /start solo/i })).toHaveAttribute('href', '/solo');
    expect(screen.getByRole('heading', { name: /friend match/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /cup duel/i })).toBeInTheDocument();
  });

  it('remembers the name', () => {
    saveName('Husan');
    renderHome();
    const input = screen.getByLabelText(/your name/i);
    expect(input).toHaveValue('Husan');
    fireEvent.change(input, { target: { value: 'Aziz' } });
    expect(loadName()).toBe('Aziz');
  });

  it('shows the personal best from this laptop', () => {
    window.localStorage.setItem(KEY_SOLO_PB, JSON.stringify({ 'average-60-en': { wpm: 87 } }));
    renderHome();
    expect(screen.getByText('87 WPM')).toBeInTheDocument();
  });

  it('says when there is no best yet', () => {
    renderHome();
    expect(screen.getByText('no runs yet')).toBeInTheDocument();
  });
});
