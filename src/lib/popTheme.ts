import { useEffect, useState } from 'react';
import type { UiTheme } from './uiTheme';

export interface PopHeaderCrestGeometry {
  width: number;
  height: number;
  strokeWidth: number;
  shelfY: number;
  rightShelfY: number;
  /** Complete closed fill path for the white comic header silhouette */
  fillPath: string;
  /** Open outer ink stroke path covering left edge, stepped crest, and upturned right wing */
  strokePath: string;
  /** Decorative halftone region clipped inside the upper crest arch */
  crestClipPath: string;
  /** X coordinate where the diagonal notch meets the valley before kicking up */
  shelfJoinX: number;
  /** X coordinate where the right rounded shoulder begins */
  rightShoulderStartX: number;
  /** Outer corner radius on the right shoulder below the close button */
  rightRadius: number;
}

/**
 * Computes exact non-stretched pixel coordinates for the neo-pop stepped comic sheet header:
 * raised left shoulder under tilted badge, arched crest behind the title, crisp diagonal comic
 * notch into the valley, and an upturned right comic wing rising toward the close button.
 */
export function buildPopHeaderCrestGeometry(
  rawWidth: number,
  options?: {
    height?: number;
    shelfY?: number;
    rightShelfY?: number;
    strokeWidth?: number;
    rightRadius?: number;
    crestEndRatio?: number;
  }
): PopHeaderCrestGeometry {
  const width = Math.max(280, Math.round(Number.isFinite(rawWidth) ? rawWidth : 400));
  const height = Math.max(76, options?.height ?? 86);
  const shelfY = Math.min(height - 14, Math.max(46, options?.shelfY ?? 61));
  const strokeWidth = options?.strokeWidth ?? 2.6;
  const rightRadius = options?.rightRadius ?? 18;

  const half = strokeWidth / 2;
  const xL = half;
  const xR = width - half;

  const crestTopY = half + 4;
  const rightShelfY = Math.min(
    shelfY,
    Math.max(crestTopY + 18, options?.rightShelfY ?? Math.max(crestTopY + 26, shelfY - 21))
  );

  // Crest geometry scales smoothly with dialog width while leaving generous room for the upturned wing
  const badgeArchStartX = Math.min(76, width * 0.19);
  const crestEndRatio = options?.crestEndRatio ?? 0.64;
  const crestPeakX = Math.max(
    badgeArchStartX + 94,
    Math.min(width - 148, width * crestEndRatio)
  );

  const bevelDropY = Math.max(24, shelfY - (crestTopY + 10));
  const rightShoulderStartX = xR - rightRadius;
  const shelfJoinX = Math.min(
    rightShoulderStartX - 38,
    crestPeakX + 10 + Math.round(bevelDropY * 0.82)
  );

  const leftTopShoulderY = crestTopY + 22;

  // Slope of the upturned wing edge (negative dy/dx because y rises toward right)
  const wingSpan = Math.max(1, rightShoulderStartX - shelfJoinX);
  const wingSlope = (rightShelfY - shelfY) / wingSpan;
  const valleyLeadX = shelfJoinX - 5;
  const valleyLeadY = shelfY - 5.5;
  const valleyExitX = shelfJoinX + 7;
  const valleyExitY = shelfY + wingSlope * 7;

  // C1-smooth corner lead into the right vertical edge
  const cornerCtrlY = rightShelfY + wingSlope * (rightRadius * 0.55);

  // Open top perimeter joining flush with sheet body's border-x at (xL, height) and (xR, height)
  const topPerimeter = [
    `M ${xL} ${height}`,
    `L ${xL} ${leftTopShoulderY + 18}`,
    `Q ${xL} ${leftTopShoulderY} ${xL + 22} ${leftTopShoulderY - 5}`,
    `Q ${badgeArchStartX - 18} ${crestTopY + 2} ${badgeArchStartX} ${crestTopY}`,
    `L ${crestPeakX - 16} ${crestTopY}`,
    `Q ${crestPeakX} ${crestTopY} ${crestPeakX + 10} ${crestTopY + 10}`,
    `L ${valleyLeadX.toFixed(2)} ${valleyLeadY.toFixed(2)}`,
    `Q ${shelfJoinX} ${shelfY} ${valleyExitX.toFixed(2)} ${valleyExitY.toFixed(2)}`,
    `L ${rightShoulderStartX.toFixed(2)} ${rightShelfY.toFixed(2)}`,
    `Q ${xR} ${cornerCtrlY.toFixed(2)} ${xR} ${(rightShelfY + rightRadius).toFixed(2)}`,
    `L ${xR} ${height}`,
  ].join(' ');

  const fillPath = `${topPerimeter} Z`;

  // Clipped halftone zone sits neatly inside the upper crest & valley
  const crestClipPath = [
    `M ${badgeArchStartX + 4} ${crestTopY + 2}`,
    `L ${crestPeakX - 16} ${crestTopY + 2}`,
    `Q ${crestPeakX} ${crestTopY + 2} ${crestPeakX + 9} ${crestTopY + 11}`,
    `L ${shelfJoinX} ${shelfY + 4}`,
    `L ${badgeArchStartX + 4} ${shelfY + 4}`,
    'Z',
  ].join(' ');

  return {
    width,
    height,
    strokeWidth,
    shelfY,
    rightShelfY,
    fillPath,
    strokePath: topPerimeter,
    crestClipPath,
    shelfJoinX,
    rightShoulderStartX,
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

export interface PopMorphRingPaths {
  circlePath: string;
  pentagonPath: string;
  /** Effective area-matched radius of the circle state */
  circleRadius: number;
  /** Sampled vertex count around the closed contour */
  sampleCount: number;
}

/**
 * Exact C1-continuous polar radius of a regular rounded pentagon (flat sides + circular fillets)
 * centered at the origin with vertex 0 pointing straight up (`-π/2`).
 */
export function sampleRoundedPentagonRadius(
  angle: number,
  circumRadius: number,
  filletRadius: number
): number {
  const sector = (2 * Math.PI) / 5;
  const halfSector = Math.PI / 5;
  const cosHalf = Math.cos(halfSector);
  const sinHalf = Math.sin(halfSector);

  const apothem = circumRadius * cosHalf;
  const safeFillet = Math.max(0.5, Math.min(apothem * 0.92, filletRadius));
  const filletCenterDist = (apothem - safeFillet) / cosHalf;

  // Tangent point between fillet circle (at (filletCenterDist, 0)) and upper flat edge
  const tx = filletCenterDist + safeFillet * cosHalf;
  const ty = safeFillet * sinHalf;
  const tangentAngle = Math.atan2(ty, tx);

  // Wrap angle relative to vertex 0 at -π/2 into [-halfSector, +halfSector]
  let delta = ((angle + Math.PI / 2) % sector + sector) % sector;
  if (delta > halfSector) delta -= sector;
  const absDelta = Math.abs(delta);

  if (absDelta <= tangentAngle) {
    const sinD = Math.sin(absDelta);
    const disc = Math.max(0, safeFillet * safeFillet - filletCenterDist * filletCenterDist * sinD * sinD);
    return filletCenterDist * Math.cos(absDelta) + Math.sqrt(disc);
  }
  return apothem / Math.cos(halfSector - absDelta);
}

function pointsToClosedCubicPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  const n = points.length;
  if (n < 3) return '';
  const fmt = (v: number) => v.toFixed(2);
  const parts: string[] = [`M ${fmt(points[0].x)} ${fmt(points[0].y)}`];
  // Catmull-Rom to cubic Bezier conversion (tension 1/6) for sub-pixel smooth curves
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    parts.push(`C ${fmt(c1x)} ${fmt(c1y)}, ${fmt(c2x)} ${fmt(c2y)}, ${fmt(p2.x)} ${fmt(p2.y)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Generates an area-matched pair of closed SVG cubic-Bezier paths (`pentagonPath` and `circlePath`)
 * with identical command topology so SVG/SMIL `d` morphing transitions cleanly with zero kinks.
 */
export function buildRoundedPentagonMorphPaths(
  cx: number,
  cy: number,
  circumRadius: number,
  filletRadius: number,
  sampleCount = 40
): PopMorphRingPaths {
  const safeSamples = Math.max(20, Math.round(sampleCount / 5) * 5);
  const angles: number[] = [];
  const pentRadii: number[] = [];
  let sumSq = 0;

  for (let i = 0; i < safeSamples; i++) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / safeSamples;
    const r = sampleRoundedPentagonRadius(angle, circumRadius, filletRadius);
    angles.push(angle);
    pentRadii.push(r);
    sumSq += r * r;
  }

  // RMS radius guarantees constant visual area throughout pentagon <-> circle morph
  const circleRadius = Math.sqrt(sumSq / safeSamples);

  const pentPoints = angles.map((angle, i) => ({
    x: cx + pentRadii[i] * Math.cos(angle),
    y: cy + pentRadii[i] * Math.sin(angle),
  }));
  const circlePoints = angles.map((angle) => ({
    x: cx + circleRadius * Math.cos(angle),
    y: cy + circleRadius * Math.sin(angle),
  }));

  return {
    circlePath: pointsToClosedCubicPath(circlePoints),
    pentagonPath: pointsToClosedCubicPath(pentPoints),
    circleRadius,
    sampleCount: safeSamples,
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

/** Tracks prefers-reduced-motion media query cleanly for SVG/SMIL animations. */
export function usePrefersReducedMotion(): boolean {
  const read = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [reduced, setReduced] = useState<boolean>(read);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}
