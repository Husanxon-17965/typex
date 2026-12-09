# TYPE X — build plan

A typing-game website for the **IT Community DAY X** event (Tashkent, December 2026).
This file is the single source of truth for what to build. Read it fully before writing code.
The visual design is in `design/` (see `design/README.md`). Follow it closely.

---

## 0. How to work on this project (for Claude Code)

1. Read, in this order: `CLAUDE.md`, this `PLAN.md`, `PROGRESS.md`, `design/README.md`.
2. Open **every** PNG in `design/screens/` and the matching HTML in `design/html/`.
   The HTML files hold the exact colours, sizes, spacing and copy. The PNGs show how they look.
3. Before Phase 1, reply with a short summary of the plan and any questions. Then wait for the user's OK.
4. Work **one phase at a time** (section 14). After each phase:
   - run `npm run test` and `npm run build`; both must pass,
   - tick the boxes in `PROGRESS.md`,
   - `git commit` with a clear message (`feat: phase 2 – solo mode`),
   - tell the user exactly what to try in the browser to check it.
5. Never put secrets in git. Firebase web config goes in `.env.local` (git-ignored). Note: Firebase
   web config is not secret by itself; security comes from the database rules in section 8.
6. Ask the user only when blocked (e.g. you need the real Firebase config). Use the Firebase
   **emulators** for all development and tests so nothing depends on the real project.
7. The user works on **Windows** (PowerShell, WebStorm). Keep scripts cross-platform (no bash-only npm scripts).

---

## 1. Product summary

Two websites in one repo, one Vite build:

| Site | File | Who uses it |
|---|---|---|
| **Player site** | `index.html` | Anyone: at the stand on the event laptops, or at home |
| **Admin site** | `admin.html` | Only the organiser (login required) |

### Player site has 3 modes
1. **Solo** – practise alone, no ranking. Pick difficulty (Easy / Average / Hard), time (15 / 30 / 60 / 120 s),
   language (EN / UZ). Detailed result screen. Works **offline** (no Firebase needed).
2. **Friend match** – online room for 2–4 players from anywhere. Create a room → 4-character code + invite link →
   friends join → everyone taps Ready → synced race → podium → rematch. No admin. Rooms auto-delete after 1 hour.
3. **Cup duel** – event mode. The two stand laptops connect as **Station A** and **Station B** using a cup code
   shown in the admin site. The admin loads duels and starts them; both laptops start at the same moment.

### Admin site
Stations (which laptops are connected), create a cup (4 / 8 / 16 players), bracket with **add-as-you-go**
first round, live match control, random draw for the next round, champion.

### Out of scope
Prizes are handled offline: never show prizes on any screen. No public leaderboard. No user accounts for players.

---

## 2. Design

- `design/screens/*.png` – picture of every screen (1440×900; style kit 1440×1080).
- `design/html/*.html` – static HTML of the same screens with all inline styles. Copy values from here.
- `design/assets/dayx-logo.png` – the event logo. Copy into `public/` and use it.
- Colour tokens, fonts and components: `design/screens/22-style-kit.png` and `design/README.md`.

**Rules**
- Match layout, colours, type scale and copy. Build reusable components instead of copying inline styles 1:1
  (tokens in `src/styles/tokens.css` as CSS variables).
- Primary target: laptop screens 1366–1920 wide. Must still work at 1280×720 and be usable down to 1024 wide.
  Player screens scale; nothing may be cut off. Admin is a normal responsive page (sidebar collapses under 1100px).
- Fonts: **Archivo** (variable, uses `font-stretch` 66–75% for headlines, weight 900) and **JetBrains Mono** (race text).
  Self-host them with `@fontsource-variable/archivo` and `@fontsource/jetbrains-mono` (already installed) so
  they also work offline.
- Animations from the design: segmented ring rotation, blinking caret, live dot. Respect `prefers-reduced-motion`.
- Icons: inline SVG (stroke style, as in the design). No emoji in UI.
- Accessibility: real buttons/links/inputs with labels, visible focus ring (cyan), text contrast ≥ 4.5:1.

---

## 3. Tech stack

