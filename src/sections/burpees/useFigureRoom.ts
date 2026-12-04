import { type RefObject, useLayoutEffect, useState } from "react";
import { BAR_FADE_PX } from "@/lib/topClearance";

/**
 * The room the pinned stage keeps above the count, in px: as far as the
 * figure's drawing rises above the count's top (he stands on its baseline,
 * taller than its digits), plus the top bar's fade. The stage still centres
 * the count where there's room to spare; on a short screen it keeps this
 * much above it instead, so the drawing (his head and the art's margin above
 * it) never pins under the bar or veiled by its fade. Measured on mount, on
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
      // Every pose's drawing has the same box, dropped to stand him on the
      // count's baseline; its rect includes that drop.
      const drawing = figure?.querySelector("img");
      const count = figure?.parentElement;
      if (!drawing || !count) return;
      const rise =
        count.getBoundingClientRect().top - drawing.getBoundingClientRect().top;
      const next = Math.ceil(Math.max(0, rise)) + BAR_FADE_PX;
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
