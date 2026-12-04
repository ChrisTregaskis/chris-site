# Home: hero and top bar

Status: mapped
Last driven: 2026-12-04 8321524

A visitor lands on the hero (headline, byline, standfirst, Get in touch and Request my CV) under a sticky top bar: the name links home, Work opens a menu of the three case studies, About and Contact jump to their sections, and Get in touch opens the enquiry drawer.

## Sub-features

- `home-hero` — the first screen: title, headline, the two calls to action.
- `home-work-menu` — the Work disclosure: Wayfinder (with How it was built), Physio and wellness, Badass Burpees.
- `home-anchors` — every in-page link glides to its section under the bar and focuses its heading.

## How to reach it

- `/` at 861px wide or more (the top-bar links are hidden below that; see phone-width).
- Top bar: `header > div > nav[aria-label="Primary"]` holds the Work button (`button[aria-expanded]`) and the About and Contact links.

## Driving it

Preconditions:

- Doctor `HEALTHY`; a fresh page load at 1440×900.

- **Land.** `goto /`, `waitFor #hero-title`. `document.title` is `Chris Tregaskis, senior full-stack TypeScript developer`; `#hero-title` starts `I build whole products`. Screenshot `home-01-hero`.
- **Open Work.** Click `header > div > nav[aria-label="Primary"] button[aria-expanded]`. Its `aria-expanded` is `"true"` and the list shows 1 Wayfinder, How it was built, 2 Physio and wellness, 3 Badass Burpees. Screenshot `home-02-work-menu`.
- **Follow a case study.** Click the list's `a[href="#physio"]`, wait 2 s. `#physio`'s top sits within 240px of the window's top. Screenshot `home-03-physio`.
- **About and Contact.** Click the bar's `a[href="#about"]`, wait 2 s: `#about-title` is in the window. Same for `a[href="#contact"]` and `#contact-title`. Screenshots `home-04-about`, `home-05-contact`.
- **No sideways scroll.** `document.documentElement.scrollWidth <= window.innerWidth` is `true`.
- **Proof.** `node $S/shoot.mjs "$RUN" $S/journeys/home-desktop.json` runs all of the above and ends `PASS home-desktop`.

## What working looks like

- The hero fills the first screen under the bar; the headline is in the display serif; Get in touch is the one filled (red) button.
- The Work menu opens under its button on white with a small shadow; choosing an entry closes it and glides to the case study.
- No page errors in `console-home-desktop.log`; no `requests-home-desktop.log` (nothing sent).

## Gotchas

- The glide takes up to about 2 s; measuring sooner reports the old position.
- The phone menu's dialog also holds a `nav[aria-label="Primary"]`; keep the `header > div >` scope.
- The bar takes the tone of the chapter under it, so its colour changes as the page scrolls: compare screenshots at the same scroll position.
