# CLAUDE.md — standing instructions

Project: **המסע לפסגת הר שכניה**, an endless vertical jumper (Doodle Jump style) where a strawberry climbs a Galilee hill. It's a class assignment. `PRD.md` is the source of truth for scope and behaviour; read it before any non-trivial change and keep it up to date when behaviour changes.

## Hard rules

- **No build step.** Vanilla HTML/CSS/JS with native ES modules. No bundlers, frameworks, transpilers or npm runtime dependencies. Everything the browser loads lives in `public/`.
- **Firebase JS SDK is pinned to 13.4.0**, loaded only from `https://www.gstatic.com/firebasejs/13.4.0/firebase-*.js`, and imported only in `public/js/firebase.js`. That module is loaded with a dynamic `import()` so a CDN or network failure leaves the game playable. Don't upgrade it without asking. Keep `initializeAuth` (not `getAuth`): it avoids loading the popup/redirect iframe from apis.google.com, which anonymous auth never needs.
- **The whole UI is in Hebrew.** Every user-visible string lives in `public/js/strings.js` and reaches the page through `data-str` attributes or `ui.js`. Never hard-code UI text in other JS files. The only Hebrew written directly in `index.html` is what has to work before JS runs: `<title>`, the meta description and `<noscript>`.
- **Menus use minimal text:** short labels and icons, no explanatory paragraphs. Instructions live only on the instructions screen behind the start screen's help button (one full sentence each), plus the brief steering hint at the start of the first game.
- **No personal data** beyond a nickname. Auth is Firebase Anonymous Auth only.
- The game must stay **fully playable offline**, or when Firebase fails or isn't configured.
- Don't add boost platforms, device-tilt controls or landscape play (see PRD non-goals).

## RTL / Hebrew rules

