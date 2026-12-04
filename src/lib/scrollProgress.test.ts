import { describe, expect, it } from "vitest";
import {
  milestoneAt,
  milestonesPassed,
  pinTopFor,
  runwayProgress,
  runwayTail,
  stickyProgress,
  viewportProgress,
} from "./scrollProgress";

describe("scroll progress", () => {
  it("runs from 0 to 1 over a pinned runway", () => {
    expect(runwayProgress(300, 200, 400)).toBe(0);
    expect(runwayProgress(0, 200, 400)).toBe(0.5);
    expect(runwayProgress(-500, 200, 400)).toBe(1);
    expect(runwayProgress(0, 200, 0)).toBe(1);
  });

  it("runs from 0 to 1 while a tall section's content sticks", () => {
    // 2000 tall in a 1000 viewport: 1000px of travel.
    expect(stickyProgress(0, 2000, 1000)).toBe(0);
    expect(stickyProgress(-500, 2000, 1000)).toBe(0.5);
    expect(stickyProgress(-1200, 2000, 1000)).toBe(1);
    // Sticking under a 68px bar.
    expect(stickyProgress(68, 2000, 1000, 68)).toBe(0);
    expect(stickyProgress(68 - 1068, 2000, 1000, 68)).toBe(1);
  });

  it("lights each milestone a fifth of the way into its share", () => {
    expect(milestonesPassed(0, 5)).toBe(0);
    expect(milestonesPassed(0.04, 5)).toBe(1);
    expect(milestonesPassed(0.5, 5)).toBe(3);
    expect(milestonesPassed(0.84, 5)).toBe(5);
  });

  it("tracks an element across the viewport", () => {
    expect(viewportProgress(1000, 400, 1000)).toBe(0);
    expect(viewportProgress(300, 400, 1000)).toBe(0.5);
    expect(viewportProgress(-400, 400, 1000)).toBe(1);
  });

  it("pins a panel centred, clear of the sticky bar, and keeps a tall one's bottom in view", () => {
    // Room to spare: centred (b3).
    expect(pinTopFor(900, 358, 68)).toBe(271);
    // A short phone: centring would tuck the heading under the 68px bar.
    expect(pinTopFor(667, 525, 68)).toBe(84);
    // Taller than the room under the bar: bottom 16px above the viewport's bottom.
    expect(pinTopFor(568, 576, 68)).toBe(-24);
    // No bar: centred, as before.
    expect(pinTopFor(600, 500)).toBe(50);
    // Too tall, but bottom-aligned its heading (77px down) still clears the
    // bar: only its padding goes under it (a 1280×600 window).
    expect(pinTopFor(600, 511, 68, { head: 77, body: 175 })).toBe(73);
    // Too tall, and bottom-aligned the bar would cut through its heading (40px
    // down): the head goes under the bar whole, the body (160px down) pins
    // 16px below it.
    expect(pinTopFor(600, 563, 68, { head: 40, body: 160 })).toBe(-76);
  });

  it("never pins a panel with the sticky bar's edge through its heading", () => {
    // The head runs from `head` to 16px above `body`.
    const bar = 68;
    const failures: string[] = [];
    for (let viewport = 480; viewport <= 1100; viewport += 4) {
      for (let height = 200; height <= 900; height += 7) {
        for (const [head, body] of [
          [0, 0],
          [40, 160],
          [77, 175],
          [24, 96],
        ]) {
          const top = pinTopFor(viewport, height, bar, { head, body });
          const label = `${viewport} ${height} ${head}-${body}: ${top}`;
          const clear = top + head >= bar;
          const under = top + body - 16 <= bar;
          if (!clear && !under) failures.push(`head cut, ${label}`);
          // Wherever the body fits under the bar, its top is in view.
          if (height - body <= viewport - bar - 32 && top + body < bar) {
            failures.push(`body under the bar, ${label}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("lengthens a pinned run so what follows enters at a set point in its runway", () => {
    // 1440 viewport, 550 panel pinned at 445: 445px of room under it. With a
    // 432px runway, entering at 70% leaves 30% (about 130px) of the room to
    // the runway, and the rest to the tail.
    expect(runwayTail(1440, 445, 550, 432, 0.7)).toBeCloseTo(445 - 129.6);
    // Entering at the very end: the tail is the whole room.
    expect(runwayTail(900, 175, 550, 300, 1)).toBe(175);
    // Too little room to wait for 70%: no tail, it enters a little later.
    expect(runwayTail(900, 175, 550, 900, 0.7)).toBe(0);
    // A panel that fills the room needs no tail.
    expect(runwayTail(667, 84, 600, 300, 0.7)).toBe(0);
  });

  it("places each milestone a fifth of the way into its share of the run", () => {
    expect(milestoneAt(0, 5)).toBeCloseTo(0.04);
    expect(milestoneAt(2, 5)).toBeCloseTo(0.44);
    expect(milestoneAt(4, 5)).toBeCloseTo(0.84);
  });
});
