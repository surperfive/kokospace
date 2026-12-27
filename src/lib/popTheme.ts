import { useEffect, useState } from 'react';
import type { UiTheme } from './uiTheme';

export interface PopHeaderCrestGeometry {
  width: number;
  height: number;
  strokeWidth: number;
  shelfY: number;
  /** Complete closed fill path for the white comic header silhouette */
  fillPath: string;
  /** Open outer ink stroke path covering left edge, stepped crest, and right shoulder (leaves bottom open to join sheet body seamlessly) */
  strokePath: string;
  /** Decorative halftone region clipped inside the upper crest arch */
  crestClipPath: string;
  /** Outer corner radius on the right shoulder below the close button */
  rightRadius: number;
}

/**
 * Computes exact non-stretched pixel coordinates for the neo-pop stepped comic sheet header
 * matching the reference silhouette: raised left shoulder under tilted badge, arched crest
 * behind the title, crisp diagonal comic tooth/notch step-down, and horizontal shelf running
 * behind the top-right close button.
 */
export function buildPopHeaderCrestGeometry(
  rawWidth: number,
  options?: {
    height?: number;
    shelfY?: number;
    strokeWidth?: number;
    rightRadius?: number;
    crestEndRatio?: number;
  }
): PopHeaderCrestGeometry {
  const width = Math.max(280, Math.round(Number.isFinite(rawWidth) ? rawWidth : 400));
  const height = Math.max(76, options?.height ?? 86);
  const shelfY = Math.min(height - 16, Math.max(48, options?.shelfY ?? 60));
  const strokeWidth = options?.strokeWidth ?? 2.6;
  const rightRadius = options?.rightRadius ?? 22;

  const half = strokeWidth / 2;
  const xL = half;
  const xR = width - half;

  // Crest geometry scales smoothly with dialog width without distorting stroke thickness
  const badgeArchStartX = Math.min(78, width * 0.19);
  const crestTopY = half + 4;
  const crestEndRatio = options?.crestEndRatio ?? 0.58;
  const crestPeakX = Math.max(
    badgeArchStartX + 100,
    Math.min(width - 118, width * crestEndRatio)
  );

  // Signature comic down-slope with crisp small sharkfin notch tick ("╲╱╲")
  const slope1X = Math.min(xR - rightRadius - 48, crestPeakX + 20);
  const slope1Y = crestTopY + 26;
  const notchTipX = slope1X + 4;
  const notchTipY = slope1Y - 8;
  const shelfJoinX = Math.min(xR - rightRadius - 14, notchTipX + 28);

  const leftTopShoulderY = crestTopY + 22;
  const rightShoulderStartX = xR - rightRadius;

  // Open top perimeter joining flush with sheet body's border-x at (xL, height) and (xR, height)
  const topPerimeter = [
    `M ${xL} ${height}`,
    `L ${xL} ${leftTopShoulderY + 18}`,
    `Q ${xL} ${leftTopShoulderY} ${xL + 22} ${leftTopShoulderY - 5}`,
    `Q ${badgeArchStartX - 18} ${crestTopY + 2} ${badgeArchStartX} ${crestTopY}`,
    `L ${crestPeakX - 18} ${crestTopY}`,
    `Q ${crestPeakX} ${crestTopY} ${crestPeakX + 10} ${crestTopY + 9}`,
    `L ${slope1X} ${slope1Y}`,
    `L ${notchTipX} ${notchTipY}`,
    `L ${shelfJoinX} ${shelfY}`,
    `L ${rightShoulderStartX} ${shelfY}`,
    `Q ${xR} ${shelfY} ${xR} ${shelfY + rightRadius}`,
    `L ${xR} ${height}`,
  ].join(' ');

  const fillPath = `${topPerimeter} Z`;

  // Clipped halftone zone sits neatly inside the right half of the upper crest
  const crestClipPath = [
    `M ${badgeArchStartX + 4} ${crestTopY + 2}`,
    `L ${crestPeakX - 18} ${crestTopY + 2}`,
    `Q ${crestPeakX} ${crestTopY + 2} ${crestPeakX + 9} ${crestTopY + 10}`,
    `L ${slope1X} ${slope1Y}`,
    `L ${notchTipX} ${notchTipY}`,
    `L ${shelfJoinX} ${shelfY + 4}`,
    `L ${badgeArchStartX + 4} ${shelfY + 4}`,
    'Z',
  ].join(' ');

  return {
    width,
    height,
    strokeWidth,
    shelfY,
    fillPath,
    strokePath: topPerimeter,
    crestClipPath,
    rightRadius,
  };
}

/**
 * Returns the polygon/rounded clip geometry for the slanted comic tab indicator in pop mode.
 * First tab is rounded on the left and slanted on the right (`/`), middle tabs are parallelograms,
 * last tab is slanted on the left and rounded on the right.
 */
export function getPopTabSkewPolygon(activeIndex: number, itemCount: number): {
  kind: 'first' | 'middle' | 'last' | 'single';
  clipPath: string;
} {
  const safeCount = Math.max(1, Math.floor(itemCount));
  const clamped = Math.min(safeCount - 1, Math.max(0, Math.floor(activeIndex)));

  if (safeCount <= 1) {
    return { kind: 'single', clipPath: 'none' };
  }
  if (clamped === 0) {
    return {
      kind: 'first',
      clipPath: 'polygon(0% 0%, 100% 0%, calc(100% - 11px) 100%, 0% 100%)',
    };
  }
  if (clamped === safeCount - 1) {
    return {
      kind: 'last',
      clipPath: 'polygon(11px 0%, 100% 0%, 100% 100%, 0% 100%)',
    };
  }
  return {
    kind: 'middle',
    clipPath: 'polygon(11px 0%, 100% 0%, calc(100% - 11px) 100%, 0% 100%)',
  };
}

/**
 * Reads the active `data-ui-theme` from the DOM root and updates live whenever toggled,
 * so shared modals/sheets adapt immediately without threading extra props through every caller.
 */
export function useActiveUiTheme(): UiTheme {
  const readTheme = (): UiTheme => {
    if (typeof document === 'undefined') return 'classic';
    const el = document.querySelector('[data-ui-theme]');
    return el?.getAttribute('data-ui-theme') === 'pop' ? 'pop' : 'classic';
  };

  const [theme, setTheme] = useState<UiTheme>(readTheme);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setTheme(readTheme());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ['data-ui-theme'],
    });
    return () => observer.disconnect();
  }, []);

  return theme;
}
