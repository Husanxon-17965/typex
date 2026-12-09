import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { Placeholder } from './routes/Placeholder';

export function AdminRoutes() {
  return (
    <Routes>
      {/* Login (Phase 3) will guard everything inside AdminLayout. */}
      <Route path="/login" element={<Navigate to="/stations" replace />} />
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
    <HashRouter>
      <AdminRoutes />
    </HashRouter>
  );
}
