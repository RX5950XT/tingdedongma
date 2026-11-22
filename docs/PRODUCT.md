# Product

<!-- impeccable:product-schema 1 -->

> Source: `docs/SPEC.md` (the user's own complete spec). Facts below are copied from it, not inferred; interview skipped because the user delegated the redesign ("自己想辦法").

## Platform

web

## Users
- Primary: competition judges (2026 三好 AI 創新應用競賽・大專 B 類), Taiwanese educators reviewing in writing. They open the link cold on a phone or laptop, with no instructions, and must get an "原來如此" moment within 2 minutes.
- Everyday users: Taiwanese adults who need to explain something to a less-informed listener — a 9-year-old child, 70-year-old parents, family who don't know tech, a junior-high student, a first-year university student.

## Product Purpose
「聽得懂嗎？——讓好意被聽懂」. You first guess how much the listener will understand, then talk for ~30 seconds into the mic. AI stands on the listener's side and marks, live, the words they may not understand and the phrases that may make them afraid to ask or feel lectured; the report shows what the listener actually heard (□ for each unclear character), then you rephrase and try again.

## Positioning
Not "speak better" coaching. It is the listener's ear: a generative model proposes loosely, a calibrated decision model judges strictly; marks are about words, never the person.

## Operating Context
- Phone portrait (Android Chrome) and laptop (Chrome / Edge) are both first-class. Safari / iOS is out of scope (docs/DECISIONS.md, 2026-11-22).
- Spoken Taiwan Mandarin with English words mixed in; quiet room; mic only, never camera.
- Free mode: besides preset scenarios, users can pick any listener and type their own topic.

## Capabilities and Constraints
- Flow: home (auto-playing example) → topic page (guess slider, openers, legend) → live radar (captions, listener face, rephrase card) → report → retry → before/after compare → word card.
- Mode two 「說給看不見的人聽」: describe a picture; deictic words (這邊、那個) are marked by plain string matching, then 6 key elements are judged covered or not.
- Demo mode: the whole flow runs on fixed data with no mic and no AI calls.
- Three mark kinds must differ by shape, not only colour: jargon (orange solid underline + tint), maybe_jargon (orange dashed underline), pressure (purple wavy underline).
- No login, no stored audio or transcripts; prediction and word cards live only in the browser.
- No external CDN for fonts or VAD model.
- From home to talking ≤ 3 taps.

## Brand Commitments
- Name only 「聽得懂嗎？」; subtitle 「讓好意被聽懂」 (not shown under the logo by user request). Never 「說人話」, never call it 「說好話雷達」.
- Interface copy never says 錯誤／錯／不對／扣分; no scores, percentages, or rankings.
- No religious vocabulary; listener words are 孩子／爸媽／家人, never 奶奶.
- No team names, faces, real voices, or school names anywhere.

## Evidence on Hand
- Topics, openers, cheat sheets: `src/content/topics.ts`. Copy: `src/copy.ts`. Example sentence: 「三好四給其實很簡單，就是身口意的實踐。」
- No testimonials, user counts, or benchmarks exist; do not fabricate any.

## Product Principles
1. Mark words, never judge the person.
2. Praise first, then remind.
3. First visit without instructions must work.
4. Stability over feature count.

## Accessibility & Inclusion
Colour-blind-safe marks (shape differs), keyboard focus visible, prefers-reduced-motion respected, Traditional Chinese (Taiwan) throughout.
