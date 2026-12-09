# TYPE X – DAY X typing arena

A typing game for the **IT Community DAY X** event.

- **Player site** (`index.html`): Solo practice, Friend match (online rooms for 2–4 players) and Cup duel
  (the two stand laptops race each other).
- **Admin site** (`admin.html`): stations, cups, bracket with random draw, live duel control.

Built with Vite + React + TypeScript, Firebase Realtime Database + Auth, hosted on GitHub Pages.
The full spec is in [`PLAN.md`](PLAN.md), the design in [`design/`](design/README.md).

---

## 1. Run it on your computer

You need **Node.js 22+**, **Java 21+** (for the Firebase emulators) and the Firebase CLI:

```powershell
npm install -g firebase-tools
npm install
copy .env.example .env.local      # emulator mode, no real Firebase needed
```

Then use three terminals:

| Terminal | Command | What it does |
|---|---|---|
| 1 | `npm run emulators` | Local Firebase (database + login). Wait for **"All emulators ready"**. |
| 2 | `npm run seed` | Creates the test admin `admin@typex.test` / `typex-admin`. **Run it again after every emulator restart** (the emulator forgets everything when it stops). |
| 3 | `npm run dev` | The site: player at <http://localhost:5173/>, admin at <http://localhost:5173/admin.html> |

- Emulator data browser: <http://localhost:4000> → Realtime Database.
- Several players on one computer: open more **tabs**. In emulator mode every tab is its own player.
- Other commands: `npm run test` (unit tests), `npm run test:rules` (security rules tests; stop
  `npm run emulators` first, it needs port 9000), `npm run build` (production build into `dist/`).

---

## 2. Set up the real Firebase project (once)

All in the [Firebase console](https://console.firebase.google.com/). The free **Spark** plan is enough
(the event needs far fewer than 100 simultaneous connections).

1. **Create a project**, e.g. `typex-dayx`. Google Analytics is not needed.
2. **Authentication** → *Get started* → *Sign-in method*: enable **Anonymous** and **Email/Password**.
3. **Authentication → Users → Add user**: the organiser's email + a strong password.
   Copy the **User UID** shown in the list.
4. **Realtime Database** → *Create database* → location **europe-west1** (closest to Tashkent) →
   start in **locked mode**.
5. In the database **Data** tab, add the admin by hand: click **+** on the root, key `admins`,
   then inside it key = the User UID from step 3, value `true` (boolean).
6. **Project settings → General → Your apps → Web (`</>`)**: register an app (no hosting).
   Keep the config it shows open; you need `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`.
7. **Authentication → Settings → Authorized domains → Add domain**: `<your-github-username>.github.io`.
8. **Deploy the security rules** from this folder (the rules are in `database.rules.json`):

   ```powershell
   firebase login
   firebase deploy --only database --project <your-project-id>
   ```

   Run this again whenever `database.rules.json` changes.

**Test locally with the real project (optional):** in `.env.local` set `VITE_USE_EMULATORS=false` and fill
in the five `VITE_FIREBASE_*` values from step 6. Never commit `.env.local`.

---

## 3. Publish on GitHub Pages

1. Create a GitHub repository (e.g. `typex`) and push this project to `main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → Variables tab → New repository variable**, five times:

   | Name | Value |
   |---|---|
   | `VITE_FIREBASE_API_KEY` | `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_DATABASE_URL` | `databaseURL` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

   The web config is not secret (security comes from the database rules), so Variables are fine.
4. **Actions → Deploy to GitHub Pages → Run workflow** (or push to `main`). Every push to `main` tests,
   builds and publishes automatically.
5. The site is at `https://<username>.github.io/<repo>/`, the admin at `…/<repo>/admin.html`.

The workflow also runs the security rules tests in a separate job. It never blocks publishing, but a
red X on that job means: check `database.rules.json` before the event.

---

## 4. Event-day checklist

**The day before**
- [ ] Open the live site on two laptops and play a **Friend match** (checks internet, Firebase, typing).
- [ ] Sign in to the admin site on the third device (phone or laptop).

**At the stand, before the first duel**
- [ ] Both stand laptops: **Chrome**, keyboard layout **English (US)**, sleep **off**, notifications **off**,
      sound on (or muted on purpose: speaker button bottom-left).
- [ ] Phone hotspot with internet; all three devices connected.
- [ ] Admin → **Cups** → create the cup (players 4 / 8 / 16, difficulty, time, language, pairing).
      **Do this first:** creating a cup makes a **new cup code**, which disconnects the laptops.
- [ ] Admin → **Stations**: the cup code is shown in big letters.
- [ ] Each laptop: Home → **Cup duel** → type the code → pick seat **A** on one, **B** on the other.
      Then press **F11** (fullscreen).
- [ ] Stations page: both **ONLINE**, press **Identify** to check which is which.
- [ ] **Run test duel** (15 s), play it. The checklist shows **4 of 4 done**.

**During the cup**
1. Two players arrive → **Bracket** → *Add a duel* (A / B names) → they take the next free slot.
   You don't need all names at the start.
2. Press **Start** on the duel card → **Live match** → **Start duel** when both have hands on the keyboard.
3. The result goes into the bracket by itself. Next duel: **Start next duel** on the Live page.
4. **Tie** → press **Rematch**. A laptop dropped out mid-duel → **Restart duel**.
5. Fewer players than slots → *Not enough players? Close round 1* (an odd winner gets a free pass).
6. Round finished → **Draw semi-finals / final** → *Shuffle again* if you like → **Confirm draw**.
7. After the final both laptops show the **champion** screen.

**If something goes wrong**
- A laptop refreshed or lost Wi-Fi: it reconnects to its seat by itself. If not, type the code again.
- Red "Connection lost" banner: wait; it reconnects automatically when the internet is back.
- No internet at all: **Solo** mode works offline. Let people practise while you fix the hotspot.
- Never show prizes on screen (prizes are handled offline).

---

## 5. Troubleshooting (development)

- **Admin login says "Wrong email or password" locally**: the emulator was restarted and forgot the
  admin. Run `npm run seed` again.
- **Blank page / "Firebase App named '[DEFAULT]' already exists"** after editing Firebase code: hot
  reload kept the old Firebase app. Reload the page fully (Ctrl+R).
- **`npm run emulators` fails**: Java 21+ must be installed and on `PATH` (`java -version`).
- **Looking at emulator data with curl**: the app uses the namespace `demo-typex-default-rtdb` (the only
  one with the security rules applied), e.g.
  `http://127.0.0.1:9000/live.json?ns=demo-typex-default-rtdb`.

---

## 6. Project layout

```
src/engine      typing engine, metrics, ranks, ghost (pure, tested)
src/content     race texts + seeded generator (pure, tested)
src/rooms       friend-room logic (pure, tested)
src/cup         live duel + bracket logic (pure, tested)
src/firebase    Firebase init, auth, server clock, presence
src/realtime    every database read/write (rooms, stations, live, cups)
src/player      player site (routes, friend/, station/, components/)
src/admin       admin site (routes, components, live referee)
src/ui          shared components (Button, Segmented, Stage, Ring, …)
content/texts.json   race texts (EN / UZ × easy / average / hard)
database.rules.json  security rules (tests in tests/rules)
```
