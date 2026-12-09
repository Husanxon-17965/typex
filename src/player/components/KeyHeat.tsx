import { BOARD_ROWS } from '../../engine/keys';
import type { HeatLevel } from '../../engine/keystats';

interface KeyHeatProps {
  levels: Readonly<Record<string, HeatLevel>>;
}

const LEVEL_NAME = ['', 'a bit slow', 'slow', 'slowest'];

/** Slowest-keys keyboard (design 04): darker purple = slower. */
export function KeyHeat({ levels }: KeyHeatProps) {
  return (
    <div className="key-heat" role="list" aria-label="Keyboard: your slowest keys">
      {BOARD_ROWS.map((row, r) => (
        <div key={r} className="key-heat__row" style={{ paddingLeft: r * 22 }}>
          {row.map((k) => {
            const level = levels[k] ?? 0;
            return (
              <span
                key={k}
                role="listitem"
                className={`key-heat__key key-heat__key--${level}`}
                aria-label={level ? `${k}: ${LEVEL_NAME[level]}` : k}
              >
                {k}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
