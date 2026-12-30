import React, { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildPopHalftoneGrid,
  buildPopHeaderCrestGeometry,
  buildPopSheetFramePath,
  buildRoundedPentagonMorphPaths,
  getPopSheetPalette,
  type PopSheetPalette,
  usePrefersReducedMotion,
} from '../lib/popTheme';
import { POP_STICKER_SVG_PATHS, type PopStickerKey } from './PopStickerIcons';

const DEFAULT_CONTEXT_PALETTE = getPopSheetPalette('navCinema');
const PopSheetPaletteContext = createContext<PopSheetPalette>(DEFAULT_CONTEXT_PALETTE);

export const PopSheetPaletteProvider: React.FC<{
  palette: PopSheetPalette;
  children: React.ReactNode;
}> = ({ palette, children }) => (
  <PopSheetPaletteContext.Provider value={palette}>{children}</PopSheetPaletteContext.Provider>
);

export function usePopSheetPalette(): PopSheetPalette {
  return useContext(PopSheetPaletteContext);
}

/** Clean red-dot-free vector icons used strictly inside detail sheet headers (keeps dock badges untouched). */
const SHEET_CLEAN_ICON_OVERRIDES: Partial<Record<PopStickerKey, string>> = {
  navCinema: '/assets/ui-pop-svg/sheet_cinema.svg',
  navChat: '/assets/ui-pop-svg/sheet_chat.svg',
  navShop: '/assets/ui-pop-svg/sheet_shop.svg',
  badgeGear: '/assets/ui-pop-svg/sheet_gear.svg',
  puzzle: '/assets/ui-pop-svg/sheet_puzzle.svg',
};

interface PopSheetHeaderCrestProps {
  /** Ref of the outer dialog section to track exact live width without stretching SVG stroke */
  containerRef: React.RefObject<HTMLElement | null>;
  className?: string;
  /** Optional override for header crest plateau width ratio (e.g. narrower when headerRight pill sits on shelf) */
  crestEndRatio?: number;
  /** Render the crest top ink stroke inline; pass false when PopSheetFrameOutline draws the full sheet perimeter. */
  showStroke?: boolean;
}

/**
 * Renders the crisp stepped comic top crest & halftone shoulder of the reference sheet.
 * Measures container width dynamically via ResizeObserver so the stroke thickness (#111622)
 * and sawtooth notch angle stay razor-sharp and 1:1 on every screen size.
 */
