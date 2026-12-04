# chris-site feature map

The maintained source for verifying chris-site's visitor-facing behaviour. Read the index, then open the matching feature file as the recipe. `stub` rows are inventoried but not yet mapped in full.

## Baseline preconditions

- A server on localhost: `pnpm dev` (`http://localhost:5173/`) or `pnpm preview` after `pnpm build` (`http://localhost:4173/`); see SKILL.md Launch.
- `scripts/doctor.sh <origin>` prints `HEALTHY` and names this checkout and branch.
- No sign-in, no roles, no seed data: every visitor sees the same page.

## Driving conventions

- Start every recipe from a fresh page load (journeys always do: a new browser each run).
- Prefer section and heading ids, `aria-*` attributes and visible text over class names or positions.
- Treat every command and quoted name as literal.
- Never send a form; journeys block writes, Claude in Chrome does not.

## Proof and skip reporting

- Capture the action and the resulting state; a screenshot shows the site at the width the claim is about.
- A width claim carries `window.innerWidth`; a "nothing was sent" claim carries `expectNoWrites` (and no `requests-*.log`).
- Name the feature ID and entry point with every artefact.
- An unreachable path is reported with the selector or link attempted and what was missing, never as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title, a `Status:` line (`mapped`) and a `Last driven:` line (date and short HEAD), then one paragraph on what the visitor can do. Then exactly these H2s, in order:

1. `Sub-features` — short IDs, one line each.
2. `How to reach it` — every entry point (section, link, button, width).
3. `Driving it` — starts with `Preconditions:`, then labelled bullets pairing each visitor action with the exact driver step and the observable result.
4. `What working looks like` — the observable end state that proves it.
5. `Gotchas` — traps that waste or invalidate a run.

Keep implementation detail out: visitor paths, stable handles, commands and observable proof only.

## Index

| Area          | Feature                                   | Entry                                                                                  | Working looks like                                                                                                                                              | File                                        | Status    |
| ------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------- |
| Page          | Home: hero and top bar                    | `/` (`#top`), the sticky `header`                                                      | Title and headline render; Work menu lists the three case studies; Work, About and Contact links glide to their headings                                        | [home-and-nav](./home-and-nav.md)           | mapped    |
| Page          | About                                     | `#about`                                                                               | Heading, photo loaded with its alt text, two paragraphs                                                                                                         | [about-and-contact](./about-and-contact.md) | mapped    |
| Page          | Contact and outside links                 | `#contact`                                                                             | Get in touch, Request my CV, then LinkedIn, GitHub and Articles (Medium), each opening a new tab with `noopener`                                                | [about-and-contact](./about-and-contact.md) | mapped    |
| Forms         | Enquiry drawer                            | Get in touch (top bar, hero, Contact, phone menu)                                      | Drawer opens with Name, Email address, What kind of help, What's it about?; an empty send shows three errors and sends nothing; Escape closes and returns focus | [enquiry-drawer](./enquiry-drawer.md)       | mapped    |
| Layout        | Phone width and the phone menu            | widths 320 and 390 (below 861)                                                         | No sideways scroll; top-bar links hidden; Menu opens a full-screen menu; a link closes it and glides                                                            | [phone-width](./phone-width.md)             | mapped    |
| Forms         | CV drawer                                 | Request my CV (hero, Contact, phone menu)                                              | Drawer opens; an empty submit shows its errors; never submitted (it posts to `/resume`, emails Chris and unlocks the CV)                                        | —                                           | stub      |
| Case study 1  | Wayfinder figure                          | `#work`, scrolling the steps, the step picker                                          | The figure comes apart into numbered pieces; each part's step puts it in focus in the red pen; phones open only the part in focus                               | —                                           | stub      |
| Case study 1  | Wayfinder chat demo                       | the demo step (10), its Try it                                                         | A message runs the route through the figure and a reply lands; the route clears after it                                                                        | —                                           | stub      |
| Case study 1  | How it was built lane                     | `#how-it-was-built`                                                                    | The red line fills stage by stage as it scrolls; lit from the start under reduced motion                                                                        | —                                           | stub      |
| Case study 2  | Physio rings and journeys                 | `#physio`, the step picker, Try it (on the drawing below 861px, unless reduced motion) | Each step draws its ring on; Try it sends a pulse through what the step revealed and shows its trace; static under reduced motion                               | [physio-rings](./physio-rings.md)           | mapped    |
| Case study 3  | Burpees set                               | `#burpees`                                                                             | The count rises 0 to 100 with scroll, the calls change, Done arrives at 100                                                                                     | —                                           | stub      |
| Cross-cutting | Reduced motion                            | any journey with `"reducedMotion": true`                                               | Static fallbacks: nothing pins, every step shown, the finished set                                                                                              | —                                           | stub      |
| Cross-cutting | Surface mesh                              | hero, About, Contact                                                                   | Pencil mesh at the page's ends only, never over the case studies or under text below its contrast floor                                                         | —                                           | stub      |
| Tools         | Design system showcase                    | `/showcase.html` (live `/showcase`)                                                    | Every token and component renders; `noindex`                                                                                                                    | —                                           | stub      |
| Tools         | Dev panel                                 | `pnpm dev` only                                                                        | Hidden while no experiment defines a group; absent from `dist/`                                                                                                 | —                                           | stub      |
| Site files    | robots, sitemap, llms.txt, agent manifest | `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/.well-known/ard.json`                    | 200 with the expected content (pinned by `src/test/agentFiles.test.ts`)                                                                                         | —                                           | stub      |
| Production    | Live smoke                                | `https://chris-tregaskis.uk/`                                                          | 200 and the expected `<title>`; read-only                                                                                                                       | —                                           | stub      |
| Theme         | Dark version toggle                       | —                                                                                      | Not built: the site has one light look (`CLAUDE.md`). Map it when it ships                                                                                      | —                                           | not built |
