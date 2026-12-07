export interface EmbeddedBarLayoutInput {
  screenLeft: number;
  screenTop: number;
  screenWidth: number;
  viewportWidth: number;
  isCompactHeader: boolean;
  topSideInsetPct: number;
  bottomSideInsetPct: number;
  /** Safe stage-relative Y below the floating top HUD bar */
  topHudSafeY?: number;
  /** Gap above the screen top edge for the top cinema bar */
  topBarGapPx?: number;
  /** Estimated height of the top cinema bar used for top-HUD collision clamping */
  topBarHeightPx?: number;
  /** Gap below the screen bottom edge for the bottom cinema bar */
  bottomBarGapPx?: number;
  /** Minimum horizontal inset from the visible stage left/right edges */
  stageEdgeMarginPx?: number;
}

export interface EmbeddedBarLayoutResult {
  topBar: {
    leftPx: number;
    rightPx: number;
    bottomCss?: string;
    topPx?: number;
  };
  bottomBar: {
    leftPx: number;
    rightPx: number;
    topCss: string;
  };
}

/**
 * Pure geometry solver for embedded cinema screen overlay bars:
 * - Moves the top header pill ABOVE the video frame (clamping only when the stage top HUD would collide).
 * - Moves the bottom playback / Bilibili align dock BELOW the video frame so subtitles and native controls stay unobstructed.
 * - Clamps horizontal left/right insets to stay strictly within the visible stage width (prevents edge clipping in portrait mode when the 16:9 screen overflows horizontally).
 */
export function computeEmbeddedBarLayout(input: EmbeddedBarLayoutInput): EmbeddedBarLayoutResult {
  const {
    screenLeft,
    screenTop,
    screenWidth,
    viewportWidth,
    isCompactHeader,
    topSideInsetPct,
    bottomSideInsetPct,
    topHudSafeY = 64,
    topBarGapPx = 5,
    topBarHeightPx = isCompactHeader ? 28 : 36,
    bottomBarGapPx = 6,
    stageEdgeMarginPx = 12,
  } = input;

  const safeScreenW = Math.max(1, screenWidth);
  const safeViewportW = Math.max(1, viewportWidth);

  const minVisibleLeft = Math.max(0, stageEdgeMarginPx - screenLeft);
  const minVisibleRight = Math.max(
    0,
    screenLeft + safeScreenW - (safeViewportW - stageEdgeMarginPx)
  );

  const desiredTopInset = safeScreenW * ((isCompactHeader ? 4 : topSideInsetPct) / 100);
  const desiredBottomInset = safeScreenW * ((isCompactHeader ? 3 : bottomSideInsetPct) / 100);

  let topLeftPx = Math.round(Math.max(desiredTopInset, minVisibleLeft));
  let topRightPx = Math.round(Math.max(desiredTopInset, minVisibleRight));
  let bottomLeftPx = Math.round(Math.max(desiredBottomInset, minVisibleLeft));
  let bottomRightPx = Math.round(Math.max(desiredBottomInset, minVisibleRight));

  // Ensure bars retain a sensible minimum width even on tiny screens
  const maxCombinedInset = Math.max(0, Math.floor(safeScreenW - 180));
  if (topLeftPx + topRightPx > maxCombinedInset) {
    const scale = maxCombinedInset / (topLeftPx + topRightPx);
    topLeftPx = Math.floor(topLeftPx * scale);
    topRightPx = Math.floor(topRightPx * scale);
  }
  if (bottomLeftPx + bottomRightPx > maxCombinedInset) {
    const scale = maxCombinedInset / (bottomLeftPx + bottomRightPx);
    bottomLeftPx = Math.floor(bottomLeftPx * scale);
    bottomRightPx = Math.floor(bottomRightPx * scale);
  }

  const idealStageTop = screenTop - topBarHeightPx - topBarGapPx;
  const topBar =
    idealStageTop >= topHudSafeY
      ? {
          leftPx: topLeftPx,
          rightPx: topRightPx,
          bottomCss: `calc(100% + ${topBarGapPx}px)`,
        }
      : {
          leftPx: topLeftPx,
          rightPx: topRightPx,
          topPx: Math.round(topHudSafeY - screenTop),
        };

  return {
    topBar,
    bottomBar: {
      leftPx: bottomLeftPx,
      rightPx: bottomRightPx,
      topCss: `calc(100% + ${bottomBarGapPx}px)`,
    },
  };
}
