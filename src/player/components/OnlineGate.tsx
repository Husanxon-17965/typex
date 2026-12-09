import { createContext, Suspense, useContext } from 'react';
import { Outlet } from 'react-router-dom';
import type { User } from 'firebase/auth';
import { useAnonymousUser, useClockSync, useConnectionLost } from '../../firebase/hooks';
import { usePlayerPresence } from '../../realtime/hooks';
import { loadName } from '../../lib/storage';
import { BackLink, ConnectionBanner, Logo, Stage } from '../../ui';
import { MuteButton } from './MuteButton';
import './OnlineGate.css';

const OnlineUserContext = createContext<User | null>(null);

/** The signed-in user. Only valid inside <OnlineGate>. */
export function useOnlineUser(): User {
  const user = useContext(OnlineUserContext);
  if (!user) throw new Error('useOnlineUser outside <OnlineGate>');
  return user;
}

function Notice({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <Stage label={title}>
      <div className="online-notice__top">
        <BackLink to="/">Home</BackLink>
        <Logo size={44} glow="soft" />
      </div>
      <div className="online-notice__body">
        <div className="online-notice__eyebrow">{eyebrow}</div>
        <h1 className="display online-notice__title">{title}</h1>
        <p className="online-notice__text">{text}</p>
      </div>
    </Stage>
  );
}

function Online({ user }: { user: User }) {
  const lost = useConnectionLost();
  useClockSync(user.uid);
  usePlayerPresence(user.uid, loadName() || 'Player');
  return (
    <OnlineUserContext.Provider value={user}>
      <ConnectionBanner visible={lost} />
      <MuteButton />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </OnlineUserContext.Provider>
  );
}

/** Layout route for Friend match and Cup station: signs in, syncs the clock, shows the connection banner. */
export function OnlineGate() {
  const state = useAnonymousUser();
  switch (state.status) {
    case 'off':
      return (
        <Notice
          eyebrow="ONLINE MODES"
          title="Not configured"
          text="Online modes not configured. Solo still works: go back home and start a solo run."
        />
      );
    case 'error':
      return <Notice eyebrow="CONNECTION" title="Can't connect" text={state.message} />;
    case 'loading':
      return (
        <Stage label="Connecting">
          <div className="online-notice__body online-notice__text">Connecting…</div>
        </Stage>
      );
    case 'ready':
      return <Online user={state.user} />;
  }
}
