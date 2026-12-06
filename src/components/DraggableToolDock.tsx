import React, { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Palette,
  PictureInPicture2,
} from 'lucide-react';
import {
  DOCK_DRAG_THRESHOLD_PX,
  clampDockPosition,
  finalizeDockPosition,
  getDefaultDockPosition,
  isDockOnLeftSide,
  loadSavedDockPosition,
  saveDockPosition,
  type DockBoundsInput,
  type DockPosition,
} from '../lib/floatingDock';

interface DraggableToolDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  isSitting: boolean;
  isPixelOpen: boolean;
  isMiniPlayer: boolean;
  isDocsOpen: boolean;
  onFindSeat: () => void;
  onTogglePixel: () => void;
  onToggleMini: () => void;
  onToggleDocs: () => void;
}

export const DraggableToolDock: React.FC<DraggableToolDockProps> = ({
  collapsed,
  onToggleCollapse,
  isSitting,
  isPixelOpen,
  isMiniPlayer,
  isDocsOpen,
  onFindSeat,
  onTogglePixel,
  onToggleMini,
  onToggleDocs,
}) => {
  const dockRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<DockPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [onLeftSide, setOnLeftSide] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const cleanupWindowListenersRef = useRef<(() => void) | null>(null);
  const snappedRightRef = useRef(true);

  const measureBounds = (): DockBoundsInput | null => {
    const el = dockRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return null;
    return {
      stageWidth: parent.clientWidth,
      stageHeight: parent.clientHeight,
      dockWidth: el.offsetWidth || 50,
      dockHeight: el.offsetHeight || (collapsed ? 42 : 212),
    };
  };

  // Initialize & re-clamp smoothly whenever stage or dock size changes (e.g. collapse/expand or wide-mode toggle)
  useEffect(() => {
    const syncPosition = () => {
      const bounds = measureBounds();
      if (!bounds) return;
      const rightEdgeX = Math.max(10, bounds.stageWidth - bounds.dockWidth - 10);
      setPos((prev) => {
        const base = prev ?? loadSavedDockPosition() ?? getDefaultDockPosition(bounds);
        const adjusted =
          prev && snappedRightRef.current ? { x: rightEdgeX, y: base.y } : base;
        const clamped = clampDockPosition(adjusted, bounds);
        snappedRightRef.current = Math.abs(clamped.x - rightEdgeX) <= 2;
        setOnLeftSide(isDockOnLeftSide(clamped, bounds.dockWidth, bounds.stageWidth));
        return clamped;
      });
    };

    syncPosition();
    const el = dockRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      if (!dragRef.current?.moved) syncPosition();
    });
    ro.observe(parent);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsed]);

  // Clean up any active window drag listeners if unmounted mid-drag
  useEffect(() => {
    return () => {
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const bounds = measureBounds();
    if (!bounds) return;
    const current = pos ?? getDefaultDockPosition(bounds);

    cleanupWindowListenersRef.current?.();

    const dragState = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: current.x,
      startY: current.y,
      moved: false,
    };
    dragRef.current = dragState;

    const onWindowMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== moveEvent.pointerId) return;

      const dx = moveEvent.clientX - drag.startClientX;
      const dy = moveEvent.clientY - drag.startClientY;

      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DOCK_DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        suppressNextClickRef.current = true;
        setIsDragging(true);
      }

      const liveBounds = measureBounds();
      if (!liveBounds) return;
      const clamped = clampDockPosition(
        { x: drag.startX + dx, y: drag.startY + dy },
        liveBounds
      );
      setPos(clamped);
      setOnLeftSide(isDockOnLeftSide(clamped, liveBounds.dockWidth, liveBounds.stageWidth));
    };

    const onWindowEnd = (endEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== endEvent.pointerId) return;
      const wasDragged = drag.moved;
      dragRef.current = null;
      cleanup();

      if (!wasDragged) return;

      const liveBounds = measureBounds();
      setIsDragging(false);
      if (liveBounds) {
        const dx = endEvent.clientX - drag.startClientX;
        const dy = endEvent.clientY - drag.startClientY;
        const finalized = finalizeDockPosition(
          { x: drag.startX + dx, y: drag.startY + dy },
          liveBounds
        );
        const rightEdgeX = Math.max(10, liveBounds.stageWidth - liveBounds.dockWidth - 10);
        snappedRightRef.current = Math.abs(finalized.x - rightEdgeX) <= 2;
        setPos(finalized);
        setOnLeftSide(isDockOnLeftSide(finalized, liveBounds.dockWidth, liveBounds.stageWidth));
        saveDockPosition(finalized);
      }

      // Clear click-suppress guard shortly after pointerup in case no click event fires
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      cleanupWindowListenersRef.current = null;
    };

    cleanupWindowListenersRef.current = cleanup;
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (suppressNextClickRef.current) {
      e.stopPropagation();
      e.preventDefault();
      suppressNextClickRef.current = false;
    }
  };

  const showRightChevron = onLeftSide ? collapsed : !collapsed;

  return (
    <aside
      ref={dockRef}
      aria-label="快捷工具面板"
      data-dragging={isDragging ? 'true' : 'false'}
      data-side={onLeftSide ? 'left' : 'right'}
      onPointerDown={handlePointerDown}
      onClickCapture={handleClickCapture}
      style={
        pos
          ? {
              left: `${pos.x}px`,
              top: `${pos.y}px`,
            }
          : {
              right: '10px',
              top: '44%',
            }
      }
      className={`absolute z-[28] hud-glass-dock rounded-[22px] p-1.5 flex flex-col items-center gap-1 select-none touch-none ${
        isDragging
          ? 'cursor-grabbing scale-[1.03] shadow-[0_14px_32px_rgba(32,56,134,0.28)]'
          : 'cursor-grab transition-[left,top,transform] duration-200 ease-out'
      }`}
    >
      {/* Subtle pill drag handle */}
      <span
        aria-hidden="true"
        className={`w-5 h-1 rounded-full transition-colors ${
          isDragging ? 'bg-[#5B6CF6]' : 'bg-[#7A96D2]/45'
        }`}
      />

      <button
        type="button"
        onClick={onToggleCollapse}
        className="w-[38px] h-6 rounded-[12px] hud-dock-item flex items-center justify-center cursor-pointer"
        title={collapsed ? '展开快捷工具栏（可拖动移动）' : '收起快捷工具栏（可拖动移动）'}
        aria-label={collapsed ? '展开快捷工具栏' : '收起快捷工具栏'}
      >
        {showRightChevron ? (
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
        ) : (
          <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
        )}
      </button>

      {!collapsed && (
        <>
          <span className="w-6 h-px bg-[#9AB4EC]/35" aria-hidden="true" />

          <button
            type="button"
            onClick={onFindSeat}
            aria-pressed={isSitting}
            className={`w-[38px] h-[38px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isSitting ? 'hud-dock-item-active' : 'hud-dock-item'
            }`}
            title="一键寻座入座"
          >
            <Armchair className="w-4 h-4 stroke-[2.2]" />
            <span className="text-[9px] font-bold leading-none">找座</span>
          </button>

          <button
            type="button"
            onClick={onTogglePixel}
            aria-pressed={isPixelOpen}
            className={`w-[38px] h-[38px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isPixelOpen ? 'hud-dock-item-active' : 'hud-dock-item'
            }`}
            title="像素画板"
          >
            <Palette className="w-4 h-4 stroke-[2.2]" />
            <span className="text-[9px] font-bold leading-none">画板</span>
          </button>

          <button
            type="button"
            onClick={onToggleMini}
            aria-pressed={isMiniPlayer}
            className={`w-[38px] h-[38px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isMiniPlayer ? 'hud-dock-item-active' : 'hud-dock-item'
            }`}
            title={isMiniPlayer ? '关闭小窗' : '悬浮小窗'}
          >
            <PictureInPicture2 className="w-4 h-4 stroke-[2.2]" />
            <span className="text-[9px] font-bold leading-none">小窗</span>
          </button>

          <button
            type="button"
            onClick={onToggleDocs}
            aria-pressed={isDocsOpen}
            className={`w-[38px] h-[38px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isDocsOpen ? 'hud-dock-item-active' : 'hud-dock-item'
            }`}
            title="社区插件与文档"
          >
            <BookOpen className="w-4 h-4 stroke-[2.2]" />
            <span className="text-[9px] font-bold leading-none">插件</span>
          </button>
        </>
      )}
    </aside>
  );
};