- **Vite + React 18/19 + TypeScript (strict)**, multi-page build (`index.html`, `admin.html`).
- **react-router-dom** with `HashRouter` (works on GitHub Pages without server rewrites).
- **Firebase JS SDK (modular)**: Realtime Database + Auth. Free **Spark** plan.
- **Vitest** for unit tests (engine, text generator, bracket logic, room logic). `@testing-library/react` for a few component tests.
- No CSS framework. Plain CSS modules or one CSS file per component + `tokens.css`.
- Hosting: **GitHub Pages** via GitHub Actions. Firebase hosting is NOT used.

### Folder structure (target)
```
public/                 dayx-logo.png, favicon
src/
  styles/               tokens.css, base.css, fonts.ts
  ui/                   Button, Chip, Segmented, Panel, Ring, BarProgress, Logo, Sidebar, Kbd, Dot ...
  engine/               typing.ts (state machine), metrics.ts, keys.ts (per-key timing), ranks.ts, ghost.ts  (+ tests)
  content/              texts.ts (loads /content/texts.json), generator.ts (+ tests)
  firebase/             app.ts (init + emulator switch), auth.ts, clock.ts (server offset), presence.ts
  realtime/             rooms.ts, stations.ts, live.ts, cups.ts (all DB reads/writes live here)
  cup/                  bracket.ts (pure logic) (+ tests)
  player/               main.tsx, App.tsx, routes/ (Home, Solo*, Friend*, Station*), components/
  admin/                main.tsx, App.tsx, routes/ (Login, Stations, NewCup, Bracket, Live, Draw), components/
content/texts.json      race texts (EN/UZ × easy/average/hard) – given, see section 6
design/                 design export (read-only reference)
```

---

## 4. Routes

### Player (`index.html`)
| Route | Screen (design file) |
|---|---|
| `#/` | 01-player-home |
| `#/solo` | 02-solo-setup |
| `#/solo/play` | 03-solo-typing |
| `#/solo/result` | 04-solo-result |
| `#/friend` | 05-friend-create-or-join |
| `#/room/:code` | 06 lobby → 07 race → 08 result (one route, state-driven) |
| `#/station` | 09 connect → 10 connected → 11 match ready → 12 countdown → 13 duel → 14 win / 15 knocked out / 16 champion (one route, driven by `/live` in the DB) |

The player's name is asked once (home header "Your name") and kept in `localStorage`.

### Admin (`admin.html`)
| Route | Screen |
|---|---|
| `#/login` | simple login card in the same style (email + password) |
| `#/stations` | 17-admin-stations (default after login) |
| `#/cups/new` | 18-admin-new-cup |
| `#/bracket` | 19-admin-bracket |
| `#/live` | 20-admin-live-match |
| draw | 21-admin-random-draw is a modal on `#/bracket` |

---

## 5. Typing engine (shared by all modes) – `src/engine/`

Pure TypeScript, no React, fully unit-tested.

**Input rules**
- **Stop-on-error**: a wrong key does not advance the cursor. It counts as a keystroke, flashes the current
  character red (350 ms) and shakes the text 5px. The cursor waits for the correct key.
- Count only printable single-character keys. Ignore Ctrl/Alt/Meta combos, Tab (Tab = restart in solo), Esc (back).
- Normalise apostrophes and quotes from the text AND the keyboard: `‘ ’ ʻ ʼ \` ´` → `'`, `“ ”` → `"`, `– —` → `-`.
  (Uzbek o' g' must work with the normal apostrophe key.)
- Block paste, drop, context menu and autocorrect (`spellcheck=false`, `autocomplete=off`) in the typing area.
- Capture keys on a hidden focused input; re-focus on click. Show "Click here to focus" overlay when focus is lost.

**Metrics** (all from timestamps; `elapsed` = finish time if finished, else time limit)
- `wpm` = (correct characters ÷ 5) ÷ minutes.
- `raw` = (all keystrokes ÷ 5) ÷ minutes.
- `accuracy` = correct keystrokes ÷ all keystrokes (0–100%).
- `score` = round(wpm × accuracy/100). **Winner = highest score**; tie-break accuracy, then wpm; still equal = tie.
- `consistency` = clamp(100 − coefficient of variation of the per-second raw speed × 100, 0, 100).
- Per-second samples of wpm and raw for the chart. Error timestamps for the × markers.
- Per-key timing: time between the previous correct key and this correct key, averaged per character
  (≥ 3 samples). "Slowest keys" = top keys by average time; heat levels 0–3 for the keyboard view.
