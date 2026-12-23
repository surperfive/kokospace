import React from 'react';
import { computeSlidingIndicatorGeometry } from '../lib/slidingTabs';
import { playTapSfx } from '../lib/mobileGameSfx';

export interface SlidingTabItem<T extends string> {
  id: T;
  content: React.ReactNode;
  /** Optional per-tab indicator style (e.g., purple AI pill or channel-colored chat pill) */
  activeIndicatorClass?: string;
  /** Optional active text color class */
  activeTextClass?: string;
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
  /** Default active tab text classes */
  activeTextClassName?: string;
  /** Pill radius class matching track (default: rounded-full) */
  indicatorRadiusClass?: string;
  /** Padding inside track in px (default: 4 for p-1, 2 for p-0.5) */
  padPx?: number;
  /** Base classes shared by every tab button */
  buttonBaseClassName?: string;
  /** Whether clicking plays the standard tap sound (default: true) */
  playSound?: boolean;
}

export function SlidingTabTrack<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  trackClassName = 'candy-tab-track rounded-full',
  indicatorClassName = 'candy-tab-active',
  activeTextClassName = 'text-white [text-shadow:0_1px_0_rgba(18,72,152,0.24)]',
  indicatorRadiusClass = 'rounded-full',
  padPx = 4,
  buttonBaseClassName = 'py-2 text-[11px] font-bold',
  playSound = true,
}: SlidingTabTrackProps<T>) {
  const foundIndex = items.findIndex((item) => item.id === activeId);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;
  const activeItem = items[activeIndex];
  const geom = computeSlidingIndicatorGeometry(activeIndex, items.length, padPx);
  const resolvedIndicatorClass = activeItem?.activeIndicatorClass ?? indicatorClassName;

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
        const activeCls = item.activeTextClass ?? activeTextClassName;
        const inactiveCls = item.inactiveTextClass ?? 'hud-inactive-tab';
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
              isActive ? activeCls : inactiveCls
            } ${item.buttonClassName ?? ''}`}
          >
            {item.content}
          </button>
        );
      })}
    </div>
  );
}
