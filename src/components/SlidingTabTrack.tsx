import React from 'react';
import { computeSlidingIndicatorGeometry } from '../lib/slidingTabs';
import { getPopTabSkewPolygon, useActiveUiTheme } from '../lib/popTheme';
import { PopTabActivePattern } from './PopSheetChrome';
import { playTapSfx } from '../lib/mobileGameSfx';

export interface SlidingTabItem<T extends string> {
  id: T;
  content: React.ReactNode;
  /** Optional per-tab indicator style (e.g., purple AI pill or channel-colored chat pill) */
  activeIndicatorClass?: string;
  /** Optional inactive text color class */
  inactiveTextClass?: string;
  /** Extra classes applied to this specific tab button */
  buttonClassName?: string;
  ariaLabel?: string;
}

interface SlidingTabTrackProps<T extends string> {
  items: readonly SlidingTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  /** Outer track classes (e.g., candy-tab-track rounded-full) */
  trackClassName?: string;
  /** Default active sliding pill classes */
  indicatorClassName?: string;
  /** Pill radius class matching track (default: rounded-full) */
  indicatorRadiusClass?: string;
  /** Padding inside track in px (default: 4 for p-1, 2 for p-0.5) */
  padPx?: number;
  /** Base classes shared by every tab button */
  buttonBaseClassName?: string;
  /** Whether clicking plays the standard tap sound (default: true) */
  playSound?: boolean;
  /** In pop mode, 'sheet' renders the full slanted emerald/lime comic tab bar; 'compact' keeps slim pill tabs. */
  popStyle?: 'sheet' | 'compact';
}

export function SlidingTabTrack<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  trackClassName = 'candy-tab-track rounded-full',
  indicatorClassName = 'candy-tab-active',
  indicatorRadiusClass = 'rounded-full',
  padPx = 4,
  buttonBaseClassName = 'py-2 text-[11px] font-bold',
  playSound = true,
  popStyle = 'sheet',
}: SlidingTabTrackProps<T>) {
  const uiTheme = useActiveUiTheme();
  const isPop = uiTheme === 'pop' && popStyle === 'sheet';

  const foundIndex = items.findIndex((item) => item.id === activeId);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const activeItem = items[activeIndex];
  const geom = computeSlidingIndicatorGeometry(activeIndex, items.length, padPx);
  const resolvedIndicatorClass = activeItem?.activeIndicatorClass ?? indicatorClassName;

  if (isPop) {
    const skew = getPopTabSkewPolygon(activeIndex, items.length);
    const popGeom = computeSlidingIndicatorGeometry(activeIndex, items.length, 3);
    const popRadius =
      skew.kind === 'first'
        ? 'rounded-l-[13px] rounded-r-[4px]'
        : skew.kind === 'last'
          ? 'rounded-r-[13px] rounded-l-[4px]'
          : skew.kind === 'single'
            ? 'rounded-[13px]'
            : 'rounded-[4px]';

    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="pop-tab-track relative grid isolate select-none rounded-[18px]"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))`,
          padding: `${popGeom.insetPx}px`,
        }}
      >
        {/* Recessed cool-gray inner capsule behind tabs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[13px] bg-[#EFF2F5] z-0"
        />

        {/* Crisp vertical hairline dividers separating inactive segments */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] grid z-[1]"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item, idx) => (
            <div
              key={item.id}
              className={
                idx > 0 && idx !== activeIndex && idx !== activeIndex + 1
                  ? 'border-l border-[#CED6E0]/90 my-2'
                  : ''
              }
            />
          ))}
        </div>

        {/* Slanted Themed-Bordered Dark Halftone Active Thumb */}
        <div
          aria-hidden="true"
          data-testid="sliding-tab-indicator"
          data-active-index={popGeom.clampedIndex}
          className={`sliding-tab-thumb pointer-events-none absolute z-[2] p-[2px] bg-[var(--pop-tab-rim,#78ED20)] shadow-[0_0_0_1.5px_#111622,inset_0_1px_0_var(--pop-tab-rim-glow,#C9FF6B)] ${popRadius}`}
          style={{
            top: `${popGeom.insetPx}px`,
            bottom: `${popGeom.insetPx}px`,
            left: `${popGeom.insetPx}px`,
            width: popGeom.widthCss,
            transform: popGeom.transformCss,
            clipPath: skew.clipPath,
            transition:
              'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), clip-path 220ms ease, border-radius 220ms ease',
          }}
        >
          <div
            className={`relative w-full h-full overflow-hidden ${popRadius}`}
            style={{ clipPath: skew.clipPath }}
          >
            <PopTabActivePattern
              isFirst={skew.kind === 'first' || skew.kind === 'single'}
              isLast={skew.kind === 'last' || skew.kind === 'single'}
            />
          </div>
        </div>

        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={item.ariaLabel}
              onClick={() => {
                if (playSound) playTapSfx();
                onChange(item.id);
              }}
              className={`relative z-10 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors duration-180 ${buttonBaseClassName} font-extrabold ${
                isActive
                  ? 'text-white [text-shadow:0_1px_0_rgba(0,0,0,0.5)]'
                  : 'text-[#111622] hover:text-[var(--pop-tab-hover-text,#1D351E)]'
              }`}
            >
              {item.content}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative grid isolate select-none ${trackClassName}`}
      style={{
        gridTemplateColumns: `repeat(${Math.max(1, items.length)}, minmax(0, 1fr))`,
        padding: `${geom.insetPx}px`,
      }}
    >
      {/* Smooth Spring-Sliding Pill Indicator */}
      <div
        aria-hidden="true"
        data-testid="sliding-tab-indicator"
        data-active-index={geom.clampedIndex}
        className={`sliding-tab-thumb pointer-events-none absolute z-0 ${indicatorRadiusClass} ${resolvedIndicatorClass}`}
        style={{
          top: `${geom.insetPx}px`,
          bottom: `${geom.insetPx}px`,
          left: `${geom.insetPx}px`,
          width: geom.widthCss,
          transform: geom.transformCss,
        }}
      />

      {items.map((item) => {
        const isActive = item.id === activeId;
        const inactiveCls = item.inactiveTextClass ?? 'text-[#3968C6] hover:text-[#1D48BA]';
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={item.ariaLabel}
            onClick={() => {
              if (playSound) playTapSfx();
              onChange(item.id);
            }}
            className={`relative z-10 ${indicatorRadiusClass} flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors duration-200 ${buttonBaseClassName} ${
              isActive
                ? 'text-white [text-shadow:0_1px_0_rgba(18,72,152,0.24)]'
                : inactiveCls
            } ${item.buttonClassName ?? ''}`}
          >
            {item.content}
          </button>
        );
      })}
    </div>
  );
}
