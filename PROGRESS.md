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
- [x] Typing engine (normalisation, metrics, per-key timing) + tests
- [x] Text generator (seeded, easy/average/hard, EN/UZ) + tests
- [x] Solo setup (02), typing (03), result (04), ranks, ghost caret, localStorage

## Phase 3 – Firebase layer
- [x] Firebase init + emulator switch, anonymous auth, admin login
- [x] Server clock offset, presence, connection banner
- [x] Rules v1 + rules tests

## Phase 4 – Friend match
- [x] Create / join / invite link, full room, cleanup of old rooms
- [x] Lobby: seats, host settings, ready, auto-start
- [x] Synced race, results, podium, series, rematch, host hand-over
- [x] Engine: Monkeytype-style typing (wrong letters turn red, Backspace fixes, Space skips a word, correct words lock)

## Phase 5 – Stations + live duel
- [x] Station connect / connected / identify / auto-reconnect
- [x] Admin Stations page + test duel
- [x] `/live` flow: player screens 11–15, admin Live page

## Phase 6 – Cup bracket
- [x] bracket.ts + tests (add-as-you-go, draw, fast mode, byes, ties)
- [x] New cup, Bracket page, Start queued match, results into bracket
- [x] Draw modal, champion screen (16)
- [x] Fix: emulator dev now uses the rules-protected `demo-typex-default-rtdb` (before, local dev ran without rules)

## Phase 7 – Polish
- [x] Sounds + mute, confetti, reduced motion
- [x] Focus handling, empty/error/offline states
- [x] Responsive checks (1280×720, 1024 wide), Uzbek texts, performance
- [x] Results right after time is up (final writes; host/referee react to data, not only a timer)

## Phase 8 – Deploy + docs
- [x] GitHub Actions → Pages (`.github/workflows/deploy.yml`: test, build, deploy; rules tests as a separate job)
- [x] README: Firebase setup steps + event-day checklist
- [x] Final rules, clean build (deploying the rules to the real project: README §2 step 8, needs the user's Firebase login)

## Extra – Brand theme switch (before the brand reveal)
- [x] Two colour themes in `tokens.css`: classic (old green/white, default) and brand (new cyan/purple)
- [x] Green copies of the logo (`public/*-classic.png`), logo + favicon follow the theme
- [x] Admin → Settings → one button switches every screen (REST poll every 5 s, `theme` node in the rules)

## Extra – Phone layout
- [x] Stage phone mode (< 900 px wide or < 500 px high): no zoom, scrolling one-column layout; laptops unchanged
- [x] Phone layouts: Home, Solo setup / typing / result, Friend create-join / name prompt / lobby / race / results
- [x] Phone keyboards: hidden field read through `diffInput` on touch devices, "Tap here to type", Setup/Restart buttons
- [x] Cup duel on a phone: "Laptops only" notice
- [ ] Try one round on a real Android phone and a real iPhone (can't be tested here)
