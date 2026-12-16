# CineGuess — UI refresh

## Run locally (Windows PowerShell)

Extract the archive. If you already have a Git checkout at `C:\Users\Palak\new-game`, copy the contents of the extracted `new-game` folder into that checkout, keeping your existing `.git` directory and any local configuration.

From the project folder:

```powershell
npm install
npx wrangler dev
```

Open the URL Wrangler prints (normally http://localhost:8787). The existing Cloudflare Workers and Durable Object configuration is unchanged.

## What changed

- `public/index.html`: redesigned active homepage, header, footer, interactive sample clue, game cards and setup screens; connected the light/dark switch to React and persisted it in localStorage. Scores are only accessible inside a game. The existing banner is now below the main content.
- `public/css/style.css`: new color tokens, responsive layout, game-specific colors, CSS cinema and puzzle art, subtle entrance and hover animations, focus indicators and reduced-motion support.
- `public/js/components/Navbar.jsx`: removed the leftover unconditional score badge from the legacy component. The live application is the integrated JSX in `public/index.html`; it does not import the older JSX modules.

The original API, movie database, scoring rules, countdowns, room flows, audio engine, and Cloudflare configuration were retained. The default is dark mode; either theme stays selected across page loads. The interface uses the existing Plus Jakarta Sans font with standard sans-serif fallbacks.

## Validation

- Compiled the live JSX through Babel with no syntax errors.
- Tested the homepage, preview clue reveal and next clue, game navigation, theme switching and persistence, CineHint solo start and score modal, VowelVanish round/reveal, and online join controls in headless Chromium.
- Checked light and dark layouts and 390px/320px mobile widths; no horizontal page overflow or JavaScript page errors.
- Browser tests used simulated API responses and a local static server; live multiplayer, Durable Object storage, and deployment were not tested.
- Verified the original backend, movie data and audio source files are byte-for-byte unchanged.

No node_modules, Git history or OS metadata are included in the archive.
