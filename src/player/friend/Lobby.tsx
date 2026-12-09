import { useState } from 'react';
import { useBackgroundMusic } from '../../lib/music';
import { useConnectionLost, useServerNow } from '../../firebase/hooks';
import { removePlayer, saveSettings, setPlayerFlags, startRace } from '../../realtime/rooms';
import {
  FRIEND_DURATIONS,
  MAX_PLAYERS,
  inviteLink,
  joinedAgo,
  minutesLeft,
  playerOf,
  readyState,
  seatTone,
  seriesEntries,
  telegramShareUrl,
  type Room,
  type RoomPlayer,
  type RoomSettings,
} from '../../rooms/room';
import type { Difficulty, Lang } from '../../content/texts';
import { Button, Dot, Icon, Logo, Segmented, Stage, buttonClass, cx } from '../../ui';
import { saveRoomSettings } from './settingsStore';

const DIFFICULTIES: ReadonlyArray<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: 'Easy' },
  { value: 'average', label: 'Average' },
  { value: 'hard', label: 'Hard' },
];
const DURATIONS = FRIEND_DURATIONS.map((d) => ({ value: d as number, label: String(d) }));
const LANGS: ReadonlyArray<{ value: Lang; label: string }> = [
  { value: 'en', label: 'EN' },
  { value: 'uz', label: 'UZ' },
];

export function RoomTopBar({ onLeave, room, now }: { onLeave: () => void; room: Room; now: number }) {
  const lost = useConnectionLost();
  const mins = minutesLeft(room, now);
  return (
    <div className="room-top">
      <div className="room-top__left">
        <button type="button" className="back-pill" onClick={onLeave}>
          <Icon name="arrowLeft" size={16} strokeWidth={2} />
          Leave room
        </button>
        <Logo size={44} glow="soft" />
        <span className="room-top__title">Friend match</span>
      </div>
      <span className={cx('room-top__status', lost && 'room-top__status--lost')}>
        <Dot tone={lost ? 'alert' : 'teal'} />
        {lost ? 'reconnecting…' : `connected · room closes in ${mins} min`}
      </span>
    </div>
  );
}

