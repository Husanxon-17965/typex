# Design export – TYPE X (DAY X edition)

Every screen exists twice:
- `screens/NN-name.png` – what it looks like (1440×900, style kit 1440×1080)
- `html/NN-name.html` – static HTML with all inline styles. **Use it for exact values** (colours, sizes, spacing, copy).
  Open it in a browser to see it live. Links between screens work.

These are static snapshots: buttons do nothing, and numbers/names are examples. Real behaviour is in `PLAN.md`.

## Screens

| # | File | Screen | Route |
|---|---|---|---|
| 01 | player-home | Home: name, 3 modes (Solo / Friend match / Cup duel) | `#/` |
| 02 | solo-setup | Solo: difficulty, time, language, extras | `#/solo` |
| 03 | solo-typing | Solo: typing with ghost caret | `#/solo/play` |
| 04 | solo-result | Solo: WPM, PB, rank, chart, stats, slowest keys | `#/solo/result` |
| 05 | friend-create-or-join | Friend: create room / join with code | `#/friend` |
| 06 | friend-lobby | Friend: room code, share, seats, settings, ready | `#/room/:code` |
| 07 | friend-race | Friend: live race, 3 players | `#/room/:code` |
| 08 | friend-result | Friend: podium, series, rematch | `#/room/:code` |
| 09 | cup-connect-station | Cup: enter cup code, pick seat A/B | `#/station` |
| 10 | cup-station-connected | Cup: connected, admin offline/waiting | `#/station` |
| 11 | cup-match-ready | Cup: names VS, settings, rules, road to cup | `#/station` |
| 12 | cup-countdown | Cup: 3-2-1 in the ring | `#/station` |
| 13 | cup-duel-live | Cup: duel with opponent caret | `#/station` |
| 14 | cup-you-win | Cup: winner, through to next round | `#/station` |
| 15 | cup-knocked-out | Cup: GG screen, practise solo | `#/station` |
| 16 | cup-champion | Cup: champion with path | `#/station` |
| 17 | admin-stations | Admin: cup code, seats online, checklist, test duel | admin `#/stations` |
| 18 | admin-new-cup | Admin: create cup (4/8/16, defaults, pairing) | admin `#/cups/new` |
| 19 | admin-bracket | Admin: add duel form + live bracket | admin `#/bracket` |
| 20 | admin-live-match | Admin: live duel control, up next, activity | admin `#/live` |
| 21 | admin-random-draw | Admin: draw modal for next round | modal on `#/bracket` |
| 22 | style-kit | Colours, type, shapes, components | – |

## Tokens

| Token | Value | Use |
|---|---|---|
| `--night` | `#000000` | page background |
| `--panel` | `#05070C` | cards |
| `--panel-2` | `#0A0D14` | inputs, inner blocks |
| `--line` | `#1C2230` | borders |
| `--line-2` | `#2A3244` | dashed / empty slots |
| `--cyan` | `#2BE4F3` | player A, primary actions (text on it: `#00141A`) |
| `--ice` | `#CFF7FF` | highlights |
| `--purple` | `#8F4BFF` | player B fills (small text on dark: `#A979FF`) |
| `--teal` | `#16A99C` | friend mode, online, success (text: `#2FD3C2`, on it: `#001A17`) |
| `--alert` | `#FF4D6D` | live, errors, stop (text: `#FF8DA1`) |
| `--amber` | `#FFB547` | waiting / warning |
| `--text` | `#F2FBFF` | main text |
| `--text-2` | `#C4CCDA` | body text |
| `--muted` | `#8A93A6` | labels |
| `--faint` | `#5D6578` | hints |
| `--upcoming` | `#3E4658` | not-yet-typed race text |

Fonts: **Archivo** 900 with `font-stretch: 66–75%` + uppercase for headlines and big numbers; Archivo 400–800 for UI;
**JetBrains Mono** for race text and codes. Radius: 12–16px controls, 20–26px cards, 999px chips.

Shapes from the logo: segmented ring (conic-gradient + radial mask, see any HTML file with class `ring`),
vertical bars + small squares as corner decoration, bar-style progress (`repeating-linear-gradient`).

`assets/dayx-logo.png` – event logo (copy to `public/`).
