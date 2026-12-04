---
name: verify
description: Drive chris-site (the one-page portfolio at chris-tregaskis.uk) the way a visitor does and prove behaviour on the running site — the Vite dev server or the production build on localhost, at desktop and phone widths, with headless Puppeteer journeys that block every write request, plus read-only checks of the live site. Holds the feature map (every user-facing feature, how to reach it, what working looks like) and the drivers to start the site, check it, drive it and capture screenshots and recordings. Use in /implement's run-it phase and independent verifier, for a smoke test, or whenever a change needs proving for real rather than by tests.
---

# verify — chris-site

Read this before driving the site. The feature map is in `features/README.md`; open only the feature files you need. Scripts are in `.claude/skills/verify/scripts/` (paths below are from the repo root; set `S=.claude/skills/verify/scripts`).

## Rules for every run

- **Never send a form.** Get in touch posts to `VITE_CHRIS_API/enquiry` and Request my CV to `VITE_CHRIS_API/resume`; a real send emails Chris and, for the CV, unlocks it. Journeys run by `shoot.mjs` abort every request other than GET, HEAD and OPTIONS before it leaves the browser; in Claude in Chrome nothing stops it, so never press Send message or the CV form's submit there unless Chris asks.
- **Never open `.env*`, anything under `.sst/`, or AWS config**, and never print an environment value. Ask Chris if a check depends on one.
- **Local by default.** The live site is checked read-only (`curl` GET, or a journey with `VERIFY_ORIGIN=https://chris-tregaskis.uk`, which still blocks writes). Never deploy, and never run `sst` from a verify run.
- **One driver per server at a time.** An author run and a verifier run take turns; doctor before driving a server you didn't start.
- **Artefacts go to the run folder, never the working tree**, and not into Chris's HQ temp folder unless he asks. Kill only what you started, by its PID, never by process name.
- **Edit no product code from a verify run.** Broken behaviour is a finding, not a fix.

## Surfaces

| Surface                    | Where                                                                                                       | Driver                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| The page, dev server       | `pnpm dev` → `http://localhost:5173/` (the next free port if 5173 is taken: read it from the `Local:` line) | `scripts/shoot.mjs` journeys; Claude in Chrome for hover and motion at desktop width |
| The page, production build | `pnpm build && pnpm preview` → `http://localhost:4173/`                                                     | the same, with `VERIFY_ORIGIN=http://localhost:4173`                                 |
| Design system showcase     | `/showcase.html` on either server (live at `/showcase`, unlisted)                                           | the same                                                                             |
| The live site              | `https://chris-tregaskis.uk/`                                                                               | `curl` GET, or a journey with `VERIFY_ORIGIN` set; read-only                         |
| Site files                 | `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/.well-known/ard.json`                                         | `curl`                                                                               |

There are no roles and no sign-in: every visitor sees the same page. No data store to read back; the only side effects are the two form posts, which a verify run never makes.

## Launch

```bash
S=.claude/skills/verify/scripts
$S/doctor.sh                      # is anything already on 5173, and from which checkout?
pnpm dev                          # agent may start it; run it in the background
```

