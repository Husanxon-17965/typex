# TYPE X – notes for Claude Code

Typing game for the IT Community **DAY X** event: player site (Solo / Friend match / Cup duel) and admin site.
Stack: Vite + React + TypeScript, Firebase Realtime Database + Auth, hosted on GitHub Pages.

## Start of every session
1. Read `PLAN.md` (full spec), `PROGRESS.md` (what is done), `design/README.md` (screen index).
2. For any screen you touch, open its PNG in `design/screens/` and its HTML in `design/html/` first.
3. Continue with the first unchecked item in `PROGRESS.md`.

## Rules
- Work phase by phase (PLAN.md §14). At the end of each phase: `npm run test` + `npm run build` must pass,
  tick `PROGRESS.md`, commit, and tell the user what to check in the browser.
- Match the design: colours, type, spacing, copy. Tokens live in `src/styles/tokens.css`.
- TypeScript strict, no `any`. Keep logic pure and tested (`src/engine`, `src/cup`, `src/content`).
- All database access goes through `src/realtime/*`. Never call Firebase from components directly.
- Develop against the Firebase emulators (`VITE_USE_EMULATORS=true`). Never commit `.env.local`.
- Never show prizes on screen. Solo results stay in localStorage only.
- The user is on Windows + PowerShell: npm scripts must be cross-platform.
- Ask before adding a big dependency. Small, well-known packages are fine.

## Commands
- `npm run dev` – player at http://localhost:5173/ , admin at http://localhost:5173/admin.html
- `npm run emulators` – Firebase database + auth emulators (needs Java 21+)
- `npm run seed` – test admin in the emulators (run again after every emulator restart)
- `npm run test:rules` – security rules tests (starts its own emulator; stop `npm run emulators` first)
- `npm run test` – Vitest
- `npm run build` – production build into `dist/`
- Deploy: push to `main` → GitHub Actions publishes to Pages (setup steps in README.md)
