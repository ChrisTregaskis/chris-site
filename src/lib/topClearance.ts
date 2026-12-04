/**
 * How much of the viewport's top the sticky top bar covers, in px. Read from
 * the root's `scroll-padding-top` (set to the bar's height in global styles),
 * so scroll stories keep what they pin or scroll to out from under the bar.
 */
export function topClearance(): number {
  return (
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  );
}

/**
 * How deep the top bar's fade reaches below it, in px (`--size-nav-fade`,
 * which `.top-bar::after` is drawn to). Content that pins under the bar sits
 * at least this far below it, or it shows through the fade, veiled.
 */
export const BAR_FADE_PX = 24;