export const PopSheetHeaderCrest: React.FC<PopSheetHeaderCrestProps> = ({
  containerRef,
  className = '',
  crestEndRatio = 0.58,
  showStroke = true,
}) => {
  const rawId = useId().replace(/:/g, '');
  const clipId = `pop-crest-clip-${rawId}`;
  const limeBandId = `pop-crest-lime-${rawId}`;
  const bandClipId = `pop-crest-band-clip-${rawId}`;
  const flowPatAId = `pop-crest-flow-a-${rawId}`;
  const flowPatBId = `pop-crest-flow-b-${rawId}`;
  const palette = usePopSheetPalette();
  const reducedMotion = usePrefersReducedMotion();

  const [width, setWidth] = useState(416);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  const geom = useMemo(
    () =>
      buildPopHeaderCrestGeometry(width, {
        height: 80,
        shelfY: 61,
        rightShelfY: 39,
        strokeWidth: 2.3,
        rightRadius: 18,
        crestEndRatio,
      }),
    [width, crestEndRatio]
  );

  const crestEndX = Math.round(geom.width * crestEndRatio);
  const shelfJoinX = Math.round(geom.shelfJoinX);
  const wingLeftY = geom.shelfY + 10; // 71, joins horizontal band strip flush at shelfJoinX
  const wingRightY = Math.round(geom.rightShelfY + 10.5); // ~49.5, rises in parallel beneath cream bevel
  const wingMidX = Math.round((shelfJoinX + geom.width) * 0.5);
  const wingMidY = Math.round((wingLeftY + wingRightY) * 0.5);
  const bandTopPathD = `M0 71 L${shelfJoinX - 5} 71 Q${shelfJoinX + 2} 71 ${shelfJoinX + 10} ${wingLeftY - 1.5} L${geom.width} ${wingRightY}`;
  const bandFillPathD = `${bandTopPathD} L${geom.width} 80 L0 80 Z`;
  const archStartX = Math.round(Math.min(76, geom.width * 0.19) + 4);
  const crestDots = useMemo(
    () =>
      buildPopHalftoneGrid({
        xMin: archStartX,
        xMax: shelfJoinX + 4,
        yMin: 2,
        yMax: 72,
        spacing: 9.2,
        minRadius: 0.15,
        maxRadius: 3.7,
        direction: 'top-right',
        angleDeg: -14,
        minVisibleRadius: 0.4,
        power: 1.55,
      }),
    [archStartX, shelfJoinX]
  );

  return (
    <svg
      aria-hidden="true"
      width={geom.width}
      height={geom.height}
      viewBox={`0 0 ${geom.width} ${geom.height}`}
      className={`pointer-events-none select-none block w-full h-[80px] ${className}`}
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={limeBandId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.bandStart} />
          <stop offset="48%" stopColor={palette.bandMid} />
          <stop offset="100%" stopColor={palette.bandEnd} />
        </linearGradient>
        <clipPath id={clipId}>
          <path d={geom.crestClipPath} />
        </clipPath>
        <clipPath id={`${clipId}-shell`}>
          <path d={geom.fillPath} />
        </clipPath>
        <clipPath id={bandClipId}>
          <path d={bandFillPathD} />
        </clipPath>
        <pattern
          id={flowPatAId}
          width="96"
          height="48"
          patternUnits="userSpaceOnUse"
          y="36"
        >
          <polygon points="0,48 34,0 56,0 22,48" fill={palette.bandShardLight} fillOpacity="0.54" />
          <polygon points="44,48 78,0 87,0 53,48" fill="#FFFFFF" fillOpacity="0.34" />
          <polygon points="62,48 96,0 108,0 74,48" fill={palette.bandShardDark} fillOpacity="0.22" />
          <polygon points="-34,48 0,0 12,0 -22,48" fill={palette.bandShardDark} fillOpacity="0.22" />
          <polygon points="18,48 52,0 58,0 24,48" fill={palette.bandSlashHighlight} fillOpacity="0.48" />
        </pattern>
        <pattern
          id={flowPatBId}
          width="160"
          height="48"
          patternUnits="userSpaceOnUse"
          y="36"
        >
          <polygon points="28,48 62,0 71,0 37,48" fill={palette.bandAccentSlash} fillOpacity="0.68" />
          <polygon points="108,48 142,0 160,0 126,48" fill={palette.bandShardHighlight} fillOpacity="0.42" />
        </pattern>
      </defs>

      {/* Pure crisp white stepped comic shell with upturned right wing */}
      <path d={geom.fillPath} fill="#FFFFFF" />

      {/* Subtle tinted top shoulder wash + diagonal sheen + Ben-Day dot-size gradient across title arch */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width={geom.width} height={80} fill={palette.crestBg} />
        <polygon
          points={`${crestEndX - 108},0 ${crestEndX - 64},0 ${crestEndX - 98},80 ${crestEndX - 142},80`}
          fill={palette.crestSheen}
          fillOpacity="0.7"
        />
        <g fill={palette.crestDots} fillOpacity="0.48">
          {crestDots.map((dot, idx) => (
            <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} />
          ))}
        </g>
        {/* Soft tinted inner rim line beneath the title arch */}
        <path
          d={`M0 73 L${shelfJoinX - 4} 73 Q${shelfJoinX + 4} 73 ${shelfJoinX + 12} ${wingLeftY - 1} L${geom.width} ${wingRightY + 1}`}
          fill="none"
          stroke={palette.crestInnerRim}
          strokeOpacity="0.44"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </g>

      {/* Upturned bevel ribbon & rising flowing themed wing band */}
      <g clipPath={`url(#${clipId}-shell)`}>
        <g clipPath={`url(#${bandClipId})`}>
          {/* Base themed gradient shelf & rising right wing */}
          <path d={bandFillPathD} fill={`url(#${limeBandId})`} />

          {/* Flowing primary diagonal comic highlight facets */}
          <g className={reducedMotion ? undefined : 'pop-band-flow'}>
            <rect
              x="-96"
              y="36"
              width={geom.width + 192}
              height="48"
              fill={`url(#${flowPatAId})`}
            />
          </g>

          {/* Secondary slower flowing accent shard stream */}
          <g className={reducedMotion ? undefined : 'pop-band-flow-slow'}>
            <rect
              x="-160"
              y="36"
              width={geom.width + 320}
              height="48"
              fill={`url(#${flowPatBId})`}
            />
          </g>

          {/* Soft static wing highlight anchor on far right */}
          <polygon
            points={`${wingMidX + 18},${wingMidY - 2} ${geom.width},${wingRightY} ${geom.width},80 ${wingMidX + 2},80`}
            fill="#FFFFFF"
            fillOpacity="0.1"
          />
        </g>

        {/* Thin dark comic ink separator anchoring the bevel above the wing */}
        <path
          d={bandTopPathD}
          fill="none"
          stroke={palette.bandInk}
          strokeOpacity="0.38"
          strokeWidth="1.6"
        />
      </g>

      {/* Thick uniform comic ink outline along top crest & shoulders (optional when full frame outline renders it) */}
      {showStroke && (
        <path
          d={geom.strokePath}
          fill="none"
          stroke="#111622"
          strokeWidth={geom.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};

/**
 * Single continuous closed SVG ink outline spanning the entire Neo-Pop sheet
 * (crest arch -> diagonal notch -> upturned wing -> side walls -> rounded bottom).
 */
export const PopSheetFrameOutline: React.FC<{
  containerRef: React.RefObject<HTMLElement | null>;
  crestEndRatio?: number;
}> = ({ containerRef, crestEndRatio = 0.58 }) => {
  const [size, setSize] = useState({ width: 416, height: 420 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w > 0 && h > 0) {
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  const frame = useMemo(
    () =>
      buildPopSheetFramePath(size.width, size.height, {
        headerHeight: 80,
        shelfY: 61,
        rightShelfY: 39,
        strokeWidth: 2.3,
        rightRadius: 18,
        bottomRadius: 24,
        crestEndRatio,
      }),
    [size.width, size.height, crestEndRatio]
  );

  return (
    <svg
      aria-hidden="true"
      width={frame.width}
      height={frame.height}
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      className="pointer-events-none select-none absolute inset-0 w-full h-full z-[15] overflow-visible"
    >
      <path
        d={frame.path}
        fill="none"
        stroke="#111622"
        strokeWidth={frame.strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface PopSheetBadgeProps {
  children?: React.ReactNode;
  /** Optional app-specific pop sticker asset key (replaces inner dark squircle with the sheet's own icon) */
  popIcon?: PopStickerKey;
  className?: string;
}

/** Precomputed area-matched rounded-pentagon <-> circle morph geometry (40 cubic segments each) */
const BADGE_HALO_MORPH = buildRoundedPentagonMorphPaths(44, 44, 42.4, 8.8, 40);
const BADGE_INK_MORPH = buildRoundedPentagonMorphPaths(44, 44, 37.8, 6.4, 40);

const MORPH_SPLINES = '0.45 0 0.55 1; 0.45 0 0.55 1';
const MORPH_DUR = '4.4s';

/**
 * Signature neo-pop badge overhanging the top-left corner of the sheet crest:
 * - Large 88px rotating (15s) & morphing (4.4s) white die-cut rounded-pentagon <-> circle frame
 * - Clean red-dot-free center icon with subtle tilt & calm breathing + lime/cyan depth lip
 * - Bold ink-outlined 4-point neon-lime sparkle star perched at upper-right corner
 */
export const PopSheetBadge: React.FC<PopSheetBadgeProps> = ({
  children,
  popIcon,
  className = '',
}) => {
  const rawId = useId().replace(/:/g, '');
  const rimGradId = `pop-badge-rim-${rawId}`;
  const innerGradId = `pop-badge-inner-${rawId}`;
  const sparkleGradId = `pop-badge-spark-${rawId}`;
  const reducedMotion = usePrefersReducedMotion();
  const contextPalette = usePopSheetPalette();
  const palette = popIcon ? getPopSheetPalette(popIcon) : contextPalette;

  const haloValues = `${BADGE_HALO_MORPH.pentagonPath};${BADGE_HALO_MORPH.circlePath};${BADGE_HALO_MORPH.pentagonPath}`;
  const inkValues = `${BADGE_INK_MORPH.pentagonPath};${BADGE_INK_MORPH.circlePath};${BADGE_INK_MORPH.pentagonPath}`;
  const iconSrc = popIcon
    ? SHEET_CLEAN_ICON_OVERRIDES[popIcon] ?? POP_STICKER_SVG_PATHS[popIcon]
    : null;

  return (
    <div
      data-testid="sheet-header-icon"
      className={`relative w-[88px] h-[88px] shrink-0 select-none pointer-events-none ${className}`}
    >
      {/* Layer 1: Rotating & morphing white die-cut rounded-pentagon <-> circle frame */}
      <svg
        aria-hidden="true"
        viewBox="0 0 88 88"
        className="w-full h-full pop-badge-morph-spin drop-shadow-[0_3px_0_rgba(17,22,34,0.24)]"
      >

        {/* Outer crisp white die-cut sticker halo */}
        <path d={BADGE_HALO_MORPH.pentagonPath} fill="#FFFFFF">
          {!reducedMotion && (
            <animate
              attributeName="d"
              values={haloValues}
              keyTimes="0;0.5;1"
              calcMode="spline"
              keySplines={MORPH_SPLINES}
              dur={MORPH_DUR}
              repeatCount="indefinite"
            />
          )}
        </path>

        {/* Thick uniform comic ink border enclosing crisp pure white center */}
        <path
          d={BADGE_INK_MORPH.pentagonPath}
          fill="#FFFFFF"
          stroke="#111622"
          strokeWidth="2.3"
          strokeLinejoin="round"
        >
          {!reducedMotion && (
            <animate
              attributeName="d"
              values={inkValues}
              keyTimes="0;0.5;1"
              calcMode="spline"
              keySplines={MORPH_SPLINES}
              dur={MORPH_DUR}
              repeatCount="indefinite"
            />
          )}
        </path>
      </svg>

      {/* Layer 2: Solid themed backing circle + dead-centered enlarged sticker icon */}
      {iconSrc ? (
        <>
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div
              className="w-[54px] h-[54px] rounded-full shadow-[0_2px_0_rgba(17,22,34,0.18)]"
              style={{ backgroundColor: palette.badgeCircle }}
            />
          </div>
          <div className="absolute inset-0 flex items-center justify-center z-10 -translate-y-[3px]">
            <div className="pop-badge-icon-tilt-breathe flex items-center justify-center shrink-0">
              <img
                src={iconSrc}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-[64px] h-[64px] max-w-none shrink-0 object-contain object-center select-none pointer-events-none drop-shadow-[0_2px_0_rgba(17,22,34,0.18)]"
              />
            </div>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="pop-badge-icon-tilt-breathe flex items-center justify-center">
            <div className="relative w-[54px] h-[54px] flex items-center justify-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 60 60"
                className="w-full h-full drop-shadow-[0_2px_0_rgba(17,22,34,0.22)]"
              >
                <defs>
                  <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={palette.bandStart} />
                    <stop offset="52%" stopColor={palette.sparkleLight} />
                    <stop offset="100%" stopColor={palette.bandAccentSlash} />
                  </linearGradient>
                  <linearGradient id={innerGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E273A" />
                    <stop offset="100%" stopColor="#0D121D" />
                  </linearGradient>
                </defs>
                {/* Offset lime -> mint -> cyan 3D bottom lip peeking beneath dark squircle */}
                <rect
                  x="4"
                  y="7"
                  width="51"
                  height="50"
                  rx="16"
                  fill={`url(#${rimGradId})`}
                  stroke="#111622"
                  strokeWidth="2.1"
                />
                {/* Glossy dark navy squircle */}
                <rect
                  x="5"
                  y="3"
                  width="49"
                  height="49"
                  rx="15"
                  fill={`url(#${innerGradId})`}
                  stroke="#111622"
                  strokeWidth="2.1"
                />
                <path
                  d="M15 11.5 Q22 7.5 34 7.5"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.24"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center pb-1 text-white [&>svg]:w-[26px] [&>svg]:h-[26px] [&>svg]:stroke-[2.3]">
                {children}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Layer 3: Signature Bold Neon-Lime 4-Point Comic Sparkle perched at upper-right corner */}
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        className="absolute top-[2px] right-[-3px] z-20 w-[24px] h-[24px] pop-badge-sparkle-twinkle drop-shadow-[0_1.5px_0_rgba(17,22,34,0.25)]"
      >
        <defs>
          <linearGradient id={sparkleGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.sparkleLight} />
            <stop offset="100%" stopColor={palette.sparkleDark} />
          </linearGradient>
        </defs>
        <path
          d="M14 2 Q15.7 11.3 26 14 Q15.7 16.7 14 26 Q12.3 16.7 2 14 Q12.3 11.3 14 2 Z"
          fill={`url(#${sparkleGradId})`}
          stroke="#111622"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/** Exact vector glyph matching the reference 点播影院 badge (3 stacked bars + play triangle). */
export const PopCinemaListGlyph: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 9H19M5 14H12.5M5 19H12.5"
      stroke="#FFFFFF"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <path
      d="M15.8 13.8L22.2 17.5L15.8 21.2V13.8Z"
      stroke="#FFFFFF"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Crisp little retro TV glyph with play triangle matching the reference AI点播 tab icon. */
export const PopTvAiGlyph: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 3L10 6L13 3"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect
      x="2.8"
      y="6"
      width="14.4"
      height="10.8"
      rx="3"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <path d="M8.7 9.1L12.7 11.4L8.7 13.7V9.1Z" fill="currentColor" />
  </svg>
);

/** Exact film-strip placeholder thumbnail icon matching the reference navy rounded box. */
export const PopFilmReelGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="4.5"
      y="5.5"
      width="15"
      height="13"
      rx="2"
      stroke="#DDE6FB"
      strokeWidth="1.65"
    />
    <path
      d="M8.5 5.5V18.5M15.5 5.5V18.5M4.5 9.8H8.5M4.5 14.2H8.5M15.5 9.8H19.5M15.5 14.2H19.5M8.5 12H15.5"
      stroke="#DDE6FB"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Decorative comic backdrop layered behind each queue/list card.
 * Uses strictly uniform (1:1 aspect-ratio) corner SVGs and `preserveAspectRatio="xMaxYMax slice"`
 * / `"xMaxYMid slice"` screentones so halftone dots, violet slashes, and 4-point sparkles stay
 * razor-sharp at every card width and height (never stretched or sheared).
 */
export const PopQueueCardBackdrop: React.FC<{
  variant: 'idle' | 'active';
  /** Balanced airy layout for tall centered empty-state cards (`当前队列为空`, `暂无点播记录`). */
  empty?: boolean;
}> = ({ variant, empty = false }) => {
  const rawId = useId().replace(/:/g, '');
  const palette = usePopSheetPalette();

  if (variant === 'active') {
    const checkerId = `pop-act-chk-${rawId}`;
    const maskId = `pop-act-mask-${rawId}`;
    return (
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
        {/* Crisp uniform themed diamond-checker halftone + diagonal cyber ribbons */}
        <svg
          viewBox="0 0 380 68"
          preserveAspectRatio="xMaxYMid slice"
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            <pattern
              id={checkerId}
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect x="0" y="0" width="5" height="5" fill={palette.cardChkLight} fillOpacity="0.6" />
              <rect x="5" y="5" width="5" height="5" fill={palette.cardChkDark} fillOpacity="0.48" />
            </pattern>
            <linearGradient id={`${maskId}-grad`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.44" />
              <stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.72" />
            </linearGradient>
            <mask id={maskId}>
              <rect x="0" y="0" width="380" height="68" fill={`url(#${maskId}-grad)`} />
            </mask>
          </defs>
          <rect x="0" y="0" width="380" height="68" fill={`url(#${checkerId})`} mask={`url(#${maskId})`} />
          <polygon points="212,0 256,0 222,68 178,68" fill={palette.cardStripeA} fillOpacity="0.52" />
          <polygon points="274,0 322,0 288,68 240,68" fill={palette.cardStripeB} fillOpacity="0.4" />
          <polygon points="194,0 201,0 167,68 160,68" fill={palette.tabActiveGlow} fillOpacity="0.22" />
        </svg>

        {/* Top-left 2-tone stepped color-block corner accent */}
        <svg viewBox="0 0 32 32" className="absolute top-0 left-0 w-[32px] h-[32px]">
          <polygon points="0,0 16,0 0,16" fill={palette.tabActiveGlow} fillOpacity="0.95" />
          <polygon points="16,0 26,0 0,26 0,16" fill={palette.tabActiveSlash} fillOpacity="0.45" />
        </svg>

        {/* Crisp 1:1 themed 4-point sparkle beside skip button */}
        <svg
          viewBox="0 0 20 20"
          className="absolute right-[96px] top-1/2 -translate-y-1/2 w-[15px] h-[15px]"
        >
          <path
            d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
            fill={palette.cardSparkleSoft}
            fillOpacity="0.92"
          />
        </svg>

        {/* Subtle bottom themed inner hairline sheen */}
        <div className="absolute inset-x-0 bottom-0 h-[2.5px]" style={{ backgroundColor: palette.bodyTopRim }} />
      </div>
    );
  }

  const emptyDots = useMemo(
    () =>
      buildPopHalftoneGrid({
        xMin: 40,
        xMax: 256,
        yMin: 6,
        yMax: 112,
        spacing: 8.8,
        minRadius: 0.1,
        maxRadius: 3.35,
        direction: 'bottom-right',
        angleDeg: -14,
        minVisibleRadius: 0.35,
        power: 1.5,
      }),
    []
  );
  const idleRowDots = useMemo(
    () =>
      buildPopHalftoneGrid({
        xMin: 36,
        xMax: 216,
        yMin: 4,
        yMax: 62,
        spacing: 8.2,
        minRadius: 0.1,
        maxRadius: 2.95,
        direction: 'bottom-right',
        angleDeg: -14,
        minVisibleRadius: 0.35,
        power: 1.5,
      }),
    []
  );

  if (empty) {
    return (
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
        {/* Soft airy cream-to-white diagonal base sheen */}
        <div className="absolute inset-0 bg-[linear-gradient(128deg,#FFFFFF_0%,#FFFFFF_58%,#F5F8FC_100%)]" />

        {/* Top-left 2-tone stepped color-block corner accent */}
        <svg viewBox="0 0 38 38" className="absolute top-0 left-0 w-[38px] h-[38px]">
          <polygon points="0,0 18,0 0,18" fill={palette.idleSlashA} fillOpacity="0.96" />
          <polygon points="18,0 30,0 0,30 0,18" fill={palette.idleSlashB} fillOpacity="0.62" />
        </svg>

        {/* Crisp 1:1 bottom-right Ben-Day dot-size gradient + subtle cool-gray geometric facets */}
        <svg
          viewBox="0 0 260 116"
          preserveAspectRatio="xMaxYMax meet"
          className="absolute bottom-0 right-0 h-full w-auto max-w-[78%]"
        >
          {/* Smooth cohesive angled cool-gray comic facet bands */}
          <polygon points="108,116 178,0 232,0 162,116" fill="#EFF3F9" fillOpacity="0.78" />
          <polygon points="178,116 248,0 260,0 260,26 206,116" fill="#E6ECF5" fillOpacity="0.72" />
          <polygon points="218,116 260,48 260,116" fill="#EDF2F8" fillOpacity="0.82" />
          {/* Graduating halftone dots growing toward bottom-right */}
          <g fill="#CBD5E3" fillOpacity="0.82">
            {emptyDots.map((dot, idx) => (
              <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} />
            ))}
          </g>
        </svg>

        {/* Subtle pale cool-gray chevron whisper tucked in bottom-left */}
        <svg viewBox="0 0 64 40" className="absolute bottom-0 left-0 w-[64px] h-[40px]">
          <polygon points="0,40 0,20 26,40" fill="#EFF3F9" fillOpacity="0.75" />
          <circle cx="16" cy="24" r="1.4" fill="#D5DEEC" />
          <circle cx="24" cy="29" r="1.1" fill="#DDE5F1" />
          <circle cx="10" cy="18" r="1.05" fill="#DDE5F1" />
        </svg>

        {/* Delicate 1:1 themed sparkle + companion dot perched in quiet upper-right space */}
        <svg viewBox="0 0 20 20" className="absolute top-[16px] right-[20px] w-[14px] h-[14px]">
          <path
            d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
            fill={palette.cardSparkle}
            fillOpacity="0.88"
          />
        </svg>
        <svg viewBox="0 0 12 12" className="absolute bottom-[18px] right-[30px] w-[9px] h-[9px]">
          <path
            d="M6 1 Q6.9 5.1 11 6 Q6.9 6.9 6 11 Q5.1 6.9 1 6 Q5.1 5.1 6 1 Z"
            fill={palette.cardSparkleSoft}
            fillOpacity="0.62"
          />
        </svg>

        {/* Clean crisp bottom inner cool-gray sheen */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#EEF2F8] via-[#E5ECF5] to-[#DCE5F2]" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
      {/* Top-left 2-tone stepped color-block corner accent */}
      <svg viewBox="0 0 32 32" className="absolute top-0 left-0 w-[32px] h-[32px]">
        <polygon points="0,0 15,0 0,15" fill={palette.idleSlashA} fillOpacity="0.96" />
        <polygon points="15,0 25,0 0,25 0,15" fill={palette.idleSlashB} fillOpacity="0.62" />
      </svg>

      {/* Crisp non-distorted bottom-right Ben-Day dot-size gradient + smooth diagonal bands */}
      <svg
        viewBox="0 0 220 66"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute bottom-0 right-0 h-full w-auto max-w-[68%]"
      >
        {/* Clean parallel angled cool-gray comic bands */}
        <polygon points="82,66 132,0 184,0 134,66" fill="#EFF3F9" fillOpacity="0.85" />
        <polygon points="150,66 200,0 220,0 220,14 180,66" fill="#E6ECF5" fillOpacity="0.78" />
        <polygon points="190,66 220,26 220,66" fill="#EDF2F8" fillOpacity="0.82" />
        {/* Graduating halftone dots growing toward bottom-right */}
        <g fill="#CBD5E3" fillOpacity="0.85">
          {idleRowDots.map((dot, idx) => (
            <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} />
          ))}
        </g>
      </svg>

      {/* Crisp 1:1 themed 4-point sparkle nestled cleanly left of action buttons */}
      <svg
        viewBox="0 0 20 20"
        className="absolute right-[110px] top-1/2 -translate-y-1/2 w-[14px] h-[14px]"
      >
        <path
          d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
          fill={palette.cardSparkle}
          fillOpacity="0.88"
        />
      </svg>

      {/* Ultra-soft bottom hairline cool sheen */}
      <div className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#E6ECF5]/85" />
    </div>
  );
};

/** Decorative themed diamond-checker halftone for the active symmetrical tab pill. */
export const PopTabActivePattern: React.FC<{ isFirst?: boolean; isLast?: boolean }> = () => {
  const rawId = useId().replace(/:/g, '');
  const chkId = `pop-tab-chk-${rawId}`;
  const palette = usePopSheetPalette();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
    >
      <defs>
        <pattern
          id={chkId}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect x="0" y="0" width="4.5" height="4.5" fill={palette.tabChkLight} fillOpacity="0.62" />
          <rect x="4.5" y="4.5" width="4.5" height="4.5" fill={palette.tabChkDark} fillOpacity="0.45" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="120" height="40" fill={palette.tabActiveBg} />
      <rect x="0" y="0" width="120" height="40" fill={`url(#${chkId})`} />
    </svg>
  );
};

/** Reusable decorative pop container for empty/sub-panel headers inside pop sheets. */
export const PopInnerCornerAccents: React.FC<{ accent?: 'purple' | 'lime' | 'pink' }> = ({
  accent = 'purple',
}) => {
  const color =
    accent === 'lime' ? '#7CEB1D' : accent === 'pink' ? '#FF3B9A' : '#A77EF5';
  const soft =
    accent === 'lime' ? '#C7FA96' : accent === 'pink' ? '#FF9ECB' : '#D2BEFF';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 36"
      className="pointer-events-none absolute top-0 left-0 w-9 h-9"
    >
      <polygon points="0,0 17,0 0,17" fill={color} fillOpacity="0.95" />
      <polygon points="17,0 29,0 0,29 0,17" fill={soft} fillOpacity="0.62" />
    </svg>
  );
};

/**
 * Signature top-right close button sticker:
 * - Crisp white die-cut vinyl sticker halo framing the rounded-square close button
 * - Pure white button face with thick comic ink outline and bold centered X
 */
export const PopSheetCloseButton: React.FC<{
  label: string;
  onClick: () => void;
  className?: string;
}> = ({ label, onClick, className = '' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title="关闭"
      className={`pop-sheet-close-sticker group relative w-[42px] h-[42px] flex items-center justify-center cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pop-focus-ring,#8D61F5)] focus-visible:ring-offset-2 rounded-[14px] ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="-6 -6 54 54"
        className="absolute left-[-6px] top-[-6px] w-[54px] h-[54px] max-w-none pointer-events-none overflow-visible drop-shadow-[0_2.5px_0_rgba(17,22,34,0.2)]"
      >
        {/* White die-cut vinyl sticker halo */}
        <rect
          x="2"
          y="2"
          width="38"
          height="38"
          rx="13.5"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="6.8"
        />

        {/* Crisp pure white rounded-square button face with thick dark comic outline */}
        <rect
          x="2"
          y="2"
          width="38"
          height="38"
          rx="13.5"
          fill="#FFFFFF"
          stroke="#111622"
          strokeWidth="2.3"
        />
        {/* Subtle bottom inner bevel sheen */}
        <path
          d="M11 36.4 H31"
          stroke="#E9EDF5"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {/* Crisp bold rounded X glyph */}
        <path
          d="M15.2 15.2 L26.8 26.8 M26.8 15.2 L15.2 26.8"
          fill="none"
          stroke="#111622"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
};

/** Die-cut themed 4-point sparkle sticker perched upright along the upturned right comic wing. */
export const PopShelfSparkle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const rawId = useId().replace(/:/g, '');
  const sparkGradId = `pop-shelf-spark-${rawId}`;
  const palette = usePopSheetPalette();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className={`pointer-events-none select-none w-[24px] h-[24px] overflow-visible drop-shadow-[0_1.5px_0_rgba(17,22,34,0.18)] ${className}`}
    >
      <defs>
        <linearGradient id={sparkGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.sparkleLight} />
          <stop offset="100%" stopColor={palette.sparkleDark} />
        </linearGradient>
      </defs>
      {/* Crisp upright white die-cut sticker halo matching reference */}
      <path
        d="M14 1.6 Q16 11.1 26.4 14 Q16 16.9 14 26.4 Q12 16.9 1.6 14 Q12 11.1 14 1.6 Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="6.6"
        strokeLinejoin="round"
      />
      {/* Vibrant themed sparkle with dark comic outline */}
      <path
        d="M14 1.6 Q16 11.1 26.4 14 Q16 16.9 14 26.4 Q12 16.9 1.6 14 Q12 11.1 14 1.6 Z"
        fill={`url(#${sparkGradId})`}
        stroke={palette.sparkleStroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Corner Ben-Day dot-size gradient background replacing flat uniform repeating dots on pop sheets. */
export const PopSheetBodyHalftone: React.FC = () => {
  const palette = usePopSheetPalette();
  const topLeftDots = useMemo(
    () =>
      buildPopHalftoneGrid({
        xMin: 2,
        xMax: 138,
        yMin: 2,
        yMax: 112,
        spacing: 9.8,
        minRadius: 0.1,
        maxRadius: 3.1,
        direction: 'top-left',
        angleDeg: -14,
        minVisibleRadius: 0.36,
        power: 1.5,
      }),
    []
  );
  const bottomRightDots = useMemo(
    () =>
      buildPopHalftoneGrid({
        xMin: 18,
        xMax: 176,
        yMin: 8,
        yMax: 132,
        spacing: 9.8,
        minRadius: 0.1,
        maxRadius: 3.55,
        direction: 'bottom-right',
        angleDeg: -14,
        minVisibleRadius: 0.38,
        power: 1.5,
      }),
    []
  );

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0">
      <svg
        viewBox="0 0 140 114"
        preserveAspectRatio="xMinYMin meet"
        className="absolute top-0 left-0 w-[140px] h-[114px]"
      >
        <g fill={palette.crestDots} fillOpacity="0.34">
          {topLeftDots.map((dot, idx) => (
            <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} />
          ))}
        </g>
      </svg>
      <svg
        viewBox="0 0 180 136"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute bottom-0 right-0 w-[180px] h-[136px]"
      >
        <g fill={palette.crestDots} fillOpacity="0.4">
          {bottomRightDots.map((dot, idx) => (
            <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} />
          ))}
        </g>
      </svg>
    </div>
  );
};

/** Ensures React hook stays usable without circular imports if someone needs ResizeObserver ref. */
export function usePopDialogWidthRef(): React.RefObject<HTMLElement | null> {
  return useRef<HTMLElement | null>(null);
}
