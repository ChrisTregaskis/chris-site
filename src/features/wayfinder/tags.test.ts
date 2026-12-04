import { describe, expect, it } from "vitest";
import {
  type Bounds,
  type Box3,
  layoutAt,
  PLATE_PIECE,
  settled,
  SUBS,
  type Vec3,
} from "./explode";
import { iso, type Point } from "./iso";
import { PART_ORDER, PLATFORM_INDEXES } from "./parts";
import {
  badgeBounds,
  liteViewBox,
  tagBox,
  tagLayout,
  type TagSpec,
  tierShift,
} from "./tags";
import { APART_EXTENT } from "./zoom";

/**
 * User units per CSS px where the figure settles: wide screens at 1280,
 * 1440 and 1920 (it grows while apart) and short ones (it shrinks, down to
 * `MIN_ZOOM` at 1280), then a tablet and two phones.
 */
const GROWN = [1.47, 1.33, 1.1];
const SHRUNK = [2.32, 1.93];
const WIDE = [...SHRUNK, ...GROWN];
const STACKED = [1.3, 2.57, 3.19];

const overlap = (a: Bounds, b: Bounds) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** A box's eight corners, drawn. */
function drawnCorners(b: Box3, o: Vec3 = [0, 0, 0]): Point[] {
  const corners: Point[] = [];
  for (const dx of [0, b.w]) {
    for (const dy of [0, b.d]) {
      for (const dz of [0, b.h]) {
        corners.push(iso(b.x + dx + o[0], b.y + dy + o[1], b.z + dz + o[2]));
      }
    }
  }
  return corners;
}

/**
 * Whether a number's box covers a box's drawing (a hexagon whose edges run
 * along the three drawn axes): no axis among the rectangle's and the
 * hexagon's edge normals separates them.
 */
function coversDrawing(box: Bounds, corners: readonly Point[]): boolean {
  const rect: Point[] = [
    [box.left, box.top],
    [box.right, box.top],
    [box.right, box.bottom],
    [box.left, box.bottom],
  ];
  const axes: Point[] = [
    [1, 0],
    [0, 1],
    [-0.5, 0.866],
    [0.5, 0.866],
  ];
  return axes.every(([ax, ay]) => {
    const along = (points: readonly Point[]) =>
      points.map(([x, y]) => x * ax + y * ay);
    const a = along(rect);
    const b = along(corners);
    return Math.min(...a) < Math.max(...b) && Math.min(...b) < Math.max(...a);
  });
}

