/*
 * Pinned content never slides under the sticky top bar.
 *
 * Run in the page by a journey's `evalFile` step (shoot.mjs), at a short
 * viewport. Scrolls the whole page from top to bottom a fifth of a screen at
 * a time and, at every stop, finds each sticky element that is pinned (stuck
 * at its `top`), apart from the bar itself, and the topmost of what it draws:
 * its text (lines of HTML text and SVG text), images, canvases, SVGs drawn
 * without a transform, and form controls, skipping what is hidden (display,
 * visibility, an opacity under 0.05 on the way up, `.sr-only`). Anything
 * drawn above the bar's bottom edge is under the bar.
 *
 * One exception, declared in the markup: content inside `[data-pin-head]` (a
 * pinned panel's heading and lede) may go under the bar while its body
 * plays, but only whole: the bar's edge may never cut through it.
 *
 * Resolves to { violations, pinned }: `violations` lists the worst hit per
 * pinned element and drawing (empty when the page is clear), and `pinned`
 * names every pinned element seen (by its nearest id), so a sweep that
 * reached nothing can't pass.
 */
(async () => {
  const frames = (count) =>
    new Promise((done) => {
      let left = count;
      const tick = () => (--left <= 0 ? done() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    });
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));

  const bar = document.querySelector(".top-bar");
  if (!bar)
    return { violations: ["no sticky top bar (.top-bar) found"], pinned: [] };

  const DRAWN = new Set([
    "IMG",
    "CANVAS",
    "VIDEO",
    "BUTTON",
    "INPUT",
    "SELECT",
    "TEXTAREA",
  ]);
  const nameOf = (element) => {
    const owner = element.closest("[id]");
    return owner ? `#${owner.id}` : element.tagName.toLowerCase();
  };
  const hidden = (element) => {
    if (element.closest(".sr-only")) return true;
    let opacity = 1;
    for (
      let at = element;
      at && at !== document.documentElement;
      at = at.parentElement
    ) {
      const style = getComputedStyle(at);
      if (style.display === "none" || style.visibility === "hidden")
        return true;
      opacity *= parseFloat(style.opacity);
      if (opacity < 0.05) return true;
    }
    return false;
  };

  /** Every box `root` draws: [top, bottom, label, head]. */
  const drawnBoxes = (root) => {
    const boxes = [];
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      let host;
      let rects;
      let label;
      if (node.nodeType === Node.TEXT_NODE) {
        if (!node.textContent.trim()) continue;
        host = node.parentElement;
        const range = document.createRange();
        range.selectNodeContents(node);
        rects = [...range.getClientRects()];
        label = `"${node.textContent.trim().slice(0, 24)}"`;
      } else if (
        DRAWN.has(node.tagName) ||
        (node.tagName === "svg" && getComputedStyle(node).transform === "none")
      ) {
        host = node;
        rects = [node.getBoundingClientRect()];
        label =
          node.tagName.toLowerCase() +
          (node.getAttribute("src")
            ? ` ${node.getAttribute("src").split("/").pop()}`
            : "");
      } else {
        continue;
      }
      rects = rects.filter((rect) => rect.width >= 1 && rect.height >= 1);
      if (rects.length === 0 || hidden(host)) continue;
      const head = Boolean(host.closest("[data-pin-head]"));
      for (const rect of rects)
        boxes.push([rect.top, rect.bottom, label, head]);
    }
    return boxes;
  };

  const worst = new Map();
  const pinned = new Set();
  const step = Math.max(40, Math.round(innerHeight * 0.2));
  const end = document.documentElement.scrollHeight - innerHeight;
  let candidates = [];

  for (let y = 0, stop = 0; y <= end + step; y += step, stop += 1) {
    scrollTo({ top: Math.min(y, end), behavior: "instant" });
    await frames(3);
    await pause(50);
    if (stop % 10 === 0) {
      candidates = [...document.querySelectorAll("body *")].filter(
        (element) =>
          !bar.contains(element) &&
          !element.contains(bar) &&
          getComputedStyle(element).position === "sticky",
      );
    }
    const edge = bar.getBoundingClientRect().bottom;
    for (const element of candidates) {
      const style = getComputedStyle(element);
      if (style.position !== "sticky") continue;
      const rect = element.getBoundingClientRect();
      const top = parseFloat(style.top);
      if (!Number.isFinite(top) || Math.abs(rect.top - top) > 1) continue; // not pinned
      if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const name = nameOf(element);
      pinned.add(name);
      for (const [boxTop, boxBottom, label, head] of drawnBoxes(element)) {
        if (boxTop >= edge - 0.5) continue; // clear of the bar
        if (head && boxBottom <= edge + 0.5) continue; // a head, under the bar whole
        const over = Math.round(edge - boxTop);
        const key = `${name} ${label}${head ? " (head, cut)" : ""}`;
        if ((worst.get(key)?.over ?? -1) < over) {
          worst.set(key, { over, at: Math.round(Math.min(y, end)) });
        }
      }
    }
  }

  const violations = [...worst.entries()]
    .sort((a, b) => b[1].over - a[1].over)
    .map(
      ([key, { over, at }]) =>
        `${key}: ${over}px under the bar (${innerWidth}x${innerHeight}, scrolled to ${at})`,
    );
  return { violations, pinned: [...pinned].sort() };
})();
