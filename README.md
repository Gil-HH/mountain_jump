# המסע לפסגת הר שכניה

<div dir="rtl">

**המסע לפסגת הר שכניה** – משחק קפיצות אנכי אינסופי בעברית. תות אמיץ מטפס על הר בגליל: הוא קופץ לבד מסלע לסלע, ואתם רק מכוונים אותו ימינה ושמאלה. סלע סדוק מחזיק קפיצה אחת בלבד, אסור לנחות על ההאסקי הישן, וטירמיסו מזניק את התות גבוה למעלה. השיאים נשמרים בטבלה משותפת לכל השחקנים.

</div>

An endless vertical jumper (Doodle Jump style) for the browser, built for a class assignment.
The whole game UI is in Hebrew (RTL). It runs on desktop and is tuned for iPhone (Safari) and Android (Chrome).

- **Stack:** vanilla HTML/CSS/JavaScript (ES modules, **no build step**) + Firebase (Anonymous Auth, Cloud Firestore, Hosting)
- **Firebase JS SDK:** 13.4.0 from the gstatic CDN
- **Docs:** [PRD.md](PRD.md) (product requirements), [CLAUDE.md](CLAUDE.md) (standing rules for future changes)

## How to play

| | |
|---|---|
| Steer on a phone | Drag your finger left/right anywhere on the screen |
| Steer on a computer | Arrow keys or A / D (mouse drag works too) |
| Pause | Pause button, or Esc / P |
| Rock | Bounce on it |
| Cracked rock | Holds one bounce, then crumbles |
| Sleeping husky | Landing on it ends the game |
| Tiramisu | Touch it for a huge boost upward |

The screen wraps left/right. Your score is the highest point you reached, in meters. At 800 m you pass a ledge with a mosque and the village sign "כאוכאו". At 1,000 m you reach the summit, with its flag and a "summit of Mount Shechania" banner, and at 1,200 m, above the clouds, the "טוטסי" deli. Then the climb continues above the clouds into the night sky. The game gets harder as you climb: wider gaps, more cracked rocks and huskies, fewer tiramisus.

## Run locally

