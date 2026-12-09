import { otherSeat, type Seat, type Station } from '../../cup/live';
import { Button, ButtonLink, Dot, Icon, Ring, cx } from '../../ui';
import { StationTop } from './StationTop';

interface ConnectedProps {
  seat: Seat;
  stations: Partial<Record<Seat, Station>>;
  cupLabel: string | null;
  adminOnline: boolean | null;
  onChangeSeat: () => void;
}

/** Screen 10 – this laptop is a station; waits for the admin to load a duel. */
export function Connected({ seat, stations, cupLabel, adminOnline, onChangeSeat }: ConnectedProps) {
  const other = stations[otherSeat(seat)];
  return (
    <>
      <StationTop />
      <Ring size={520} inner={64} spin className="connected__ring" style={{ animationDuration: '14s' }} />
      <div className="connected__letter-box">
        <div className="connected__this">THIS IS</div>
        <div className={cx('connected__letter', seat === 'A' ? 'tone-cyan' : 'tone-purple-fill')}>{seat}</div>
        <div className="connected__laptop">Laptop {seat}</div>
      </div>
      <div className="connected">
        <h1 className="display connected__title">Connected</h1>
        <div className="connected__table">
          <div className="connected__row">
            <span>Cup</span>
            <b>
              {cupLabel ?? 'Test duels only'} <Icon name="check" size={16} strokeWidth={3} className="tone-teal" />
            </b>
          </div>
          <div className="connected__row">
            <span>Other laptop</span>
            {other?.online ? (
              <b className="tone-teal connected__state">
                <Dot tone="teal" size={10} /> online
              </b>
            ) : other ? (
              <b className="connected__state connected__state--warn">
                <Dot tone="amber" size={9} /> offline
              </b>
            ) : (
              <b className="connected__state connected__state--warn">
                <Dot tone="amber" size={9} /> not connected yet
              </b>
            )}
          </div>
          <div className="connected__row">
            <span>Admin</span>
            {adminOnline ? (
              <b className="tone-teal connected__state">
                <Dot tone="teal" size={10} /> online
              </b>
            ) : (
              <b className="connected__state connected__state--warn">
                <Dot tone="amber" size={9} pulse /> offline · waiting
              </b>
            )}
          </div>
        </div>
        <p className="connected__text">
          Leave this screen open. When the admin loads a duel, it switches to the match screen by itself. After a refresh,
          this laptop reconnects to seat {seat} automatically.
        </p>
        <div className="connected__actions">
          <ButtonLink to="/friend" tone="teal" variant="outline" size="md">
            Test with Friend match
          </ButtonLink>
          <Button tone="neutral" variant="outline" size="md" onClick={onChangeSeat}>
            Change seat
          </Button>
        </div>
      </div>
    </>
  );
}
