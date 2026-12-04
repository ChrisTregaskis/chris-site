# Phone width and the phone menu

Status: mapped
Last driven: 2026-12-04 8321524

On a phone the page stacks into one column with no sideways scroll, and the top bar's links give way to a Menu button: it opens a full-screen menu with the numbered case studies, About and Contact, then Get in touch and Request my CV as links. Choosing anything closes it and glides there.

## Sub-features

- `phone-no-sideways-scroll` — the page is never wider than the window at 320, 390 (and 1440, 2560).
- `phone-menu` — Menu opens a modal full-screen dialog; Close, Escape or choosing a link closes it.
- `phone-stage` — the two diagram chapters pin a compact stage below 861px (stub detail: see the case-study rows).

## How to reach it

- Any width below 861px (`wide`): the top bar shows the name and Menu (`header button[aria-haspopup="dialog"][aria-controls]`).

## Driving it

Preconditions:

- Doctor `HEALTHY`; a journey with `"width": 390` (or 320): `mobile` and touch are on below 768. Never trust a Claude in Chrome window resize for this.

- **Width and overflow.** `window.innerWidth` is 390; `document.documentElement.scrollWidth <= window.innerWidth` is `true`; the top bar's `header > div > nav[aria-label="Primary"]` has `display: none`. Screenshot `phone-01-hero`.
- **Open Menu.** Click `header button[aria-haspopup="dialog"][aria-controls]`, `waitFor dialog[aria-label="Menu"][open]`. Its text includes Wayfinder, How it was built, Physio and wellness, Badass Burpees, About, Contact, Get in touch, Request my CV. Screenshot `phone-02-menu`.
- **Choose About.** Click `dialog[aria-label="Menu"] a[href="#about"]`, wait 2 s: the dialog's `open` is `false` and `#about-title` is in the window. Screenshot `phone-03-about`.
- **Contact at phone width.** `scrollTo #contact`: still no sideways scroll. Screenshot `phone-04-contact`.
- **320.** `phone-320.json` checks no sideways scroll at the hero, the physio chapter and Contact.
- **Proof.** `node $S/shoot.mjs "$RUN" $S/journeys/phone-390.json` ends `PASS phone-390` and leaves `phone-390.webm`; `phone-320.json` ends `PASS phone-320`.

## What working looks like

- One column, nothing cut off at the right edge, the hero's two calls to action reachable without scrolling sideways.
- The menu covers the page on the paper colour, Close in the red pen where Menu was, the case studies numbered in the display serif.
- No page errors; nothing sent.

## Gotchas

- A design that differs on phones must be shown to Chris on a phone (or a phone-width screenshot) before it ships; say so first in the report.
- `isMobile` and touch change behaviour (the paper mesh holds still on touch), so a phone journey is not the same as a narrow desktop window.
- Full-page screenshots of the pinned chapters mislead; screenshot section by section.
