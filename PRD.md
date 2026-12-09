# PRD: המסע לפסגת הר שכניה

<div dir="rtl">

**המסע לפסגת הר שכניה** הוא משחק קפיצות אנכי אינסופי לדפדפן. תות קטן מטפס על הר: הוא קופץ מעצמו מסלע לסלע, והשחקן רק מכוון אותו ימינה ושמאלה. צריך להיזהר מסלעים סדוקים ומהאסקי ישן, ולאסוף טירמיסו שמזניק את התות למעלה. כל ממשק המשחק בעברית, והשיאים נשמרים בטבלה משותפת.

</div>

**Product name:** המסע לפסגת הר שכניה ("The Journey to the Summit of Mount Shechania")
**Type:** endless vertical jumper (Doodle Jump style), browser game
**Stack:** vanilla HTML/CSS/JS (ES modules, no build step) + Firebase (Anonymous Auth, Cloud Firestore, Hosting)
**Firebase project:** `mountain-jump-4bb5b`, Firebase JS SDK **13.4.0** loaded from the gstatic CDN
**Context:** class assignment

---

## 1. Goals

1. A fun, polished endless jumper that plays **flawlessly on phones** (iPhone Safari, Android Chrome) and also works on desktop.
2. The **whole UI is in Hebrew**, right-to-left, with correct handling of mixed Hebrew/English nicknames and numbers.
3. A **shared top-10 leaderboard** that needs no personal data: anonymous sign-in plus a nickname only.
4. Clean, readable code that a student can explain, with no build tools.

### Non-goals (out of scope)

- Accounts, email or social login, profiles, friends.
- Server-side score validation or anti-cheat. Scores come from the client and can be faked. The security rules only enforce ownership, types and ranges, which is acceptable for a class project.
- Boost platforms, moving platforms, shooting, enemies other than the husky.
- Device-tilt controls (iOS requires a permission prompt).
- Landscape play on phones.
- Background music (short sound effects only).

---

## 2. Theme

| Game element | Theme |
|---|---|
| Player | A strawberry |
| World | A Galilee hill that changes as you climb (see §4.6) |
| Normal platform | Mountain rock (3 visual variants) |
| Breaking platform | Cracked rock: gives one bounce, then crumbles |
| Hazard | A sleeping husky lying on a rock: landing on it = game over |
| Collectible | A floating tiramisu: touching it gives a big upward boost |

Every sprite has a built-in drawing in code, and any sprite can be replaced by generated art. Originals (flat magenta background) live in `art-src/`. `tools/prepare_sprites.py` turns them into transparent, correctly sized WebP files in `public/assets/`, plus measurements the game uses. Sign text is never part of the art: the game draws it from `strings.js`. All sprites are pre-rendered once into a cache at the screen's pixel density (see README).

---

## 3. Screens and flow

```
Start ──► (no nickname yet) ──► Nickname ──► Game ⇄ Pause
  ▲                                              │
  └──────────── Game over (score + top 10) ◄─────┘
```

All screens are DOM overlays on top of a single full-screen `<canvas>`. All text is Hebrew and lives in `public/js/strings.js`.

**Menus use minimal text:** short labels and icons, no explanatory paragraphs.

### 3.1 Start screen
- A strawberry illustration, the game title and a big **"שחק"** (play) button.
- A small help button ("?") in the top corner (right, in RTL) opens the **instructions screen** (§3.1a).
- A toolbar:
  - a nickname button (pencil icon + current nickname, or "כינוי" before one is chosen);
  - a trophy button (leaderboard);
  - mute.

### 3.1a Instructions screen
- Title **"איך משחקים?"**, then one full Hebrew sentence per instruction, each next to an icon drawn from the game sprites: steering (finger drag / arrow keys), rock, cracked rock, husky, tiramisu, wrap-around, and how the score works.
- A **"חזרה"** button back to the start screen.

### 3.2 Nickname screen
- Shown before the first game, and whenever the player taps the nickname button.
- Title **"הכינוי שלך"**.
- One text input: `dir="auto"` (Hebrew or English), placeholder "עד 16 תווים", font size ≥ 16px (prevents iOS auto-zoom), max 16 characters, no autocomplete, autocapitalize or spellcheck.
- Buttons **"שמירה"** and **"ביטול"**.
- Validation: trimmed, inner spaces collapsed, 2–16 characters made of letters (any language), digits, space, `_ . - '`. Short Hebrew errors are shown under the field: "לפחות 2 תווים", "עד 16 תווים", "רק אותיות, מספרים ורווח".
- Stored in `localStorage`. No other personal data is asked for or stored.
- The layout must stay usable while the on-screen keyboard is open.

