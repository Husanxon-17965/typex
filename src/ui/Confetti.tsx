import { useEffect, useRef } from 'react';

const COLORS = ['#2BE4F3', '#8F4BFF', '#16A99C', '#CFF7FF', '#F2FBFF'];
const DURATION_MS = 3200;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
}

/** A short burst of confetti over the whole window (win, personal best, champion). Skipped with reduced motion. */
export function Confetti({ pieces = 160 }: { pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.scale(dpr, dpr);

    // two cannons from the bottom corners plus a shower from the top
    const list: Piece[] = Array.from({ length: pieces }, (_, i) => {
      const side = i % 3;
      const fromLeft = side === 0;
      const top = side === 2;
      const speed = 9 + Math.random() * 9;
      const angle = top ? Math.PI / 2 : fromLeft ? -Math.PI / 3 - Math.random() * 0.5 : (-2 * Math.PI) / 3 + Math.random() * 0.5;
      return {
        x: top ? Math.random() * w : fromLeft ? 0 : w,
        y: top ? -20 - Math.random() * h * 0.3 : h,
        vx: top ? (Math.random() - 0.5) * 2 : Math.cos(angle) * speed,
        vy: top ? 1 + Math.random() * 2 : Math.sin(angle) * speed * 1.3,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 8,
        color: COLORS[i % COLORS.length] ?? '#2BE4F3',
      };
    });

    const started = performance.now();
    let frame = 0;
    const draw = (t: number) => {
      const age = t - started;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, 1 - Math.max(0, age - DURATION_MS + 800) / 800);
      for (const p of list) {
        p.vy += 0.25;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      if (age < DURATION_MS) frame = requestAnimationFrame(draw);
      else g.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [pieces]);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
