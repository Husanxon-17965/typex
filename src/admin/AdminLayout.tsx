import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar, type SidebarItem } from '../ui';
import { StationsMini } from './components/StationsMini';

export const ADMIN_NAV: ReadonlyArray<SidebarItem> = [
  { to: '/stations', label: 'Stations' },
  { to: '/cups/new', label: 'Cups' },
  { to: '/bracket', label: 'Bracket' },
  { to: '/live', label: 'Live match' },
];

/** Admin shell: sidebar + page. The small stations box shows on every page except Stations. */
export function AdminLayout() {
  const { pathname } = useLocation();
  const onStations = pathname.startsWith('/stations');
  return (
    <div className="admin">
      <Sidebar
        items={ADMIN_NAV}
        footer={onStations ? <div className="admin__signed">Signed in as admin</div> : <StationsMini />}
      />
      <main className="admin__main">
        <Outlet />
      </main>
    </div>
  );
}
