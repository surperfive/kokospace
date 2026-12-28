import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  buildPopHeaderCrestGeometry,
  buildRoundedPentagonMorphPaths,
  usePrefersReducedMotion,
} from '../lib/popTheme';
import { POP_STICKER_SVG_PATHS, type PopStickerKey } from './PopStickerIcons';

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
}) => {
  const rawId = useId().replace(/:/g, '');
  const halftoneId = `pop-crest-dots-${rawId}`;
  const clipId = `pop-crest-clip-${rawId}`;
  const fadeGradId = `pop-crest-fade-${rawId}`;
  const limeBandId = `pop-crest-lime-${rawId}`;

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
        strokeWidth: 2.6,
        rightRadius: 18,
        crestEndRatio,
      }),
    [width, crestEndRatio]
  );

  const crestEndX = Math.round(geom.width * crestEndRatio);
  const shelfJoinX = Math.round(geom.shelfJoinX);
  const wingLeftY = geom.shelfY + 10; // 71, joins horizontal lime strip flush at shelfJoinX
  const wingRightY = Math.round(geom.rightShelfY + 10.5); // ~49.5, rises in parallel beneath cream bevel
  const wingMidX = Math.round((shelfJoinX + geom.width) * 0.5);
  const wingMidY = Math.round((wingLeftY + wingRightY) * 0.5);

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
        {/* Cool mint-sage rounded halftone dots inside the white title arch */}
        <pattern
          id={halftoneId}
          width="8.5"
          height="8.5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-14)"
        >
          <circle cx="4.25" cy="4.25" r="2.55" fill="#A6DBA8" fillOpacity="0.28" />
        </pattern>
        <linearGradient id={fadeGradId} x1="0" y1="0" x2="1" y2="0.85">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id={limeBandId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7BEF24" />
          <stop offset="48%" stopColor="#66DF1E" />
          <stop offset="100%" stopColor="#8CF53C" />
        </linearGradient>
        <mask id={`${clipId}-mask`}>
          <rect x="0" y="0" width={geom.width} height={geom.height} fill={`url(#${fadeGradId})`} />
        </mask>
        <clipPath id={clipId}>
          <path d={geom.crestClipPath} />
        </clipPath>
        <clipPath id={`${clipId}-shell`}>
          <path d={geom.fillPath} />
        </clipPath>
      </defs>

      {/* Pure crisp white stepped comic shell with upturned right wing */}
      <path d={geom.fillPath} fill="#FFFFFF" />

      {/* Subtle cream-mint top shoulder wash + diagonal white sheen across title arch */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width={geom.width} height={80} fill="#FAFFF5" />
        <polygon
          points={`${crestEndX - 108},0 ${crestEndX - 64},0 ${crestEndX - 98},80 ${crestEndX - 142},80`}
          fill="#E8F9DA"
          fillOpacity="0.7"
        />
        <g mask={`url(#${clipId}-mask)`}>
          <rect x="58" y="2" width={geom.width - 58} height={68} fill={`url(#${halftoneId})`} />
        </g>
        {/* Soft mint inner rim line beneath the title arch */}
        <path
          d={`M0 73 L${shelfJoinX - 4} 73 Q${shelfJoinX + 4} 73 ${shelfJoinX + 12} ${wingLeftY - 1} L${geom.width} ${wingRightY + 1}`}
          fill="none"
          stroke="#9CF249"
          strokeOpacity="0.44"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </g>

      {/* Upturned cream-mint bevel ribbon & rising faceted lime-green wing band */}
      <g clipPath={`url(#${clipId}-shell)`}>
        {/* Main faceted neon-lime shelf & rising right wing */}
        <path
          d={`M0 71 L${shelfJoinX - 5} 71 Q${shelfJoinX + 2} 71 ${shelfJoinX + 10} ${wingLeftY - 1.5} L${geom.width} ${wingRightY} L${geom.width} 80 L0 80 Z`}
          fill={`url(#${limeBandId})`}
        />
        {/* Crisp faceted geometric shards rising with the upturned wing */}
        <polygon
          points={`${shelfJoinX + 12},${wingLeftY - 2} ${wingMidX + 8},${wingMidY - 1} ${wingMidX - 10},80 ${shelfJoinX - 12},80`}
          fill="#B6FA6D"
          fillOpacity="0.54"
        />
        <polygon
          points={`${wingMidX + 14},${wingMidY - 2} ${geom.width - 36},${wingRightY + 4} ${geom.width - 54},80 ${wingMidX + 2},80`}
          fill="#49BF1C"
          fillOpacity="0.32"
        />
        <polygon
          points={`${geom.width - 42},${wingRightY + 5} ${geom.width},${wingRightY} ${geom.width},68 ${geom.width - 28},80`}
          fill="#C9FF7E"
          fillOpacity="0.48"
        />
        {/* Crisp subtle diagonal speed slashes */}
        <polygon points="44,80 62,69 74,69 56,80" fill="#B8FA70" fillOpacity="0.55" />
        <polygon points="136,80 156,69 164,69 144,80" fill="#FFFFFF" fillOpacity="0.34" />
        {/* Tiny electric-violet accent shard near right corner */}
        <polygon
          points={`${geom.width - 38},80 ${geom.width - 18},58 ${geom.width - 11},58 ${geom.width - 29},80`}
          fill="#A77EF5"
          fillOpacity="0.72"
        />
        {/* Thin dark-green comic ink separator anchoring the cream bevel above the green wing */}
        <path
          d={`M0 71 L${shelfJoinX - 5} 71 Q${shelfJoinX + 2} 71 ${shelfJoinX + 10} ${wingLeftY - 1.5} L${geom.width} ${wingRightY}`}
          fill="none"
          stroke="#194B14"
          strokeOpacity="0.38"
          strokeWidth="1.6"
        />
      </g>

      {/* Thick uniform comic ink outline along top crest & shoulders */}
      <path
        d={geom.strokePath}
        fill="none"
        stroke="#111622"
        strokeWidth={geom.strokeWidth}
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
          strokeWidth="2.8"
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

      {/* Layer 2: Solid green backing circle + dead-centered enlarged sticker icon */}
      {iconSrc ? (
        <>
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div className="w-[54px] h-[54px] rounded-full bg-[#5CD628] shadow-[0_2px_0_rgba(17,22,34,0.18)]" />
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
                    <stop offset="0%" stopColor="#94F739" />
                    <stop offset="52%" stopColor="#6DF5C3" />
                    <stop offset="100%" stopColor="#5BE7FF" />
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
                  strokeWidth="2.4"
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
                  strokeWidth="2.6"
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
            <stop offset="0%" stopColor="#DCFF3E" />
            <stop offset="100%" stopColor="#94F21E" />
          </linearGradient>
        </defs>
        <path
          d="M14 2 Q15.7 11.3 26 14 Q15.7 16.7 14 26 Q12.3 16.7 2 14 Q12.3 11.3 14 2 Z"
          fill={`url(#${sparkleGradId})`}
          stroke="#111622"
          strokeWidth="2.2"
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

  if (variant === 'active') {
    const checkerId = `pop-act-chk-${rawId}`;
    const maskId = `pop-act-mask-${rawId}`;
    return (
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
        {/* Crisp uniform emerald diamond-checker halftone + diagonal cyber ribbons */}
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
              <rect x="0" y="0" width="5" height="5" fill="#236126" fillOpacity="0.6" />
              <rect x="5" y="5" width="5" height="5" fill="#18431A" fillOpacity="0.48" />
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
          <polygon points="212,0 256,0 222,68 178,68" fill="#183E1C" fillOpacity="0.52" />
          <polygon points="274,0 322,0 288,68 240,68" fill="#235723" fillOpacity="0.4" />
          <polygon points="194,0 201,0 167,68 160,68" fill="#8BF526" fillOpacity="0.22" />
        </svg>

        {/* Top-left crisp 1:1 neon-lime & violet speed slashes */}
        <svg viewBox="0 0 32 28" className="absolute top-0 left-0 w-[32px] h-[28px]">
          <polygon points="0,12 12,0 20,0 0,20" fill="#8BF526" fillOpacity="0.92" />
          <polygon points="0,24 24,0 28,0 0,28" fill="#A77EF5" fillOpacity="0.76" />
        </svg>

        {/* Crisp 1:1 neon-lime 4-point sparkle beside skip button */}
        <svg
          viewBox="0 0 20 20"
          className="absolute right-[96px] top-1/2 -translate-y-1/2 w-[15px] h-[15px]"
        >
          <path
            d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
            fill="#A8FA38"
            fillOpacity="0.92"
          />
        </svg>

        {/* Subtle bottom neon-lime inner hairline sheen */}
        <div className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#7CEB1D]/24" />
      </div>
    );
  }

  const idleDotsId = `pop-idle-dots-${rawId}`;
  const idleMaskId = `pop-idle-mask-${rawId}`;

  if (empty) {
    return (
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
        {/* Soft airy cream-to-white diagonal base sheen */}
        <div className="absolute inset-0 bg-[linear-gradient(128deg,#FFFFFF_0%,#FFFFFF_58%,#F5F8FC_100%)]" />

        {/* Crisp 1:1 top-left twin violet-lavender corner slashes */}
        <svg viewBox="0 0 38 34" className="absolute top-0 left-0 w-[38px] h-[34px]">
          <polygon points="0,14 14,0 23,0 0,23" fill="#8D61F5" fillOpacity="0.92" />
          <polygon points="0,28 28,0 33,0 0,33" fill="#CAB5FF" fillOpacity="0.82" />
        </svg>

        {/* Crisp 1:1 bottom-right circular halftone wave + subtle cool-gray geometric facets */}
        <svg
          viewBox="0 0 260 116"
          preserveAspectRatio="xMaxYMax meet"
          className="absolute bottom-0 right-0 h-full w-auto max-w-[78%]"
        >
          <defs>
            <pattern
              id={idleDotsId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.45" fill="#CBD5E3" fillOpacity="0.72" />
              <circle cx="6" cy="6" r="1.15" fill="#D9E2EE" fillOpacity="0.62" />
            </pattern>
            <radialGradient id={`${idleMaskId}-rad`} cx="92%" cy="94%" r="72%" fx="92%" fy="94%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <mask id={idleMaskId}>
              <rect x="0" y="0" width="260" height="116" fill={`url(#${idleMaskId}-rad)`} />
            </mask>
          </defs>
          {/* Smooth cohesive angled cool-gray comic facet bands */}
          <polygon points="108,116 178,0 232,0 162,116" fill="#EFF3F9" fillOpacity="0.78" />
          <polygon points="178,116 248,0 260,0 260,26 206,116" fill="#E6ECF5" fillOpacity="0.72" />
          <polygon points="218,116 260,48 260,116" fill="#EDF2F8" fillOpacity="0.82" />
          {/* Perfectly round halftone screentone fading gently inward from bottom-right */}
          <rect x="40" y="0" width="220" height="116" fill={`url(#${idleDotsId})`} mask={`url(#${idleMaskId})`} />
        </svg>

        {/* Subtle pale cool-gray chevron whisper tucked in bottom-left */}
        <svg viewBox="0 0 64 40" className="absolute bottom-0 left-0 w-[64px] h-[40px]">
          <polygon points="0,40 0,20 26,40" fill="#EFF3F9" fillOpacity="0.75" />
          <circle cx="16" cy="24" r="1.4" fill="#D5DEEC" />
          <circle cx="24" cy="29" r="1.1" fill="#DDE5F1" />
          <circle cx="10" cy="18" r="1.05" fill="#DDE5F1" />
        </svg>

        {/* Delicate 1:1 neon-lime sparkle + companion dot perched in quiet upper-right space */}
        <svg viewBox="0 0 20 20" className="absolute top-[16px] right-[20px] w-[14px] h-[14px]">
          <path
            d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
            fill="#9BF72C"
            fillOpacity="0.88"
          />
        </svg>
        <svg viewBox="0 0 12 12" className="absolute bottom-[18px] right-[30px] w-[9px] h-[9px]">
          <path
            d="M6 1 Q6.9 5.1 11 6 Q6.9 6.9 6 11 Q5.1 6.9 1 6 Q5.1 5.1 6 1 Z"
            fill="#A8FA48"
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
      {/* Crisp 1:1 top-left twin violet-lavender corner slashes */}
      <svg viewBox="0 0 32 28" className="absolute top-0 left-0 w-[32px] h-[28px]">
        <polygon points="0,12 12,0 20,0 0,20" fill="#8E63F5" fillOpacity="0.94" />
        <polygon points="0,24 24,0 28,0 0,28" fill="#C9B4FE" fillOpacity="0.82" />
      </svg>

      {/* Crisp non-distorted bottom-right cool-gray comic halftone + smooth diagonal bands */}
      <svg
        viewBox="0 0 220 66"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute bottom-0 right-0 h-full w-auto max-w-[68%]"
      >
        <defs>
          <pattern
            id={idleDotsId}
            width="7.5"
            height="7.5"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1.9" cy="1.9" r="1.4" fill="#CBD5E3" fillOpacity="0.78" />
            <circle cx="5.65" cy="5.65" r="1.1" fill="#DCE4EF" fillOpacity="0.65" />
          </pattern>
          <radialGradient id={`${idleMaskId}-rad`} cx="68%" cy="92%" r="64%" fx="68%" fy="92%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.56" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <mask id={idleMaskId}>
            <rect x="0" y="0" width="220" height="66" fill={`url(#${idleMaskId}-rad)`} />
          </mask>
        </defs>
        {/* Clean parallel angled cool-gray comic bands */}
        <polygon points="82,66 132,0 184,0 134,66" fill="#EFF3F9" fillOpacity="0.85" />
        <polygon points="150,66 200,0 220,0 220,14 180,66" fill="#E6ECF5" fillOpacity="0.78" />
        <polygon points="190,66 220,26 220,66" fill="#EDF2F8" fillOpacity="0.82" />
        {/* Perfectly round manga halftone dots fading gently away from bottom-right */}
        <rect x="20" y="0" width="200" height="66" fill={`url(#${idleDotsId})`} mask={`url(#${idleMaskId})`} />
      </svg>

      {/* Crisp 1:1 neon-lime 4-point sparkle nestled cleanly left of action buttons */}
      <svg
        viewBox="0 0 20 20"
        className="absolute right-[110px] top-1/2 -translate-y-1/2 w-[14px] h-[14px]"
      >
        <path
          d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
          fill="#9BF72C"
          fillOpacity="0.88"
        />
      </svg>

      {/* Ultra-soft bottom hairline cool sheen */}
      <div className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#E6ECF5]/85" />
    </div>
  );
};

/** Decorative emerald diamond-checker halftone + neon-violet slant accent for the active tab thumb. */
export const PopTabActivePattern: React.FC<{ isFirst?: boolean; isLast?: boolean }> = ({
  isFirst = false,
  isLast = false,
}) => {
  const rawId = useId().replace(/:/g, '');
  const chkId = `pop-tab-chk-${rawId}`;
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
          <rect x="0" y="0" width="4.5" height="4.5" fill="#236426" fillOpacity="0.62" />
          <rect x="4.5" y="4.5" width="4.5" height="4.5" fill="#17441A" fillOpacity="0.45" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="120" height="40" fill="#101C12" />
      <rect x="0" y="0" width="120" height="40" fill={`url(#${chkId})`} />
      {/* Crisp neon lime diagonal sheen edge accent */}
      {!isLast && <polygon points="102,0 120,0 106,40 92,40" fill="#82F524" fillOpacity="0.22" />}
      {!isLast && <polygon points="108,22 120,10 113,40 103,40" fill="#A172F8" fillOpacity="0.78" />}
      {!isFirst && <polygon points="0,0 18,0 10,40 0,40" fill="#82F524" fillOpacity="0.18" />}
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
      viewBox="0 0 40 30"
      className="pointer-events-none absolute top-0 left-0 w-9 h-7"
    >
      <polygon points="0,12 12,0 20,0 0,22" fill={color} fillOpacity="0.85" />
      <polygon points="4,24 24,0 29,0 7,28" fill={soft} fillOpacity="0.7" />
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
      className={`pop-sheet-close-sticker group relative w-[42px] h-[42px] flex items-center justify-center cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8D61F5] focus-visible:ring-offset-2 rounded-[14px] ${className}`}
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
          strokeWidth="2.75"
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

/** Die-cut neon-lime 4-point sparkle sticker perched upright along the upturned right comic wing. */
export const PopShelfSparkle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const rawId = useId().replace(/:/g, '');
  const sparkGradId = `pop-shelf-spark-${rawId}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className={`pointer-events-none select-none w-[24px] h-[24px] overflow-visible drop-shadow-[0_1.5px_0_rgba(17,22,34,0.18)] ${className}`}
    >
      <defs>
        <linearGradient id={sparkGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DCFF40" />
          <stop offset="100%" stopColor="#8BF01A" />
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
      {/* Vibrant neon-lime sparkle with fresh dark-green comic outline */}
      <path
        d="M14 1.6 Q16 11.1 26.4 14 Q16 16.9 14 26.4 Q12 16.9 1.6 14 Q12 11.1 14 1.6 Z"
        fill={`url(#${sparkGradId})`}
        stroke="#1C5912"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Ensures React hook stays usable without circular imports if someone needs ResizeObserver ref. */
export function usePopDialogWidthRef(): React.RefObject<HTMLElement | null> {
  return useRef<HTMLElement | null>(null);
}
