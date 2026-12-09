import { clockLabel } from '../../firebase/clock';
import { useClockSync, useConnectionLost } from '../../firebase/hooks';
import { useAdminOnline, useOnlinePlayers } from '../../realtime/hooks';
import { BackLink, Dot, Logo, Panel, Stage } from '../../ui';
import { useOnlineUser } from '../components/OnlineGate';
import './NetCheck.css';

/** Hidden `#/net` page: connection, clock and who is online. For testing with several windows. */
export function NetCheck() {
  const user = useOnlineUser();
  const lost = useConnectionLost();
  const clock = useClockSync(user.uid);
  const admin = useAdminOnline(true);
  const players = useOnlinePlayers(true);

  return (
    <Stage label="Network check" className="net">
      <div className="online-notice__top">
        <BackLink to="/">Home</BackLink>
        <Logo size={44} glow="soft" />
      </div>
      <div className="net__head">
        <div className="online-notice__eyebrow">NETWORK CHECK</div>
        <h1 className="display net__title">Who is online</h1>
      </div>
      <div className="net__grid">
        <Panel className="net__panel">
          <div className="net__label">THIS WINDOW</div>
          <div className="net__row">
            <Dot tone={lost ? 'alert' : 'teal'} /> {lost ? 'reconnecting…' : 'connected'}
          </div>
          <div className="net__row net__mono">uid {user.uid.slice(0, 8)}</div>
          <div className="net__row">{clockLabel(clock.estimate)}</div>
          <div className="net__row net__mono">offset {clock.offset} ms</div>
          <div className="net__row">
            <Dot tone={admin ? 'teal' : 'off'} /> Admin {admin ? 'online' : admin === false ? 'offline · waiting' : '…'}
          </div>
        </Panel>
        <Panel className="net__panel">
          <div className="net__label">PLAYERS ONLINE · {players.length}</div>
          <ul className="net__list">
            {players.map((p) => (
              <li key={p.uid} className="net__row">
                <Dot tone="teal" /> {p.name}
                {p.uid === user.uid && <span className="net__you">you</span>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </Stage>
  );
}