- Live stats for the HUD every 250 ms.

**Ranks** (shown in solo result): Turtle < 20, Human 20–39, Developer 40–59, Hacker 60–79, Machine ≥ 80 WPM.

**Ghost caret (solo)**: save the best run (by score) for each `difficulty+time+lang` in `localStorage` as
"correct characters at each 100 ms". While typing, draw a purple caret at the ghost's position. Toggle in setup.

**Solo storage**: personal best per settings, last 20 results, tests today (all `localStorage`). Never sent to Firebase.

---

## 6. Texts – `content/texts.json` (provided) + `src/content/generator.ts`

`texts.json` = `{ en: { easy: string[] (words), average: string[] (sentences), hard: string[] (lines) }, uz: {...} }`.

- **Easy**: random common words, lowercase, no punctuation, joined by spaces.
- **Average**: shuffled sentences with capitals and punctuation.
- **Hard**: mix ~50/50 of code lines and sentences with numbers/symbols.
- Length: at least `duration/60 × 1100` characters (enough for 220 WPM), so nobody runs out of text.
- Use a **seeded RNG** (`mulberry32(seed)`): for shared races the host/admin stores the generated text in the DB
  so every player gets exactly the same string.
- Normalise the text with the same function as the keyboard input.

---

## 7. Realtime (Firebase Realtime Database)

### Why this setup
GitHub Pages only serves static files, so live sync uses Firebase RTDB (free Spark plan, max 100 simultaneous
connections – plenty for the event). Players never need an account: every device signs in with **Anonymous Auth**
to get a stable `uid`. The admin signs in with **Email/Password** (one account created by the user in the console).

### Clock sync (critical for fair starts)
Read `.info/serverTimeOffset` once connected; `serverNow() = Date.now() + offset`.
A race start is written as `startAt = serverNow() + 3000` (3-2-1 countdown). Every client starts typing when its
`serverNow() >= startAt`; ends at `endAt = startAt + duration`. Never trust local clocks directly.

### Data model
```
admins/{uid}: true                                  // set by hand in the console
config/cup: { code: "DX-4821", cupId, updatedAt }   // current cup code shown on Stations page

stations/{seat: "A"|"B"}: {
  uid, deviceLabel ("Chrome on Windows"), joinedAt, online: bool, lastSeen,
  ping, clockOffset, identifyAt                     // identifyAt → that laptop flashes its big letter for 3 s
}

live: {                                              // the one duel on the stand laptops
  mode: "cup" | "test",
  cupId, matchId, roundName,
  names: { A, B },
  difficulty, duration, lang, text, seed,
  phase: "idle" | "ready" | "countdown" | "running" | "results",
  startAt, endAt,
  progress: { A: { correct, keys, goodKeys, finishedAt, wpm, acc }, B: {...} },
  results: { A: Stats, B: Stats, winner: "A"|"B"|null, tie: bool }
}

cups/{cupId}: { name, size, difficulty, duration, lang, pairing: "draw"|"fast",
                status: "open"|"done", createdAt, champion }
cups/{cupId}/matches/{matchId}: { round, slot, a, b, status: "empty"|"queued"|"live"|"done",
                                  winner, scoreA, scoreB, statsA, statsB, finishedAt }
cups/{cupId}/log/{pushId}: { at, text }              // activity feed on the Live page

rooms/{CODE}: { createdAt, hostUid, settings: { difficulty, duration, lang },
                phase: "lobby"|"countdown"|"running"|"results",
                raceNo, text, seed, startAt, endAt,
                series: { [uid]: wins } }
rooms/{CODE}/players/{uid}: { name, color, seat, ready, online, joinedAt, wantsRematch }
rooms/{CODE}/progress/{uid}: { correct, keys, goodKeys, finishedAt, wpm, acc }
rooms/{CODE}/results/{raceNo}: [{ uid, name, wpm, acc, score, place }]
```

### Presence
On connect: `onDisconnect().update({ online: false, lastSeen: serverTimestamp() })` for the station or room player,
then set `online: true`. Listen to `.info/connected` and redo it after every reconnect.

### Progress writes
Throttle to max 5 writes/second per player, plus one final write. Results are computed from final stats:
- Cup: the **admin client** writes `results` when both finished or at `endAt + 1500 ms`, then updates the bracket.
- Rooms: the **host** writes results the same way. If the host goes offline, the online player with the oldest
  `joinedAt` becomes host (transaction on `hostUid`).

