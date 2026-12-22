import React, { useEffect, useRef, useState } from 'react';
import {
  JOYSTICK_HOLD_THRESHOLD_MS,
  resolveJoystickRelease,
  shouldEngageJoystickDrag,
} from '../lib/movementControl';

import type { UiTheme } from '../lib/uiTheme';
import { PopStickerIcon } from './PopStickerIcons';

interface MobileJoystickProps {
  uiTheme?: UiTheme;
  onVectorChange: (vec: { dx: number; dy: number }) => void;
  /** True when the player is currently walking to a click-to-move destination. */
  isAutoWalking?: boolean;
  /** Called when the user quickly taps the pad while idle (prioritizes click-to-move). */
  onTapToMove?: (clientX: number, clientY: number) => void;
  /** Called when the user taps or starts dragging the pad to interrupt active click-to-move. */
  onInterruptWalk?: () => void;
}

export const MobileJoystick: React.FC<MobileJoystickProps> = ({
  uiTheme = 'classic',
  onVectorChange,
  isAutoWalking = false,
  onTapToMove,
  onInterruptWalk,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const pressStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    offsetFromCenter: number;
  } | null>(null);
  const lastClientRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const engagedDragRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const MAX_RADIUS = 26;

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoldTimer();
  }, []);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    onVectorChange({ dx: dx / MAX_RADIUS, dy: dy / MAX_RADIUS });
  };

  const engageDragNow = (clientX: number, clientY: number) => {
    clearHoldTimer();
    if (!engagedDragRef.current) {
      engagedDragRef.current = true;
      setActive(true);
      onInterruptWalk?.();
    }
    updateFromPointer(clientX, clientY);
  };

  const resetPointerState = () => {
    clearHoldTimer();
    activePointerId.current = null;
    pressStartRef.current = null;
    engagedDragRef.current = false;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onVectorChange({ dx: 0, dy: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={isAutoWalking ? '虚拟方向摇杆（轻点或拖动可打断移动）' : '虚拟方向摇杆（轻点优先点击移动，拖动自由行走）'}
      data-autowalking={isAutoWalking ? 'true' : 'false'}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!baseRef.current) return;
        const rect = baseRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const offsetFromCenter = Math.hypot(e.clientX - cx, e.clientY - cy);

        activePointerId.current = e.pointerId;
        engagedDragRef.current = false;
        lastClientRef.current = { x: e.clientX, y: e.clientY };
        pressStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
          offsetFromCenter,
        };
        e.currentTarget.setPointerCapture(e.pointerId);

        clearHoldTimer();
        holdTimerRef.current = window.setTimeout(() => {
          if (activePointerId.current === null || engagedDragRef.current) return;
          const start = pressStartRef.current;
          if (!start) return;
          if (
            shouldEngageJoystickDrag({
              movedPx: 0,
              heldMs: JOYSTICK_HOLD_THRESHOLD_MS,
              offsetFromCenterPx: start.offsetFromCenter,
            })
          ) {
            engageDragNow(lastClientRef.current.x, lastClientRef.current.y);
          }
        }, JOYSTICK_HOLD_THRESHOLD_MS);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        lastClientRef.current = { x: e.clientX, y: e.clientY };

        if (engagedDragRef.current) {
          updateFromPointer(e.clientX, e.clientY);
          return;
        }

        const start = pressStartRef.current;
        if (!start) return;
        const movedPx = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        const heldMs = performance.now() - start.time;
        if (
          shouldEngageJoystickDrag({
            movedPx,
            heldMs,
            offsetFromCenterPx: start.offsetFromCenter,
          })
        ) {
          engageDragNow(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        const outcome = resolveJoystickRelease({
          engagedDrag: engagedDragRef.current,
          isAutoWalking,
        });
        const releaseX = e.clientX;
        const releaseY = e.clientY;
        resetPointerState();

        if (outcome === 'interrupt_walk') {
          onInterruptWalk?.();
        } else if (outcome === 'tap_to_move') {
          onTapToMove?.(releaseX, releaseY);
        }
      }}
      onPointerCancel={() => {
        resetPointerState();
      }}
      className={`relative select-none touch-none flex items-center justify-center cursor-pointer active:cursor-grabbing transition-all duration-150 ${
        uiTheme === 'pop' ? 'w-[92px] h-[92px] rounded-full' : 'w-[84px] h-[84px] rounded-full'
      } ${
        active ? 'opacity-100' : isAutoWalking ? 'opacity-95' : uiTheme === 'pop' ? 'opacity-95 hover:opacity-100' : 'opacity-88 hover:opacity-100'
      }`}
      style={
        uiTheme === 'pop'
          ? {
              background: 'transparent',
              filter: active
                ? 'drop-shadow(0 0 10px rgba(76, 224, 244, 0.55))'
                : isAutoWalking
                  ? 'drop-shadow(0 0 8px rgba(43, 203, 164, 0.6))'
                  : 'drop-shadow(0 4px 10px rgba(20, 25, 40, 0.32))',
            }
          : {
              background:
                uiTheme === 'classic'
                  ? active
                    ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.68) 0%, rgba(186,214,255,0.44) 100%)'
                    : isAutoWalking
                      ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.58) 0%, rgba(164,238,224,0.34) 100%)'
                      : 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.50) 0%, rgba(212,228,255,0.28) 100%)'
                  : active
                    ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.62) 0%, rgba(186,222,255,0.42) 100%)'
                    : isAutoWalking
                      ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.52) 0%, rgba(178,242,226,0.34) 100%)'
                      : 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.48) 0%, rgba(208,230,255,0.30) 100%)',
              border:
                uiTheme === 'classic'
                  ? active
                    ? '2px solid rgba(255, 255, 255, 0.96)'
                    : isAutoWalking
                      ? '2px solid rgba(43, 203, 164, 0.85)'
                      : '1.5px solid rgba(255, 255, 255, 0.86)'
                  : active
                    ? '2px solid #232B42'
                    : isAutoWalking
                      ? '2px solid rgba(29, 181, 136, 0.92)'
                      : '2px solid rgba(35, 43, 66, 0.58)',
              boxShadow:
                uiTheme === 'classic'
                  ? 'inset 0 2px 0 rgba(255,255,255,0.75), 0 8px 20px rgba(34,62,140,0.16)'
                  : active
                    ? 'inset 0 2px 0 rgba(255,255,255,0.7), 0 4px 0 rgba(35,43,66,0.28)'
                    : 'inset 0 2px 0 rgba(255,255,255,0.65), 0 4px 12px rgba(24,38,76,0.16)',
            }
      }
    >
      {uiTheme === 'pop' ? (
        <>
          <PopStickerIcon name="dpadWheel" className="w-[92px] h-[92px] pointer-events-none" />
          <div
            className="absolute w-[38px] h-[38px] rounded-full pointer-events-none flex items-center justify-center"
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
              transition: active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
              background: active
                ? 'radial-gradient(circle at 38% 35%, #FFFFFF 0%, #D9F5FF 68%, #9DE7FF 100%)'
                : 'radial-gradient(circle at 38% 35%, #FFFFFF 0%, #F0F1F4 70%, #DADCE2 100%)',
              border: '2px solid #141928',
              boxShadow: active
                ? 'inset 0 2px 2px rgba(255,255,255,0.9), 0 3px 8px rgba(0,0,0,0.35)'
                : 'inset 0 2px 2px rgba(255,255,255,0.9), 0 2px 4px rgba(0,0,0,0.28)',
            }}
          >
            {isAutoWalking && !active ? (
              <div className="w-2.5 h-2.5 rounded-[3px] bg-[#18B488]" />
            ) : active ? (
              <div className="w-2.5 h-2.5 rounded-full bg-[#2C78F6]" />
            ) : null}
          </div>
        </>
      ) : (
        <>
          {/* Cardinal indicator dots */}
          <span
            className={`pointer-events-none absolute top-2 w-1.5 h-1.5 rounded-full ${
              uiTheme === 'classic' ? 'bg-white/80' : 'bg-[#232B42]/45'
            }`}
          />
          <span
            className={`pointer-events-none absolute bottom-2 w-1.5 h-1.5 rounded-full ${
              uiTheme === 'classic' ? 'bg-white/80' : 'bg-[#232B42]/45'
            }`}
          />
          <span
            className={`pointer-events-none absolute left-2 w-1.5 h-1.5 rounded-full ${
              uiTheme === 'classic' ? 'bg-white/80' : 'bg-[#232B42]/45'
            }`}
          />
          <span
            className={`pointer-events-none absolute right-2 w-1.5 h-1.5 rounded-full ${
              uiTheme === 'classic' ? 'bg-white/80' : 'bg-[#232B42]/45'
            }`}
          />

          {/* Inner thumb nub */}
          <div
            className="w-9 h-9 rounded-full pointer-events-none flex items-center justify-center"
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
              transition: active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
              background:
                uiTheme === 'classic'
                  ? active
                    ? 'linear-gradient(135deg, #4B7BFF 0%, #7C5CFF 100%)'
                    : 'linear-gradient(180deg, #FFFFFF 0%, #EDF4FF 100%)'
                  : active
                    ? 'linear-gradient(180deg, #54AEFF 0%, #2C78F6 100%)'
                    : 'linear-gradient(180deg, #FFFFFF 0%, #E8F3FF 100%)',
              border: uiTheme === 'classic' ? '2px solid #FFFFFF' : '2px solid #232B42',
              boxShadow:
                uiTheme === 'classic'
                  ? active
                    ? '0 4px 12px rgba(79, 108, 252, 0.42)'
                    : 'inset 0 1px 0 #FFFFFF, 0 4px 10px rgba(36, 66, 146, 0.18)'
                  : active
                    ? 'inset 0 1.5px 0 rgba(255,255,255,0.5), 0 3px 0 #232B42'
                    : 'inset 0 1.5px 0 #FFFFFF, 0 3px 0 rgba(35,43,66,0.28)',
            }}
          >
            {isAutoWalking && !active ? (
              <div className="w-2.5 h-2.5 rounded-[3px] bg-[#18B488]" />
            ) : (
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  active
                    ? uiTheme === 'classic'
                      ? 'bg-white'
                      : 'bg-[#FFD426]'
                    : uiTheme === 'classic'
                      ? 'bg-[#4B7BFF]'
                      : 'bg-[#3B82F6]'
                }`}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
};