function PlayerCard({ room, player, uid, now }: { room: Room; player: RoomPlayer; uid: string; now: number }) {
  const tone = seatTone(player.seat);
  const isMe = player.uid === uid;
  const isHost = player.uid === room.hostUid;
  const tag = `${isMe ? 'YOU' : `PLAYER ${player.seat + 1}`}${isHost ? ' · HOST' : ''}`;
  const best = room.bestWpm[player.uid];
  const canRemove = room.hostUid === uid && !isMe && !player.online;
  return (
    <div className={cx('seat', isMe && `seat--me seat--me-${tone}`, !player.online && 'seat--offline')}>
      <div className="seat__row">
        <span className={`seat__tag tone-${tone}`}>{tag}</span>
        {!player.online ? (
          <span className="seat__state">OFFLINE</span>
        ) : player.ready ? (
          <span className="seat__state seat__state--ready">
            <Icon name="check" size={13} strokeWidth={3} /> READY
          </span>
        ) : (
          <span className="seat__state">NOT READY</span>
        )}
      </div>
      <div className={`seat__name tone-${tone}`}>{player.name}</div>
      <div className="seat__sub">
        {best !== undefined ? `best here: ${Math.round(best)} wpm` : joinedAgo(player.joinedAt, now)}
        {canRemove && (
          <button type="button" className="seat__remove" onClick={() => void removePlayer(room, player.uid).catch(() => undefined)}>
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

function FreeSeat({ seat }: { seat: number }) {
  return (
    <div className="seat seat--free">
      <div className="seat__free-title">
        <Dot tone="off" size={10} />
        Seat {seat + 1} is free
      </div>
      <div className="seat__sub">Share the code to invite one more friend</div>
    </div>
  );
}

interface LobbyProps {
  room: Room;
  uid: string;
  /** server ms when auto-start fires, or null */
  autoStartAt: number | null;
  onLeave: () => void;
}

/** Screen 06 – lobby: code, invite, host settings, seats, ready, start. */
export function Lobby({ room, uid, autoStartAt, onLeave }: LobbyProps) {
  useBackgroundMusic();
  const now = useServerNow(250);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const me = playerOf(room, uid);
  const isHost = room.hostUid === uid;
  const ready = readyState(room);
  const link = inviteLink(`${window.location.origin}${window.location.pathname}`, room.code);
  const series = seriesEntries(room).filter((s) => s.wins > 0);
  const bySeat = new Map(room.players.map((p) => [p.seat, p]));

  const changeSettings = (next: Partial<RoomSettings>) => {
    if (!isHost) return;
    const s = { ...room.settings, ...next };
    saveRoomSettings(s);
    void saveSettings(room.code, s).catch(() => undefined);
  };

  const copy = () => {
    const done = (ok: boolean) => {
      setCopied(ok ? 'ok' : 'failed');
      window.setTimeout(() => setCopied('idle'), 2500);
    };
    if (!navigator.clipboard) {
      done(false);
      return;
    }
    navigator.clipboard.writeText(link).then(
      () => done(true),
      () => done(false),
    );
  };

  const startsIn = autoStartAt === null ? null : Math.max(1, Math.ceil((autoStartAt - now) / 1000));

  return (
    <Stage label="Friend match lobby" className="lobby" backdrop={<div className="lobby__glow" />}>
      <RoomTopBar onLeave={onLeave} room={room} now={now} />

      <div className="lobby__left">
        <div className="lobby-code">
          <div className="lobby-code__label">ROOM CODE</div>
          <div className="lobby-code__code" aria-label={`Room code ${room.code.split('').join(' ')}`}>
            {room.code}
          </div>
          <div className="lobby-code__actions">
            <Button tone="teal" size="md" className="lobby-code__btn" onClick={copy}>
              {copied === 'ok' ? 'Link copied' : copied === 'failed' ? 'Copy failed' : 'Copy invite link'}
            </Button>
            <a
              className={buttonClass({ tone: 'teal', variant: 'outline', size: 'md', className: 'lobby-code__btn' })}
              href={telegramShareUrl(link, `Race me in TYPE X! Room ${room.code}`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Share to Telegram
            </a>
          </div>
          {copied === 'failed' && <div className="lobby-code__link">{link}</div>}
        </div>

        <div className="lobby-settings">
          <div className="lobby-settings__head">
            <span className="lobby-settings__label">RACE SETTINGS</span>
            <span className="lobby-settings__note">{isHost ? 'you are the host' : 'only the host can change'}</span>
          </div>
          <Segmented
            label="Difficulty"
            options={DIFFICULTIES}
            value={room.settings.difficulty}
            onChange={(difficulty) => changeSettings({ difficulty })}
            tone="teal"
            surface="night"
            disabled={!isHost}
          />
          <div className="lobby-settings__row">
            <Segmented
              label="Time in seconds"
              options={DURATIONS}
              value={room.settings.duration}
              onChange={(duration) => changeSettings({ duration })}
              tone="teal"
              surface="night"
              disabled={!isHost}
            />
            <Segmented
              label="Language"
              options={LANGS}
              value={room.settings.lang}
              onChange={(lang) => changeSettings({ lang })}
              tone="teal"
              surface="night"
              disabled={!isHost}
            />
          </div>
        </div>
      </div>

      <div className="lobby__right">
        <div className="lobby__players-head">
          <h2 className="lobby__players-title">
            Players · {room.players.length} / {MAX_PLAYERS}
          </h2>
          {series.length > 0 && (
            <span className="lobby__series">series so far: {series.map((s) => `${s.name} ${s.wins}`).join(' · ')}</span>
          )}
        </div>
        <div className="lobby__seats">
          {Array.from({ length: MAX_PLAYERS }, (_, seat) => {
            const p = bySeat.get(seat);
            return p ? <PlayerCard key={p.uid} room={room} player={p} uid={uid} now={now} /> : <FreeSeat key={`free-${seat}`} seat={seat} />;
          })}
        </div>

        <div className="lobby-actions">
          <div className={cx('lobby-actions__row', !isHost && 'lobby-actions__row--single')}>
            <button
              type="button"
              className={cx('lobby-ready', me?.ready && 'lobby-ready--on')}
              aria-pressed={!!me?.ready}
              onClick={() => void setPlayerFlags(room.code, uid, { ready: !me?.ready }).catch(() => undefined)}
            >
              {me?.ready && <Icon name="check" size={20} strokeWidth={3} />}
              I'm ready
            </button>
            {isHost && (
              <Button tone="teal" size="lg" className="lobby-start" onClick={() => void startRace(room).catch(() => undefined)}>
                Start race · {ready.ready} of {ready.total} ready
              </Button>
            )}
          </div>
          <div className={cx('lobby-actions__hint', startsIn !== null && 'lobby-actions__hint--go')} role="status">
            {startsIn !== null
              ? `Everyone is ready · starting in ${startsIn}…`
              : isHost
                ? 'As host you can start now, or the race starts by itself 3 seconds after everyone is ready.'
                : 'The race starts by itself 3 seconds after everyone is ready, or when the host starts it.'}
          </div>
        </div>
      </div>
    </Stage>
  );
}
