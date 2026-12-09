import type { Seat } from '../../cup/live';
import { BackLink, Logo, cx } from '../../ui';

/** Top bar of the setup screens (09, 10): ← Home, logo, "Cup duel · station setup". */
export function StationTop() {
  return (
    <div className="station-top">
      <BackLink to="/">Home</BackLink>
      <Logo size={44} glow="soft" />
      <span className="station-top__label">Cup duel · station setup</span>
    </div>
  );
}

/** Top bar of the duel screens (11, 15): cup name + "Cup station · Laptop A" chip. */
export function CupTop({ seat, cupName, cupSize }: { seat: Seat; cupName: string; cupSize: number }) {
  const m = /^(.*?)(#\d+)$/.exec(cupName.trim());
  return (
    <div className="cup-top">
      <div className="cup-top__left">
        <Logo size={48} glow="soft" />
        <span className="cup-top__name">
          {m ? (
            <>
              {m[1]}
              <span className={seat === 'A' ? 'tone-cyan' : 'tone-purple'}>{m[2]}</span>
            </>
          ) : (
            cupName || 'Test duel'
          )}
        </span>
        {cupSize > 0 && <span className="cup-top__size">{cupSize} players</span>}
      </div>
      <span className={cx('cup-top__chip', `cup-top__chip--${seat}`)}>
        <span className="cup-top__dot" aria-hidden="true" />
        Cup station · Laptop {seat}
      </span>
    </div>
  );
}
