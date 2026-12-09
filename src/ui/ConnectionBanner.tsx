import { Dot } from './Dot';

/** Red bar at the top of the window while the database link is down. */
export function ConnectionBanner({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="conn-banner" role="alert">
      <Dot tone="alert" pulse />
      Connection lost — reconnecting…
    </div>
  );
}
