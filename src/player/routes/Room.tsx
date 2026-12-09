import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { cleanName, loadName, saveName } from '../../lib/storage';
import { useRoom, useRoomPresence } from '../../realtime/hooks';
import { joinRoom, leaveRoom } from '../../realtime/rooms';
import { isExpired, isFull, parseRoomInput, playerOf, type Room as RoomData } from '../../rooms/room';
import { BackLink, Button, ButtonLink, Logo, Stage } from '../../ui';
import { useOnlineUser } from '../components/OnlineGate';
import { Lobby } from '../friend/Lobby';
import { Race } from '../friend/Race';
import { Results } from '../friend/Results';
import { useHostDuties } from '../friend/useHostDuties';
import { useServerNow } from '../../firebase/hooks';
import '../routes/Friend.css'; // name prompt reuses the Friend page's input + heading styles
import '../friend/friend.css';

function RoomNotice({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children?: ReactNode }) {
  return (
    <Stage label={title}>
      <div className="online-notice__top">
        <BackLink to="/friend">Friend match</BackLink>
        <Logo size={44} glow="soft" />
      </div>
      <div className="online-notice__body">
        <div className="online-notice__eyebrow">{eyebrow}</div>
        <h1 className="display online-notice__title">{title}</h1>
        <p className="online-notice__text">{text}</p>
        <div className="room-notice__actions">
          {children ?? (
            <ButtonLink to="/friend" tone="teal" size="lg" icon="arrowRight" align="between">
              Create or join a room
            </ButtonLink>
          )}
        </div>
      </div>
    </Stage>
  );
}

function NamePrompt({ code, onDone }: { code: string; onDone: (name: string) => void }) {
  const [name, setName] = useState('');
  const submit = () => {
    const clean = name.trim();
    if (clean) onDone(clean);
  };
  return (
    <RoomNotice eyebrow={`ROOM ${code}`} title="Your name" text="Your friends see this name in the room and on the podium.">
      <form
        className="room-name"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          className="friend-card__input room-name__input"
          aria-label="Your name"
          value={name}
          maxLength={24}
          placeholder="Type your name"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          onChange={(e) => setName(cleanName(e.target.value))}
        />
        <Button type="submit" tone="teal" size="lg" icon="arrowRight" disabled={!name.trim()}>
          Join room
        </Button>
      </form>
    </RoomNotice>
  );
}

/** Joined: lobby (06) → race (07) → results (08), driven by the room phase. */
function JoinedRoom({ room, uid }: { room: RoomData; uid: string }) {
  const navigate = useNavigate();
  const autoStartAt = useHostDuties(room, uid);
  const onLeave = () => {
    navigate('/friend');
    void leaveRoom(room, uid).catch(() => undefined);
  };
  const onHome = () => {
    navigate('/');
    void leaveRoom(room, uid).catch(() => undefined);
  };
  if (room.phase === 'countdown' || room.phase === 'running') {
    return <Race key={room.raceNo} room={room} uid={uid} />;
  }
  if (room.phase === 'results' && room.results.length > 0) {
    return <Results room={room} uid={uid} onLeave={onLeave} onHome={onHome} />;
  }
  return <Lobby room={room} uid={uid} autoStartAt={autoStartAt} onLeave={onLeave} />;
}

/** `#/room/:code` – joins the room (asks for a name first if needed) and shows it. */
export function Room() {
  const { code: rawCode = '' } = useParams();
  const code = parseRoomInput(rawCode);
  const user = useOnlineUser();
  const state = useRoom(code);
  const now = useServerNow(5000);
  const [name, setName] = useState(loadName);
  const [joinFailed, setJoinFailed] = useState(false);
  const joining = useRef(false);

  const room = state.status === 'ready' ? state.room : null;
  const me = room ? playerOf(room, user.uid) : undefined;
  const joined = !!me;
  useRoomPresence(code ?? '', user.uid, joined);

  const canJoin = !!room && !joined && !!name && !isExpired(room, now) && !isFull(room);
  useEffect(() => {
    if (!canJoin || !room || joining.current) return;
    joining.current = true;
    void joinRoom(room, user.uid, name)
      .then((ok) => setJoinFailed(!ok))
      .catch(() => setJoinFailed(true))
      .finally(() => {
        joining.current = false;
      });
  }, [canJoin, room, user.uid, name]);

  if (!code || state.status === 'missing') {
    return (
      <RoomNotice
        eyebrow={code ? `ROOM ${code}` : 'FRIEND MATCH'}
        title="Room not found"
        text="This room does not exist or has closed. Check the code, or create a new room."
      />
    );
  }
  if (state.status === 'error') {
    return <RoomNotice eyebrow={`ROOM ${code}`} title="Can't open room" text="Could not read the room. Check the internet and try again." />;
  }
  if (!room) {
    return (
      <Stage label="Opening room">
        <div className="online-notice__body online-notice__text">Opening room {code}…</div>
      </Stage>
    );
  }
  if (me) return <JoinedRoom room={room} uid={user.uid} />;
  if (isExpired(room, now)) {
    return <RoomNotice eyebrow={`ROOM ${code}`} title="Room closed" text="Rooms close by themselves after 1 hour. Create a new one." />;
  }
  if (isFull(room) || joinFailed) {
    return <RoomNotice eyebrow={`ROOM ${code}`} title="Room is full" text="This room already has 4 players. Ask a friend for a new room, or create your own." />;
  }
  if (!name) {
    return (
      <NamePrompt
        code={code}
        onDone={(n) => {
          saveName(n);
          setName(n);
        }}
      />
    );
  }
  return (
    <Stage label="Joining room">
      <div className="online-notice__body online-notice__text">Joining room {code}…</div>
    </Stage>
  );
}
