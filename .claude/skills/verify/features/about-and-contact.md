# About and Contact

Status: mapped
Last driven: 2026-12-04 8321524

Near the end of the page a visitor reads About (two paragraphs and a photo of Chris with his son) and reaches Contact: "Let's work together.", a short pitch, Get in touch, Request my CV, and links to LinkedIn, GitHub and Articles (his Medium) that open in a new tab.

## Sub-features

- `about-section` — heading, photo (lazy, with alt text), two paragraphs.
- `contact-actions` — Get in touch and Request my CV buttons (each opens its drawer).
- `contact-links` — LinkedIn, GitHub, Articles: new tab, `noopener noreferrer`, a visually hidden "(opens in a new tab)".

## How to reach it

- `#about` and `#contact`: the top bar's About and Contact links, the phone menu's, or scrolling to the end.

## Driving it

Preconditions:

- Doctor `HEALTHY`; a fresh page load at 1440×900.

- **About.** `scrollTo #about`, wait 1.5 s. `#about img` is loaded (`complete` and `naturalWidth > 0`) with alt "Chris with his son on his shoulders, out walking through the ferns"; the section's text includes "full-stack TypeScript developer". Screenshot `about-01-section`.
- **Contact links.** `scrollTo #contact`, wait 1.5 s. Save every `#contact a` as `contact-02-links.json`: LinkedIn, GitHub, Articles (`https://medium.com/@c.tregaskis`), each `target="_blank"` with `rel` including `noopener`.
- **Contact buttons.** `#contact button` texts are exactly `["Get in touch", "Request my CV"]`. Screenshot `contact-01-section`.
- **Don't follow the outside links** in a journey: they leave the site. Their `href` is the proof.
- **Proof.** `node $S/shoot.mjs "$RUN" $S/journeys/about-contact.json` ends `PASS about-contact`.

## What working looks like

- The photo sits square beside the paragraphs from 861px, above them below; no border or card round either section.
- Contact's buttons and links sit on one row at desktop width; only Get in touch is filled.
- No page errors; nothing sent.

## Gotchas

- The About photo is `loading="lazy"`: it loads only once scrolled near; check it after the scroll.
- About and Contact copy is settled; a verify run reports differences, it never proposes copy.
