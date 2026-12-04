# Physio rings and journeys

Status: mapped
Last driven: 2026-12-04 8dc93a2

Chapter 2 tells a multi-tenant physio and wellness platform as rings round its data, drawn from above: the edge, the private network, the functions, Postgres inside its row-level security policy, the job queue, and direct access. The drawing pins while each step's words scroll past it; scrolling, the picker or a press on a ring selects a step, which draws its ring on and inks it over. Try it sends the step's journey through what has been drawn: a red pulse along the routes, a highlighter band behind it, a wall that holds marked in red, and a trace with its result in place of the step's details.

## Sub-features

- `physio-pin` — the drawing pins under the top bar: beside the words side by side, above them stacked.
- `physio-steps` — six steps (The edge, The private network, The functions, Postgres, The queue, Direct access); only the current step's words show, fading in and out as they pass.
- `physio-picker` — the picker (an icon per step) selects a step at once and glides its words to the reading line; Try it beside it.
- `physio-journey` — Try it runs the current step's journey (or, before any step, goes to The edge and runs its journey) and shows the trace and its result.
- `physio-compact` — below 861px the picker goes: Try it sits on the drawing's bottom-right corner, shown once the first ring is. Not under reduced motion: there the picker stays, as it's how a step is chosen.
- `physio-static` — reduced motion: nothing pins or draws on, every ring and every step's words are shown, the picker chooses whose journey Try it sends, and the trace sits under the picker.

## How to reach it

- `#physio` (heading `#physio-title`), by scrolling or by the Work menu's Physio and wellness link.
- Picker: `#physio button[aria-haspopup="listbox"]`, its options `#physio [role="option"]` by name. Try it: `#physio button::-p-text(Try it)` (on the compact stage, `[data-testid=rings-stage] button::-p-text(Try it)`).
- Stable handles: `[data-testid=rings-stage]` (what pins), `[data-testid=rings-room]` (the drawing's room), `[data-testid=rings-figure]` (the drawing, lazy), each step's box `[data-step="<id>"]` and words `[data-step-text="<id>"]` (ids `edge`, `network`, `functions`, `centre`, `queue`, `direct`), rings `[data-ring]`, nodes `[data-node]`, routes `[data-lit-route="<key>"]` (every route carries it; a lit one has the class `opacity-100`), the queued job `[data-token]`.

## Driving it

Preconditions:

- Doctor `HEALTHY`; a fresh page load. Side by side at 1440×900; stacked at 390×844 (below 861px, the compact stage).

- **Reach it.** `scrollTo #physio`, wait 1.5 s, `waitFor [data-testid=rings-figure]` (it loads as the reader nears it). The stage's computed `position` is `sticky`; six `[data-step-text]` blocks exist, all `aria-hidden="true"` until a step is selected. Screenshot `physio-01-stage`.
- **Pick a step.** Click the picker, then `#physio [role="option"]::-p-text(Postgres)`, wait 2.5 s (the step is selected at once; its ring draws on, about 0.9 s, and its words fade in while the glide brings them to the reading line). The picker reads Postgres; `[data-step-text="centre"]` is no longer `aria-hidden`; the stage's top sits on the bar's bottom (pinned). Screenshot `physio-02-postgres`.
- **Run its journey.** Click Try it, `waitFor #physio [data-ring="policy"][data-held]` (the wall that holds, marked in red for about 1.8 s), and the trace shows `policy Globex's rows aren't Acme's: none come back`. Screenshot `physio-03-journey`. Then the trace adds the role's line and the result, No sessions (`waitFor ::-p-text(No sessions)`).
- **Phone (compact stage).** At 390×844, reach it as above: `[data-testid=rings-stage]` has `data-compact` and there is no picker. `scrollTo [data-step="edge"]`, wait 2 s: only `edge`'s words show (screenshot `physio-04-phone-edge`). Click the stage's Try it, `waitFor ::-p-text(Signed in as Acme)` (screenshot `physio-05-phone-journey`).
- **Static (reduced motion).** A journey with `"reducedMotion": true`: the stage's `position` is `relative`; six `[data-step-text]` blocks, none `aria-hidden="true"`, and no `[data-reveal="hidden"]`. Pick The queue, Try it, `waitFor [data-testid=rings-stage] ::-p-text(claims the job)` (the trace under the picker); `[data-token]` reads `done`. At 390×844 the picker stays and the stage isn't compact. Screenshots `physio-static-01-all-rings`, `physio-static-02-queue`, `physio-static-03-phone-picker`.
- **Proof.** `node $S/shoot.mjs "$RUN" $S/journeys/physio-rings.json` (side by side and the phone stage) ends `PASS physio-rings`; `node $S/shoot.mjs "$RUN" $S/journeys/physio-static.json` ends `PASS physio-static`. `pinned-clearance.json` sweeps `#physio` pinned at the short viewports; `phone-320.json` checks no sideways scroll through it.

## What working looks like

- The drawing is a plan in pencil and ink: steps already passed in pencil, the current one inked over; a selected step's ring draws on as if by hand, and going back undraws it.
- Only the current step's words show at full strength; the rest are hidden, fading as they pass.
- A journey draws a red pulse along its routes with a yellow highlighter band behind it; a wall that holds is marked in red; the trace and then its result (a tick, or the blocked icon in red where a wall held) take the details' place until Show the details (static: under the picker, until Clear the trace). Nothing runs by itself, and nothing stays lit once the step changes or the chapter leaves the screen.
- On a phone: the drawing cropped to what's drawn, no picker, Try it on its corner.
- No page errors in `console-physio-rings.log`; no `requests-physio-*.log` (nothing sent).

## Gotchas

- **The drawing is lazy.** It's fetched once its room is within about a screen and a half: `waitFor [data-testid=rings-figure]` before measuring or screenshotting.
- **A picked step is selected at once, then glides and draws on.** Wait about 2.5 s after choosing an option; measuring sooner reads a half-drawn ring and words mid-fade.
- **Try it before any step** goes to The edge first and runs its journey once there: pick a step first for a predictable trace.
- **Journeys are timed.** Wait on the state or the trace's text (`waitFor`), not a fixed sleep: a held wall clears after about 1.8 s, and a step change mid-journey cancels the journey and clears everything it lit.
- **Full-page screenshots mislead here**: the stage pins, so screenshot the window at a scroll position instead.
- **The step ids aren't the picker's names**: Postgres is `centre`, Direct access is `direct`.
