/*
 * Pinned content never slides under the sticky top bar or into its fade, and
 * is never cut off.
 *
 * Run in the page by a journey's `evalFile` step (shoot.mjs), at a short
 * viewport. Scrolls the whole page from top to bottom a fifth of a screen at
 * a time and, at every stop (once the bar's fade has finished any
 * transition), finds each sticky element that is pinned (stuck at its
 * `top`), apart from the bar itself, and everything it draws: its text
 * (lines of HTML text and SVG text), images, canvases, SVGs drawn without a
 * transform, the shapes inside SVGs (circles, paths, rects and the like, but
 * not what a mask or clip path draws only in part, nor anything in `<defs>`),
 * and form controls, skipping what is hidden (display, visibility, an
 * opacity under 0.05 on the way up, `.sr-only`). Two ways to lose it:
 *
 * - Under the bar: drawn above the bar's edge, the bottom of its fade
 *   (`.top-bar::after`) wherever the fade is rendered. At full strength it
 *   veils whatever sits in it; faded out to nothing but still rendered,
 *   Chrome composited on the GPU paints its box solid in the bar's colour
 *   over a pinned stage (headless screenshots show neither as a fault, so
 *   this reads the fade's computed style). Only a fade that's gone (no
 *   content, display none, visibility hidden) leaves the edge at the bar.
 * - Cut off, for a drawing (an image, canvas or video, or a drawn SVG,
 *   `svg[role="img"]`, and all it draws): outside an ancestor that clips it
 *   (an element whose overflow isn't visible, clipped to its padding box) or
 *   outside the viewport of an `<svg>` that doesn't let its content overflow
 *   (its own viewBox crops it). Text, controls and icons aren't held to
 *   this: a rolling odometer or a truncated label clips them by design.
 *
 * One exception, declared in the markup: content inside `[data-pin-head]` (a
 * pinned panel's heading and lede) may go under the bar while its body
 * plays, but only whole: hidden by what's painted solid (the bar, or a
 * faded-out fade's box), never cut by its edge nor left in a fade at full
 * strength.
 *
 * Resolves to { violations, pinned }: `violations` lists the worst hit per
 * pinned element, drawing and kind (empty when the page is clear), and
 * `pinned` names every pinned element seen (by its nearest id), so a sweep
 * that reached nothing can't pass.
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
  const SHAPES = new Set([
    "circle",
    "ellipse",
    "rect",
    "line",
    "polyline",
    "polygon",
    "path",
    "image",
    "use",
  ]);
  /** SVG containers whose contents aren't drawn where they stand. */
  const UNDRAWN = "defs, mask, clipPath, marker, pattern, symbol";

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
  /** A shape a mask or clip path draws only in part: its box overstates it. */
  const partlyDrawn = (shape) => {
    const svg = shape.ownerSVGElement;
    for (let at = shape; at && at !== svg; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (
        (style.maskImage && style.maskImage !== "none") ||
        (style.mask && style.mask !== "none") ||
        style.clipPath !== "none"
      )
        return true;
    }
    return false;
  };
  /** What names a shape: the nearest data-* the drawing gives its parts. */
  const shapeLabel = (shape) => {
    const part = shape.closest(
      "[data-node], [data-route], [data-ring], [data-draw], [data-part]",
    );
    if (!part) return shape.tagName;
    const attr = ["node", "route", "ring", "draw", "part"].find(
      (key) => part.dataset[key] !== undefined,
    );
    return `${shape.tagName} [data-${attr}=${part.dataset[attr]}]`;
  };

  /**
   * The bar's edges: `clear`, the line pinned content stays below (the
   * bottom of the fade while it's rendered, else the bar's), and `solid`,
   * what's painted solid above it, behind which a head may go whole (the bar,
   * or the fade's box while it's faded out but still rendered).
   */
  const barEdges = () => {
    const rect = bar.getBoundingClientRect();
    const fade = getComputedStyle(bar, "::after");
    if (
      fade.content === "none" ||
      fade.content === "normal" ||
      fade.display === "none" ||
      fade.visibility === "hidden"
    )
      return { clear: rect.bottom, solid: rect.bottom };
    const top = rect.top + (parseFloat(fade.top) || rect.height);
    const clear = Math.max(rect.bottom, top + (parseFloat(fade.height) || 0));
    return {
      clear,
      solid: parseFloat(fade.opacity) < 0.05 ? clear : rect.bottom,
    };
  };
  /** Waits for the bar's fade to finish fading in or out. */
  const fadeSettled = async () => {
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect?.target === bar &&
          animation.effect?.pseudoElement === "::after" &&
          animation.playState === "running",
      );
    if (running.length === 0) return;
    // A fade cancelled midway rejects `finished`: that's settled too.
    await Promise.race([
      Promise.all(
        running.map((animation) => animation.finished.catch(() => {})),
      ),
      pause(2000),
    ]);
    await frames(2);
  };

  /*
   * The rect an element's drawing is clipped to, from every clipping ancestor
   * (per stop, cached by element): { top, bottom, left, right, by }.
   */
  let clips = new Map();
  const NO_CLIP = {
    top: -Infinity,
    bottom: Infinity,
    left: -Infinity,
    right: Infinity,
    by: null,
  };
  const clipOf = (element) => {
    if (!element || element === document.documentElement) return NO_CLIP;
    if (clips.has(element)) return clips.get(element);
    const outer = clipOf(element.parentElement);
    const style = getComputedStyle(element);
    let clip = outer;
    const narrow = (top, bottom, left, right) => {
      clip = {
        top: Math.max(clip.top, top),
        bottom: Math.min(clip.bottom, bottom),
        left: Math.max(clip.left, left),
        right: Math.min(clip.right, right),
        by: nameOf(element) + ` ${element.tagName.toLowerCase()}`,
      };
    };
    if (element instanceof SVGSVGElement) {
      // An <svg> crops to its viewport unless its overflow is visible.
      if (style.overflow !== "visible" && style.overflowY !== "visible") {
        const rect = element.getBoundingClientRect();
        narrow(rect.top, rect.bottom, rect.left, rect.right);
      }
    } else if (element instanceof HTMLElement) {
      const clipsY = style.overflowY !== "visible";
      const clipsX = style.overflowX !== "visible";
      if (clipsX || clipsY) {
        const rect = element.getBoundingClientRect();
        const top = rect.top + element.clientTop;
        const left = rect.left + element.clientLeft;
        narrow(
          clipsY ? top : -Infinity,
          clipsY ? top + element.clientHeight : Infinity,
          clipsX ? left : -Infinity,
          clipsX ? left + element.clientWidth : Infinity,
        );
      }
    }
    clips.set(element, clip);
    return clip;
  };

  /** Every box `root` draws: { rect, label, head, host, figure, text }. */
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
      let thin = false;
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
      } else if (
        node instanceof SVGGraphicsElement &&
        SHAPES.has(node.tagName) &&
        !node.closest(UNDRAWN)
      ) {
        if (partlyDrawn(node)) continue;
        host = node;
        rects = [node.getBoundingClientRect()];
        label = shapeLabel(node);
        thin = true; // a hairline is drawn though its box is flat
      } else {
        continue;
      }
      rects = rects.filter((rect) =>
        thin
          ? rect.width >= 1 || rect.height >= 1
          : rect.width >= 1 && rect.height >= 1,
      );
      if (rects.length === 0) continue;
      const head = Boolean(host.closest("[data-pin-head]"));
      const text = node.nodeType === Node.TEXT_NODE;
      const figure =
        Boolean(host.closest('svg[role="img"]')) ||
        ["IMG", "CANVAS", "VIDEO"].includes(host.tagName);
      for (const rect of rects)
        boxes.push({ rect, label, head, host, figure, text });
    }
    return boxes;
  };

  const worst = new Map();
  const pinned = new Set();
  const note = (key, over, y) => {
    if ((worst.get(key)?.over ?? -1) < over) {
      worst.set(key, { over, at: Math.round(y) });
    }
  };
  const step = Math.max(40, Math.round(innerHeight * 0.2));
  const end = document.documentElement.scrollHeight - innerHeight;
  let candidates = [];

  for (let y = 0, stop = 0; y <= end + step; y += step, stop += 1) {
    scrollTo({ top: Math.min(y, end), behavior: "instant" });
    await frames(3);
    await pause(50);
    await fadeSettled();
    clips = new Map();
    if (stop % 10 === 0) {
      candidates = [...document.querySelectorAll("body *")].filter(
        (element) =>
          !bar.contains(element) &&
          !element.contains(bar) &&
          getComputedStyle(element).position === "sticky",
      );
    }
    const edge = barEdges();
    const at = Math.min(y, end);
    for (const element of candidates) {
      const style = getComputedStyle(element);
      if (style.position !== "sticky") continue;
      const rect = element.getBoundingClientRect();
      const top = parseFloat(style.top);
      if (!Number.isFinite(top) || Math.abs(rect.top - top) > 1) continue; // not pinned
      if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const name = nameOf(element);
      pinned.add(name);
      for (const box of drawnBoxes(element)) {
        const { rect: drawn, label, head, host } = box;
        const under =
          drawn.top < edge.clear - 0.5 &&
          !(head && drawn.bottom <= edge.solid + 0.5);
        // A text node is clipped by the element it's in; anything else by its parent.
        const clip = box.figure
          ? clipOf(box.text ? host : host.parentElement)
          : NO_CLIP;
        const cut = Math.max(
          clip.top - drawn.top,
          drawn.bottom - clip.bottom,
          clip.left - drawn.left,
          drawn.right - clip.right,
        );
        if (!under && !(cut > 0.5)) continue;
        if (hidden(host)) continue;
        if (under) {
          // The edge it crossed: what's painted solid, or only a fade at full strength.
          const where =
            drawn.top >= edge.solid - 0.5
              ? "in the bar's fade"
              : head
                ? "cut by the bar"
                : "under the bar";
          note(
            `${name} ${label}${head ? " (head)" : ""}: ${where}`,
            Math.round(edge.clear - drawn.top),
            at,
          );
        }
        if (cut > 0.5) {
          note(`${name} ${label}: cut off by ${clip.by}`, Math.round(cut), at);
        }
      }
    }
  }

  const violations = [...worst.entries()]
    .sort((a, b) => b[1].over - a[1].over)
    .map(
      ([key, { over, at }]) =>
        `${key}, ${over}px (${innerWidth}x${innerHeight}, scrolled to ${at})`,
    );
  return { violations, pinned: [...pinned].sort() };
})();
