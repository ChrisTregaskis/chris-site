/**
 * Raw colours live only in src/ui/tokens/tokens.css. These patterns find a
 * colour written anywhere else in JS and TS: a hex value, a colour function
 * that doesn't read a token, a Tailwind palette class (`text-gray-500`,
 * `bg-white`), or a named colour in a colour attribute, a style or a canvas.
 * CSS and HTML files are checked by src/ui/tokens/rawColours.test.ts.
 */
const {
  named: NAMED,
  tailwindPalette: PALETTE,
} = require("./src/ui/tokens/rawColourWords.json");

const NAMED_COLOURS = NAMED.join("|");
const UTILITY =
  "bg|text|border(?:-[xytrblse])?|fill|stroke|from|via|to|ring|ring-offset|outline|decoration|shadow|accent|caret|divide|placeholder";
const RAW_IN_STRING = [
  // #fff, #ffff, #ffffff, #ffffffff (an anchor like #about is not hex).
  String.raw`#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])`,
  // rgb(), hsl() and friends, unless they read a token: rgb(var(--color-…)).
  // In a template literal, `rgba(${…})` builds one from values read at run time.
  String.raw`\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!\s*var\()(?!\s*$)`,
  // Tailwind's own palette: text-gray-500, bg-white, hover:stroke-black/40.
  String.raw`(?:^|[\s:!])(?:${UTILITY})-(?:white|black|(?:${PALETTE.join("|")})-\d{2,3})(?:\/\d+)?(?![\w-])`,
  // A named colour as an arbitrary value: bg-[white], [color:red].
  String.raw`\[(?:[a-z-]+:)?(?:${NAMED_COLOURS})\]`,
].join("|");
const COLOUR_ATTRIBUTES =
  "fill|stroke|color|stopColor|floodColor|lightingColor";
const COLOUR_PROPERTIES =
  "color|background|backgroundColor|border|borderColor|borderTopColor|borderRightColor|borderBottomColor|borderLeftColor|outline|outlineColor|fill|stroke|stopColor|floodColor|caretColor|accentColor|textDecorationColor|boxShadow|textShadow|fillStyle|strokeStyle|shadowColor";
const RAW_COLOUR_MESSAGE =
  "Raw colour: colours live only in src/ui/tokens/tokens.css. Use a token (`text-ink`, `stroke-line-strong`, `bg-accent/10`, or `rgb(var(--color-…))` in an arbitrary value), adding one there if none fits. Not paint (a mask)? Disable this line with the reason.";

module.exports = {
  extends: "kentcdodds",
  parserOptions: {
    project: "./tsconfig.json",
  },
  ignorePatterns: [
    "sst.config.ts",
    "vite.config.ts",
    "tailwind.config.ts",
    "tailwind.showcase.config.ts",
    "sst-env.d.ts",
    "src/sst-env.d.ts",
    "dist/",
    "coverage/",
    ".sst/",
  ],
  plugins: ["react-hooks"],
  rules: {
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "error",
    "no-restricted-syntax": [
      "error",
      // kentcdodds' own.
      "WithStatement",
      {
        selector: `Literal[value=/${RAW_IN_STRING}/i]`,
        message: RAW_COLOUR_MESSAGE,
      },
      {
        selector: `TemplateElement[value.raw=/${RAW_IN_STRING}/i]`,
        message: RAW_COLOUR_MESSAGE,
      },
      {
        // fill="white" on an SVG: anything but none, currentColor, a url() or a token.
        selector: `JSXAttribute[name.name=/^(?:${COLOUR_ATTRIBUTES})$/] > Literal[value=/^(?!\\s*(?:none|currentColor|transparent|inherit)\\s*$|\\s*url\\(|\\s*var\\(|\\s*rgba?\\(\\s*var\\()/i]`,
        message: RAW_COLOUR_MESSAGE,
      },
      {
        // { color: "white" } in a style, a motion value or a canvas.
        selector: `:matches(Property[key.name=/^(?:${COLOUR_PROPERTIES})$/] > Literal.value, AssignmentExpression[left.property.name=/^(?:${COLOUR_PROPERTIES})$/] > Literal.right)[value=/(?:^|[\\s,(])(?:${NAMED_COLOURS})(?![\\w-])/i]`,
        message: RAW_COLOUR_MESSAGE,
      },
    ],
  },
  overrides: [
    {
      // Tests read and compare colours; they don't paint any.
      files: ["**/*.test.ts", "**/*.test.tsx", "src/test/**"],
      rules: {
        "no-restricted-syntax": ["error", "WithStatement"],
      },
    },
  ],
};
