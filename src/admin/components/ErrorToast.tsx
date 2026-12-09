import { useEffect, useState } from 'react';

const listeners = new Set<(msg: string) => void>();

/** Use as `.catch(reportError)` on admin actions: shows a short message instead of failing silently. */
export function reportError(err?: unknown): void {
  const msg =
    err instanceof Error && err.message === 'timeout'
      ? 'No answer from the database. Check the connection.'
      : 'Could not save that. Check the connection and try again.';
  for (const l of listeners) l(msg);
}

/** Bottom-right message for failed admin actions (hides after 5 s). */
export function ErrorToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const on = (m: string) => setMsg(m);
    listeners.add(on);
    return () => {
      listeners.delete(on);
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 5000);
    return () => window.clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div className="admin-toast" role="alert">
      {msg}
      <button type="button" aria-label="Close" onClick={() => setMsg(null)}>
        ×
      </button>
    </div>
  );
}