- **Ready when:** the log prints `Local:   http://localhost:<port>/` and `doctor.sh http://localhost:<port>` prints `HEALTHY`.
- **Production-faithful run** (bundle, font preloads, lazy chunks as shipped; no dev panel): `pnpm build` (writes the gitignored `dist/`), then `pnpm preview` in the background; ready on `http://localhost:4173/`.
- **A server Chris started** (doctor shows a PID you didn't start): never stop or restart it. For a branch proof start your own `pnpm dev`; Vite takes the next free port, and doctor on that port must name this checkout and branch.
- **Teardown:** stop only the server this run started (`kill <pid>` of the `pnpm dev` / `pnpm preview` you launched; doctor shows `DOWN` after). When handing a visual change to Chris, leave the dev server running and say so: he reviews on localhost.

## Doctor — is this server worth driving?

```bash
$S/doctor.sh [origin]             # default http://localhost:5173
```

Read-only. It prints the PID on the port, when it started, the checkout, HEAD and branch it serves (and a NOTE if that isn't this checkout), the page's status and title, whether it is the dev server or a production bundle, the showcase's status, the Puppeteer it found and whether `ffmpeg` is there. Healthy ends `HEALTHY` (exit 0). Unhealthy: start the server, or fix the origin; a checkout NOTE means it serves other code, so start your own.

## Drive

**Puppeteer journeys** (the default, and the only driver for widths and recordings). A journey is a JSON step list in `scripts/journeys/` that `shoot.mjs` runs in a fresh headless Chrome at a real viewport (no cookies, no `localStorage`). Its `eval` steps carry their own assertions, so it ends `PASS <name>` or `FAIL <name>` with the failing step, and exits 0 or 1. Step syntax is in the script's header. It installs nothing: it loads the Puppeteer that ships with the Puppeteer MCP server.

```bash
RUN=$($S/run-folder.sh <label>)                            # prints the run folder's path
node $S/shoot.mjs --which                                  # exit 3 = no Puppeteer on this machine
node $S/shoot.mjs "$RUN" $S/journeys/home-desktop.json     # one journey
for j in home-desktop about-contact enquiry-drawer phone-390 phone-320 physio-rings physio-static wayfinder-static pinned-clearance; do node $S/shoot.mjs "$RUN" $S/journeys/$j.json || echo "FAILED $j"; done
VERIFY_ORIGIN=http://localhost:4173 node $S/shoot.mjs "$RUN" $S/journeys/phone-390.json   # against the production build
```

| Journey                 | Feature                                | Width                                         | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | -------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home-desktop.json`     | home-and-nav                           | 1440                                          | title and headline; Work menu opens; Work, About and Contact links glide to their sections; no sideways scroll                                                                                                                                                                                                                                                                                                                                          |
| `about-contact.json`    | about-and-contact                      | 1440                                          | About photo loads with its alt text; Contact's buttons and links (LinkedIn, GitHub, Articles) open in a new tab with `noopener`                                                                                                                                                                                                                                                                                                                         |
| `enquiry-drawer.json`   | enquiry-drawer                         | 1440                                          | the drawer opens with its fields; an empty send shows the three errors and makes no request; Escape closes and returns focus                                                                                                                                                                                                                                                                                                                            |
| `phone-390.json`        | phone-width                            | 390                                           | no sideways scroll; desktop links hidden; Menu opens the full-screen menu; a link closes it and glides; records `phone-390.webm`                                                                                                                                                                                                                                                                                                                        |
| `phone-320.json`        | phone-width                            | 320                                           | no sideways scroll through hero, physio and Contact                                                                                                                                                                                                                                                                                                                                                                                                     |
| `physio-rings.json`     | physio-rings                           | 1440, then 390×844                            | the stage pins under the bar; the picker selects Postgres and its words show; Try it holds the policy wall and runs its journey to No sessions; on the compact phone stage no picker, The edge selected by scrolling, and Try it on the drawing runs its journey                                                                                                                                                                                        |
| `physio-static.json`    | physio-rings                           | 1440, then 390×844, reduced motion            | the static fallback: nothing pins, every step's words and every revealed piece shown; the picker chooses The queue and Try it runs its job to done, the trace under the picker; at 390 the picker stays                                                                                                                                                                                                                                                 |
| `wayfinder-static.json` | Wayfinder figure and chat demo (stubs) | 1440, then 390×844, reduced motion            | the static fallback: only the (hidden or side) chapter rails are sticky, the stage doesn't pin and keeps its picker on phones; the demo card comes first, beside the figure; the picker opens part 7 in place without scrolling, and scrolling doesn't change it; at 1440 Try it and a question light the route with the figure and the chat both in view; at 390×844 Try it brings the chat and its trace into view (the figure is above it there)     |
| `pinned-clearance.json` | every pinned stage                     | 1280×600, 1440×600, 390×600, 375×667, 320×568 | no pinned content under the sticky top bar or in its fade (at full strength the fade veils what sits in it; faded out but still rendered, real Chrome paints it solid) or a drawing cut off by any ancestor that clips it or its own SVG viewport; a `[data-pin-head]` heading only hidden whole behind the bar or a faded-out fade's box (`scripts/checks/pinned-clearance.js`); names every pinned story, so an empty sweep fails. About four minutes |

A one-off journey (a story's own acceptance criteria) goes in the run folder; a journey that has passed and will be reused goes in `scripts/journeys/` with its feature file updated. Selectors: section ids (`#top`, `#work`, `#physio`, `#burpees`, `#about`, `#contact`), heading ids (`#hero-title`, `#about-title`, `#contact-title`), `aria-*` attributes and `::-p-text(...)`; never coordinates.

**Claude in Chrome** (desktop width only): for what stills can't show — hover states, scroll-driven motion, the Wayfinder figure coming apart. Load every browser tool the run needs in one `ToolSearch` call, then `tabs_context_mcp` and a **new** tab of your own; never one of Chris's tabs. Don't trust a width you set with `resize_window` until `window.innerWidth` confirms it; use a journey for any width check. Not exercised on this skill's first run: unverified here.

**curl** (site files and the live site, read-only):

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://localhost:5173/llms.txt
curl -sS https://chris-tregaskis.uk/ | grep -o '<title>[^<]*</title>'
```

## Evidence

Run folder: `$S/run-folder.sh <label>` creates `${VERIFY_RUN_ROOT:-/tmp/chris-site-verify}/<YYYYMMDD-HHMM>-<label>/` and prints it. Set `VERIFY_RUN_ROOT` to the session's scratchpad when it has one. Note the path in the report.

- **Screenshots:** journey `screenshot` steps write `<feature-id>-<nn>-<what>.png`. Claude in Chrome: `computer` → `screenshot` with `save_to_disk: true`, then copy the file into the run folder.
- **Recording:** a journey's `"record": "<feature-id>.webm"` (needs `ffmpeg`; doctor says). Claude in Chrome's `gif_creator` export is a browser download into `~/Downloads`; ask Chris before the first one in a session.
- **Values:** an `eval` step's `"save": "<name>"` writes `<name>.json`.
- **Console:** every journey writes `console-<journey>.log` (page errors marked `[pageerror]`; `expectNoErrors` fails on one).
- **Writes:** a blocked request is logged to `requests-<journey>.log`; no such file means none was attempted.

Proof standards: drive the real visitor path (links, buttons, scrolling), not internal setters; capture the action and the resulting state; a width claim needs `window.innerWidth` at that width; a "nothing was sent" claim needs `expectNoWrites`.

## Environment rules

- No database, no seeded data, no accounts. The only shared state is the visitor's `localStorage`: a finished form is remembered (`useRememberedFlag`), so a drawer reopens on its done view in a browser that has sent one. Journeys start clean; in Claude in Chrome, say if a drawer opened on a remembered view.
- `pnpm dev`, `pnpm build`, `pnpm preview` and `pnpm test` are the agent's to run. `pnpm sst:dev`, `pnpm sst:deploy:prod`, `gh workflow run deploy.yml` and anything touching AWS are not part of a verify run.
- Snapshot nothing: a verify run changes nothing outside its run folder and the gitignored `dist/`.

## Clean-up

Stop the servers this run started (unless leaving `pnpm dev` up for Chris's review, said in the report), check no headless Chrome from this run is left (`pgrep -fl "Chrome for Testing"`; leave any that predates the run), then `ls -la "$RUN"` to confirm every artefact survived. Report: what was started and stopped, what was left running, the run folder.

## Feature map

`features/README.md` indexes every user-facing feature: entry point, what working looks like, and the file with its recipe. `stub` rows are inventoried but not yet mapped in full: drive them from the index line and the acceptance criteria, then map them (Maintenance).

## How /implement uses this

- **Author run (Phase 6).** Find every feature the branch touched in the index. Run its journey and recipe, then the kickoff's acceptance criteria, at 320, 390 and 1440 (and 2560 where layout is at stake) for anything visual; collect artefacts in one run folder. A branch that touches anything that pins (a scroll story's stage, the build lane, `pinTopFor`, the top bar or `--size-nav`) runs `pinned-clearance` too: the sticky bar covered content at short viewports three times in one QA pass before it existed. A feature the branch adds or changes gets its map entry added or updated **in the same branch**, so the verifier can reach it.
- **Independent verifier (26a).** The brief names this skill. Use it to reach features — **the acceptance criteria are the bar, not the map.** Return a row per criterion: what you ran, what you saw, the artefact path. Where the map and the site disagree, say so in the verdict's notes.
- **Commit draft.** The `Verified:` line may cite the run folder.

## Maintenance

**On every story that adds or changes a user-facing feature** (the author's job, in the same branch):

1. Update the feature's file, or create it from the entry contract in `features/README.md` and change the index row from `stub` to `mapped`.
2. Re-drive the changed recipe live and record `Last driven: <date> <short HEAD>` at the top of the file.
3. A removed feature: delete its file, its index row and its journey. A renamed id, label or link text: fix every journey and file that names it (`grep -rn` the skill folder).
4. Never weaken a journey to make it pass: a changed expectation needs the story's reason in the feature file.

**Periodic audit** (at an epic close, or when journeys keep tripping). Outcome: **clean**, **changed** (one batch of proven corrections) or **blocked** (say what blocked it). Edit only this skill's folder.

1. **Index hygiene.** Every row has a file (or is a `stub`), every file and journey has a row.
2. **Source pass.** For each feature file, read how it works now (`src/app/App.tsx`, the section and feature folders) and note drift with `path:line`.
3. **Live pass, required even when source looks clean.** Run every journey on a fresh dev server and on the production build; doctor first.
4. **Triage.** Wrong map → fix the map. A journey that can't reach working behaviour → fix the journey. Broken site behaviour → a finding for Chris, kept out of the map fix.
5. **Land** through the repo's usual branch and PR.

## Gotchas

- **`VITE_CHRIS_API` is unset locally** when there is no `.env`: the forms post to `/undefined/enquiry` and `/undefined/resume` on the dev server. The journey still blocks it; don't read `.env` to find out.
- **Two `nav[aria-label="Primary"]`** (the top bar's and the phone menu's): scope the top bar's as `header > div > nav[aria-label="Primary"]`.
- **Get in touch appears up to four times** (top bar, hero, Contact, phone menu): scope by section, e.g. `#contact button::-p-text(Get in touch)`.
- **In-page links glide** (`useAnchorScroll`): wait about 2 s before measuring where a heading landed.
- **Lazy pieces**: the physio drawing, the Burpees set and the paper mesh load after the load event or as they near the screen; scroll to the section and wait before a screenshot.
- **Breakpoints**: the phone layout (stacked, Menu button) is below 861px (`wide`); a drawer is a bottom sheet below 621px (`sheet`); the chapter rails show from 1280px (`xl`).
- **Full-page screenshots mislead** on the pinned scroll stories; screenshot each section in the window instead.
- **Headless screenshots miss GPU compositing faults.** Puppeteer's Chrome (headless or headed) didn't show the top bar's faded-out fade painting solid over the pinned physio rings and Wayfinder figure on phones; Chris's Chrome and Claude in Chrome did. When a report from a real browser disagrees with the journeys, look in Claude in Chrome (a 375px-wide window is the narrowest it goes) and make the journey read the computed style that causes it.
- **Reduced motion**: a journey's `"reducedMotion": true` emulates it; every scroll story then shows its static fallback.
