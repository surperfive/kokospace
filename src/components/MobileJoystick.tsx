import React, { useRef, useState } from 'react';

interface MobileJoystickProps {
  onVectorChange: (vec: { dx: number; dy: number }) => void;
}

export const MobileJoystick: React.FC<MobileJoystickProps> = ({ onVectorChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const MAX_RADIUS = 26;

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

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="虚拟方向摇杆"
      onPointerDown={(e) => {
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        activePointerId.current = null;
        setActive(false);
        setKnob({ x: 0, y: 0 });
        onVectorChange({ dx: 0, dy: 0 });
      }}
      onPointerCancel={() => {
        activePointerId.current = null;
        setActive(false);
        setKnob({ x: 0, y: 0 });
        onVectorChange({ dx: 0, dy: 0 });
      }}
      className={`relative w-[86px] h-[86px] rounded-full select-none touch-none flex items-center justify-center cursor-grab active:cursor-grabbing transition-opacity duration-150 ${
        active ? 'opacity-100' : 'opacity-82 hover:opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.88) 0%, rgba(214,230,255,0.72) 100%)',
        border: '3px solid rgba(255,255,255,0.95)',
        boxShadow: active
          ? '0 0 0 2px rgba(45,134,255,0.55), 0 4px 0 #B2C5F0, 0 10px 22px rgba(44,78,166,0.28)'
          : '0 0 0 1px rgba(169,191,245,0.78), 0 4px 0 #B6C7F2, 0 8px 18px rgba(44,78,166,0.22)',
      }}
    >
      {/* Subtle 4-way directional chevrons */}
      <span className="pointer-events-none absolute top-1.5 text-[8px] font-black text-[#698BD4]/80">▲</span>
      <span className="pointer-events-none absolute bottom-1.5 text-[8px] font-black text-[#698BD4]/80">▼</span>
      <span className="pointer-events-none absolute left-2 text-[8px] font-black text-[#698BD4]/80">◀</span>
      <span className="pointer-events-none absolute right-2 text-[8px] font-black text-[#698BD4]/80">▶</span>

      {/* Inner tactile thumb nub */}
      <div
        className="w-10 h-10 rounded-full candy-btn-start pointer-events-none flex items-center justify-center"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          transition: active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="w-3.5 h-3.5 rounded-full bg-white/50" />
      </div>
    </div>
  );
};