/** Whether two segments cross (touching ends don't count). */
function cross([a, b]: [Point, Point], [c, d]: [Point, Point]) {
  const side = (p: Point, q: Point, r: Point) =>
    Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Each part's tags, settled, with each leader as drawn (dot to end). */
function* everyPart() {
  for (const lite of [false, true]) {
    for (const u of lite ? STACKED : WIDE) {
      for (const platform of PLATFORM_INDEXES) {
        const placed = tagLayout(lite, u, platform);
        for (const part of PART_ORDER) {
          const amounts = settled(part, lite);
          const layout = layoutAt(amounts, platform);
          const tags = [...placed.tags.values()].filter(
            (tag) => tag.part === part,
          );
          const dot = (tag: TagSpec): Point => {
            const o = tag.sub ? layout.offset.get(tag.sub) : undefined;
            const [x, y] = tag.at;
            return o
              ? [x + (o[0] - o[1]) * 0.866, y + (o[0] + o[1]) * 0.5 - o[2]]
              : tag.at;
          };
          yield {
            label: `${part} lite ${lite} at ${u} units/px on ${platform}`,
            part,
            u,
            tags,
            leaders: tags.map((tag): [Point, Point] => [dot(tag), tag.end]),
            layout,
            amounts,
            covers: placed.covers[part],
          };
        }
      }
    }
  }
}

describe("the exploded figure's number tags", () => {
  it("tags every piece, and the plate", () => {
    const { tags } = tagLayout(false, 1.3);
    expect(tags.size).toBe(SUBS.length + 1);
    expect(tags.get(PLATE_PIECE.id)?.sub).toBeNull();
  });

  it("never sets two of a part's numbers on top of each other", () => {
    const failures: string[] = [];
    for (const { label, tags, u } of everyPart()) {
      tags.forEach((a, i) => {
        for (const b of tags.slice(i + 1)) {
          if (overlap(tagBox(a, u), tagBox(b, u))) {
            failures.push(`${label}: ${a.id} on ${b.id}`);
          }
        }
      });
    }
    expect(failures).toEqual([]);
  });

  it("keeps every number clear of its own part's pieces", () => {
    const failures: string[] = [];
    for (const { label, tags, u, layout, part } of everyPart()) {
      const pieces = SUBS.filter((sub) => sub.part === part).flatMap((sub) =>
        sub.boxes.map((b) => drawnCorners(b, layout.offset.get(sub.id))),
      );
      for (const tag of tags) {
        if (pieces.some((piece) => coversDrawing(tagBox(tag, u), piece))) {
          failures.push(`${label}: ${tag.id}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("never crosses one leader over another", () => {
    const failures: string[] = [];
    for (const { label, tags, leaders } of everyPart()) {
      leaders.forEach((a, i) => {
        leaders.slice(i + 1).forEach((b, k) => {
          if (cross(a, b)) {
            failures.push(`${label}: ${tags[i].id} × ${tags[i + k + 1].id}`);
          }
        });
      });
    }
    expect(failures).toEqual([]);
  });

  it("lists every other badge its numbers would cover, so that badge steps aside", () => {
    const failures: string[] = [];
    for (const {
      label,
      tags,
      u,
      layout,
      amounts,
      part,
      covers,
    } of everyPart()) {
      for (const other of PART_ORDER) {
        if (other === part || covers.includes(other)) continue;
        const badge = badgeBounds(other, layout, amounts);
        for (const tag of tags) {
          if (overlap(tagBox(tag, u), badge)) {
            failures.push(`${label}: ${tag.id} on badge ${other}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps every number on screen on a phone, where the figure spans the width", () => {
    // The viewBox runs from -290 to 630; the page's gutter is at least 16px.
    const failures: string[] = [];
    for (const { label, tags, u } of everyPart()) {
      if (!label.includes("lite true")) continue;
      for (const tag of tags) {
        const box = tagBox(tag, u);
        if (box.left < -290 - 12 * u || box.right > 630 + 12 * u) {
          failures.push(`${label}: ${tag.id}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("frames every number on a phone, so none rises out of the drawing under the top bar", () => {
    for (const u of STACKED) {
      for (const platform of PLATFORM_INDEXES) {
        const placed = tagLayout(true, u, platform);
        const [, top, , height] = liteViewBox(placed, u).split(" ").map(Number);
        const highest = Math.min(
          ...[...placed.tags.values()].map((tag) => tagBox(tag, u).top),
        );
        // Every number inside the frame, with a leader's pad to spare...
        expect(highest, `${u} on ${platform}`).toBeGreaterThanOrEqual(top);
        // ...reaching up past the drawing's own frame only as far as they need.
        expect(
          top === -150 || top > highest - 5 * u,
          `${u} on ${platform}: ${top}`,
        ).toBe(true);
        expect(top + height).toBe(-150 + 590);
      }
    }
  });

  it("keeps every number within the drawing's own width on wide screens, so growing it keeps them on screen", () => {
    const failures: string[] = [];
    for (const { label, tags, u } of everyPart()) {
      // Shrunk, it draws in towards its bottom-right corner, so the margin
      // on its left only grows.
      if (label.includes("lite true") || SHRUNK.includes(u)) continue;
      for (const tag of tags) {
        if (tagBox(tag, u).left < APART_EXTENT.left) {
          failures.push(`${label}: ${tag.id}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("lines a part's numbers up: one column, one row, or one line along the plan", () => {
    for (const { label, tags } of everyPart()) {
      const byLine = new Map<string, TagSpec[]>();
      for (const tag of tags) {
        byLine.set(tag.line, [...(byLine.get(tag.line) ?? []), tag]);
      }
      for (const line of byLine.values()) {
        const { side } = line[0];
        const ends = line.map((tag) => tag.end);
        if (side === "left" || side === "right") {
          expect(new Set(ends.map(([x]) => x.toFixed(3))).size, label).toBe(1);
        } else if (side === "above" || side === "below") {
          expect(new Set(ends.map(([, y]) => y.toFixed(3))).size, label).toBe(
            1,
          );
        } else {
          // Along the plan's x axis: every step is 0.866 across to 0.5 down.
          const [first, ...rest] = ends;
          expect(new Set(line.map((tag) => tag.side)).size, label).toBe(1);
          for (const [x, y] of rest) {
            expect((y - first[1]) / (x - first[0]), label).toBeCloseTo(
              0.5 / 0.866,
              3,
            );
          }
        }
      }
    }
  });

  it("moves numbers with their part's tier, and not at all once settled or on a phone", () => {
    expect(tierShift("bff", settled("bff", false))).toEqual([0, 0]);
    expect(tierShift("bff", settled("bff", true))).toEqual([0, 0]);
    const [, dy] = tierShift("bff", { ...settled("bff", false), apart: 0 });
    // Assembled, the tier is all the way down: the numbers sit lower.
    expect(dy).toBeGreaterThan(0);
  });
});
