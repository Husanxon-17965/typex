import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { Placeholder } from './routes/Placeholder';
import { LiveMatch } from './routes/LiveMatch';
import { Login } from './routes/Login';
import { Stations } from './routes/Stations';
import { AdminSessionProvider } from './session';

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* AdminLayout sends everyone who is not a signed-in admin to /login. */}
      <Route element={<AdminLayout />}>
        <Route path="/stations" element={<Stations />} />
        <Route path="/cups/new" element={<Placeholder eyebrow="Cups › New" title="Create a cup" phase={6} />} />
        <Route path="/bracket" element={<Placeholder eyebrow="Bracket" title="No cup yet" phase={6} />} />
        <Route path="/live" element={<LiveMatch />} />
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
