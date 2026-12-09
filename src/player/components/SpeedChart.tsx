import type { SpeedSample } from '../../engine/metrics';

interface SpeedChartProps {
  samples: ReadonlyArray<SpeedSample>;
  /** seconds */
  errors: ReadonlyArray<number>;
  /** x-axis length in seconds */
  totalSec: number;
}

const W = 820;
const H = 240;
const X0 = 40;
const X1 = 810;
const Y_TOP = 20;
const Y_BASE = 200;

/** Round the axis maximum up to a multiple of 25 (at least 50). */
export function axisMax(values: ReadonlyArray<number>): number {
  const m = Math.max(0, ...values);
  return Math.max(50, Math.ceil((m * 1.05) / 25) * 25);
}

/** Speed over time (design 04): wpm solid cyan, raw dashed purple, × for errors. Plain SVG. */
export function SpeedChart({ samples, errors, totalSec }: SpeedChartProps) {
  const max = axisMax(samples.flatMap((s) => [s.wpm, s.raw]));
  const total = Math.max(1, totalSec);
  const x = (t: number) => X0 + (Math.min(t, total) / total) * (X1 - X0);
  const y = (v: number) => Y_BASE - (Math.min(v, max) / max) * (Y_BASE - Y_TOP);
  const pts = (key: 'wpm' | 'raw') => samples.map((s) => `${x(s.t).toFixed(1)},${y(s[key]).toFixed(1)}`).join(' ');
  const grid = [1, 0.75, 0.5, 0.25].map((f) => ({ v: Math.round(max * f), y: y(max * f) }));
  const last = samples[samples.length - 1];
  const label = `Chart: speed ${samples.length ? `ended at ${Math.round(last?.wpm ?? 0)} WPM` : 'not measured'} over ${Math.round(total)} seconds, with ${errors.length} error${errors.length === 1 ? '' : 's'}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="speed-chart" role="img" aria-label={label} preserveAspectRatio="none">
      <g style={{ stroke: 'var(--grid)' }} strokeWidth="1">
        {grid.map((g) => (
          <line key={g.v} x1={X0} y1={g.y} x2={X1} y2={g.y} />
        ))}
        <line x1={X0} y1={Y_BASE} x2={X1} y2={Y_BASE} />
      </g>
      <g style={{ fill: 'var(--faint)' }} fontSize="12" fontFamily="var(--font-ui)">
        {grid.map((g) => (
          <text key={g.v} x={X0 - 8} y={g.y + 4} textAnchor="end">
            {g.v}
          </text>
        ))}
        <text x={X0} y={230}>
          0s
        </text>
        <text x={(X0 + X1) / 2} y={230} textAnchor="middle">
          {Math.round(total / 2)}s
        </text>
        <text x={X1} y={230} textAnchor="end">
          {Math.round(total)}s
        </text>
      </g>
      {samples.length > 1 && (
        <>
          <polyline fill="none" style={{ stroke: 'var(--purple)' }} strokeWidth="2" strokeDasharray="5 5" points={pts('raw')} />
          <polyline fill="none" style={{ stroke: 'var(--cyan)' }} strokeWidth="3" strokeLinejoin="round" points={pts('wpm')} />
        </>
      )}
      <g style={{ stroke: 'var(--alert)' }} strokeWidth="2.5" strokeLinecap="round">
        {errors.map((t, i) => {
          const cx = x(t);
          return <path key={i} d={`M${cx - 6} 182l12 12M${cx + 6} 182l-12 12`} />;
        })}
      </g>
    </svg>
  );
}
