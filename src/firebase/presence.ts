// Connection state + presence. A presence entry gets `online: true` on every (re)connect and
// `online: false, lastSeen` from the server when this client disappears.
import { onDisconnect, onValue, ref, serverTimestamp, update } from 'firebase/database';
import { requireFirebase } from './app';

/** Calls back with true/false whenever the link to the database goes up or down. */
export function watchConnected(cb: (connected: boolean) => void): () => void {
  const { db } = requireFirebase();
  return onValue(ref(db, '.info/connected'), (snap) => cb(snap.val() === true));
}

/**
 * Keeps `path` marked online while this client is connected. `extra` is written with every
 * online mark (e.g. the player's name). Returns stop, which marks the entry offline.
 */
export function keepPresence(path: string, extra: Record<string, string | number | boolean> = {}): () => void {
  const { db } = requireFirebase();
  const node = ref(db, path);
  let stopped = false;

  const offConnected = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() !== true || stopped) return;
    // Register the disconnect handler first, so a drop right after going online is still caught.
    onDisconnect(node)
      .update({ online: false, lastSeen: serverTimestamp() })
      .then(() => {
        if (!stopped) return update(node, { ...extra, online: true, lastSeen: serverTimestamp() });
        return undefined;
      })
      .catch(() => {
        // denied or dropped: the next reconnect tries again
      });
  });

  return () => {
    if (stopped) return;
    stopped = true;
    offConnected();
    void onDisconnect(node).cancel().catch(() => undefined);
    void update(node, { online: false, lastSeen: serverTimestamp() }).catch(() => undefined);
  };
}

/** Whether the "Connection lost" banner shows: offline after having been online, or never online after a grace time. */
export function bannerVisible(connected: boolean | null, everConnected: boolean, graceOver: boolean): boolean {
  if (connected === true) return false;
  return everConnected || graceOver;
}
