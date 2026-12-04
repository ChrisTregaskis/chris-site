const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Progress through a pinned runway: 0 when the run's top reaches `pinTop`
 * (where its content pins), 1 after `runway` more pixels of scroll.
 */
export function runwayProgress(
  runTop: number,
  pinTop: number,
  runway: number,
): number {
  return runway > 0 ? clamp01((pinTop - runTop) / runway) : 1;
}

/**
 * Progress through a tall section whose content sticks at `stickTop`: 0 as it
 * sticks, 1 as it is about to scroll away.
 */
export function stickyProgress(
  top: number,
  height: number,
  viewportHeight: number,
  stickTop = 0,
): number {
  const travel = height - (viewportHeight - stickTop);
  return travel > 0 ? clamp01((stickTop - top) / travel) : 1;
}

/**
 * How many of `count` milestones a 0 to 1 progress has passed. Each lights a
 * little after its share of the run begins (b3: at (i + 0.2) / count).
 */
export function milestonesPassed(progress: number, count: number): number {
  let passed = 0;
  for (let i = 0; i < count; i++) {
    if (progress >= milestoneAt(i, count) - 0.001) passed = i + 1;
  }
  return passed;
}

/**
 * Progress of an element through the viewport: 0 as its top enters at the
 * bottom, 1 as its bottom leaves at the top.
 */
export function viewportProgress(
  top: number,
  height: number,
  viewportHeight: number,
): number {
  return clamp01((viewportHeight - top) / (viewportHeight + height));
}

/** Where a pinned panel's parts start, px from its top. */
export interface PanelShape {
  /** Its first content, below its top padding: its heading. */
  head?: number;
  /**
   * What plays out in it. Everything above (the heading and its lede) is
   * its head, ending at least 16px above this.
   */
  body?: number;
}

/**
 * Where a pinned panel of `height` sits, from the viewport top: centred, but
 * at least 16px below the sticky bar (`clearance`). One too tall for the room
 * under the bar lines its bottom up 16px above the viewport's bottom, so
 * whatever plays out in it stays in view, as long as that leaves its heading
 * clear of the bar. Where it wouldn't, the bar never cuts through the
 * heading: the whole head goes under it and the body pins 16px below it
 * (or, a body too tall even for that, bottom-aligned).
 */
export function pinTopFor(
  viewportHeight: number,
  height: number,
  clearance = 0,
  { head = 0, body = 0 }: PanelShape = {},
): number {
  const top = Math.max(clearance + 16, (viewportHeight - height) / 2);
  if (top + height <= viewportHeight - 16) return top;
  const bottomAligned = viewportHeight - height - 16;
  if (bottomAligned + head >= clearance + 16) return bottomAligned;
  return Math.min(bottomAligned, clearance + 16 - body);
}

/**
 * How much longer a pinned panel's run should be than its runway, so what
 * follows it starts to enter (its top reaches the viewport's bottom) at
 * `enterAt` of the way through the runway rather than earlier. Without it,
 * the room under a pinned panel shows the next section early, the more so
 * the taller the screen. Never negative: where the room is too small for
 * that, the next section simply enters a little later.
 */
export function runwayTail(
  viewportHeight: number,
  pinTop: number,
  height: number,
  runway: number,
  enterAt: number,
): number {
  const room = Math.max(0, viewportHeight - pinTop - height);
  return Math.max(0, room - (1 - enterAt) * runway);
}

/** Where milestone `index` (0-based) of `count` lights, as a 0 to 1 progress. */
export function milestoneAt(index: number, count: number): number {
  return (index + 0.2) / count;
}
