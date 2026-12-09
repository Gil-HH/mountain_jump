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

The screen wraps left/right. Your score is the highest point you reached, in meters. At 800 m you pass a ledge with a mosque and the village sign "כאוכאו". At 1,000 m you reach the summit, with the summit flag and the "טוטסי" deli, and a "summit of Mount Shechania" banner. Then the climb continues above the clouds into the night sky. The game gets harder as you climb: wider gaps, more cracked rocks and huskies, fewer tiramisus.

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

```bash
npm install -g firebase-tools
```

```bash
firebase login
```

```bash
firebase deploy --only hosting,firestore:rules
```

`firebase.json` serves the `public/` folder. HTML, JS and CSS are sent with `Cache-Control: no-cache`, so phones pick up a new deploy right away. `.firebaserc` already points to `mountain-jump-4bb5b`.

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
- [ ] Rotating to landscape shows "נא לסובב את המכשיר לאורך" and pauses; rotating back lets you resume.
- [ ] Switching apps pauses the game; "המשך" resumes without a jump.
- [ ] Sound plays after the first tap; the mute button works (on iPhone, the silent switch also mutes).
- [ ] After a game, your score shows in the top 10 (try two phones).

## Use your own art

All graphics are drawn in code, so there are no image files to load. To replace any sprite with your own image, put a transparent PNG/SVG/WebP in `public/assets/` and set its path in `SPRITE_FILES` at the top of [`public/js/sprites.js`](public/js/sprites.js):

```js
export const SPRITE_FILES = {
  strawberry: 'assets/strawberry.png',
  // …
};
```

| Key | Size (world units) | Notes |
|---|---|---|
| `strawberry`, `strawberry_hurt` | 44 × 52 | `hurt` is shown after landing on the husky |
| `rock0`, `rock1`, `rock2` | 76 × 24 | the top edge is the landing surface |
| `rock_cracked` | 76 × 24 | it's split in half when it breaks |
| `husky_sleep`, `husky_awake` | 76 × 48 | drawn on top of a rock |
| `tiramisu` | 40 × 36 | |
| `mosque` | 120 × 116 | landmark at 800 m |
| `village_sign` | 56 × 48 | the "כאוכאו" sign next to the mosque |
| `deli` | 100 × 88 | the "טוטסי" deli at the summit (includes its shop sign) |

The sign words come from `public/js/strings.js` (`signMosque`, `signDeli`), so you can change them there without new images. If you replace `village_sign` or `deli` with an image, the image's own text is shown instead.

Provide images at about 4× these sizes for crisp results on high-DPI phones. Each image is scaled to fit its box, keeping its aspect ratio, centered and bottom-aligned. A missing file falls back to the built-in drawing.

## Project structure

```
README.md          this file
PRD.md             product requirements (the plan)
CLAUDE.md          standing instructions (incl. mobile requirements)
firebase.json      Hosting (public/) + Firestore rules + emulator ports
.firebaserc        default Firebase project
firestore.rules    security rules
public/
  index.html       all screens (DOM overlays over one canvas), lang="he" dir="rtl"
  css/style.css    layout: 100dvh, safe areas, RTL, no scroll/zoom/selection
  icons/           favicon + Apple touch icon
  assets/          optional replacement art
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
