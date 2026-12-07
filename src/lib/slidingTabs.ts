export interface SlidingIndicatorGeometry {
  clampedIndex: number;
  widthCss: string;
  transformCss: string;
  insetPx: number;
}

/**
 * Computes exact GPU-accelerated sliding pill geometry for an equal-column segmented track.
 * Uses pure CSS `calc()` + `translate3d(index * 100%, 0, 0)` so the pill tracks
 * container resizes and modal slide-in transitions with zero layout jitter.
 */
export function computeSlidingIndicatorGeometry(
  activeIndex: number,
  itemCount: number,
  padPx = 4
): SlidingIndicatorGeometry {
  const safeCount = Math.max(1, Math.floor(itemCount));
  const safePad = Math.max(0, padPx);
  const clampedIndex = Math.min(safeCount - 1, Math.max(0, Math.floor(activeIndex)));

  return {
    clampedIndex,
    widthCss:
      safePad > 0
        ? `calc((100% - ${safePad * 2}px) / ${safeCount})`
        : `calc(100% / ${safeCount})`,
    transformCss: `translate3d(${clampedIndex * 100}%, 0, 0)`,
    insetPx: safePad,
  };
}
