# CineGuess — UI refresh

## Run locally (Windows PowerShell)

Extract the archive. If you already have a Git checkout at `C:\Users\Palak\new-game`, copy the contents of the extracted `new-game` folder into that checkout, keeping your existing `.git` directory and any local configuration.

From the project folder:

```powershell
npm install
npx wrangler dev
```

Open the URL Wrangler prints (normally http://localhost:8787). Alternatively, double-click `start-local.cmd` in the extracted project folder on Windows. It installs the existing npm dependencies and starts Wrangler on port 8787; keep the terminal open while you test. The existing Cloudflare Workers and Durable Object configuration is unchanged.

## What changed

VowelVanish now defaults to Solo. Type a guess, retry, skip, or reveal for zero points. Party has a reveal button and no typing. Online keeps automatic rounds.

- `public/index.html`: redesigned active homepage, header, footer, interactive sample clue, game cards and setup screens; connected the light/dark switch to React and persisted it in localStorage. Scores are only accessible inside a game. The existing banner is now below the main content.
- `public/css/style.css`: new color tokens, responsive layout, game-specific colors, CSS cinema and puzzle art, subtle entrance and hover animations, focus indicators and reduced-motion support.
- `public/js/components/Navbar.jsx`: removed the leftover unconditional score badge from the legacy component. The live application is the integrated JSX in `public/index.html`; it does not import the older JSX modules.

Online matches now use all categories. Choose 3, 5, 8 or 10 rounds and press Start game once. CineHint runs for 30 seconds and VowelVanish for 20. After the five-second reveal, a deadline check or a fresh room poll advances the shared match. Restart Wrangler and reload both players’ tabs after updating. Update both public/index.html and src/index.ts together. The default is dark mode; either theme stays selected across page loads. The interface uses the existing Plus Jakarta Sans font with standard sans-serif fallbacks.

## QA follow-up

- Fixed invite links in both games so guests must successfully join before the lobby opens.
- Fixed mobile clue reveal card height, letter tile spacing, online guess controls, score-dialog layout and keyboard focus.
- Converted incorrect VowelVanish guesses to inline feedback instead of a blocking alert. Confetti respects reduced-motion preferences.
- Removed pasted Markdown from two inactive legacy JSX files; all JSX files now compile.

## Validation

- Compiled the live JSX and all legacy JSX files through Babel with no syntax errors.
- Checked the actual Plus Jakarta Sans font and fallback font, both themes, and layout widths 1440px, 768px, 390px, and 320px.
- Ran the full local Wrangler Cloudflare Worker and Durable Object backend. Tested homepage and preview, theme persistence, CineHint solo start/incorrect guess/hint/correct guess/saved score, CineHint party reveal, VowelVanish solo typing and party reveal, and both games' multiplayer room creation, invite-link join from a separate browser session, round start, wrong and correct guesses, and result display.
- All final browser checks passed with no JavaScript page errors or horizontal page overflow. CDN scripts and fonts were served from downloaded copies for reliable test execution.
- The movie data and audio source are byte-for-byte unchanged. Deployment and production multiplayer have not been tested.
- The Windows launcher was reviewed but not executed on Windows in this Linux workspace.

No node_modules, local database state, Git history or OS metadata are included in the archive.
