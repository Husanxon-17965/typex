import type { Live, Seat, Station } from '../../cup/live';
import { useLive, useStations } from '../../realtime/hooks';
import { Dot } from '../../ui';

export type StationStatus = 'online' | 'offline' | 'in-duel';

const LABEL: Record<StationStatus, string> = { online: 'online', offline: 'offline', 'in-duel': 'in duel' };
const TONE = { online: 'teal', offline: 'off', 'in-duel': 'alert' } as const;

export function stationStatus(s: Station | undefined, live: Live | null): StationStatus {
  if (!s?.online) return 'offline';
  return live && (live.phase === 'countdown' || live.phase === 'running') ? 'in-duel' : 'online';
}

function Row({ name, status }: { name: string; status: StationStatus }) {
  return (
    <div className="stations-mini__row">
      <span>{name}</span>
      <span className={`stations-mini__status stations-mini__status--${status}`}>
        <Dot tone={TONE[status]} /> {LABEL[status]}
      </span>
    </div>
  );
}

/** Sidebar box with both laptops' status (every admin page except Stations). */
export function StationsMini() {
  const stations = useStations();
  const live = useLive();
  const seats: Seat[] = ['A', 'B'];
  return (
    <div className="stations-mini">
      <div className="stations-mini__title">STATIONS</div>
      {seats.map((s) => (
        <Row key={s} name={`Laptop ${s}`} status={stationStatus(stations[s], live)} />
      ))}
    </div>
  );
}
