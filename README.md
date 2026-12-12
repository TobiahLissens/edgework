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

When the ISU publishes a new scale, regenerate the table:

```bash
pdftotext -layout <new-sov>.pdf sov.txt
python3 scripts/extract-sov.py sov.txt > src/data/sov.json
npm test
```

## Layout

| Path | What |
| --- | --- |
| `src/pages/` | Glossary, element pages (jump, spin, sequence, turn, step), calculator, games, quiz, results, settings |
| `src/components/BladeAnimation.tsx` | Top-down skate animation for three turn, bracket, rocker, counter, mohawk and choctaw |
| `src/lib/anim.ts` | Animation geometry and turn rules |
| `src/lib/sov.ts`, `src/lib/program.ts` | Scale of values lookups and program scoring |
| `src/i18n/` | UI strings (`en.ts`, `nl.ts`) |

Edgework is an independent learning tool, not an official ISU product.
