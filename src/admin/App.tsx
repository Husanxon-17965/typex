import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { Placeholder } from './routes/Placeholder';
import { Login } from './routes/Login';
import { AdminSessionProvider } from './session';

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* AdminLayout sends everyone who is not a signed-in admin to /login. */}
      <Route element={<AdminLayout />}>
        <Route
          path="/stations"
          element={<Placeholder eyebrow="Stations" title="Which laptops are playing?" phase={5} />}
        />
        <Route path="/cups/new" element={<Placeholder eyebrow="Cups › New" title="Create a cup" phase={6} />} />
        <Route path="/bracket" element={<Placeholder eyebrow="Bracket" title="No cup yet" phase={6} />} />
        <Route path="/live" element={<Placeholder eyebrow="Live match" title="No duel running" phase={5} />} />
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
