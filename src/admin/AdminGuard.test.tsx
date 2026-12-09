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
  });
});
