import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { BAR_FADE_PX } from "@/lib/topClearance";

/**
 * The top bar's fade, as the stylesheet sets it. While a stage pinned flush
 * to the bar is stuck there (`data-flush`, set by useNavTone), the fade must
 * be gone, not just see-through: faded to nothing but still rendered, Chrome
 * composited on the GPU paints its box solid in the bar's colour over the
 * pinned stage, cutting the top off the drawing (the physio rings' visitor
 * and the Wayfinder part 1 numbers on phones). Headless Chrome doesn't show
 * it, so the browser journey reads the computed style; this pins the rule.
 */
const css = postcss.parse(
  readFileSync(resolve(__dirname, "index.css"), "utf8"),
);
const tokens = readFileSync(
  resolve(__dirname, "../ui/tokens/tokens.css"),
  "utf8",
);

function declarations(selector: string): Map<string, string> {
  let found: Rule | undefined;
  css.walkRules((rule) => {
    if (rule.selectors.includes(selector)) found = rule;
  });
  expect(found, `a rule for ${selector}`).toBeDefined();
  const values = new Map<string, string>();
  found?.walkDecls((decl) => {
    values.set(decl.prop, decl.value.replace(/\s+/g, " ").trim());
  });
  return values;
}

describe("the top bar's fade", () => {
  it("is there below the bar while nothing is pinned flush to it", () => {
    const fade = declarations(".top-bar::after");
    expect(fade.get("content")).toBe('""');
    expect(fade.get("top")).toBe("100%");
    expect(fade.get("visibility") ?? "visible").toBe("visible");
  });

  it("is as deep as the room pinned content keeps below the bar", () => {
    expect(declarations(".top-bar::after").get("height")).toBe(
      "var(--size-nav-fade)",
    );
    expect(tokens).toMatch(new RegExp(`--size-nav-fade:\\s*${BAR_FADE_PX}px;`));
  });

  it("is hidden outright under a stage pinned flush to the bar, not just faded", () => {
    const flush = declarations(".top-bar[data-flush]::after");
    expect(flush.get("opacity")).toBe("0");
    expect(flush.get("visibility")).toBe("hidden");
  });

  it("fades out first, then hides; comes back at once and fades in", () => {
    const flush = declarations(".top-bar[data-flush]::after");
    expect(flush.get("transition")).toMatch(
      /visibility 0s linear var\(--duration-state\)/,
    );
    expect(flush.get("transition")).toMatch(/opacity var\(--duration-state\)/);
    const fade = declarations(".top-bar::after");
    expect(fade.get("transition")).toMatch(/visibility 0s(,|$)/);
  });
});
