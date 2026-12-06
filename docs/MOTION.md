# Design and motion

LifeOS has two surfaces built on one look: the landing page and the planner.

## The look

- **Palette:** "card pastels". An off-white ground (`#f7f7f5`), white panels, near-black ink with three text
  roles (`ink`, `ink-2`, `ink-3`), hairline borders at 8 to 14% ink, and one pink accent (`#d0106f`) for the
  primary action, the selection, links and the focus ring. No violet, no blue, no hue-to-hue gradients.
- **Type:** Funnel Display for headings (400 to 500), Funnel Sans for text, DM Mono for figures and axis labels.
  Sentence case everywhere; no uppercase tracked labels, no italic emphasis.
- **Radius:** 8 to 10 for controls, 16 for cards. No offset shadows; depth comes from surface steps and hairlines.

## Landing page (`apps/web/public/index.html`)

A single static page (inline CSS and JS) built with the motionsites-web-builder skill from the free "Laptop
Portfolio" design (motionsites.ai), whose signature is a scroll-driven camera push into a laptop screen. Here
the push lands on a live HTML copy of the LifeOS Today screen. The export copies it to the site root; the dev
server serves it at `/` through a rewrite in `next.config.ts`. Libraries load from pinned CDN versions:
GSAP 3.13.0 with ScrollTrigger, and Lenis 1.3.4. The hero video is the free "Bonsai Stones" background from
MotionSites.

What moves, in page order:

1. **Hero:** the bonsai video fades and settles in; the nav, badge, headline (word by word, blurring up), sub
   and buttons enter in a 1.5 s cascade; the copy drifts up and fades as you scroll away.
2. **Signature stage** (340vh, sticky): the app window starts tilted back and small, then lands flat and full
   size; after it lands, scroll drives the day: tasks tick off, the rings fill, the focus columns grow and the
   "now" marker moves along the day line. Three step pills follow along.
3. **Manifesto:** each word lights up at reading pace; three words carry the accent.
4. **Feature cards:** four sticky cards (mint, blush, butter, peach) stack and the ones behind scale back; each
   card's mini UI animates once in view (streak grid fills, goal bar grows, focus ring sweeps, columns grow).
5. **Numbers** count up; the **template marquee** loops, speeds up with scroll velocity, reverses on the way
   up and pauses off screen; the **export card** types its JSON; the **wordmark** rises letter by letter.
6. **Always:** Lenis smooth scrolling on GSAP's ticker, a nav that tucks away on the way down, magnetic
   primary buttons on a mouse.

Performance: transforms and opacity only, the video pauses off screen, the marquee rests off screen, and below
900px the stage and card stacking turn into plain sections. Reduced motion shows every finished state with no
smoothing.

## Planner (`apps/web`)

Unslopped: quiet chrome, the colour inside the content.

- **One curve:** `cubic-bezier(0.22, 1, 0.36, 1)` for everything (`--ease-soft`; `--ease-spring` is the same
  curve). `spring.snap` in `lib/motion.ts` is critically damped and only used for drag snapping.
- **Durations:** micro 140 ms (presses, checks), ui 220 ms (swaps, dialogs), panel 320 ms (layout), ritual
  560 ms (entering Focus).
- **What moves:** a press scales to 0.98; a linked card lifts 2px; a changed number rolls (`Counter`,
  `AnimatedNumber`); a completed task holds 650 ms before it moves; progress rings and bars tween to their
  new value; a dialog fades and rises 8px. Nothing loops, floats, glows, pulses or bounces.
- **Charts** follow the `dataviz` skill: columns at most 24px wide with a 4px rounded top, neutral steps with
  only today in the accent, hairline gridlines at clean ticks, mono labels in text colours, a tooltip on
  hover and focus, and a screen-reader table. The habit colours (green `#008a17`, yellow `#f2a600`,
  aqua `#00b894`, red `#ec4647`) passed the palette validator; each habit's name always shows beside its colour.
- **Hold to confirm:** Settings, Delete everything needs the word DELETE and a 1.6 s hold.

## Reduced motion

`prefers-reduced-motion: reduce` removes transitions and loops everywhere (CSS media query plus
`MotionConfig reducedMotion="user"`); the landing page's moments show their finished state.