### Room codes
4 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L). Create with a transaction so codes never clash.
Invite link: `<site>/#/room/K7P2`. Max 4 players; 5th sees "Room is full".
When creating a room, delete rooms whose `createdAt` is older than 1 hour (there is no server to do it).

---

## 8. Security rules (`database.rules.json`)

Write real rules and test them with the emulator (`@firebase/rules-unit-testing` is fine to add). Intent:
- `admins`: read own entry only; nobody writes from the client.
- `config`, `cups`, `live` (except `live/progress/{seat}`): read for authenticated users; write only if `admins/$uid === true`.
- `live/progress/{seat}`: write only by the uid stored in `stations/{seat}/uid`.
- `stations/{seat}`: a device may claim a free seat (or its own seat) only if it sends the correct current cup code
  (store a hash or check `config/cup/code` equality in rules); admin may delete.
- `rooms/{code}`: any authenticated user can create a new room; `players/{uid}` and `progress/{uid}` writable only by that uid;
  room-level fields writable only by `hostUid`; validate types and sizes (names ≤ 24 chars, max 4 players).
- Everything else denied.

---

## 9. Cup logic – `src/cup/bracket.ts` (pure, unit-tested)

- `createCup(size: 4|8|16)` → rounds; round 1 has `size/2` empty slots; later rounds empty.
- **Add as you go**: `addDuel(cup, nameA, nameB)` puts the pair into the **first empty round-1 slot** (status `queued`).
  The admin does not need all names first. Names can be edited while `queued`.
- Starting a queued match is manual (admin presses Start). Only one match can be `live` at a time (one pair of laptops).
- `recordResult(match, statsA, statsB)` → winner (tie → status stays `queued`, admin gets "Rematch").
- **Next round, draw mode (default)**: when every match of the round is `done`, "Draw <round>" unlocks →
  `drawRound(cup, round, rng)` shuffles the winners and fills the next round's slots. Animated draw modal
  (screen 21) with "Shuffle again" and "Confirm draw". Players see their next opponent after confirm.
- **Fast mode**: as soon as two winners of the same round are free, pair them in the next empty slot of the next round.
- **Not enough players**: "Close round 1" button: remaining empty slots are removed; with an odd number of winners
  one random winner gets a bye (marked "free pass").
- Final winner → `cups/{id}.champion`, all screens show 16-cup-champion.
- Round names: Final, Semi-final, Quarter-final, Round of 16.

---

## 10. Screen behaviour notes

**Player**
- 01 Home: name field (saved), personal best chip (solo, this laptop), 3 mode cards.
- 02 Solo setup: selections remembered; Enter starts.
- 03 Solo typing: focus mode (hide extra UI after first key), timer bar, live WPM/acc, ghost caret, Tab restart, Esc back.
- 04 Solo result: big WPM, PB badge (+diff), accuracy, rank, chart (SVG, no chart library needed), stats row,
  slowest-keys keyboard, Try again (Tab), Change settings, Home.
- 05 Friend: create (name) / join (4 boxes, auto-advance, paste a full link also works).
- 06 Lobby: code, Copy invite link, Share to Telegram (`https://t.me/share/url?url=...&text=...`), seats (2–4, colours
  cyan / purple / teal / ice), host-only settings, Ready toggle, host Start, auto-start 3 s after all ready, series score.
- 07 Race: lanes with position, all players' named carets on the text, connection status.
- 08 Result: podium, series, Rematch (starts when everyone taps it), Change settings (back to lobby), Leave.
- 09/10 Station: enter cup code, pick seat A/B (taken seats disabled), connected status incl. "Admin offline · waiting",
  auto-reconnect to the saved seat after refresh, "Test with Friend match", "Change seat". Identify → full-screen flash.
- 11–16 Cup screens follow `/live.phase`. 14 says which round is next; 15 offers solo practice; 16 shows the path.

**Admin**
- Login → Stations. Show the cup code large; "New code" (disconnects stations); per seat: online, device, ping,
  clock offset, Identify, Remove. Checklist + "Run test duel" (15 s, mode `test`, never touches the bracket).
