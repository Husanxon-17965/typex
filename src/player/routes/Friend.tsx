import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { useBackgroundMusic } from '../../lib/music';
import { useNavigate } from 'react-router-dom';
import { cleanName, loadName, saveName } from '../../lib/storage';
import { withTimeout } from '../../lib/timeout';
import { cleanupOldRooms, createRoom } from '../../realtime/rooms';
import { cleanCodeChars, DEFAULT_ROOM_SETTINGS, parseRoomInput, ROOM_CODE_LENGTH } from '../../rooms/room';
import { BackLink, Button, DecorBars, Icon, Logo, Stage, cx } from '../../ui';
import { useOnlineUser } from '../components/OnlineGate';
import { loadRoomSettings } from '../friend/settingsStore';
import './Friend.css';

/** Screen 05 – create a room or join one with a code. */
export function Friend() {
  useBackgroundMusic();
  const user = useOnlineUser();
  const navigate = useNavigate();
  const [name, setName] = useState(loadName);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [code, setCode] = useState<string[]>(() => Array<string>(ROOM_CODE_LENGTH).fill(''));
  const [joinError, setJoinError] = useState<string | null>(null);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);

  const fullCode = code.join('');
  const canJoin = parseRoomInput(fullCode) !== null;

  async function onCreate() {
    const clean = name.trim();
    if (!clean) {
      setCreateError('Type your name first.');
      return;
    }
    saveName(clean);
    setCreating(true);
    setCreateError(null);
    try {
      const roomCode = await withTimeout(createRoom(user.uid, clean, loadRoomSettings() ?? DEFAULT_ROOM_SETTINGS), 10_000);
      void cleanupOldRooms();
      navigate(`/room/${roomCode}`);
    } catch {
      setCreating(false);
      setCreateError('Could not create a room: no connection. Check the internet and try again.');
    }
  }

  function onJoin() {
    const c = parseRoomInput(fullCode);
    if (!c) {
      setJoinError('A room code has 4 letters or digits.');
      return;
    }
    if (name.trim()) saveName(name);
    navigate(`/room/${c}`);
  }

  function fill(from: number, chars: string) {
    const next = [...code];
    let i = from;
    for (const ch of chars) {
      if (i >= ROOM_CODE_LENGTH) break;
      next[i++] = ch;
    }
    setCode(next);
    setJoinError(null);
    boxes.current[Math.min(i, ROOM_CODE_LENGTH - 1)]?.focus();
  }

  function onBoxChange(i: number, value: string) {
    const chars = cleanCodeChars(value);
    if (!chars) {
      const next = [...code];
      next[i] = '';
      setCode(next);
      return;
    }
    // typing into a filled box replaces it with the new character
    fill(i, chars.length > 1 && code[i] && chars.startsWith(code[i] ?? '') ? chars.slice(1) : chars);
  }

  function onBoxKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !code[i] && i > 0) {
      e.preventDefault();
      const next = [...code];
      next[i - 1] = '';
      setCode(next);
      boxes.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) {
      boxes.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < ROOM_CODE_LENGTH - 1) {
      boxes.current[i + 1]?.focus();
    } else if (e.key === 'Enter') {
      onJoin();
    }
  }

  function onPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    e.preventDefault();
    const fromLink = parseRoomInput(text);
    if (fromLink) fill(0, fromLink);
    else fill(i, cleanCodeChars(text));
  }

  return (
    <Stage
      label="Friend match"
      className="friend"
      backdrop={
        <>
          <div className="friend__glow" />
          <DecorBars
            className="friend__decor"
            pieces={[
              { w: 16, h: 16, color: 'var(--purple)' },
              { w: 6, h: 110, color: 'var(--teal)' },
              { w: 6, h: 64, color: 'var(--ice)' },
            ]}
          />
        </>
      }
    >
      <div className="friend__top">
        <BackLink to="/">Home</BackLink>
        <Logo size={44} glow="soft" />
      </div>

      <div className="friend__head">
        <div className="friend__eyebrow">MODE 02 · ONLINE</div>
        <h1 className="display friend__title">Friend match</h1>
        <p className="friend__lead">Race up to 3 friends from anywhere. No admin, no cup, just bragging rights.</p>
      </div>

      <div className="friend__cards">
        <section className="friend-card friend-card--create" aria-labelledby="create-title">
          <div className="friend-card__title">
            <span className="friend-card__icon friend-card__icon--solid" aria-hidden="true">
              <Icon name="plus" size={22} strokeWidth={3} />
            </span>
            <h2 id="create-title">Create a room</h2>
          </div>
          <p className="friend-card__text">
            You get a 4-letter code and a link. Send it to your friends on Telegram. You choose difficulty and time.
          </p>
          <label className="friend-card__label">
            YOUR NAME
            <input
              className="friend-card__input"
              value={name}
              maxLength={24}
              placeholder="Type your name"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setName(cleanName(e.target.value));
                setCreateError(null);
              }}
              onBlur={() => saveName(name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void onCreate();
              }}
            />
          </label>
          {createError && (
            <p className="friend-card__error" role="alert">
              {createError}
            </p>
          )}
          <Button
            tone="teal"
            size="lg"
            align="between"
            block
            icon="arrowRight"
            className="friend-card__cta"
            disabled={creating}
            onClick={() => void onCreate()}
          >
            {creating ? 'Creating…' : 'Create room'}
          </Button>
        </section>

        <section className="friend-card" aria-labelledby="join-title">
          <div className="friend-card__title">
            <span className="friend-card__icon friend-card__icon--line" aria-hidden="true">
              <Icon name="hash" size={20} strokeWidth={2.6} />
            </span>
            <h2 id="join-title">Join with a code</h2>
          </div>
          <p className="friend-card__text">
            Got a code from a friend? Type it here. Got a link? Just open it, and you land straight in the room.
          </p>
          <div className="friend-card__label" id="code-label">
            ROOM CODE
          </div>
          <div className="friend-code" role="group" aria-labelledby="code-label">
            {code.map((c, i) => (
              <input
                key={i}
                ref={(el) => {
                  boxes.current[i] = el;
                }}
                className={cx('friend-code__box', c && 'friend-code__box--on')}
                value={c}
                placeholder="_"
                aria-label={`Code letter ${i + 1}`}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                onChange={(e) => onBoxChange(i, e.target.value)}
                onKeyDown={(e) => onBoxKey(i, e)}
                onPaste={(e) => onPaste(i, e)}
                onFocus={(e) => e.target.select()}
              />
            ))}
            <Button tone="cyan" variant="outline" className="friend-code__join" disabled={!canJoin} onClick={onJoin} icon="arrowRight">
              Join
            </Button>
          </div>
          {joinError && (
            <p className="friend-card__error" role="alert">
              {joinError}
            </p>
          )}
        </section>
      </div>

      <div className="friend__foot">
        <span>Rooms close by themselves after 1 hour</span>
        <span>·</span>
        <span>Nothing is saved to a leaderboard</span>
        <span>·</span>
        <span>Two laptops at the stand? This is also the quickest way to test them</span>
      </div>
    </Stage>
  );
}