### 3.3 Game screen
- Full-screen canvas, edge to edge (behind the notch and home bar).
- HUD inside the safe area: current height (for example "34 מ'"), a pause button and a mute button (touch targets ≥ 48px).
- At the start of the first game in a session, a short hint fades out after about 3 seconds: **"גררו ימינה ושמאלה"** on touch screens, **"חיצים ימינה ושמאלה"** with a keyboard.
- A one-time banner **"הגעת לפסגת הר שכניה!"** when the player passes the summit height.

### 3.4 Pause overlay
- Opens from the pause button, when the tab or app goes to the background, or when a phone is rotated to landscape.
- No title; buttons **"המשך"** (resume) and **"תפריט"** (main menu).

### 3.5 Game-over screen
- The title says what happened: **"נפלת!"** or **"הערת את ההאסקי!"**.
- The final height, with a **"שיא חדש!"** badge when it's a new personal best; otherwise the personal best ("שיא אישי: …").
- **Top-10 leaderboard** under the heading **"טבלת שיאים"** (rank, nickname, score, no column headers), shared by all players via Cloud Firestore. The player's own row is highlighted. If the player isn't in the top 10, their best is shown below the list.
- Short states: "טוען…", "עוד אין שיאים", "אין חיבור" / "לא הצלחנו לטעון" (no retry button here; the leaderboard screen from the start menu has one).
- Buttons, side by side: **"נסה שוב"** (play again, red) and **"תפריט"**.

### 3.6 Rotate overlay
- On phones in landscape: **"סובבו את הטלפון"**. The game pauses while it is shown.

---

## 4. Gameplay

### 4.1 Core loop
- The strawberry bounces automatically every time it lands on a rock while falling.
- The player only steers left and right:
  - **Touch / mouse:** relative drag. Horizontal finger movement moves the strawberry 1:1.
  - **Keyboard:** arrow keys or A/D (by physical key, so it also works with a Hebrew keyboard layout), with acceleration and friction.
- **Horizontal wrap-around:** leaving one side brings you in from the other.
- The **camera follows upward only.**
- **Score = maximum height reached**, shown in meters.

### 4.2 Game over
- Falling below the bottom of the screen.
- Landing on a husky: the husky wakes up ("!" and a woof), then game over.

### 4.3 Entities

