#!/usr/bin/env node
/**
 * Puppeteer driver for the verify skill: runs a JSON journey (a step list) in
 * a fresh headless Chrome at a real viewport, writes screenshots, saved values,
 * an optional video, the page console and any blocked write requests into the
 * run folder, then prints PASS or FAIL and exits 0 or 1.
 *
 * Installs nothing: it loads the puppeteer that ships with the Puppeteer MCP
 * server (and the Chrome that server downloaded). Each run is a new browser:
 * no cookies, no localStorage, so the drawers never open on a remembered
 * "done" view.
 *
 * Usage: node shoot.mjs <run-dir> <journey.json>
 *        node shoot.mjs --which          print the puppeteer it would use, then exit
 *   VERIFY_ORIGIN         the site's origin; a "goto" starting with "/" is
 *                         resolved against it (default http://localhost:5173)
 *   VERIFY_PUPPETEER_DIR  a puppeteer package directory, when the search finds none
 *   VERIFY_HEADED=1       show the browser window
 *
 * journey.json:
 *   { "width": 390, "height": 844, "mobile": true, "reducedMotion": false,
 *     "record": "feature-id.webm", "steps": [ ... ] }
 *   "mobile" (touch, mobile viewport) defaults to width < 768.
 *   "record" must end .webm and needs ffmpeg on PATH.
 *
 * Steps:
 *   { "goto": "/" }                                        or a full URL
 *   { "waitFor": "#contact-title", "timeout": 30000 }      CSS, ::-p-text(...), ::-p-aria(...)
 *   { "click": "::-p-aria(Get in touch)" }
 *   { "hover": "::-p-aria(Work)" }
 *   { "type": "input[name=name]", "text": "Ada" }
 *   { "press": "Escape" }
 *   { "scrollTo": "#about" }                               element to the top of the window
 *   { "scrollBy": 600 }                                    pixels down (negative: up)
 *   { "sleep": 800 }
 *   { "screenshot": "home-01-hero", "fullPage": false }    -> <run-dir>/home-01-hero.png
 *   { "eval": "window.innerWidth", "save": "home-width" }  -> <run-dir>/home-width.json
 *   { "evalFile": "../checks/pinned-clearance.js", "save": "pinned" }
 *                                     the same, with the expression in a file
 *                                     (relative to the journey's folder)
 *     eval checks (a mismatch fails the journey):
 *       "expect": <value>            the result, JSON-equal
 *       "expectIncludes": "text"     JSON of the result contains this text
 *   { "viewport": [390, 600] }        resize (mobile below 768); "goto" again after it
 *   { "expectNoWrites": true }        no POST/PUT/PATCH/DELETE was attempted so far
 *   { "expectNoErrors": true }        no uncaught page error so far
 *
 * Every request other than GET, HEAD and OPTIONS is aborted before it leaves
 * the browser and logged to <run-dir>/requests-<journey>.log, so a journey can
 * never send an enquiry or a CV request. Console lines and page errors go to
 * <run-dir>/console-<journey>.log.
 */
import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { execSync } from "node:child_process";

const MCP_PUPPETEER = join(
  "@modelcontextprotocol",
  "server-puppeteer",
  "node_modules",
  "puppeteer",
);

function candidateDirs() {
  const found = [];

  if (process.env.VERIFY_PUPPETEER_DIR) {
    found.push(process.env.VERIFY_PUPPETEER_DIR);
  }

  // A global install under nvm, Homebrew or npm's own prefix.
  const nvm = join(homedir(), ".nvm", "versions", "node");

  if (existsSync(nvm)) {
    for (const version of readdirSync(nvm)) {
      found.push(join(nvm, version, "lib", "node_modules", MCP_PUPPETEER));
    }
  }

  found.push(join("/opt/homebrew/lib/node_modules", MCP_PUPPETEER));
  found.push(join("/usr/local/lib/node_modules", MCP_PUPPETEER));

  try {
    found.push(
      join(execSync("npm root -g", { encoding: "utf8" }).trim(), MCP_PUPPETEER),
    );
  } catch {
    // npm absent: the other places are all there is.
  }

  // A server started with `npx -y @modelcontextprotocol/server-puppeteer` lives in npx's cache.
  const npx = join(homedir(), ".npm", "_npx");

  if (existsSync(npx)) {
    for (const entry of readdirSync(npx)) {
      found.push(join(npx, entry, "node_modules", MCP_PUPPETEER));
      found.push(join(npx, entry, "node_modules", "puppeteer"));
    }
  }

  return found;
}

const puppeteerDir = candidateDirs().find((dir) =>
  existsSync(join(dir, "package.json")),
);

if (process.argv[2] === "--which") {
  console.log(puppeteerDir ?? "none found; set VERIFY_PUPPETEER_DIR");
  process.exit(puppeteerDir ? 0 : 3);
}

const [runDir, journeyPath] = process.argv.slice(2);

if (!runDir || !journeyPath) {
  console.error(
    "usage: node shoot.mjs <run-dir> <journey.json>  |  node shoot.mjs --which",
  );
  process.exit(2);
}

if (!puppeteerDir) {
  console.error(
    "No puppeteer found (looked for the Puppeteer MCP server's install and the npx cache). Set VERIFY_PUPPETEER_DIR.",
  );
  process.exit(3);
}

