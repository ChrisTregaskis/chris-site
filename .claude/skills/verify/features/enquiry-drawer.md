# Enquiry drawer

Status: mapped
Last driven: 2026-12-04 8321524

Get in touch opens a drawer (a side drawer from 621px, a bottom sheet below) with a short form: Name, Email address, What kind of help (optional), What's it about?, and Send message. Invalid fields say what's wrong; a send that fails keeps the details and offers LinkedIn; a sent message shows a done view that a return visit remembers.

## Sub-features

- `enquiry-open` — any Get in touch opens the drawer; focus moves into it.
- `enquiry-validate` — an empty or invalid send shows field errors and sends nothing.
- `enquiry-close` — Escape or the close button closes it and returns focus to the button that opened it.
- `enquiry-failed` — a send that fails shows "That didn't send" with LinkedIn and Try again (seen only with the request blocked; see Gotchas).

## How to reach it

- Get in touch in the top bar (from 861px), the hero (`#top`), Contact (`#contact`), or the phone menu (below 861px).

## Driving it

Preconditions:

- Doctor `HEALTHY`; a fresh browser (no remembered done view); a journey, so writes are blocked.

- **Open.** `scrollTo #contact`, click `#contact button::-p-text(Get in touch)`, `waitFor dialog[open] form`. The labels are Name, Email address, What kind of help (optional), What's it about? (saved as `enquiry-01-labels.json`). Screenshot `enquiry-01-open`.
- **Validate.** Click `dialog[open] button::-p-text(Send message)` with every field empty. The drawer shows "Enter your name", "Enter your email address" and "Tell me a little about what you need". `expectNoWrites` passes. Screenshot `enquiry-02-errors`.
- **Close.** Press Escape, wait 0.8 s. No `dialog[open]` remains; `document.activeElement` is the Get in touch button that opened it.
- **Proof.** `node $S/shoot.mjs "$RUN" $S/journeys/enquiry-drawer.json` ends `PASS enquiry-drawer`.

## What working looks like

- The drawer slides over a dimmed page, white sheet with the faint mesh at its foot; fields sit on underlines, errors in the red pen with an icon.
- An invalid send never reaches the network: no `requests-enquiry-drawer.log`.
- Closing returns the page where it was, with focus on the opener.

## Gotchas

- **Never send it for real.** A filled form's Send message posts to `VITE_CHRIS_API/enquiry`; a journey aborts it (the form then shows its failed state, and `expectNoWrites` fails, which is the guard working). With `.env` absent the post goes to `/undefined/enquiry` on the dev server.
- In Claude in Chrome, a browser that once sent the form opens on the remembered done view (`localStorage`); journeys start clean.
- Below 621px the drawer is a bottom sheet: drive that at 390 with a phone journey.
