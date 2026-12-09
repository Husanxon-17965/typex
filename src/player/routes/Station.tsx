import { useEffect, useRef, useState } from 'react';
import { isIdentifying, type Seat } from '../../cup/live';
import { useClockSync, useServerNow } from '../../firebase/hooks';
import { deviceLabel } from '../../lib/device';
import { useAdminOnline, useLive, useStations } from '../../realtime/hooks';
import {
  claimErrorOf,
  claimSeat,
  keepStationPresence,
  leaveSeat,
  loadSavedStation,
  lookupCupCode,
  reportStationClock,
  saveStation,
  type CupCodeInfo,
} from '../../realtime/stations';
import { Stage, cx, usePhoneLayout } from '../../ui';
import { Notice, useOnlineUser } from '../components/OnlineGate';
import { Connect } from '../station/Connect';
import { Connected } from '../station/Connected';
import { Champion, Countdown, Duel, DuelResult, MatchReady } from '../station/DuelScreens';
import '../station/station.css';

function cupLabelOf(info: CupCodeInfo | null): string | null {
  return info?.cupName ?? null;
}

/** Full-screen letter for 3 s when the admin presses Identify. */
function IdentifyFlash({ seat }: { seat: Seat }) {
  return (
    <div className={cx('identify', `identify--${seat}`)} role="alert">
      <div className="identify__letter">{seat}</div>
      <div className="identify__text">This is Laptop {seat}</div>
    </div>
  );
}

/**
 * `#/station` – a stand laptop. Not connected: screen 09. Connected: 10, then the duel screens
 * 11–15 follow `live.phase`. Reconnects to the saved seat after a refresh.
 */
/** Cup duels run on the two stand laptops: phones get a notice instead. */
export function Station() {
  const phone = usePhoneLayout();
  if (phone) {
    return (
      <Notice
        eyebrow="MODE 03 · CUP DUEL"
        title="Laptops only"
        text="Cup duels are played on the two laptops at the DAY X stand. On your phone you can play Solo or a Friend match."
      />
    );
  }
  return <StationScreen />;
}

function StationScreen() {
  const user = useOnlineUser();
  const stations = useStations();
  const live = useLive();
  const adminOnline = useAdminOnline(true);
  const clock = useClockSync(user.uid);
  const now = useServerNow(250);

  const saved = useRef(loadSavedStation());
  const [seat, setSeat] = useState<Seat | null>(null);
  const [info, setInfo] = useState<CupCodeInfo | null>(null);
  const [reconnecting, setReconnecting] = useState(!!saved.current);
  const [notice, setNotice] = useState<string | null>(null);
  const confirmed = useRef(false);

  // after a refresh: take the saved seat again
  useEffect(() => {
    const s = saved.current;
    if (!s) return;
    let alive = true;
    claimSeat(s.code, s.seat, user.uid, deviceLabel(navigator.userAgent))
      .then(async () => {
        if (!alive) return;
        setSeat(s.seat);
        setInfo(await lookupCupCode(s.code).catch(() => null));
      })
      .catch((err: unknown) => {
        if (!alive) return;
        const why = claimErrorOf(err);
        setNotice(
          why === 'old-code'
            ? 'The admin made a new cup code. Type the new one to connect again.'
            : why === 'taken'
              ? `Seat ${s.seat} is taken by another laptop now. Pick a seat again.`
              : 'Could not reconnect. Check the internet, then connect again.',
        );
        if (why === 'old-code') saveStation(null);
      })
      .finally(() => alive && setReconnecting(false));
    return () => {
      alive = false;
    };
  }, [user.uid]);

  // online while this screen is open
  useEffect(() => {
    if (!seat) return;
    return keepStationPresence(seat);
  }, [seat]);

  // ping + clock for the admin Stations page
  const est = clock.estimate;
  useEffect(() => {
    if (!seat || !est) return;
    void reportStationClock(seat, { ping: est.rtt, clockOffset: est.offset, clockError: est.error }).catch(() => undefined);
  }, [seat, est]);

  // removed by the admin, or a new code: back to the connect screen
  const mine = seat ? stations[seat] : undefined;
  useEffect(() => {
    if (!seat) {
      confirmed.current = false;
      return;
    }
    if (mine?.uid === user.uid) {
      confirmed.current = true;
    } else if (confirmed.current) {
      confirmed.current = false;
      setSeat(null);
      saveStation(null);
      setNotice('The admin disconnected this laptop (new cup code or removed). Connect again.');
    }
  }, [seat, mine?.uid, user.uid]);

  if (reconnecting) {
    return (
      <Stage label="Reconnecting">
        <div className="online-notice__body online-notice__text">Reconnecting to seat {saved.current?.seat}…</div>
      </Stage>
    );
  }

  if (!seat) {
    return (
      <Stage label="Connect this laptop" className="station" backdrop={<div className="station__glow" />}>
        <Connect
          uid={user.uid}
          stations={stations}
          initialCode={info?.code ?? saved.current?.code ?? ''}
          notice={notice}
          onConnected={(s, i) => {
            setNotice(null);
            setInfo(i);
            setSeat(s);
          }}
        />
      </Stage>
    );
  }

  const flash = isIdentifying(mine, now) ? <IdentifyFlash seat={seat} /> : null;
  let screen;
  const phase = live?.phase ?? 'idle';
  if (live && phase === 'ready') screen = <MatchReady live={live} seat={seat} />;
  else if (live && (phase === 'countdown' || phase === 'running') && now < live.startAt) screen = <Countdown live={live} seat={seat} />;
  else if (live && (phase === 'countdown' || phase === 'running')) screen = <Duel key={live.runId} live={live} seat={seat} />;
  else if (live && phase === 'results' && live.champion) screen = <Champion live={live} />;
  else if (live && phase === 'results' && live.results) screen = <DuelResult live={live} seat={seat} />;
  else {
    screen = (
      <Stage label="Station connected" className="station" backdrop={<div className="station__glow" />}>
        <Connected
          seat={seat}
          stations={stations}
          cupLabel={cupLabelOf(info)}
          adminOnline={adminOnline}
          onChangeSeat={() => {
            const old = seat;
            setSeat(null);
            saveStation(null);
            void leaveSeat(old).catch(() => undefined);
          }}
        />
      </Stage>
    );
  }
  return (
    <>
      {screen}
      {flash}
    </>
  );
}
