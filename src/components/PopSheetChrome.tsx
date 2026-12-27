import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buildPopHeaderCrestGeometry } from '../lib/popTheme';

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
        shelfY: 55,
        strokeWidth: 2.6,
        rightRadius: 22,
        crestEndRatio,
      }),
    [width, crestEndRatio]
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
        <pattern
          id={halftoneId}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-12)"
        >
          <circle cx="4.5" cy="4.5" r="2.7" fill="#A9EA6D" fillOpacity="0.28" />
        </pattern>
        <linearGradient id={fadeGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
        </linearGradient>
        <mask id={`${clipId}-mask`}>
          <rect x="0" y="0" width={geom.width} height={geom.height} fill={`url(#${fadeGradId})`} />
        </mask>
        <clipPath id={clipId}>
          <path d={geom.crestClipPath} />
        </clipPath>
      </defs>

      {/* Pure crisp white stepped comic shell */}
      <path d={geom.fillPath} fill="#FFFFFF" />

      {/* Subtle mint-lime halftone dot wash tucked behind the header title */}
      <g clipPath={`url(#${clipId})`} mask={`url(#${clipId}-mask)`}>
        <rect x="64" y="6" width={geom.width * 0.5} height={60} fill={`url(#${halftoneId})`} />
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
  children: React.ReactNode;
  className?: string;
}

/**
 * Tilted neo-pop sticker badge sitting on the top-left raised shoulder of the sheet.
 * Matches the reference: pastel lime/mint/cyan offset backplate + thick ink outline + glossy dark squircle.
 */
export const PopSheetBadge: React.FC<PopSheetBadgeProps> = ({ children, className = '' }) => {
  const rawId = useId().replace(/:/g, '');
  const rimGradId = `pop-badge-rim-${rawId}`;
  const innerGradId = `pop-badge-inner-${rawId}`;

  return (
    <div
      data-testid="sheet-header-icon"
      className={`relative w-[54px] h-[54px] shrink-0 select-none ${className}`}
      style={{ transform: 'rotate(-9deg)' }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 64 64"
        className="w-full h-full drop-shadow-[0_2px_0_rgba(17,22,34,0.18)]"
      >
        <defs>
          <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#90F7EC" />
            <stop offset="52%" stopColor="#86F2A3" />
            <stop offset="100%" stopColor="#C9FF5C" />
          </linearGradient>
          <linearGradient id={innerGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1D2638" />
            <stop offset="100%" stopColor="#0D121D" />
          </linearGradient>
        </defs>
        {/* Outer comic ink casing slightly offset for sticker silhouette */}
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="18"
          fill="#FFFFFF"
          stroke="#111622"
          strokeWidth="2.8"
        />
        {/* Offset pastel cyan/mint/lime backing ribbon peeking around bottom-right */}
        <rect
          x="6.5"
          y="7"
          width="51.5"
          height="50.5"
          rx="15.5"
          fill={`url(#${rimGradId})`}
          stroke="#111622"
          strokeWidth="2"
        />
        {/* Inner glossy dark navy squircle */}
        <rect
          x="7"
          y="6"
          width="48"
          height="48"
          rx="14.5"
          fill={`url(#${innerGradId})`}
          stroke="#111622"
          strokeWidth="2.2"
        />
        {/* Crisp top-left inner sheen arc */}
        <path
          d="M16 14.5 Q22 10.5 34 10.5"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pb-0.5 pr-0.5 text-white [&>svg]:w-[25px] [&>svg]:h-[25px] [&>svg]:stroke-[2.3]">
        {children}
      </div>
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
 * Decorative comic SVG backdrop layered behind each queue/list card:
 * - `idle`: white card with twin lavender speed slashes at top-left + subtle cool-gray halftone & chevrons at bottom-right.
 * - `active`: dark obsidian card with vivid emerald halftone dots + diagonal cyber ribbons.
 */
export const PopQueueCardBackdrop: React.FC<{ variant: 'idle' | 'active' }> = ({ variant }) => {
  const rawId = useId().replace(/:/g, '');

  if (variant === 'active') {
    const dotsId = `pop-act-dots-${rawId}`;
    const maskId = `pop-act-mask-${rawId}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 380 68"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <pattern id={dotsId} width="8.5" height="8.5" patternUnits="userSpaceOnUse">
            <circle cx="4.2" cy="4.2" r="2.6" fill="#2DB82B" fillOpacity="0.45" />
          </pattern>
          <linearGradient id={`${maskId}-grad`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="78%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.55" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="0" y="0" width="380" height="68" fill={`url(#${maskId}-grad)`} />
          </mask>
        </defs>
        {/* Right-side diagonal cyber dark-emerald slash bands */}
        <polygon points="222,0 264,0 232,68 190,68" fill="#18381A" fillOpacity="0.72" />
        <polygon points="282,0 326,0 294,68 250,68" fill="#1F4A1E" fillOpacity="0.55" />
        <polygon points="198,0 206,0 174,68 166,68" fill="#8BF526" fillOpacity="0.18" />
        {/* Vivid emerald halftone cluster */}
        <rect x="0" y="0" width="380" height="68" fill={`url(#${dotsId})`} mask={`url(#${maskId})`} />
        {/* Subtle bottom neon lime inner hairline sheen */}
        <rect x="0" y="64.5" width="380" height="3.5" fill="#7CEB1D" fillOpacity="0.18" />
      </svg>
    );
  }

  const idleDotsId = `pop-idle-dots-${rawId}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 380 66"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
    >
      <defs>
        <pattern
          id={idleDotsId}
          width="7.5"
          height="7.5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-14)"
        >
          <circle cx="3.7" cy="3.7" r="2.2" fill="#DCE2EC" fillOpacity="0.75" />
        </pattern>
      </defs>
      {/* Top-left twin angled lavender speed slashes */}
      <polygon points="0,12 10,0 18,0 0,22" fill="#A77EF5" fillOpacity="0.88" />
      <polygon points="4,25 22,0 27,0 7,28" fill="#C7AEFC" fillOpacity="0.65" />
      {/* Subtle bottom-right halftone & angled geometric chevrons */}
      <polygon points="236,66 286,10 342,10 296,66" fill="#EFF2F7" fillOpacity="0.82" />
      <polygon points="222,66 276,20 318,20 270,66" fill={`url(#${idleDotsId})`} />
      <polygon points="312,0 326,0 278,66 266,66" fill="#F2F4F9" fillOpacity="0.7" />
    </svg>
  );
};

/** Decorative halftone + diagonal slash overlay for the active dark-emerald tab thumb. */
export const PopTabActivePattern: React.FC<{ isFirst?: boolean; isLast?: boolean }> = ({
  isFirst = false,
  isLast = false,
}) => {
  const rawId = useId().replace(/:/g, '');
  const dotsId = `pop-tab-dots-${rawId}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
    >
      <defs>
        <pattern id={dotsId} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.3" fill="#2DC828" fillOpacity="0.34" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="120" height="40" fill="#141C16" />
      <rect x="0" y="0" width="120" height="40" fill={`url(#${dotsId})`} />
      {/* Crisp neon lime diagonal sheen edge accent */}
      {!isLast && <polygon points="103,0 120,0 107,40 94,40" fill="#82F524" fillOpacity="0.22" />}
      {!isFirst && <polygon points="0,0 18,0 10,40 0,40" fill="#82F524" fillOpacity="0.16" />}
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

/** Ensures React hook stays usable without circular imports if someone needs ResizeObserver ref. */
export function usePopDialogWidthRef(): React.RefObject<HTMLElement | null> {
  return useRef<HTMLElement | null>(null);
}