const origin = (process.env.VERIFY_ORIGIN ?? "http://localhost:5173").replace(
  /\/$/,
  "",
);
const require = createRequire(join(puppeteerDir, "package.json"));
const puppeteer = require(puppeteerDir);
const plan = JSON.parse(readFileSync(resolve(journeyPath), "utf8"));
const name = basename(journeyPath, ".json");
const consoleLog = join(runDir, `console-${name}.log`);
const requestLog = join(runDir, `requests-${name}.log`);
const width = plan.width ?? 1440;
const height = plan.height ?? 900;
const mobile = plan.mobile ?? width < 768;
const blockedWrites = [];
const pageErrors = [];

const browser = await puppeteer.launch({
  headless: process.env.VERIFY_HEADED !== "1",
  defaultViewport: { width, height, isMobile: mobile, hasTouch: mobile },
});

let recorder;
let exitCode = 0;

function checkEval(step, value) {
  const json = JSON.stringify(value);

  if ("expect" in step && json !== JSON.stringify(step.expect)) {
    throw new Error(`expected ${JSON.stringify(step.expect)}, got ${json}`);
  }

  if (
    step.expectIncludes !== undefined &&
    !json.includes(step.expectIncludes)
  ) {
    throw new Error(
      `expected the result to include ${JSON.stringify(step.expectIncludes)}, got ${json}`,
    );
  }
}

try {
  const page = await browser.newPage();

  if (plan.reducedMotion) {
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
  }

  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const method = request.method();

    if (["GET", "HEAD", "OPTIONS"].includes(method)) {
      request.continue();
      return;
    }

    blockedWrites.push(`${method} ${request.url()}`);
    appendFileSync(requestLog, `[blocked] ${method} ${request.url()}\n`);
    request.abort();
  });
  page.on("console", (message) => {
    appendFileSync(consoleLog, `[${message.type()}] ${message.text()}\n`);
  });
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
    appendFileSync(consoleLog, `[pageerror] ${error.message}\n`);
  });

  for (const [index, step] of plan.steps.entries()) {
    const label = `step ${index + 1} ${JSON.stringify(step)}`;
    const timeout = step.timeout ?? 30_000;

    if (step.goto) {
      const url = step.goto.startsWith("/")
        ? `${origin}${step.goto}`
        : step.goto;
      await page.goto(url, { waitUntil: "networkidle2", timeout });

      if (plan.record && !recorder) {
        recorder = await page.screencast({ path: join(runDir, plan.record) });
      }
    } else if (step.waitFor) {
      await page.waitForSelector(step.waitFor, { timeout });
    } else if (step.click) {
      await page.locator(step.click).setTimeout(timeout).click();
    } else if (step.hover) {
      await page.locator(step.hover).setTimeout(timeout).hover();
    } else if (step.type) {
      await page
        .locator(step.type)
        .setTimeout(timeout)
        .fill(step.text ?? "");
    } else if (step.press) {
      await page.keyboard.press(step.press);
    } else if (step.scrollTo) {
      await page.$eval(step.scrollTo, (element) =>
        element.scrollIntoView({ block: "start", behavior: "instant" }),
      );
    } else if (step.scrollBy !== undefined) {
      await page.evaluate(
        (pixels) => window.scrollBy({ top: pixels, behavior: "instant" }),
        step.scrollBy,
      );
    } else if (step.sleep) {
      await new Promise((done) => setTimeout(done, step.sleep));
    } else if (step.screenshot) {
      await page.screenshot({
        path: join(runDir, `${step.screenshot}.png`),
        fullPage: step.fullPage === true,
      });
    } else if (step.viewport) {
      const [stepWidth, stepHeight] = step.viewport;
      const stepMobile = stepWidth < 768;
      await page.setViewport({
        width: stepWidth,
        height: stepHeight,
        isMobile: stepMobile,
        hasTouch: stepMobile,
      });
    } else if (step.eval || step.evalFile) {
      const source = step.evalFile
        ? readFileSync(
            resolve(dirname(resolve(journeyPath)), step.evalFile),
            "utf8",
          )
        : step.eval;
      const value = await page.evaluate(source);

      if (step.save) {
        writeFileSync(
          join(runDir, `${step.save}.json`),
          `${JSON.stringify(value, null, 2)}\n`,
        );
      }

      console.log(
        `${label.slice(0, 120)} -> ${JSON.stringify(value).slice(0, 400)}`,
      );
      checkEval(step, value);
      continue;
    } else if (step.expectNoWrites) {
      if (blockedWrites.length > 0) {
        throw new Error(
          `write requests attempted: ${blockedWrites.join(", ")}`,
        );
      }
    } else if (step.expectNoErrors) {
      if (pageErrors.length > 0) {
        throw new Error(`page errors: ${pageErrors.join(" | ")}`);
      }
    } else {
      throw new Error(`unknown step: ${label}`);
    }

    console.log(`ok  ${label.slice(0, 160)}`);
  }
} catch (error) {
  console.error(`FAILED: ${error.message}`);
  exitCode = 1;
} finally {
  // Chrome for Testing can hang on close; give each 10 s, then kill the process.
  const settle = (promise) =>
    Promise.race([promise, new Promise((done) => setTimeout(done, 10_000))]);

  await settle(recorder?.stop());
  await settle(browser.close());
  browser.process()?.kill("SIGKILL");
}

console.log(exitCode === 0 ? `PASS ${name}` : `FAIL ${name}`);
process.exit(exitCode);
