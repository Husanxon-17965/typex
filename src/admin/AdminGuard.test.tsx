import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AdminSession } from './session';

let session: AdminSession = { status: 'signed-out' };

vi.mock('./session', () => ({
  useAdminSession: () => session,
  AdminSessionProvider: ({ children }: { children: unknown }) => children,
}));
vi.mock('../firebase/hooks', () => ({
  useClockSync: () => ({ offset: 0, estimate: null }),
  useConnectionLost: () => false,
  useServerNow: () => 0,
}));
vi.mock('../realtime/hooks', () => ({
  useLive: () => null,
  useStations: () => ({}),
  useCupConfig: () => null,
  useActiveCup: () => null,
  useCupLog: () => [],
}));
vi.mock('../realtime/presence', () => ({ startAdminPresence: () => () => undefined }));
vi.mock('../firebase/app', () => ({ getFirebase: () => null }));

const { AdminRoutes } = await import('./App');

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminRoutes />
    </MemoryRouter>,
  );
}

describe('admin guard', () => {
  it('sends signed-out visitors to the login card', () => {
    session = { status: 'signed-out' };
    renderAt('/stations');
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
  it('shows the not-configured note when Firebase is off', () => {
    session = { status: 'off' };
    renderAt('/bracket');
    expect(screen.getByRole('note')).toHaveTextContent('Online modes not configured');
  });
  it('lets an admin in', () => {
    session = { status: 'admin', user: { uid: 'boss' } as never };
    renderAt('/stations');
    expect(screen.getByText('Signed in as admin')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Which laptops are playing?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make a code' })).toBeInTheDocument();
  });
  it('the live page without a duel offers a test duel', () => {
    session = { status: 'admin', user: { uid: 'boss' } as never };
    renderAt('/live');
    expect(screen.getByRole('heading', { name: 'No duel running' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load test duel' })).toBeInTheDocument();
  });
  it('the bracket without a cup links to create one', () => {
    session = { status: 'admin', user: { uid: 'boss' } as never };
    renderAt('/bracket');
    expect(screen.getByRole('heading', { name: 'No cup yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create a cup/ })).toHaveAttribute('href', '/cups/new');
  });
});
