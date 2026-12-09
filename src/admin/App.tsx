import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { Bracket } from './routes/Bracket';
import { LiveMatch } from './routes/LiveMatch';
import { Login } from './routes/Login';
import { NewCup } from './routes/NewCup';
import { Settings } from './routes/Settings';
import { Stations } from './routes/Stations';
import { AdminSessionProvider } from './session';

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* AdminLayout sends everyone who is not a signed-in admin to /login. */}
      <Route element={<AdminLayout />}>
        <Route path="/stations" element={<Stations />} />
        <Route path="/cups/new" element={<NewCup />} />
        <Route path="/bracket" element={<Bracket />} />
        <Route path="/live" element={<LiveMatch />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/stations" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AdminSessionProvider>
      <HashRouter>
        <AdminRoutes />
      </HashRouter>
    </AdminSessionProvider>
  );
}
