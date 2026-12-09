import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { SignInState } from '../../firebase/hooks';

let state: SignInState = { status: 'off' };

vi.mock('../../firebase/hooks', () => ({
  useAnonymousUser: () => state,
  useClockSync: () => ({ offset: 0, estimate: null }),
  useConnectionLost: () => true,
}));
vi.mock('../../realtime/hooks', () => ({ usePlayerPresence: () => undefined }));

const { OnlineGate, useOnlineUser } = await import('./OnlineGate');

function Child() {
  return <p>uid {useOnlineUser().uid}</p>;
}

function renderGate() {
  return render(
    <MemoryRouter initialEntries={['/friend']}>
      <Routes>
        <Route element={<OnlineGate />}>
          <Route path="/friend" element={<Child />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('OnlineGate', () => {
  it('explains when online modes are not configured', () => {
    state = { status: 'off' };
    renderGate();
    expect(screen.getByText(/Online modes not configured/)).toBeInTheDocument();
  });
  it('passes the user down and shows the banner when the link is down', async () => {
    state = { status: 'ready', user: { uid: 'u1' } as never };
    renderGate();
    expect(await screen.findByText('uid u1')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Connection lost — reconnecting…');
  });
});
