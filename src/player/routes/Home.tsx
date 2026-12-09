import { useMemo, useState, type ReactNode } from 'react';
import { useBackgroundMusic } from '../../lib/music';
import { isOnlineConfigured } from '../../firebase/config';
import { cleanName, loadName, loadOverallBestWpm, NAME_MAX, saveName } from '../../lib/storage';
import { ButtonLink, Chip, DecorBars, Icon, Logo, Ring, Stage, type ButtonTone, type IconName } from '../../ui';
import './Home.css';

interface ModeCardProps {
  tone: 'cyan' | 'teal' | 'purple';
  eyebrow: string;
  title: string;
  icon: IconName;
  text: string;
  tags: string[];
  cta: string;
  to: string;
  disabledNote?: string;
  /** shown instead of the button on phones (mode not playable there) */
  phoneNote?: string;
}

const BUTTON_TONE: Record<ModeCardProps['tone'], ButtonTone> = { cyan: 'cyan', teal: 'teal', purple: 'purple' };

function ModeCard({ tone, eyebrow, title, icon, text, tags, cta, to, disabledNote, phoneNote }: ModeCardProps) {
  return (
    <section className={`mode-card mode-card--${tone}${phoneNote ? ' mode-card--phone-off' : ''}`} aria-labelledby={`mode-${tone}-title`}>
      <div className="mode-card__head">
        <div>
          <div className="mode-card__eyebrow">{eyebrow}</div>
          <h2 id={`mode-${tone}-title`} className="mode-card__title">
            {title}
          </h2>
        </div>
        <Icon name={icon} size={46} strokeWidth={1.6} className="mode-card__icon" />
      </div>
      <p className="mode-card__text">{text}</p>
      <div className="mode-card__tags">
        {tags.map((t) => (
          <Chip key={t} size="sm">
            {t}
          </Chip>
        ))}
      </div>
      {disabledNote ? (
        <div className="mode-card__off" role="note">
          {disabledNote}
        </div>
      ) : (
        <ButtonLink to={to} tone={BUTTON_TONE[tone]} size="lg" align="between" block icon="arrowRight" className="mode-card__cta">
          {cta}
        </ButtonLink>
      )}
      {phoneNote && (
        <div className="mode-card__phone-note" role="note">
          {phoneNote}
        </div>
      )}
    </section>
  );
}

function Key({ children }: { children: ReactNode }) {
  return <b className="home__key">{children}</b>;
}

export function Home() {
  useBackgroundMusic();
  const [name, setName] = useState(loadName);
  const best = useMemo(loadOverallBestWpm, []);
  const online = useMemo(() => isOnlineConfigured(), []);
  const offlineNote = online ? undefined : 'Online modes not configured';

  return (
    <Stage
      className="home"
      label="TYPE X home"
      backdrop={
        <>
          <div className="home__glow" />
          <Ring size={900} inner={66} spin className="home__ring" />
          <DecorBars
            className="home__bars"
            pieces={[
              { w: 6, h: 120, color: 'var(--cyan)' },
              { w: 6, h: 70, color: 'var(--ice)' },
              { w: 18, h: 18, color: 'var(--purple)' },
            ]}
          />
        </>
      }
    >

      <header className="home__top">
        <div className="home__brand">
          <Logo size={56} glow="soft" />
          <div className="home__wordmark">
            TYPE <span>X</span>
          </div>
          <span className="home__tagline">typing arena</span>
        </div>
        <div className="home__meta">
          <label className="home__name">
            <span className="home__name-label">Your name</span>
            <input
              value={name}
              maxLength={NAME_MAX}
              spellCheck={false}
              autoComplete="off"
              placeholder="type it"
              onChange={(e) => {
                const next = cleanName(e.target.value);
                setName(next);
                saveName(next);
              }}
            />
          </label>
          <span className="home__best">
            <Icon name="trophy" size={18} strokeWidth={1.8} className="home__best-icon" />
            Your best here:{' '}
            {best === null ? <b className="home__best-none">no runs yet</b> : <b>{best} WPM</b>}
          </span>
        </div>
      </header>

      <div className="home__hero">
        <div className="home__eyebrow">IT COMMUNITY · DAY X</div>
        <h1 className="home__title">
          How fast are
          <br />
          your <span>fingers?</span>
        </h1>
      </div>
      <Logo size={270} decorative glow="shine" className="home__biglogo" />

      <div className="home__modes">
        <ModeCard
          tone="cyan"
          eyebrow="MODE 01"
          title="Solo"
          icon="clock"
          text="Just you and the clock. No ranking. See your speed, accuracy and slowest keys."
          tags={['Easy · Average · Hard', 'works offline']}
          cta="Start solo"
          to="/solo"
        />
        <ModeCard
          tone="teal"
          eyebrow="MODE 02 · NEW"
          title="Friend match"
          icon="users"
          text="Race friends online from anywhere. Share a room code, see each other live, find out who wins."
          tags={['2–4 players', 'no admin needed']}
          cta="Create or join a room"
          to="/friend"
          disabledNote={offlineNote}
        />
        <ModeCard
          tone="purple"
          eyebrow="MODE 03 · EVENT"
          title="Cup duel"
          icon="trophy"
          text="For the two laptops at the DAY X stand. The admin runs the bracket and starts each duel."
          tags={['needs a cup code', 'live bracket']}
          cta="Connect as cup station"
          to="/station"
          disabledNote={offlineNote}
          phoneNote="Played on the two laptops at the DAY X stand"
        />
      </div>

      <footer className="home__foot">
        <span>
          Tip: fingers on <Key>F</Key> and <Key>J</Key>, eyes on the screen.
        </span>
        <span>Tab = restart · Esc = back</span>
      </footer>
    </Stage>
  );
}
