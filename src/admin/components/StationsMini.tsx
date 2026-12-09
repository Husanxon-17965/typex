import { Dot } from '../../ui';

export type StationStatus = 'online' | 'offline' | 'in-duel';

interface StationsMiniProps {
  a?: StationStatus;
  b?: StationStatus;
}

const LABEL: Record<StationStatus, string> = { online: 'online', offline: 'offline', 'in-duel': 'in duel' };
const TONE = { online: 'teal', offline: 'off', 'in-duel': 'alert' } as const;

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

/** Sidebar box with both laptops' status. Live data arrives in Phase 5. */
export function StationsMini({ a = 'offline', b = 'offline' }: StationsMiniProps) {
  return (
    <div className="stations-mini">
      <div className="stations-mini__title">STATIONS</div>
      <Row name="Laptop A" status={a} />
      <Row name="Laptop B" status={b} />
    </div>
  );
}
