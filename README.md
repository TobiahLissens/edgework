# Edgework

A figure skating glossary web app: jumps, spins, turns, steps and sequences, with the official ISU base values and GOE, animated tracings, a program calculator and quiz games. English and Dutch.

It is a static PWA (Vite + React + TypeScript) with no backend. Settings, calculator programs and game scores are kept in the browser's `localStorage`. It installs on phones and works offline, and can later be wrapped as an iOS/Android app (e.g. with Capacitor), which is why it uses hash routing and a relative `base`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # scoring, animation and content tests
npm run build      # static site in dist/
```

## Data sources

- **Base values and GOE**: ISU Communication No. 2786, *Single & Pair Skating, Scale of Values*, valid as of July 1, 2026 (updated 8 May 2026). `src/data/sov.json` is generated from the PDF with `scripts/extract-sov.py`; the GOE for each grade comes straight from the table, not from a formula.
- **Level features, +GOE bullets and error reductions**: ISU Communication No. 2788 (season 2026/27), in `src/data/goe.ts`.
- **Element texts** (`src/data/elements.ts`) are written for this app in English and Dutch.
- **Videos** (`src/data/elements.ts`, `src/data/videos.ts`) are only added when a video is about that exact element or variant. They load from YouTube's privacy-enhanced domain only after a tap.

- **3D jumps** (`src/skater3d/`): the movement is adapted from FS-Jump3D, recordings of real skaters under CC BY-NC-SA 4.0, so **non-commercial use only**. See `src/skater3d/LICENSE.md`. The 3D code and data load only on a jump page and are cached after that.

When the ISU publishes a new scale, regenerate the table:

```bash
pdftotext -layout <new-sov>.pdf sov.txt
python3 scripts/extract-sov.py sov.txt > src/data/sov.json
npm test
```

## Competition library

`/grand-prix/` (Grand Prix in the main menu) lists Grand Prix singles programs as the judges scored them: every element, each judge's GOE, the components and the deductions. Every program links back to the official ISU PDF, opened at the skater's page, and can be turned into an editable program ("Plan from this program").

The data is read from the ISU's **"Judges details per skater"** PDFs on results.isu.org and stored as static JSON in `public/library/`: one file per season (`2025-26.json`, one program per line) and `index.json`. The app loads the files when the page opens; nothing is fetched from the ISU by visitors.

### Keeping it up to date

The easiest way is on GitHub: **Actions → Update library → Run workflow**, then choose:

| Command | Argument | What it does |
| --- | --- | --- |
| `discover` | a season, e.g. `2025-26` | Looks for that season's Grand Prix events and the Final, and adds the ones not yet in the library. Run it after each event. |
| `add` | an event's results address, e.g. `https://results.isu.org/results/season2526/gpusa2025/` | Adds or re-reads one event (any competition with Swiss Timing judges' details). |
| `refresh` | a season, or empty for all | Reads every event in the library again, for when results were corrected. |

The workflow commits the changed files and starts the deploy itself.

The same commands run locally:

```bash
npm run library -- discover 2025-26
npm run library -- add https://results.isu.org/results/season2526/gpusa2025/
npm run library -- refresh
npm run library -- file sheet.pdf --url <where-the-pdf-was-published>   # a PDF you downloaded
```

An event is only stored when every sheet was read and each skater's element scores add up to the printed element score, and the parts to the total; otherwise nothing changes and the problems are listed. The script asks for at most one file a second. Only singles are read; pairs and ice dance sheets are skipped.

The ISU's terms of use ask for written permission before results are collected automatically, so check with the ISU before filling the library in bulk.

## Layout

| Path | What |
| --- | --- |
| `src/pages/` | Glossary, element pages (jump, spin, sequence, turn, step), calculator, games, quiz, results, settings |
| `src/components/BladeAnimation.tsx` | Top-down skate animation for three turn, bracket, rocker, counter, mohawk and choctaw |
| `src/lib/anim.ts` | Animation geometry and turn rules |
| `src/lib/sov.ts`, `src/lib/program.ts` | Scale of values lookups and program scoring |
| `src/i18n/` | UI strings (`en.ts`, `nl.ts`) |

Edgework is an independent learning tool, not an official ISU product.
