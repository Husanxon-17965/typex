import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './routes/Home';
import { Kit } from './routes/Kit';
import { ComingSoon } from './routes/ComingSoon';

export function PlayerRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/kit" element={<Kit />} />
      <Route path="/solo" element={<ComingSoon title="Solo practice" phase={2} />} />
      <Route path="/solo/play" element={<ComingSoon title="Solo typing" phase={2} />} />
      <Route path="/solo/result" element={<ComingSoon title="Solo result" phase={2} />} />
      <Route path="/friend" element={<ComingSoon title="Friend match" phase={4} />} />
      <Route path="/room/:code" element={<ComingSoon title="Friend room" phase={4} />} />
      <Route path="/station" element={<ComingSoon title="Cup station" phase={5} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <PlayerRoutes />
    </HashRouter>
  );
}
