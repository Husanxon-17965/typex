import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SoundControls } from './components/MuteButton';
import { Home } from './routes/Home';
import { Kit } from './routes/Kit';
import { SoloPlay } from './routes/SoloPlay';
import { SoloResult } from './routes/SoloResult';
import { SoloSetup } from './routes/SoloSetup';

// Online screens load Firebase in their own chunk, so solo never downloads or starts it.
const OnlineGate = lazy(() => import('./components/OnlineGate').then((m) => ({ default: m.OnlineGate })));
const NetCheck = lazy(() => import('./routes/NetCheck').then((m) => ({ default: m.NetCheck })));
const Friend = lazy(() => import('./routes/Friend').then((m) => ({ default: m.Friend })));
const Room = lazy(() => import('./routes/Room').then((m) => ({ default: m.Room })));
const Station = lazy(() => import('./routes/Station').then((m) => ({ default: m.Station })));

export function PlayerRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/kit" element={<Kit />} />
      <Route path="/solo" element={<SoloSetup />} />
      <Route path="/solo/play" element={<SoloPlay />} />
      <Route path="/solo/result" element={<SoloResult />} />
      {/* Online screens: anonymous sign-in, clock sync, presence, connection banner. */}
      <Route
        element={
          <Suspense fallback={null}>
            <OnlineGate />
          </Suspense>
        }
      >
        <Route path="/friend" element={<Friend />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/station" element={<Station />} />
        <Route path="/net" element={<NetCheck />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <PlayerRoutes />
      <SoundControls />
    </HashRouter>
  );
}
