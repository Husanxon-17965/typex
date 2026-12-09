import { useEffect, useState } from 'react';
import { saveTheme } from '../../realtime/admins';
import type { Theme } from '../../realtime/theme';
import { Button, applyTheme, cx, logoFile, useTheme } from '../../ui';
import { reportError } from '../components/ErrorToast';
import './Settings.css';

interface ThemeInfo {
  name: string;
  text: string;
  /** Fixed preview colours: the cards show both looks whatever theme is live. */
  swatches: ReadonlyArray<string>;
}

const INFO: Record<Theme, ThemeInfo> = {
  classic: {
    name: 'Classic',
    text: 'Old DAY X green and white. Use it until the new brand is revealed.',
    swatches: ['#3ee07f', '#e3ffec', '#178a4e', '#0fa868'],
  },
  brand: {
    name: 'New brand',
    text: 'The new DAY X colours (cyan and purple). Switch at the reveal.',
    swatches: ['#2be4f3', '#cff7ff', '#8f4bff', '#16a99c'],
  },
};

function ThemeCard({ theme, live, onPick }: { theme: Theme; live: boolean; onPick: () => void }) {
  const info = INFO[theme];
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // "Are you sure?" goes away by itself after a few seconds.
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 5000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  const pick = () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    onPick();
  };

  return (
    <div className={cx('set-theme', live && 'set-theme--live')}>
      <div className="set-theme__head">
        <img className="set-theme__logo" src={`${import.meta.env.BASE_URL}${logoFile(theme, true)}`} alt="" width={72} height={72} />
        <div>
          <div className="set-theme__name">{info.name}</div>
          {live && <div className="set-theme__live">● LIVE ON ALL SCREENS</div>}
        </div>
      </div>
      <div className="set-theme__swatches" aria-hidden="true">
        {info.swatches.map((c) => (
          <span key={c} style={{ background: c }} />
        ))}
      </div>
      <p className="set-theme__text">{info.text}</p>
      <Button
        tone={confirm ? 'alert' : 'cyan'}
        variant={confirm ? 'solid' : 'outline'}
        size="md"
        disabled={live || busy}
        onClick={pick}
      >
        {live ? 'In use' : confirm ? `Yes, switch everyone to ${info.name}` : `Switch to ${info.name}`}
      </Button>
    </div>
  );
}

/** Admin Settings: the colour theme switch (classic until the brand reveal). */
export function Settings() {
  const live = useTheme();
  const pick = (theme: Theme) => {
    saveTheme(theme)
      .then(() => applyTheme(theme))
      .catch(reportError);
  };
  return (
    <>
      <div className="admin-head">
        <div className="admin-head__eyebrow">Settings</div>
        <h1 className="admin-head__title">Brand theme</h1>
      </div>
      <p className="set-intro">
        Changes the colours and logo on every screen (players, stations, this admin) within a few seconds, no reload
        needed.
      </p>
      <div className="set-themes">
        {(['classic', 'brand'] as const).map((t) => (
          <ThemeCard key={`${t}-${live}`} theme={t} live={live === t} onPick={() => pick(t)} />
        ))}
      </div>
    </>
  );
}
