import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import words from "./rawColourWords.json";

/**
 * Raw colours live only in tokens.css. ESLint keeps them out of JS and TS
 * (`no-restricted-syntax` in .eslintrc.cjs); this keeps them out of the
 * rest: every stylesheet under src/, the two HTML entries, and the files
 * public/ serves and scripts/ renders.
 */
const ROOT = resolve(__dirname, "../../..");
const TOKENS = "src/ui/tokens/tokens.css";

/**
 * The only raw colours allowed outside tokens.css: each a copy of a token,
 * in a file that can't read the page's CSS variables, and checked to match
 * that token below.
 */
const ALLOWED = [
  {
    file: "index.html",
    literal: "#F2F4F4",
    token: "surface",
    reason: "the browser's theme-color, a meta tag: it can't read a variable",
  },
  {
    file: "showcase.html",
    literal: "#F2F4F4",
    token: "surface",
    reason: "the showcase's theme-color, the same",
  },
  {
    file: "public/favicon.svg",
    literal: "#BF3A1E",
    token: "accent",
    reason: "the favicon, an image drawn without the page's CSS: the red pen",
  },
  {
    file: "public/favicon.svg",
    literal: "#F2F4F4",
    token: "surface",
    reason: "the favicon's paper",
  },
] as const;

const NAMED = words.named.join("|");
const RAW = [
  // #fff, #ffff, #ffffff, #ffffffff (an id like #about is not hex).
  String.raw`#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])`,
  // rgb(), hsl() and friends, unless they read a token: rgb(var(--color-…)).
  String.raw`\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!\s*var\()`,
];
/** A named colour as a word of a CSS value or an SVG paint attribute. */
const NAMED_WORD = new RegExp(
  String.raw`(?<![\w-])(?:${NAMED})(?![\w-])`,
  "gi",
);
/** A Tailwind palette class, as `@apply` would take it. */
const PALETTE_CLASS = new RegExp(
  String.raw`(?<![\w-])[a-z-]+-(?:white|black|(?:${words.tailwindPalette.join("|")})-\d{2,3})(?![\w-])`,
  "gi",
);

/** Every text file the page or its tools draw with, outside JS and TS. */
function checkedFiles(): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(join(ROOT, dir)).flatMap((name) => {
      const path = `${dir}/${name}`;
      return statSync(join(ROOT, path)).isDirectory() ? walk(path) : [path];
    });
  return [
    ...walk("src").filter((path) => path.endsWith(".css") && path !== TOKENS),
    "index.html",
    "showcase.html",
    ...walk("public").filter((path) =>
      /\.(svg|html|json|webmanifest|xml)$/.test(path),
    ),
    ...(existsSync(join(ROOT, "scripts")) ? walk("scripts") : []).filter(
      (path) => /\.(css|html|svg)$/.test(path),
    ),
  ];
}

/** Each raw colour in a file's text, comments, strings in CSS and url()s left out. */
function rawColours(text: string): string[] {
  const code = text
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/url\([^)]*\)/g, " ");
  const found = RAW.flatMap((pattern) =>
    [...code.matchAll(new RegExp(pattern, "gi"))].map((match) => match[0]),
  );
  // Named colours: in CSS declarations (`color: white`) and SVG or HTML
  // paint attributes (`fill="white"`), never in prose, ids or class names.
  const values = [
    ...[...code.matchAll(/(?:^|[;{\s])[a-z-]+\s*:\s*([^;{}]+)/gi)].map(
      (match) => match[1].replace(/"[^"]*"|'[^']*'/g, " "),
    ),
    ...[
      ...code.matchAll(
        /\b(?:fill|stroke|color|bgcolor|stop-color|flood-color)\s*=\s*"([^"]*)"/gi,
      ),
    ].map((match) => match[1]),
  ];
  for (const value of values) {
    found.push(...[...value.matchAll(NAMED_WORD)].map((match) => match[0]));
  }
  for (const [line] of code.matchAll(/@apply[^;]*/g)) {
    found.push(...[...line.matchAll(PALETTE_CLASS)].map((match) => match[0]));
  }
  return found;
}

/** A token's colour as hex, from its channels in tokens.css. */
function tokenHex(token: string): string | undefined {
  const channels = readFileSync(join(ROOT, TOKENS), "utf8").match(
    new RegExp(String.raw`--color-${token}:\s*(\d+) (\d+) (\d+);`),
  );
  return channels
    ? `#${channels
        .slice(1)
        .map((n) => Number(n).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()}`
    : undefined;
}

describe("raw colours outside tokens.css", () => {
  it("finds every kind it is meant to", () => {
    expect(
      rawColours(`
        .a { color: #1a2023; background: rgb(26 32 35 / 0.2); }
        .b { border: 1px solid hsl(200 10% 20%); fill: white; }
        .c { @apply text-gray-500 bg-surface; }
        <rect fill="red" stroke="currentColor" />
      `),
    ).toEqual(["#1a2023", "rgb(", "hsl(", "white", "red", "text-gray-500"]);
  });

  it("lets tokens, ids, prose and properties through", () => {
    expect(
      rawColours(`
        /* #B3261E, the red pen in white text */
        html { scroll-padding-top: var(--size-nav); white-space: nowrap; }
        .d { color: rgb(var(--color-ink)); fill: currentColor; }
        .e { background: rgb(var(--color-surface) / 0.5) url(#mask); }
        .f { @apply bg-surface text-ink; }
        <a href="#about">Contact</a>
      `),
    ).toEqual([]);
  });

  it("are found nowhere but the allowed copies of a token", () => {
    const allowed = (file: string, literal: string) =>
      ALLOWED.some(
        (entry) =>
          entry.file === file &&
          entry.literal.toLowerCase() === literal.toLowerCase(),
      );
    const failures = checkedFiles().flatMap((file) =>
      rawColours(readFileSync(join(ROOT, file), "utf8"))
        .filter((literal) => !allowed(file, literal))
        .map(
          (literal) =>
            `${file}: ${literal} (use a token from ${TOKENS}, e.g. rgb(var(--color-ink)))`,
        ),
    );
    expect(failures).toEqual([]);
  });

  it("allows only copies of a token that still match it, each still in use", () => {
    for (const entry of ALLOWED) {
      expect(tokenHex(entry.token), entry.reason).toBe(entry.literal);
      const text = readFileSync(join(ROOT, entry.file), "utf8");
      expect(
        rawColours(text).some(
          (literal) => literal.toLowerCase() === entry.literal.toLowerCase(),
        ),
        `${entry.file} no longer holds ${entry.literal}: drop it from ALLOWED`,
      ).toBe(true);
    }
  });

  it("checks the stylesheets and pages it should", () => {
    const files = checkedFiles();
    expect(files).toEqual(
      expect.arrayContaining([
        "src/styles/index.css",
        "src/showcase/showcase.css",
        "index.html",
        "showcase.html",
        "public/favicon.svg",
        "scripts/og/og-card.html",
      ]),
    );
    expect(files).not.toContain(TOKENS);
  });
});