- `<html lang="he" dir="rtl">`. Set direction on containers, not on individual strings.
- Nicknames can be Hebrew or English: use `dir="auto"` on the nickname input and wrap every displayed nickname in `<bdi dir="auto">`. Insert nicknames and other user data with `textContent`, never `innerHTML`.
- Wrap numbers and scores in `<bdi>`, and use `font-variant-numeric: tabular-nums`.
- Use logical CSS properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`), never `left`/`right` for text layout.
- Draw text with HTML, not on the canvas (canvas text doesn't handle mixed-direction text well). The one exception is the signs on the mountain (`village_sign`, `deli` in `sprites.js`). They are short, pure-Hebrew words from `strings.js`, drawn once into the sprite cache with `ctx.direction = 'rtl'` (never per frame). `main.js` rebuilds the cache when the game font has loaded. Don't put Latin letters, digits or symbols in sign text.
- Font: Playpen Sans Hebrew (Google Fonts) for all text, with `display=swap`, falling back to `system-ui, "Segoe UI", Arial, sans-serif`.

## Mobile requirements (apply to every change)

1. Viewport meta: `width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1, user-scalable=no, interactive-widget=resizes-content`. No pinch-zoom or double-tap zoom during play; block iOS `gesturestart`/`gesturechange`.
2. No page scrolling, rubber-banding or pull-to-refresh: `touch-action: none` on the app, `overscroll-behavior: none` on `html`/`body`, `preventDefault` on `touchmove` (registered with `{ passive: false }`), and a fixed `body`. The only scrollable element is the leaderboard list (`touch-action: pan-y; overscroll-behavior: contain`).
3. Full-screen layout with `100dvh` (`100vh` only as the line before it, as a fallback). Pad HUD and overlays with `env(safe-area-inset-*)` so nothing hides behind the notch, Dynamic Island or home bar.
4. Frame-rate-independent physics: fixed 1/120 s steps with an accumulator in `loop.js`, and clamped frame time. Never put per-frame constants in game logic; everything scales with `dt`.
5. Crisp canvas: backing store = CSS size × `min(devicePixelRatio, 2)`. Rebuild the sprite cache on resize.
6. Steer with Pointer Events (`setPointerCapture`, handle `pointercancel`). Touch targets ≥ 48px. No hover-only UI. **Never use device tilt** (iOS needs a permission prompt).
7. Inputs: `font-size` ≥ 16px (prevents iOS auto-zoom). The layout must not break when the on-screen keyboard opens: keep forms in the upper part of the screen and don't pin anything to the bottom on the nickname screen.
8. Portrait only on phones: `main.js` adds `html.landscape-phone` (rotate overlay shown, game paused) when the pointer is coarse, the screen's short side is ≤ 540px and the **device** is in landscape (`screen.orientation`). Don't use the CSS `orientation` media query for this: the on-screen keyboard makes a portrait viewport look landscape.
9. `visibilitychange` → hidden: pause the game and suspend audio. When the page is visible again, the player resumes from the pause overlay. Resuming resets the loop clock, so there's no dt spike. Clear input state (keys, pointers) on pause and on `blur`.
10. Smooth 60 fps on mid-range Android:
    - Never use `shadowBlur`, canvas `filter`, or new gradients/paths per frame.
    - Pre-render sprites and background layers to offscreen canvases.
    - Reuse pooled objects (platforms, tiramisus, particles). Don't allocate in the hot loop (no new arrays, objects or closures per frame).
11. `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none` and `-webkit-tap-highlight-color: transparent` everywhere except text inputs (iOS needs `user-select: text` on inputs to type). Prevent `contextmenu` on the game.

## Architecture (`public/js/`)

| File | Role |
|---|---|
| `main.js` | Boot, screen state machine (start → nickname → playing ⇄ paused → gameover), wiring |
| `config.js` | All tunable constants: physics, difficulty curve, zones, pool sizes |
| `strings.js` | All Hebrew UI strings |
| `loop.js` | Fixed-timestep `requestAnimationFrame` loop with pause/resume |
| `world.js` | **No DOM.** Seeded generator, pools, difficulty, collisions, camera, score |
| `player.js` | **No DOM.** Strawberry physics, steering, wrap-around |
| `sprites.js` | Procedural sprites + image overrides (`ASSET_FILES` from `assets/sprite-meta.js`, or manual `SPRITE_FILES`) → offscreen canvas cache |
| `renderer.js` | Canvas sizing/DPR, background zones, parallax, drawing entities |
| `input.js` | Pointer drag + keyboard (`event.code`, so it works with the Hebrew layout) |
| `audio.js` | Web Audio synthesized SFX, mute (persisted), iOS unlock on first gesture |
| `ui.js` | DOM screens, HUD, leaderboard rendering, overlays |
| `firebase.js` | SDK init, anonymous auth, save best score, top-10 query, offline fallback |
| `firebase-config.js` | The Firebase web config (public by design; not a secret) |

`world.js` and `player.js` must stay DOM-free so they can be tested in Node.

## Art pipeline

- Original generated art lives in `art-src/<key>.(webp|png|jpg)`: one object on flat magenta `#FF00FF`, with blank sign boards.
- `python3 tools/prepare_sprites.py` (Pillow + numpy) writes `public/assets/<key>.webp` and the generated `public/assets/sprite-meta.js` (`ASSET_FILES`, `IMAGE_META`: sign-board rectangles, crack split, husky back height). It also writes the preload links between the `sprite-preload` markers in `index.html`, and `icons/apple-touch-icon.png`. Never hand-edit those generated outputs: re-run the tool.
- The sprite keys and boxes in `tools/prepare_sprites.py` must match `SPRITES` in `sprites.js`.
- Scene backgrounds `art-src/bg_<zone id>.*` (9:16, opaque) become `public/assets/bg_<zone id>.webp` (`BACKDROP_FILES`). `loadBackdrops()` loads the first zone first, the rest after it. `renderer.drawZone()` draws the decoded image directly (one scaled drawImage per visible zone per frame: don't pre-render them to canvases, which would cost tens of MB on phones), then a constant dark wash for contrast. Keep the code-drawn sky as the fallback for any missing scene.
- Sign text is never baked into images: `paintSprite()` draws `STR.signMosque` / `STR.signDeli` on the measured board.
- If the husky's measured back height (printed by the tool) differs from `PLATFORM.huskyTop` by more than ~6 units, update `PLATFORM.huskyTop` so landing on the husky matches what players see.
- `tools/` and `art-src/` are not part of the game: the game itself still has no build step.

## Firestore data contract

`scores/{uid}` = `{ nickname: string, score: int, updatedAt: serverTimestamp() }`, with exactly these keys.

- `nickname`: 2–16 chars, `^[\p{L}\p{N} _.'-]{2,16}$`, no leading or trailing space.
- `score`: an int from 0 to 1,000,000; it may never decrease.
- `firestore.rules` enforces this: the owner writes only their own doc, reads are public, deletes are denied.
- If you change the client's validation in `ui.js`/`firebase.js`, change `firestore.rules` to match, and vice versa.

## Workflow

- Run locally: `python3 -m http.server -d public 8000` (ES modules need http, not `file://`).
- URL flags: `?emulator=1` (localhost only) uses the Firebase emulators from `firebase.json` (Auth 9099, Firestore 8080); `?debug` exposes `window.__mj` (world, renderer, input, ui, screen) for automated tests.
- Deploy: `npx firebase-tools deploy --only hosting,firestore:rules` (after `npx firebase-tools login`).
- Keep `README.md`, `PRD.md` and this file in sync with behaviour changes.
- After any change, check that it:
  - Works at 360×640 and 390×844 (portrait) and on desktop.
  - Shows the rotate overlay in phone landscape.
  - Doesn't scroll the page while dragging.
  - Keeps the nickname screen usable with the keyboard open.
  - Pauses on tab switch.
  - Logs no console errors.
  - Plays offline.
