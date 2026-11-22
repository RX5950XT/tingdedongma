---
name: 教室掛圖（Classroom wall chart）
---

# Design

World: the classroom wall chart (注音掛圖). Every spoken word can be annotated the way a chart annotates a character: small, plain, right above it. Tokens live in `src/index.css` (`@theme`).

## Colour (one colour per meaning)
| Token | Value | Job |
|---|---|---|
| `ground` | #F4F7FB | page ground (cool chalk white) |
| `paper` | #FFFFFF | panels |
| `ink` / `ink-2` | #0F1E3A / #2C3B57 | text |
| `muted` / `faint` | #4D5B75 / #5D6A84 | secondary text (≥4.5:1 on ground) |
| `line` / `line-2` / `well` | #D5DCE8 / #B3BFD3 / #E8EDF5 | borders, dividers, tracks |
| `chart` / `chart-ink` | #1F4FA3 / #153A7C | shell bands, primary actions, selection |
| `chart-soft` / `chart-mist` | #E3EAF7 / #C8D6EF | chips, cheat sheet, dashed rules |
| `chart-night` | #0D2552 | the live rephrase card |
| `leaf` / `leaf-soft` | #1F7A48 / #E0F1E7 | "understood" / rewritten sentence |
| `term*` | #EA580C family | **only** jargon / maybe_jargon marks |
| `soft*` | #7C3AED family | **only** pressure marks |

## Type
- Display, numerals, notes: Huninn (粉圓, OFL), self-hosted via `@fontsource/huninn`; unicode-range chunks, never inlined (`vite.config.ts`).
- Body: system CJK stack (PingFang TC / Microsoft JhengHei / Noto Sans TC).
- No text-balance on CJK headings (it breaks mid-word). Body uses `text-wrap: pretty` so no line ends with one lone character; titles go through `Title` (`src/components/bits.tsx`), which keeps phrases split at ：／、 together.

## Components
- Panels: 22px radius. Chart panel = 3px `chart` border with a `chart` title band; plain panel = 2px `line` border.
- Marks (`.mark-jargon`, `.mark-maybe`, `.mark-pressure`): solid / dashed / wavy underline; never wrap across lines.
- Signature — `Annotated` (`src/components/Annotated.tsx`): the plain alternative written 0.56em above the word in Huninn, mark-tinted; clamped inside the nearest `[data-annot-bounds]`. One note at a time where words sit close.
- Heard text: hidden words become empty 田字格 cells (`.grid-cell`), one per character, two per English word.
- Buttons: primary = `chart` fill, 16–18px radius, 56–64px tall; secondary = 2px `ink` outline.

## Brand mark
- `BrandMark` (`src/components/bits.tsx`): `chart` rounded square, white question mark shaped like an ear, `#FDBA74` dot.
- Same mark as `public/favicon.svg`, `public/icon-192.png`, `public/icon-512.png`; `public/manifest.webmanifest` names it 「聽得懂嗎？」 on Android home screens. Theme colour = `ground`.

## Layout
- Phone (<1024px): single column; the one next action (start / finish / retry) sits in a sticky bottom band on `ground` with a 2px top rule; live view pins listener + clock on top.
- Laptop (≥1024px, `lg:`): max 72rem. Home = promise + example left, choices right. Topic = content left, sticky start panel right. Live = 320px listener rail left, captions right with each line's notes hanging in a dashed-rule margin. Report = summary + heard left, word lists right.

## Motion
One grammar: exponential ease-out (`--ease-out-expo`). Notes rise in with a short blur; marks fade in 300ms after the transcript; rows `rise`. All motion collapses under prefers-reduced-motion.
