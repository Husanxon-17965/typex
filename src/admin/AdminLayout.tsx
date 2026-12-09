import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { signOutUser } from '../firebase/auth';
import { useClockSync, useConnectionLost } from '../firebase/hooks';
import { useLive } from '../realtime/hooks';
import { startAdminPresence } from '../realtime/presence';
import { ConnectionBanner, Sidebar, type SidebarItem } from '../ui';
import { StationsMini } from './components/StationsMini';
import { useLiveReferee } from './live/useLiveReferee';
import { useAdminSession } from './session';
import { ErrorToast } from './components/ErrorToast';

export const ADMIN_NAV: ReadonlyArray<SidebarItem> = [
  { to: '/stations', label: 'Stations' },
  { to: '/cups/new', label: 'Cups' },
  { to: '/bracket', label: 'Bracket' },
  { to: '/live', label: 'Live match' },
  { to: '/settings', label: 'Settings' },
];

function SignedIn() {
  return (
    <div className="admin__signed">
      Signed in as admin
      <button type="button" className="admin__signout" onClick={() => void signOutUser()}>
        Sign out
      </button>
    </div>
  );
}

/** While an admin is signed in: presence (stations see "admin online"), clock sync, connection banner. */
function AdminOnline({ uid }: { uid: string }) {
  const lost = useConnectionLost();
  useClockSync(uid);
  useLiveReferee(useLive());
  useEffect(() => startAdminPresence(), []);
  return <ConnectionBanner visible={lost} />;
}

/** Admin shell: sidebar + page, only for signed-in admins. The stations box shows on every page except Stations. */
export function AdminLayout() {
  const session = useAdminSession();
  const { pathname } = useLocation();
  if (session.status === 'loading') return null;
  if (session.status !== 'admin') return <Navigate to="/login" replace />;
  const onStations = pathname.startsWith('/stations');
  return (
    <div className="admin">
      <AdminOnline uid={session.user.uid} />
      <ErrorToast />
      <Sidebar items={ADMIN_NAV} footer={onStations ? <SignedIn /> : <StationsMini />} />
      <main className="admin__main">
        <Outlet />
      </main>
    </div>
  );
}