| Entity | Behaviour |
|---|---|
| Rock | One-way platform: collides only while the strawberry is falling. |
| Cracked rock | Gives exactly one bounce, then crumbles into falling debris and disappears. |
| Husky rock | Landing on it from above ends the game. Jumping up through it from below is safe. |
| Tiramisu | Floats and bobs gently. Touching it from any direction sets a large upward velocity (about 3.5× a normal jump's height). |

### 4.4 Physics (world units; tuned in `config.js`)
- The logical play width is 360 units, scaled to the screen width. The visible height depends on the screen's aspect ratio.
- Gravity 1800 u/s². Bounce velocity 900 u/s, so the jump apex is about 225 u (≈ 22 m).
- Tiramisu boost about 1700 u/s (≈ 800 u of extra climb).
- 10 world units = 1 meter of score.
- **Frame-rate independent:** fixed 1/120 s simulation steps with an accumulator. Frame time is clamped (0.1 s) so a slow frame can't trigger a cascade of catch-up steps. Rendering interpolates between physics states. The game plays at the same speed on 60, 90 and 120 Hz screens.
- Swept collision: a landing is detected when the strawberry's feet cross a rock's top edge between two steps, so fast falls never pass through rocks.

### 4.5 Level generation and difficulty
- Endless, generated upward from a seeded random number generator, so it can be tested.
- **Fairness guarantee:** the vertical gap between consecutive safe stepping stones (rocks or cracked rocks) is never more than 80% of the jump apex. Husky rocks are only ever *extra* platforms (never the only way up), are never placed right above the previous safe rock (so bouncing in place is always safe), and never appear in two rows in a row.
- Difficulty factor `d = clamp(height / 3000 m, 0, 1)`:

| Parameter | Start (d = 0) | Hard (d = 1) |
|---|---|---|
| Vertical gap between rocks | ~70 u | ~170 u (with jitter) |
| Cracked rock chance | 5% | 35% |
| Husky chance | 0% below 100 m, then 2% | 15% |
| Tiramisu chance per row | 8% | 1.5% |

### 4.6 Scenery (Galilee hill)

| Height | Zone | Look |
|---|---|---|
| 0–250 m | Valley | Green fields, olive trees, morning sky |
| 250–700 m | Oak forest | Oaks and stone terraces, warm afternoon light |
| 700–1000 m | Rocky slope | Bare rock, sunset sky |
| 800 m | **Village ledge** | A wide, safe ledge with a mosque (green dome, minaret) and a green village sign reading "כאוכאו" |
| 1000 m | **Summit** | A wide summit plateau with the summit flag; one-time banner "הגעת לפסגת הר שכניה!" |
| 1200 m | **Deli ledge** | A wide, safe ledge above the clouds with a deli and its shop sign "טוטסי" |
| 1000–2000 m | Clouds | Above the clouds, dusk |
| 2000 m + | Night | Stars and moon, endless |

Each zone has a painted full-screen scene (`bg_valley`, `bg_oak`, `bg_rocky`, `bg_clouds`, `bg_night`). The scene covers the screen, pans slowly upward through the picture as the player climbs through the zone, and cross-fades into the next zone's scene. A light dark wash keeps the pale rocks readable on top of it. The starting meadow has olive and oak trees, a bush and a boulder standing on it; higher up, only faint clouds drift by in front of the painting. Without the scene images, the drawn sky gradients, sun, moon, stars and hills are the fallback.

The three landmark ledges (800 m, the summit and 1200 m) are ordinary safe stepping stones for the fairness guarantee. Their buildings are drawn behind the rocks. The sign words are pure Hebrew from `strings.js`, pre-rendered right-to-left into the sprite cache.

### 4.7 Sound
- Short sound effects synthesized with the Web Audio API (no audio files): bounce, crack, tiramisu boost, husky woof, game over.
- Mute toggle (remembered in `localStorage`).
- Audio starts on the first tap or key press (required by iOS), is suspended when the tab is hidden, and respects the iOS silent switch.

---

## 5. Hebrew and RTL requirements

- `<html lang="he" dir="rtl">`; the `<title>` is "המסע לפסגת הר שכניה".
- Font: Rubik (Google Fonts, `display=swap`) with a system-font fallback (`system-ui, "Segoe UI", Arial, sans-serif`).
- Nicknames may be Hebrew or English: `dir="auto"` on the input and on every place a nickname is shown (`<bdi dir="auto">`). Nicknames are always inserted with `textContent`, never `innerHTML`.
- Numbers and scores are isolated with `<bdi>` and use tabular digits, so they stay readable in RTL.
- CSS uses logical properties (`margin-inline-start`, `inset-inline-end`, …).
- Leaderboard columns read right to left: rank, nickname, score.

---

## 6. Mobile requirements (top priority)

1. **Viewport:** `width=device-width, initial-scale=1, viewport-fit=cover` (plus `maximum-scale=1, user-scalable=no, interactive-widget=resizes-content`). No pinch-zoom or double-tap zoom during play. iOS gesture events are blocked.
2. **No page scrolling, rubber-banding or pull-to-refresh** while playing: `touch-action: none`, `overscroll-behavior: none`, `preventDefault` on touch moves, and a fixed-position body.
3. **Full-screen layout** with `100dvh` (not `100vh`, except as a fallback for old browsers) and `env(safe-area-inset-*)`, so nothing hides behind the notch, Dynamic Island or home bar.
4. **Frame-rate-independent physics** (fixed timestep, §4.4).
5. **Crisp canvas** on high-DPI screens: the backing store is scaled by `devicePixelRatio`, **capped at 2** for performance on cheap Android phones.
6. **Pointer Events** for steering (with pointer capture and `pointercancel` handling). Large touch targets (≥ 48px). No hover-only UI. **No device tilt.**
7. **Nickname input** font-size ≥ 16px (prevents iOS auto-zoom). The layout must not break when the on-screen keyboard opens.
8. **Portrait only** on phones: a Hebrew "please rotate" message in landscape.
9. **Background:** pause on `visibilitychange` (hidden), and resume cleanly with no time jump.
10. **Smooth 60 fps on mid-range Android:** no canvas shadows or filters; sprites pre-rendered once; platforms, collectibles and particles reused from pools (no per-frame allocation).
11. **No text selection** and no long-press callout on game elements (`user-select: none`, `-webkit-touch-callout: none`), except in the nickname input.

On desktop the game shows a centered portrait play column, playable with the mouse or keyboard.

---

## 7. Data model and backend

### 7.1 Authentication
- Firebase **Anonymous Auth**, started in the background when the page loads. It never blocks play.
- The anonymous uid persists in the browser, so a returning player keeps their best score.

### 7.2 Firestore

One document per player:

```
scores/{uid}
  nickname:  string   2–16 chars: letters (any language), digits, space, _ . - '
  score:     int      0 … 1,000,000 (meters)
  updatedAt: timestamp (server time)
```

- **Write** at game over, only when the score is a new personal best (> 0), or, when the document already exists, when the nickname changed (the score stays the same).
- **Read** the leaderboard: `scores` ordered by `score` descending, limit 10. This uses the automatic single-field index.

### 7.3 Security rules (`firestore.rules`)
- `scores/{uid}`: **readable by everyone** (public leaderboard).
- Create/update only by the signed-in user whose `uid` matches the document ID.
- The document must have exactly `nickname`, `score` and `updatedAt`.
  - `nickname`: a string matching the allowed pattern, 2–16 characters, with no leading or trailing space.
  - `score`: an int from 0 to 1,000,000; on update it can't be lower than the stored score.
  - `updatedAt`: must equal the server request time.
- Deletes are denied, and all other paths are denied.

### 7.4 Offline mode
If the Firebase config hasn't been filled in, the SDK can't load, or the network fails, the game stays fully playable. The personal best is kept in `localStorage`, and the leaderboard shows a Hebrew error message with a retry button.

### 7.5 Hosting
- `firebase.json` serves `public/` with Firebase Hosting. HTML, JS and CSS use `Cache-Control: no-cache` so new deploys show up immediately.
- `.firebaserc` sets the default project to `mountain-jump-4bb5b`.

---

## 8. Repository layout

```
README.md        how to run, configure, deploy, replace the art
art-src/         original generated art (not deployed)
tools/           prepare_sprites.py (asset preparation, not part of the game)
PRD.md           this document
CLAUDE.md        standing instructions for future changes
firebase.json    Hosting (public/) + Firestore rules
.firebaserc      default Firebase project
firestore.rules  security rules
public/
  index.html
  css/style.css
  icons/         favicon, Apple touch icon
  assets/        processed sprite images (WebP) + sprite-meta.js (generated)
  js/
    main.js           boot + screen state machine
    config.js         tunable constants (physics, difficulty, zones)
    strings.js        all Hebrew UI text
    loop.js           fixed-timestep game loop
    world.js          level generation, pools, collisions (no DOM)
    player.js         strawberry physics (no DOM)
    sprites.js        procedural sprites + image overrides
    renderer.js       canvas, DPR, backgrounds, drawing
    input.js          pointer + keyboard steering
    audio.js          Web Audio sound effects + mute
    ui.js             DOM screens, HUD, leaderboard
    firebase.js       auth, save score, top 10
    firebase-config.js  Firebase web config
```

---

## 9. Acceptance checklist

- [ ] Start, nickname, game, pause, game-over and rotate screens all work, all in Hebrew, RTL, with minimal text.
- [ ] Hebrew and English nicknames display correctly everywhere (`dir="auto"`).
- [ ] The strawberry auto-bounces; steering works by touch-drag, arrows and A/D; the screen wraps horizontally.
- [ ] Cracked rocks break after one bounce; a husky ends the game; a tiramisu boosts.
- [ ] Difficulty visibly increases with height; there is always a reachable path.
- [ ] Scenery changes with height; the mosque with the "כאוכאו" sign appears at 800 m; the summit has the flag; the "טוטסי" deli appears at 1200 m; the summit banner appears once per run.
- [ ] The game runs at the same speed at 60 Hz and 120 Hz.
- [ ] iPhone Safari and Android Chrome: no zoom, scrolling, pull-to-refresh, text selection or callouts; nothing hidden by the notch or home bar; the keyboard doesn't break the nickname screen; the rotate message shows in landscape.
- [ ] Switching apps or tabs pauses the game; resuming is clean.
- [ ] A new best is saved to Firestore; the top 10 loads on the game-over screen; the game works offline.
- [ ] Security rules: a user can only write their own document; invalid nicknames or scores are rejected; a score can't be lowered; reads are public.
