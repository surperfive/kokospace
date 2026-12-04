import React, { useEffect, useRef, useState } from 'react';
import {
  JOYSTICK_HOLD_THRESHOLD_MS,
  resolveJoystickRelease,
  shouldEngageJoystickDrag,
} from '../lib/movementControl';

interface MobileJoystickProps {
  onVectorChange: (vec: { dx: number; dy: number }) => void;
  /** True when the player is currently walking to a click-to-move destination. */
  isAutoWalking?: boolean;
  /** Called when the user quickly taps the pad while idle (prioritizes click-to-move). */
  onTapToMove?: (clientX: number, clientY: number) => void;
  /** Called when the user taps or starts dragging the pad to interrupt active click-to-move. */
  onInterruptWalk?: () => void;
}

export const MobileJoystick: React.FC<MobileJoystickProps> = ({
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
      className={`relative w-[88px] h-[88px] rounded-full select-none touch-none flex items-center justify-center cursor-pointer active:cursor-grabbing transition-all duration-150 ${
        active ? 'opacity-100' : isAutoWalking ? 'opacity-95' : 'opacity-82 hover:opacity-95'
      }`}
      style={{
        background: active
          ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.40) 0%, rgba(214,228,255,0.26) 100%)'
          : isAutoWalking
            ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.36) 0%, rgba(196,210,255,0.22) 100%)'
            : 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.28) 0%, rgba(210,224,255,0.16) 100%)',
        border: active
          ? '1.5px solid rgba(255,255,255,0.78)'
          : isAutoWalking
            ? '1.5px solid rgba(132,148,255,0.78)'
            : '1.5px solid rgba(255,255,255,0.48)',
        boxShadow: active
          ? 'inset 0 1px 10px rgba(255,255,255,0.42), 0 0 18px rgba(96,138,255,0.28), 0 8px 20px rgba(18,32,74,0.18)'
          : isAutoWalking
            ? 'inset 0 1px 10px rgba(255,255,255,0.38), 0 0 16px rgba(114,126,255,0.34), 0 6px 18px rgba(18,32,74,0.16)'
            : 'inset 0 1px 8px rgba(255,255,255,0.30), 0 6px 18px rgba(18,32,74,0.16)',
      }}
    >
      {/* Ultra-minimal cardinal indicator dots */}
      <span className="pointer-events-none absolute top-2 w-1 h-1 rounded-full bg-white/65" />
      <span className="pointer-events-none absolute bottom-2 w-1 h-1 rounded-full bg-white/65" />
      <span className="pointer-events-none absolute left-2 w-1 h-1 rounded-full bg-white/65" />
      <span className="pointer-events-none absolute right-2 w-1 h-1 rounded-full bg-white/65" />

      {/* Inner tactile frosted pearl thumb nub */}
      <div
        className="w-9 h-9 rounded-full pointer-events-none flex items-center justify-center"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          transition: active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          background: active
            ? 'linear-gradient(135deg, #4B7BFF 0%, #7C5CFF 100%)'
            : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(235,243,255,0.86) 100%)',
          border: '1.5px solid rgba(255,255,255,0.92)',
          boxShadow: active
            ? 'inset 0 1px 1px rgba(255,255,255,0.45), 0 0 14px rgba(106,102,255,0.52), 0 4px 10px rgba(26,48,118,0.26)'
            : 'inset 0 1px 1px rgba(255,255,255,0.95), 0 4px 12px rgba(24,46,110,0.22)',
        }}
      >
        {isAutoWalking && !active ? (
          <div className="w-2.5 h-2.5 rounded-[3px] bg-[#5B6CF6]" />
        ) : (
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              active ? 'bg-white/75' : 'bg-[#6A8CE8]/45'
            }`}
          />
        )}
      </div>
    </div>
  );
};
