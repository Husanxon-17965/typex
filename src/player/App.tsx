import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Home } from './routes/Home';
import { Kit } from './routes/Kit';
import { ComingSoon } from './routes/ComingSoon';
import { SoloPlay } from './routes/SoloPlay';
import { SoloResult } from './routes/SoloResult';
import { SoloSetup } from './routes/SoloSetup';

export function PlayerRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/kit" element={<Kit />} />
      <Route path="/solo" element={<SoloSetup />} />
      <Route path="/solo/play" element={<SoloPlay />} />
      <Route path="/solo/result" element={<SoloResult />} />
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
