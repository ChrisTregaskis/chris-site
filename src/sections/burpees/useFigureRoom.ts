import { type RefObject, useLayoutEffect, useState } from "react";
import { FRAME_PX, GROUND_LINE_PX, HEAD_PX } from "./floor";

/** Clear space kept between the figure's head and the top bar, px. */
const CLEARANCE_PX = 16;

/**
 * Where the figure's head is drawn in his box, as a share of its height: the
 * drop that stands him on the box's bottom, plus the art's own margin.
 */
const HEAD_AT = (FRAME_PX - GROUND_LINE_PX + HEAD_PX) / FRAME_PX;

/**
 * The room the pinned stage keeps above the count, in px: as far as the
 * figure's head rises above the count's top (he stands on its baseline,
 * taller than its digits), plus clearance. The stage still centres the count
 * where there's room to spare; on a short screen it keeps this much above it
 * instead, so his head never pins under the top bar. Measured on mount, on
 * resize and when the stage's layout changes, never per frame: where he
 * stands against the count doesn't depend on where the stage puts them.
 */
export function useFigureRoom(
  grid: RefObject<HTMLElement>,
  /** The stage's measured layout: measure again when it changes. */
  layout: unknown,
  still: boolean,
): number {
  const [room, setRoom] = useState(0);

  useLayoutEffect(() => {
    if (still) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const figure =
        grid.current?.querySelector<HTMLElement>("[data-seal-figure]");
      const count = figure?.parentElement;
      if (!figure || !count) return;
      const box = figure.getBoundingClientRect();
      const rise =
        count.getBoundingClientRect().top - (box.top + box.height * HEAD_AT);
      const next = Math.ceil(Math.max(0, rise)) + CLEARANCE_PX;
      setRoom((last) => (last === next ? last : next));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
    };
  }, [grid, layout, still]);

  return room;
}
