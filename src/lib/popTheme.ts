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
 * Builds one single continuous closed SVG outline path wrapping the entire Neo-Pop sheet
 * (top stepped crest -> right edge -> bottom-right arc -> bottom edge -> bottom-left arc -> left edge).
 */
export function buildPopSheetFramePath(
  rawWidth: number,
  rawHeight: number,
  options?: {
    headerHeight?: number;
    shelfY?: number;
    rightShelfY?: number;
    strokeWidth?: number;
    rightRadius?: number;
    bottomRadius?: number;
    crestEndRatio?: number;
  }
): {
  width: number;
  height: number;
  strokeWidth: number;
  path: string;
} {
  const headerHeight = options?.headerHeight ?? 80;
  const strokeWidth = options?.strokeWidth ?? 2.3;
  const half = strokeWidth / 2;
  const geom = buildPopHeaderCrestGeometry(rawWidth, {
    height: headerHeight,
    shelfY: options?.shelfY ?? 61,
    rightShelfY: options?.rightShelfY ?? 39,
    strokeWidth,
    rightRadius: options?.rightRadius ?? 18,
    crestEndRatio: options?.crestEndRatio,
  });

  const width = geom.width;
  const height = Math.max(headerHeight + 48, Math.round(Number.isFinite(rawHeight) ? rawHeight : 400));
  const xL = half;
  const xR = width - half;
  const yB = height - half;
  const bottomRadius = Math.max(
    8,
    Math.min(options?.bottomRadius ?? 24, (width - strokeWidth) / 2, (height - headerHeight) / 2)
  );

  // Strip the trailing vertical drop to headerHeight and extend continuously down around the bottom
  const topSegments = geom.strokePath
    .replace(/^M\s+[^\s]+\s+[^\s]+\s+/, '')
    .replace(/\s+L\s+[^\s]+\s+[^\s]+$/, '');

  const path = [
    `M ${xL} ${(yB - bottomRadius).toFixed(2)}`,
    topSegments,
    `L ${xR} ${(yB - bottomRadius).toFixed(2)}`,
    `A ${bottomRadius.toFixed(2)} ${bottomRadius.toFixed(2)} 0 0 1 ${(xR - bottomRadius).toFixed(2)} ${yB.toFixed(2)}`,
    `L ${(xL + bottomRadius).toFixed(2)} ${yB.toFixed(2)}`,
    `A ${bottomRadius.toFixed(2)} ${bottomRadius.toFixed(2)} 0 0 1 ${xL} ${(yB - bottomRadius).toFixed(2)}`,
    'Z',
  ].join(' ');

  return { width, height, strokeWidth, path };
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

export interface PopHalftoneDot {
  x: number;
  y: number;
  r: number;
}

export interface PopHalftoneGridOptions {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  spacing: number;
  minRadius: number;
  maxRadius: number;
  direction: 'left-to-right' | 'top-right' | 'bottom-right' | 'top-left';
  angleDeg?: number;
  minVisibleRadius?: number;
  /** Exponent curve for radius progression (>1 keeps start dots tiny and accelerates growth toward peak). */
  power?: number;
}

/**
 * Generates a rotated comic Ben-Day halftone dot lattice where each circle's radius
 * graduates smoothly across the requested direction instead of using flat uniform dots.
 */
export function buildPopHalftoneGrid(opts: PopHalftoneGridOptions): PopHalftoneDot[] {
  const {
    xMin,
    xMax,
    yMin,
    yMax,
    spacing,
    minRadius,
    maxRadius,
    direction,
    angleDeg = -14,
    minVisibleRadius = 0.25,
    power = 1.45,
  } = opts;

  const width = Math.max(1, xMax - xMin);
  const height = Math.max(1, yMax - yMin);
  const step = Math.max(3, spacing);
  const cx = (xMin + xMax) * 0.5;
  const cy = (yMin + yMax) * 0.5;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const halfSpan = Math.hypot(width, height) * 0.5 + step * 2;
  const cols = Math.ceil(halfSpan / step);
  const safePower = Math.max(0.4, power);
  const dots: PopHalftoneDot[] = [];

  for (let row = -cols; row <= cols; row++) {
    const ly = row * step;
    for (let col = -cols; col <= cols; col++) {
      const lx = col * step;
      const x = cx + lx * cos - ly * sin;
      const y = cy + lx * sin + ly * cos;
      if (x < xMin || x > xMax || y < yMin || y > yMax) continue;

      const nx = (x - xMin) / width;
      const ny = (y - yMin) / height;

      let t = nx;
      if (direction === 'top-right') {
        t = nx * 0.84 + (1 - ny) * 0.16;
      } else if (direction === 'bottom-right') {
        t = nx * 0.64 + ny * 0.36;
      } else if (direction === 'top-left') {
        t = (1 - nx) * 0.42 + (1 - ny) * 0.58;
      }

      const clampedT = Math.max(0, Math.min(1, t));
      const easedT = Math.pow(clampedT, safePower);
      const r = minRadius + (maxRadius - minRadius) * easedT;
      if (r < minVisibleRadius) continue;

      dots.push({
        x: Number(x.toFixed(2)),
        y: Number(y.toFixed(2)),
        r: Number(r.toFixed(2)),
      });
    }
  }

  return dots;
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

export interface PopSheetPalette {
  id: string;
  /** Bottom accent color sampled from the triggering icon's bottom edge/ribbon */
  iconBottomColor: string;
  /** Backing circle color inside the top-left overhanging sticker badge */
  badgeCircle: string;
  /** Halftone dots & warm tint inside the upper white header arch */
  crestDots: string;
  crestBg: string;
  crestSheen: string;
  crestInnerRim: string;
  /** Faceted upturned comic header wing colors */
  bandStart: string;
  bandMid: string;
  bandEnd: string;
  bandShardLight: string;
  bandShardDark: string;
  bandShardHighlight: string;
  bandSlashHighlight: string;
  bandAccentSlash: string;
  bandInk: string;
  /** 4-point comic sparkle colors (badge corner + shelf wing + card accents) */
  sparkleLight: string;
  sparkleDark: string;
  sparkleStroke: string;
  cardSparkle: string;
  cardSparkleSoft: string;
  /** Dark segmented tab track & slanted diamond-checker active thumb */
  tabTrackTop: string;
  tabTrackBot: string;
  tabTrackBevel: string;
  tabRim: string;
  tabRimGlow: string;
  tabHoverText: string;
  tabActiveBg: string;
  tabChkLight: string;
  tabChkDark: string;
  tabActiveGlow: string;
  tabActiveSlash: string;
  /** Active queue/option cards & list card backdrops */
  cardActiveStart: string;
  cardActiveEnd: string;
  cardActiveBorder: string;
  cardChkLight: string;
  cardChkDark: string;
  cardStripeA: string;
  cardStripeB: string;
  cardHoverLip: string;
  idleSlashA: string;
  idleSlashB: string;
  /** Interactive pills, CTA lips, focus glows, and body wash */
  pillActiveTop: string;
  pillActiveBot: string;
  pillActiveBorder: string;
  btnLip: string;
  softLip: string;
  softHover: string;
  accentGradTop: string;
  accentGradBot: string;
  accentGradText: string;
  focusGlow: string;
  focusRing: string;
  bodyWashTop: string;
  bodyWashBot: string;
  glowA: string;
  glowB: string;
  bodyRim: string;
  bodyTopRim: string;
  dotA: string;
  stripe: string;
  footerBg: string;
  surfaceTint: string;
}

const CINEMA_PALETTE: PopSheetPalette = {
  id: 'navCinema',
  iconBottomColor: '#78F21D',
  badgeCircle: '#5CD628',
  crestDots: '#A6DBA8',
  crestBg: '#FAFFF5',
  crestSheen: '#E8F9DA',
  crestInnerRim: '#9CF249',
  bandStart: '#7BEF24',
  bandMid: '#66DF1E',
  bandEnd: '#8CF53C',
  bandShardLight: '#B6FA6D',
  bandShardDark: '#49BF1C',
  bandShardHighlight: '#C9FF7E',
  bandSlashHighlight: '#B8FA70',
  bandAccentSlash: '#A77EF5',
  bandInk: '#194B14',
  sparkleLight: '#DCFF40',
  sparkleDark: '#8BF01A',
  sparkleStroke: '#1C5912',
  cardSparkle: '#9BF72C',
  cardSparkleSoft: '#A8FA48',
  tabTrackTop: '#112C15',
  tabTrackBot: '#0B1E0E',
  tabTrackBevel: '#225428',
  tabRim: '#78ED20',
  tabRimGlow: '#C9FF6B',
  tabHoverText: '#1D351E',
  tabActiveBg: '#101C12',
  tabChkLight: '#236426',
  tabChkDark: '#17441A',
  tabActiveGlow: '#82F524',
  tabActiveSlash: '#A172F8',
  cardActiveStart: '#10151C',
  cardActiveEnd: '#15211A',
  cardActiveBorder: '#D8FA24',
  cardChkLight: '#236126',
  cardChkDark: '#18431A',
  cardStripeA: '#183E1C',
  cardStripeB: '#235723',
  cardHoverLip: '#8AF238',
  idleSlashA: '#8E63F5',
  idleSlashB: '#C9B4FE',
  pillActiveTop: '#162B1A',
  pillActiveBot: '#101E13',
  pillActiveBorder: '#8AF724',
  btnLip: '#70E620',
  softLip: '#6EE522',
  softHover: '#F6FFEF',
  accentGradTop: '#8FF638',
  accentGradBot: '#58D616',
  accentGradText: '#111622',
  focusGlow: 'rgba(120, 237, 32, 0.36)',
  focusRing: '#78ED20',
  bodyWashTop: '#F6FFEC',
  bodyWashBot: '#F4FDEC',
  glowA: 'rgba(164, 240, 84, 0.16)',
  glowB: 'rgba(152, 238, 92, 0.18)',
  bodyRim: 'rgba(132, 238, 48, 0.2)',
  bodyTopRim: 'rgba(124, 235, 29, 0.26)',
  dotA: 'rgba(154, 224, 112, 0.22)',
  stripe: 'rgba(146, 238, 72, 0.032)',
  footerBg: 'rgba(248, 255, 242, 0.92)',
  surfaceTint: '#F7FAFF',
};

const CHAT_PALETTE: PopSheetPalette = {
  id: 'navChat',
  iconBottomColor: '#FF248C',
  badgeCircle: '#FF248C',
  crestDots: '#F0A8CA',
  crestBg: '#FFF6FA',
  crestSheen: '#FFE2F0',
  crestInnerRim: '#FF6EB4',
  bandStart: '#FF3898',
  bandMid: '#F2167E',
  bandEnd: '#FF5CAD',
  bandShardLight: '#FF8AC3',
  bandShardDark: '#C80D65',
  bandShardHighlight: '#FFB5DA',
  bandSlashHighlight: '#FF99CC',
  bandAccentSlash: '#22D3EE',
  bandInk: '#5B0B32',
  sparkleLight: '#FF94CB',
  sparkleDark: '#FF248C',
  sparkleStroke: '#5E0A33',
  cardSparkle: '#FF3D9A',
  cardSparkleSoft: '#FF8AC3',
  tabTrackTop: '#2E1020',
  tabTrackBot: '#1C0913',
  tabTrackBevel: '#6B1D46',
  tabRim: '#FF3D9A',
  tabRimGlow: '#FFAED7',
  tabHoverText: '#5A1238',
  tabActiveBg: '#210B17',
  tabChkLight: '#6E1B47',
  tabChkDark: '#4C1030',
  tabActiveGlow: '#FF4FA3',
  tabActiveSlash: '#22D3EE',
  cardActiveStart: '#1A1018',
  cardActiveEnd: '#2C1222',
  cardActiveBorder: '#FF5CAD',
  cardChkLight: '#681943',
  cardChkDark: '#480F2D',
  cardStripeA: '#45102C',
  cardStripeB: '#661942',
  cardHoverLip: '#FF4FA3',
  idleSlashA: '#FF248C',
  idleSlashB: '#FFA6D1',
  pillActiveTop: '#331123',
  pillActiveBot: '#210A16',
  pillActiveBorder: '#FF4FA3',
  btnLip: '#FF248C',
  softLip: '#FF3B9A',
  softHover: '#FFF1F7',
  accentGradTop: '#FF54A8',
  accentGradBot: '#E61679',
  accentGradText: '#FFFFFF',
  focusGlow: 'rgba(255, 36, 140, 0.3)',
  focusRing: '#FF248C',
  bodyWashTop: '#FFF2F8',
  bodyWashBot: '#FFF0F7',
  glowA: 'rgba(255, 79, 163, 0.14)',
  glowB: 'rgba(255, 36, 140, 0.14)',
  bodyRim: 'rgba(255, 61, 154, 0.2)',
  bodyTopRim: 'rgba(255, 36, 140, 0.24)',
  dotA: 'rgba(255, 110, 180, 0.2)',
  stripe: 'rgba(255, 36, 140, 0.028)',
  footerBg: 'rgba(255, 242, 248, 0.94)',
  surfaceTint: '#FFF6FA',
};

const SHOP_PALETTE: PopSheetPalette = {
  id: 'navShop',
  iconBottomColor: '#22D3EE',
  badgeCircle: '#17D4EC',
  crestDots: '#96DAE6',
  crestBg: '#F3FEFF',
  crestSheen: '#DAF8FC',
  crestInnerRim: '#4DE4F8',
  bandStart: '#2CE0F6',
  bandMid: '#0CC4E0',
  bandEnd: '#5EEBFF',
  bandShardLight: '#96F3FF',
  bandShardDark: '#099BB5',
  bandShardHighlight: '#C2F8FF',
  bandSlashHighlight: '#9CF4FF',
  bandAccentSlash: '#FF4D94',
  bandInk: '#0B4252',
  sparkleLight: '#8CF6FF',
  sparkleDark: '#16CCE8',
  sparkleStroke: '#0A4654',
  cardSparkle: '#22D3EE',
  cardSparkleSoft: '#7FEAF9',
  tabTrackTop: '#0D2733',
  tabTrackBot: '#071A24',
  tabTrackBevel: '#175369',
  tabRim: '#22D3EE',
  tabRimGlow: '#A5F5FF',
  tabHoverText: '#0D4354',
  tabActiveBg: '#0A1D26',
  tabChkLight: '#12546B',
  tabChkDark: '#0C3B4D',
  tabActiveGlow: '#36E2FA',
  tabActiveSlash: '#FF549E',
  cardActiveStart: '#0F1620',
  cardActiveEnd: '#112835',
  cardActiveBorder: '#3CE6FF',
  cardChkLight: '#135166',
  cardChkDark: '#0C3847',
  cardStripeA: '#0E3746',
  cardStripeB: '#165266',
  cardHoverLip: '#2AD8F2',
  idleSlashA: '#16CBE4',
  idleSlashB: '#96EEFA',
  pillActiveTop: '#0E2C3A',
  pillActiveBot: '#081D27',
  pillActiveBorder: '#2CE0F6',
  btnLip: '#18CEE8',
  softLip: '#22D3EE',
  softHover: '#EFFDFF',
  accentGradTop: '#4BE8FA',
  accentGradBot: '#10BFD9',
  accentGradText: '#0A1B24',
  focusGlow: 'rgba(34, 211, 238, 0.34)',
  focusRing: '#18CEE8',
  bodyWashTop: '#EEFCFF',
  bodyWashBot: '#ECFAFE',
  glowA: 'rgba(34, 211, 238, 0.15)',
  glowB: 'rgba(12, 196, 224, 0.16)',
  bodyRim: 'rgba(34, 211, 238, 0.22)',
  bodyTopRim: 'rgba(24, 206, 232, 0.26)',
  dotA: 'rgba(64, 214, 236, 0.2)',
  stripe: 'rgba(34, 211, 238, 0.03)',
  footerBg: 'rgba(240, 253, 255, 0.94)',
  surfaceTint: '#F2FCFF',
};

const MAP_PALETTE: PopSheetPalette = {
  id: 'navMap',
  iconBottomColor: '#FF9A18',
  badgeCircle: '#FF9A18',
  crestDots: '#ECC08C',
  crestBg: '#FFFBF2',
  crestSheen: '#FFEFD4',
  crestInnerRim: '#FFB648',
  bandStart: '#FFA624',
  bandMid: '#F28408',
  bandEnd: '#FFBC4A',
  bandShardLight: '#FFD078',
  bandShardDark: '#C86504',
  bandShardHighlight: '#FFE1A3',
  bandSlashHighlight: '#FFD585',
  bandAccentSlash: '#2AD4C5',
  bandInk: '#572B04',
  sparkleLight: '#FFE066',
  sparkleDark: '#FF9A18',
  sparkleStroke: '#592D04',
  cardSparkle: '#FFA024',
  cardSparkleSoft: '#FFC66D',
  tabTrackTop: '#2E1C0B',
  tabTrackBot: '#1C1005',
  tabTrackBevel: '#6B3D12',
  tabRim: '#FF9A18',
  tabRimGlow: '#FFD78A',
  tabHoverText: '#572D06',
  tabActiveBg: '#211408',
  tabChkLight: '#6E3F12',
  tabChkDark: '#4C2B0A',
  tabActiveGlow: '#FFAE38',
  tabActiveSlash: '#2DD4BF',
  cardActiveStart: '#1A140F',
  cardActiveEnd: '#2C1D0D',
  cardActiveBorder: '#FFB338',
  cardChkLight: '#683B11',
  cardChkDark: '#48280B',
  cardStripeA: '#45270B',
  cardStripeB: '#663B12',
  cardHoverLip: '#FFA228',
  idleSlashA: '#FF9A18',
  idleSlashB: '#FFD08A',
  pillActiveTop: '#331F0C',
  pillActiveBot: '#211306',
  pillActiveBorder: '#FFA624',
  btnLip: '#FF9412',
  softLip: '#FF9A18',
  softHover: '#FFF8EE',
  accentGradTop: '#FFB43B',
  accentGradBot: '#F28208',
  accentGradText: '#111622',
  focusGlow: 'rgba(255, 154, 24, 0.34)',
  focusRing: '#FF9A18',
  bodyWashTop: '#FFF7EB',
  bodyWashBot: '#FFF5E8',
  glowA: 'rgba(255, 154, 24, 0.14)',
  glowB: 'rgba(255, 176, 46, 0.16)',
  bodyRim: 'rgba(255, 154, 24, 0.2)',
  bodyTopRim: 'rgba(255, 148, 18, 0.24)',
  dotA: 'rgba(245, 168, 72, 0.2)',
  stripe: 'rgba(255, 154, 24, 0.03)',
  footerBg: 'rgba(255, 248, 236, 0.94)',
  surfaceTint: '#FFF9F0',
};

const WARDROBE_PALETTE: PopSheetPalette = {
  id: 'navWardrobe',
  iconBottomColor: '#FF9119',
  badgeCircle: '#FF8419',
  crestDots: '#EAB68E',
  crestBg: '#FFF8F3',
  crestSheen: '#FFE9DA',
  crestInnerRim: '#FFA458',
  bandStart: '#FF8C28',
  bandMid: '#F26B0C',
  bandEnd: '#FFA852',
  bandShardLight: '#FFC285',
  bandShardDark: '#C44E06',
  bandShardHighlight: '#FFD9B3',
  bandSlashHighlight: '#FFC994',
  bandAccentSlash: '#8B74F2',
  bandInk: '#542006',
  sparkleLight: '#FFD27D',
  sparkleDark: '#FF8419',
  sparkleStroke: '#572206',
  cardSparkle: '#FF8C24',
  cardSparkleSoft: '#FFB978',
  tabTrackTop: '#2E170B',
  tabTrackBot: '#1C0D05',
  tabTrackBevel: '#6E3214',
  tabRim: '#FF8A22',
  tabRimGlow: '#FFCC99',
  tabHoverText: '#542208',
  tabActiveBg: '#211007',
  tabChkLight: '#703414',
  tabChkDark: '#4D220B',
  tabActiveGlow: '#FF9B3D',
  tabActiveSlash: '#9A84FF',
  cardActiveStart: '#1A1310',
  cardActiveEnd: '#2E180D',
  cardActiveBorder: '#FFA447',
  cardChkLight: '#693114',
  cardChkDark: '#47200B',
  cardStripeA: '#451F0B',
  cardStripeB: '#662F12',
  cardHoverLip: '#FF8F28',
  idleSlashA: '#FF8419',
  idleSlashB: '#FFC48F',
  pillActiveTop: '#331A0C',
  pillActiveBot: '#210F06',
  pillActiveBorder: '#FF9433',
  btnLip: '#FF8419',
  softLip: '#FF8A22',
  softHover: '#FFF5EE',
  accentGradTop: '#FFA247',
  accentGradBot: '#ED6A0C',
  accentGradText: '#FFFFFF',
  focusGlow: 'rgba(255, 145, 25, 0.34)',
  focusRing: '#FF8A22',
  bodyWashTop: '#FFF5EE',
  bodyWashBot: '#FFF3EB',
  glowA: 'rgba(255, 132, 25, 0.14)',
  glowB: 'rgba(139, 116, 242, 0.12)',
  bodyRim: 'rgba(255, 136, 30, 0.2)',
  bodyTopRim: 'rgba(255, 132, 25, 0.24)',
  dotA: 'rgba(242, 145, 78, 0.2)',
  stripe: 'rgba(255, 132, 25, 0.03)',
  footerBg: 'rgba(255, 245, 238, 0.94)',
  surfaceTint: '#FFF7F2',
};

const GEAR_PALETTE: PopSheetPalette = {
  id: 'badgeGear',
  iconBottomColor: '#6DF5C3',
  badgeCircle: '#2AE39B',
  crestDots: '#95DCC0',
  crestBg: '#F4FFF9',
  crestSheen: '#DCFAEC',
  crestInnerRim: '#4BF0AF',
  bandStart: '#34EA9E',
  bandMid: '#16CE84',
  bandEnd: '#5CF4B8',
  bandShardLight: '#96FAD2',
  bandShardDark: '#0EA366',
  bandShardHighlight: '#C2FDE4',
  bandSlashHighlight: '#9DFAD5',
  bandAccentSlash: '#5CE5FF',
  bandInk: '#0A4630',
  sparkleLight: '#82FFC8',
  sparkleDark: '#1FDF91',
  sparkleStroke: '#0A472F',
  cardSparkle: '#2AE39B',
  cardSparkleSoft: '#88F5CA',
  tabTrackTop: '#0E2B20',
  tabTrackBot: '#081C14',
  tabTrackBevel: '#1A5C42',
  tabRim: '#2AE39B',
  tabRimGlow: '#A3FCE0',
  tabHoverText: '#0C4730',
  tabActiveBg: '#0A2118',
  tabChkLight: '#155C40',
  tabChkDark: '#0E402C',
  tabActiveGlow: '#3EF0AA',
  tabActiveSlash: '#5CE5FF',
  cardActiveStart: '#0F1916',
  cardActiveEnd: '#122D23',
  cardActiveBorder: '#48F2AF',
  cardChkLight: '#15593E',
  cardChkDark: '#0D3D2A',
  cardStripeA: '#0E3B29',
  cardStripeB: '#16593F',
  cardHoverLip: '#34EA9E',
  idleSlashA: '#1ED890',
  idleSlashB: '#9AF5D0',
  pillActiveTop: '#0F2E22',
  pillActiveBot: '#091F16',
  pillActiveBorder: '#34EA9E',
  btnLip: '#22DC94',
  softLip: '#2AE39B',
  softHover: '#F0FFF8',
  accentGradTop: '#4BF2AE',
  accentGradBot: '#14C97E',
  accentGradText: '#0B1D15',
  focusGlow: 'rgba(42, 227, 155, 0.34)',
  focusRing: '#22DC94',
  bodyWashTop: '#EFFEF7',
  bodyWashBot: '#EDFCF5',
  glowA: 'rgba(42, 227, 155, 0.14)',
  glowB: 'rgba(92, 229, 255, 0.14)',
  bodyRim: 'rgba(42, 227, 155, 0.2)',
  bodyTopRim: 'rgba(34, 220, 148, 0.24)',
  dotA: 'rgba(72, 218, 160, 0.2)',
  stripe: 'rgba(42, 227, 155, 0.03)',
  footerBg: 'rgba(241, 255, 248, 0.94)',
  surfaceTint: '#F2FFF9',
};

const PUZZLE_PALETTE: PopSheetPalette = {
  id: 'puzzle',
  iconBottomColor: '#5DAAFF',
  badgeCircle: '#4A9EFF',
  crestDots: '#A1C6F2',
  crestBg: '#F4F9FF',
  crestSheen: '#DFEEFF',
  crestInnerRim: '#6FB4FF',
  bandStart: '#55A6FF',
  bandMid: '#3184F2',
  bandEnd: '#7ABEFF',
  bandShardLight: '#A3D4FF',
  bandShardDark: '#2163C8',
  bandShardHighlight: '#C9E6FF',
  bandSlashHighlight: '#ADD8FF',
  bandAccentSlash: '#FFE14D',
  bandInk: '#10326B',
  sparkleLight: '#9BD6FF',
  sparkleDark: '#3C94FF',
  sparkleStroke: '#10326B',
  cardSparkle: '#4A9EFF',
  cardSparkleSoft: '#94C8FF',
  tabTrackTop: '#10203B',
  tabTrackBot: '#091426',
  tabTrackBevel: '#204480',
  tabRim: '#4A9EFF',
  tabRimGlow: '#B3DAFF',
  tabHoverText: '#143873',
  tabActiveBg: '#0C192E',
  tabChkLight: '#1C4582',
  tabChkDark: '#122F5C',
  tabActiveGlow: '#62AEFF',
  tabActiveSlash: '#FFD84D',
  cardActiveStart: '#101521',
  cardActiveEnd: '#14233B',
  cardActiveBorder: '#69B2FF',
  cardChkLight: '#1B427D',
  cardChkDark: '#122D57',
  cardStripeA: '#132D54',
  cardStripeB: '#1C427A',
  cardHoverLip: '#55A6FF',
  idleSlashA: '#4496FF',
  idleSlashB: '#A8D0FF',
  pillActiveTop: '#122442',
  pillActiveBot: '#0A162B',
  pillActiveBorder: '#5AA8FF',
  btnLip: '#4096FF',
  softLip: '#4A9EFF',
  softHover: '#F2F8FF',
  accentGradTop: '#64B2FF',
  accentGradBot: '#2E7FF2',
  accentGradText: '#FFFFFF',
  focusGlow: 'rgba(74, 158, 255, 0.34)',
  focusRing: '#4A9EFF',
  bodyWashTop: '#EFF6FF',
  bodyWashBot: '#EEF5FF',
  glowA: 'rgba(74, 158, 255, 0.14)',
  glowB: 'rgba(118, 196, 255, 0.16)',
  bodyRim: 'rgba(74, 158, 255, 0.2)',
  bodyTopRim: 'rgba(64, 150, 255, 0.24)',
  dotA: 'rgba(98, 165, 245, 0.2)',
  stripe: 'rgba(74, 158, 255, 0.03)',
  footerBg: 'rgba(241, 247, 255, 0.94)',
  surfaceTint: '#F4F9FF',
};

const PALETTE_STUDIO_PALETTE: PopSheetPalette = {
  id: 'palette',
  iconBottomColor: '#D8A888',
  badgeCircle: '#EE9B54',
  crestDots: '#E5BD9B',
  crestBg: '#FFFBF5',
  crestSheen: '#FFF0DF',
  crestInnerRim: '#F7B478',
  bandStart: '#F7A960',
  bandMid: '#DF8336',
  bandEnd: '#FFC082',
  bandShardLight: '#FFD5AB',
  bandShardDark: '#B5621E',
  bandShardHighlight: '#FFE4C7',
  bandSlashHighlight: '#FFDBB8',
  bandAccentSlash: '#4B7DB9',
  bandInk: '#542A0B',
  sparkleLight: '#FFE09E',
  sparkleDark: '#F09442',
  sparkleStroke: '#542A0B',
  cardSparkle: '#EE9B54',
  cardSparkleSoft: '#FFC894',
  tabTrackTop: '#2E1D11',
  tabTrackBot: '#1C1109',
  tabTrackBevel: '#694022',
  tabRim: '#F29D52',
  tabRimGlow: '#FFD9B3',
  tabHoverText: '#542E10',
  tabActiveBg: '#21150C',
  tabChkLight: '#6B4122',
  tabChkDark: '#4A2C16',
  tabActiveGlow: '#FFAE66',
  tabActiveSlash: '#4B7DB9',
  cardActiveStart: '#1A1511',
  cardActiveEnd: '#2B1E14',
  cardActiveBorder: '#FFB773',
  cardChkLight: '#663E21',
  cardChkDark: '#472B15',
  cardStripeA: '#422815',
  cardStripeB: '#633D21',
  cardHoverLip: '#F5A358',
  idleSlashA: '#E89046',
  idleSlashB: '#FFD1A6',
  pillActiveTop: '#332114',
  pillActiveBot: '#21140B',
  pillActiveBorder: '#F7A960',
  btnLip: '#EB9244',
  softLip: '#EE9B54',
  softHover: '#FFF8F2',
  accentGradTop: '#FFB26B',
  accentGradBot: '#DF8030',
  accentGradText: '#111622',
  focusGlow: 'rgba(238, 155, 84, 0.34)',
  focusRing: '#EE9B54',
  bodyWashTop: '#FFF8F0',
  bodyWashBot: '#FFF6ED',
  glowA: 'rgba(238, 155, 84, 0.14)',
  glowB: 'rgba(247, 169, 96, 0.16)',
  bodyRim: 'rgba(238, 155, 84, 0.2)',
  bodyTopRim: 'rgba(235, 146, 68, 0.24)',
  dotA: 'rgba(229, 170, 118, 0.22)',
  stripe: 'rgba(238, 155, 84, 0.03)',
  footerBg: 'rgba(255, 248, 240, 0.94)',
  surfaceTint: '#FFF9F4',
};

const DEFAULT_INDIGO_PALETTE: PopSheetPalette = {
  id: 'default',
  iconBottomColor: '#7C5CFF',
  badgeCircle: '#7C5CFF',
  crestDots: '#BCAEEB',
  crestBg: '#F8F6FF',
  crestSheen: '#ECE6FF',
  crestInnerRim: '#9E85FF',
  bandStart: '#8B6EFF',
  bandMid: '#6C49F2',
  bandEnd: '#A58EFF',
  bandShardLight: '#C2B2FF',
  bandShardDark: '#5132C8',
  bandShardHighlight: '#DDD4FF',
  bandSlashHighlight: '#CFC2FF',
  bandAccentSlash: '#22D3EE',
  bandInk: '#251463',
  sparkleLight: '#C7B8FF',
  sparkleDark: '#7C5CFF',
  sparkleStroke: '#261466',
  cardSparkle: '#8869FF',
  cardSparkleSoft: '#C2B2FF',
  tabTrackTop: '#1A1336',
  tabTrackBot: '#100B24',
  tabTrackBevel: '#382973',
  tabRim: '#8869FF',
  tabRimGlow: '#D1C4FF',
  tabHoverText: '#2A1869',
  tabActiveBg: '#140E2B',
  tabChkLight: '#362773',
  tabChkDark: '#241952',
  tabActiveGlow: '#9A7EFF',
  tabActiveSlash: '#22D3EE',
  cardActiveStart: '#141221',
  cardActiveEnd: '#1E1738',
  cardActiveBorder: '#A38AFF',
  cardChkLight: '#33256B',
  cardChkDark: '#22184A',
  cardStripeA: '#221847',
  cardStripeB: '#33256B',
  cardHoverLip: '#8B6EFF',
  idleSlashA: '#7C5CFF',
  idleSlashB: '#C7B8FF',
  pillActiveTop: '#1E1640',
  pillActiveBot: '#120D29',
  pillActiveBorder: '#9375FF',
  btnLip: '#7C5CFF',
  softLip: '#8869FF',
  softHover: '#F7F5FF',
  accentGradTop: '#9A7EFF',
  accentGradBot: '#6B48F0',
  accentGradText: '#FFFFFF',
  focusGlow: 'rgba(124, 92, 255, 0.32)',
  focusRing: '#7C5CFF',
  bodyWashTop: '#F6F3FF',
  bodyWashBot: '#F4F1FF',
  glowA: 'rgba(124, 92, 255, 0.14)',
  glowB: 'rgba(34, 211, 238, 0.12)',
  bodyRim: 'rgba(124, 92, 255, 0.2)',
  bodyTopRim: 'rgba(124, 92, 255, 0.24)',
  dotA: 'rgba(154, 130, 245, 0.2)',
  stripe: 'rgba(124, 92, 255, 0.03)',
  footerBg: 'rgba(247, 244, 255, 0.94)',
  surfaceTint: '#F8F6FF',
};

export const POP_SHEET_PALETTES: Record<string, PopSheetPalette> = {
  navCinema: CINEMA_PALETTE,
  navChat: CHAT_PALETTE,
  navShop: SHOP_PALETTE,
  navMap: MAP_PALETTE,
  navWardrobe: WARDROBE_PALETTE,
  badgeGear: GEAR_PALETTE,
  puzzle: PUZZLE_PALETTE,
  palette: PALETTE_STUDIO_PALETTE,
  default: DEFAULT_INDIGO_PALETTE,
};

/** Resolves the per-sheet neo-pop color palette from the triggering sticker icon's bottom color. */
export function getPopSheetPalette(popIcon?: string): PopSheetPalette {
  if (popIcon && Object.prototype.hasOwnProperty.call(POP_SHEET_PALETTES, popIcon)) {
    return POP_SHEET_PALETTES[popIcon];
  }
  return DEFAULT_INDIGO_PALETTE;
}

/** Converts a PopSheetPalette into inline CSS custom properties for `.pop-sheet-shell`. */
export function popSheetPaletteToCssVars(palette: PopSheetPalette): Record<string, string> {
  return {
    '--pop-body-wash-top': palette.bodyWashTop,
    '--pop-body-wash-bot': palette.bodyWashBot,
    '--pop-glow-a': palette.glowA,
    '--pop-glow-b': palette.glowB,
    '--pop-body-rim': palette.bodyRim,
    '--pop-body-top-rim': palette.bodyTopRim,
    '--pop-dot-a': palette.dotA,
    '--pop-stripe': palette.stripe,
    '--pop-footer-bg': palette.footerBg,
    '--pop-track-top': palette.tabTrackTop,
    '--pop-track-bot': palette.tabTrackBot,
    '--pop-track-bevel': palette.tabTrackBevel,
    '--pop-tab-rim': palette.tabRim,
    '--pop-tab-rim-glow': palette.tabRimGlow,
    '--pop-tab-hover-text': palette.tabHoverText,
    '--pop-focus-glow': palette.focusGlow,
    '--pop-focus-ring': palette.focusRing,
    '--pop-btn-lip': palette.btnLip,
    '--pop-soft-lip': palette.softLip,
    '--pop-soft-hover': palette.softHover,
    '--pop-card-hover-lip': palette.cardHoverLip,
    '--pop-card-active-start': palette.cardActiveStart,
    '--pop-card-active-end': palette.cardActiveEnd,
    '--pop-card-active-border': palette.cardActiveBorder,
    '--pop-pill-active-top': palette.pillActiveTop,
    '--pop-pill-active-bot': palette.pillActiveBot,
    '--pop-pill-active-border': palette.pillActiveBorder,
    '--pop-accent-grad-top': palette.accentGradTop,
    '--pop-accent-grad-bot': palette.accentGradBot,
    '--pop-accent-grad-text': palette.accentGradText,
    '--pop-surface-tint': palette.surfaceTint,
  };
}

