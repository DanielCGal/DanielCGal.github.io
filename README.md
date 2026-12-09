# Daniel C. Galam · Portfolio

My personal portfolio: a cozy, hi-tech, gamer-themed site.

**Live:** https://danielcgal.github.io/

## Features

- **Interactive background**: glowing embers drift up and link into constellations around your cursor, a warm "lamp" light follows the mouse, a retro grid floor sits behind the hero, and clicking empty space sends a shockwave with a burst of pixels.
- **Boot screen** on the first visit of a session (any key or click skips it).
- **Player card** with an XP bar that tracks progress toward graduation.
- **Inventory** of skills with filters and "used in" tooltips.
- **Quest log** of projects with 3D tilt cards, filters and a detail view.
- **Trophy room**: awards, a certificate viewer (arrow keys and swipe work) and seminars.
- **Terminal** in the contact section (`help`, `quests`, `open 1`, `contact`, `cv`, ...).
- **Achievements** you unlock while exploring, plus a few easter eggs (try the Konami code).
- Optional 8-bit **sound effects** (off by default).
- Responsive, keyboard friendly, and calmer for visitors who turn on reduced motion.

## Editing content

All text content lives in [`assets/js/data.js`](assets/js/data.js): projects, skills, awards,
certificates, seminars, education and leadership. Certificate images go in `assets/certs/`
(full size) and `assets/certs/thumbs/` (around 640px wide).

## Structure

```
index.html            page markup
404.html              "Game over" page for broken links
assets/css/style.css  all styles
assets/js/data.js     site content
assets/js/background.js  interactive canvas background
assets/js/main.js     UI, achievements, dialogs, sound
assets/js/terminal.js the terminal
assets/img/           avatar, photo, favicon, social preview image
assets/certs/         certificate images
assets/cv/            downloadable CV
```

No build step and no dependencies: plain HTML, CSS and JavaScript.

## Run locally

```bash
python -m http.server 8777
```

Then open http://127.0.0.1:8777/.