- New cup: name, size, default difficulty/time/lang, pairing mode. Creating a cup also creates a fresh cup code.
- Bracket: add-a-duel form (A/B names → next free slot), bracket columns, match states (done / live / queued / empty /
  awaiting draw), Start on a queued match, Draw button with lock reason, champion slot.
- Live: names, timer, both players' bars and stats, Restart duel, Stop, Up next with Start (unlocked when finished),
  activity log.

**Sounds & celebration**: short synth beeps for 3-2-1-GO (Web Audio), confetti on win/PB/champion, mute toggle.

---

## 11. Offline & failure handling
- Solo works without internet (service worker not required; just no Firebase calls in solo).
- Show a red "Connection lost — reconnecting…" banner when `.info/connected` is false.
- If a station disconnects during a live duel, the admin sees it and can Restart the duel.
- If Firebase config is missing, Friend/Cup cards show "Online modes not configured" instead of crashing.

---

## 12. Environment & commands
- `.env.local` (from `.env.example`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`,
  `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_USE_EMULATORS=true|false`.
- With `VITE_USE_EMULATORS=true` connect to the database emulator (9000) and auth emulator (9099), project `demo-typex`.
- Scripts (in `package.json`): `dev`, `build`, `preview`, `test`, `emulators` (`firebase emulators:start`).
- Local multi-player testing: open `http://localhost:5173/` in two browser windows (one normal, one incognito) =
  two "laptops", and `http://localhost:5173/admin.html` in a third.

---

## 13. Deployment (Phase 8)
- `vite.config.ts` `base: './'`.
- `.github/workflows/deploy.yml`: on push to `main` → `npm ci`, `npm run test`, `npm run build` → deploy `dist` with
  `actions/deploy-pages`. Firebase values come from GitHub repo **Variables** (`VITE_FIREBASE_*`).
- README steps for the user: create Firebase project, enable Realtime Database + Anonymous + Email/Password auth,
  create the admin user, add `admins/<uid>: true`, deploy rules (`firebase deploy --only database`), add
  `<username>.github.io` to Auth → authorized domains, set repo Variables, enable Pages (source: GitHub Actions).

---

## 14. Phases (do them in order)

**Phase 0 – Read & confirm.** No code. Summarise, ask questions, wait for OK.

**Phase 1 – Foundation.** Tokens, fonts, base styles, both entry points, routers, layout shells, all shared UI components
(Button, Chip, Segmented, Panel, Ring, BarProgress, Logo, Kbd, Dot, Sidebar), a hidden `#/kit` page showing them.
✅ Home screen matches 01 pixel-close; admin shell with sidebar renders.

**Phase 2 – Engine + Solo.** Engine, metrics, generator, ranks, ghost, solo screens 02–04, local storage. Unit tests for
engine, metrics, generator. ✅ Full solo loop works offline; tests pass.

**Phase 3 – Firebase layer.** Init with emulator switch, anonymous auth, admin login page, clock offset, presence,
connection banner, rules v1 + rules tests. ✅ Emulator runs; two windows see each other online.

**Phase 4 – Friend match.** Rooms create/join/link, lobby, ready/auto-start, synced race, results, rematch, series,
host hand-over, cleanup, full room. ✅ Three windows can play several races in a row.

**Phase 5 – Stations + live duel.** Station connect/connected/identify, admin Stations page, test duel, `/live` flow,
player screens 11–15, admin Live page. ✅ Admin runs a test duel on two windows; both start within 50 ms.

**Phase 6 – Cup bracket.** bracket.ts + tests, New cup, Bracket page, add-as-you-go, start queued match, results into
bracket, draw modal, fast mode, close round/byes, tie rematch, champion screen 16. ✅ An 8-player cup can be
played start to finish with players added two at a time.

**Phase 7 – Polish.** Sounds + mute, confetti, reduced motion, focus handling, empty/error states, responsive checks
(1280×720, 1024 wide), Uzbek texts check, performance (no jank while typing at 150 WPM).

**Phase 8 – Deploy + docs.** Workflow, README (setup + event-day checklist), final rules, `npm run build` clean.

---

## 15. Event-day checklist (put into README in Phase 8)
- Both stand laptops: Chrome, keyboard layout **English (US)**, sleep off, notifications off, fullscreen (F11).
- Phone hotspot with internet; open admin site on a third device; Stations page → both laptops online → test duel.
- Spare: Solo mode works offline if the internet fails.