ES modules need a web server (opening `index.html` as a file won't work):

```bash
python3 -m http.server -d public 8000
```

Then open http://localhost:8000. Any static server works, for example `npx serve public`.

Until the Firebase config is filled in, the game runs in **offline mode**. Everything is playable, your best score is kept on the device, and the leaderboard shows a "no connection" message.

## Connect Firebase

Anonymous Auth and Firestore are already enabled for project `mountain-jump-4bb5b`.

1. In the Firebase console, open **Project settings → Your apps**, and add a **Web app** if there isn't one yet.
2. Copy the `firebaseConfig` values into [`public/js/firebase-config.js`](public/js/firebase-config.js), replacing the `PASTE_…` placeholders (`apiKey`, `messagingSenderId`, `appId`).
   The web config is not a secret: it only identifies the project. Access is controlled by [`firestore.rules`](firestore.rules).
3. Deploy the security rules (see below). Until they are deployed, Firestore uses whatever rules the console has.

### Data and privacy

Each player gets an anonymous Firebase user. The only stored data is one document per player:

```
scores/{uid}  →  { nickname, score, updatedAt }
```

No name, email or other personal data is collected. The security rules:
- make the leaderboard publicly readable;
- let a player write only their own document;
- validate the nickname (2–16 letters, digits, space, `_ . - '`) and the score (an integer from 0 to 1,000,000 that can never go down);
- deny deletes and every other path.

Scores are computed in the browser, so a determined player could fake one. That's acceptable for a class project.

## Deploy (Firebase Hosting)

You need this once: [Node.js](https://nodejs.org) (the LTS version). It includes `npx`, which runs the Firebase tools without installing them globally.

1. Get the code onto your computer: on GitHub, switch to the branch with the game, then **Code → Download ZIP**, and unzip it. (Or `git clone` the repository.)
2. Open a terminal **in the project folder** (the one that contains `firebase.json`):
   - Windows: open the folder in File Explorer, click the address bar, type `cmd` and press Enter.
   - Mac: open Terminal, type `cd ` (with a space), drag the folder into the window, and press Enter.
3. Sign in with the Google account that owns the Firebase project (a browser window opens; answer `y` if asked to install `firebase-tools`):

   ```bash
   npx firebase-tools login
   ```

4. Deploy the game and the security rules:

   ```bash
   npx firebase-tools deploy --only hosting,firestore:rules
   ```

5. When it finishes it prints the **Hosting URL**, normally https://mountain-jump-4bb5b.web.app. Open it on your phone.

To update the live game later, get the new code and repeat step 4.

`firebase.json` serves the `public/` folder only (`art-src/` and `tools/` are never uploaded). HTML, JS and CSS are sent with `Cache-Control: no-cache`, so phones pick up a new deploy right away. `.firebaserc` already points to `mountain-jump-4bb5b`.

If the deploy says Hosting isn't set up for the project, open the Firebase console → **Hosting** → **Get started**, click through the steps without running any commands, then repeat step 4.

## Test with the Firebase emulators (optional)

This needs Java (for the Firestore emulator).

```bash
firebase emulators:start --only auth,firestore
```

```bash
python3 -m http.server -d public 8000
```

Open http://localhost:8000/?emulator=1. The game then uses the local emulators instead of the real project, even before the config is filled in.

Adding `?debug` to the URL exposes the game state as `window.__mj` for automated tests.

## Test on real phones

After deploying, open the Hosting URL on an iPhone (Safari) and an Android phone (Chrome) and check:

- [ ] No zoom when double-tapping or pinching; the page never scrolls or bounces; no pull-to-refresh.
- [ ] Nothing hides behind the notch / Dynamic Island / home bar.
- [ ] Typing a nickname doesn't zoom the page, and the form stays visible above the keyboard.
- [ ] Dragging steers smoothly; the strawberry wraps around the edges.
- [ ] Rotating to landscape shows "סובבו את הטלפון" and pauses; rotating back lets you resume.
- [ ] Switching apps pauses the game; "המשך" resumes without a jump.
- [ ] Sound plays after the first tap; the mute button works (on iPhone, the silent switch also mutes).
- [ ] After a game, your score shows in the top 10 (try two phones).

## Use your own art

Every sprite has a built-in drawing in code. You can replace any of them with generated images (for example from Nano Banana):

1. Generate each image as **one object on a flat magenta `#FF00FF` background**. Don't ask for a transparent background: image generators usually fake it with a checkerboard. Leave sign boards **blank**: the Hebrew sign text is always drawn by the game.
2. Save the originals (WebP, PNG or JPG) in `art-src/`, named by key: `art-src/strawberry.webp`, `art-src/rock0.webp`, …
3. Run the preparation tool (needs Python 3 with Pillow and numpy: `pip install pillow numpy`):

   ```bash
   python3 tools/prepare_sprites.py
   ```

   For each image it:
   - removes the magenta and the pink fringe lossy WebP leaves around edges;
   - trims the empty space and scales the image to 4× its sprite box;
   - writes `public/assets/<key>.webp`.

   It also writes `public/assets/sprite-meta.js`, which tells the game which images exist and holds measurements taken from them:
   - where the blank sign boards are;
   - where the cracked rock's crack runs, so it breaks along it;
   - how high the husky's back is.

   Finally, it adds preload links to `index.html` and rebuilds the home-screen icon from the strawberry. Warnings tell you when an image should be regenerated (for example, a rock with the wrong proportions).

| Key | Box (world units) | Notes |
|---|---|---|
| `strawberry`, `strawberry_hurt` | 44 × 52 | `hurt` is shown after landing on the husky |
| `rock0`, `rock1`, `rock2` | 76 × 24 | about 3:1; the top edge is the landing surface, so nothing may stick up above it |
| `rock_cracked` | 76 × 24 | one crack from top to bottom near the middle: it breaks there |
| `husky_sleep`, `husky_awake` | 76 × 48 | lying flat, about 1.6:1, no rock under it (the game draws the rock) |
| `tiramisu` | 40 × 36 | no glow (the game adds it) |
| `mosque` | 120 × 116 | landmark at 800 m, no sign |
| `village_sign` | 56 × 48 | blank green board; the game writes "כאוכאו" on it |
| `deli` | 100 × 88 | at 1,200 m; blank red sign board, the game writes "טוטסי" on it |
| `olive`, `oak`, `bush`, `boulder` | 64×60, 72×74, 46×26, 48×30 | stand on the starting meadow |
| `cloud`, `cloud_small` | 140×56, 84×34 | drift by in front of the scenes |
| `ground` | 360 × 150 | the starting meadow; fills the width, flowers above the grass line |

**Scene backgrounds** are full pictures (no magenta), 9:16, one per height zone: `art-src/bg_valley`, `bg_oak`, `bg_rocky`, `bg_clouds`, `bg_night`. The tool only resizes them (900 px wide). The game crops them to fill any screen, pans each one as you climb, and cross-fades between zones. Only `bg_valley` is preloaded; the rest load in the background.

Any key without an image keeps its built-in drawing; delete an image from `art-src/` and re-run the tool to go back. The sign words live in `public/js/strings.js` (`signMosque`, `signDeli`).

To hand-place a ready transparent image instead, set its path in `SPRITE_FILES` at the top of [`public/js/sprites.js`](public/js/sprites.js); a path there wins over the generated ones.

## Project structure

```
README.md          this file
PRD.md             product requirements (the plan)
CLAUDE.md          standing instructions (incl. mobile requirements)
firebase.json      Hosting (public/) + Firestore rules + emulator ports
art-src/           original generated art (magenta background), not deployed
tools/             prepare_sprites.py: turns art-src/ into public/assets/
.firebaserc        default Firebase project
firestore.rules    security rules
public/
  index.html       all screens (DOM overlays over one canvas), lang="he" dir="rtl"
  css/style.css    layout: 100dvh, safe areas, RTL, no scroll/zoom/selection
  icons/           favicon + Apple touch icon
  assets/          processed sprite images + sprite-meta.js (generated)
  js/
    main.js            boot, screen state machine, mobile event guards
    config.js          all tunable numbers (physics, difficulty, zones)
    strings.js         all Hebrew UI text
    loop.js            fixed-timestep loop (same speed at 60/90/120 Hz)
    world.js           level generator, pools, collisions, score (no DOM)
    player.js          strawberry physics (no DOM)
    sprites.js         drawn sprites + image overrides, pre-rendered cache
    renderer.js        canvas (DPR capped at 2), Galilee scenery, drawing
    input.js           pointer drag + keyboard
    audio.js           Web Audio sound effects + mute
    ui.js              screens, HUD, leaderboard
    firebase.js        anonymous auth, save best score, top 10
    firebase-config.js the Firebase web config
```
