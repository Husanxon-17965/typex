# Progress

Tick items as they are finished (`- [x]`). Claude: update this file at the end of every phase.

## Phase 0 – Read & confirm
- [x] Read PLAN.md, CLAUDE.md, design/README.md, all screens
- [x] Summary + questions sent to the user, OK received

## Phase 1 – Foundation
- [x] Tokens, fonts (self-hosted), base styles
- [x] Player + admin entry points, HashRouter, layout shells
- [x] Shared UI components + hidden `#/kit` page
- [x] Home screen (01) matches the design

## Phase 2 – Engine + Solo
- [ ] Typing engine (stop-on-error, normalisation, metrics, per-key timing) + tests
- [ ] Text generator (seeded, easy/average/hard, EN/UZ) + tests
- [ ] Solo setup (02), typing (03), result (04), ranks, ghost caret, localStorage

## Phase 3 – Firebase layer
- [ ] Firebase init + emulator switch, anonymous auth, admin login
- [ ] Server clock offset, presence, connection banner
- [ ] Rules v1 + rules tests

## Phase 4 – Friend match
- [ ] Create / join / invite link, full room, cleanup of old rooms
- [ ] Lobby: seats, host settings, ready, auto-start
- [ ] Synced race, results, podium, series, rematch, host hand-over

## Phase 5 – Stations + live duel
- [ ] Station connect / connected / identify / auto-reconnect
- [ ] Admin Stations page + test duel
- [ ] `/live` flow: player screens 11–15, admin Live page

## Phase 6 – Cup bracket
- [ ] bracket.ts + tests (add-as-you-go, draw, fast mode, byes, ties)
- [ ] New cup, Bracket page, Start queued match, results into bracket
- [ ] Draw modal, champion screen (16)

## Phase 7 – Polish
- [ ] Sounds + mute, confetti, reduced motion
- [ ] Focus handling, empty/error/offline states
- [ ] Responsive checks (1280×720, 1024 wide), Uzbek texts, performance

## Phase 8 – Deploy + docs
- [ ] GitHub Actions → Pages
- [ ] README: Firebase setup steps + event-day checklist
- [ ] Final rules deployed, clean build
