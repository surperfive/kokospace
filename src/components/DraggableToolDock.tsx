import React, { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Palette,
  PictureInPicture2,
} from 'lucide-react';
import {
  ComicMiniWindowIcon,
  ComicPaletteIcon,
  ComicPluginIcon,
  ComicSeatIcon,
  ComicSideTicks,
} from './AnimeHudIcons';
import { PopStickerIcon } from './PopStickerIcons';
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
import type { UiTheme } from '../lib/uiTheme';

interface DraggableToolDockProps {
  uiTheme?: UiTheme;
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
  uiTheme = 'classic',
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
  const hasCustomPosRef = useRef(Boolean(loadSavedDockPosition()));

  const measureBounds = (): DockBoundsInput | null => {
    const el = dockRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return null;
    return {
      stageWidth: parent.clientWidth,
      stageHeight: parent.clientHeight,
      dockWidth: el.offsetWidth || 54,
      dockHeight: el.offsetHeight || (collapsed ? 24 : 262),
    };
  };

  useEffect(() => {
    const syncPosition = () => {
      const bounds = measureBounds();
      if (!bounds) return;
      const rightEdgeX = Math.max(10, bounds.stageWidth - bounds.dockWidth - 10);
      setPos((prev) => {
        const base = hasCustomPosRef.current
          ? (prev ?? loadSavedDockPosition() ?? getDefaultDockPosition(bounds))
          : getDefaultDockPosition(bounds);
        const adjusted =
          hasCustomPosRef.current && prev && snappedRightRef.current
            ? { x: rightEdgeX, y: base.y }
            : base;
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
        hasCustomPosRef.current = true;
        setPos(finalized);
        setOnLeftSide(isDockOnLeftSide(finalized, liveBounds.dockWidth, liveBounds.stageWidth));
        saveDockPosition(finalized);
      }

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
  const isClassic = uiTheme === 'classic';

  if (isClassic) {
    const classicItems = [
      {
        id: 'seat',
        label: '找座',
        title: '一键寻座入座',
        active: isSitting,
        onClick: onFindSeat,
        icon: <Armchair className="w-[18px] h-[18px] stroke-[2.2]" />,
      },
      {
        id: 'pixel',
        label: '画板',
        title: '像素画板',
        active: isPixelOpen,
        onClick: onTogglePixel,
        icon: <Palette className="w-[18px] h-[18px] stroke-[2.2]" />,
      },
      {
        id: 'mini',
        label: '小窗',
        title: isMiniPlayer ? '关闭跨应用小窗' : '跨应用悬浮小窗',
        active: isMiniPlayer,
        onClick: onToggleMini,
        icon: <PictureInPicture2 className="w-[18px] h-[18px] stroke-[2.2]" />,
      },
      {
        id: 'docs',
        label: '插件',
        title: '社区插件与文档',
        active: isDocsOpen,
        onClick: onToggleDocs,
        icon: <Blocks className="w-[18px] h-[18px] stroke-[2.2]" />,
      },
    ] as const;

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
                top: '48%',
              }
        }
        className={`absolute z-[28] classic-tool-rail rounded-[22px] p-1.5 flex flex-col items-center gap-1 select-none touch-none ${
          isDragging
            ? 'cursor-grabbing scale-[1.03]'
            : 'cursor-grab transition-[left,top,transform] duration-200 ease-out'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-9 h-6 rounded-full text-[#5378C8] hover:bg-[#EFF5FF] flex items-center justify-center cursor-pointer transition-colors"
          title={collapsed ? '展开快捷工具栏（可拖动移动）' : '收起快捷工具栏（可拖动移动）'}
          aria-label={collapsed ? '展开快捷工具栏' : '收起快捷工具栏'}
        >
          {showRightChevron ? (
            <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
          )}
        </button>

        {!collapsed &&
          classicItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-pressed={item.active}
              title={item.title}
              className={`w-[44px] h-[44px] rounded-[15px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                item.active ? 'hud-dock-item-active' : 'hud-dock-item text-[#355BB0]'
              }`}
            >
              {item.icon}
              <span className="text-[9.5px] font-bold leading-none">{item.label}</span>
            </button>
          ))}
      </aside>
    );
  }

  if (uiTheme === 'pop') {
    const popTiles = [
      {
        id: 'mini',
        label: '小窗',
        title: isMiniPlayer ? '关闭跨应用小窗' : '跨应用悬浮小窗',
        active: isMiniPlayer,
        onClick: onToggleMini,
        icon: 'miniWindow' as const,
      },
      {
        id: 'pixel',
        label: '画板',
        title: '像素画板',
        active: isPixelOpen,
        onClick: onTogglePixel,
        icon: 'palette' as const,
      },
      {
        id: 'seat',
        label: '找座',
        title: '一键寻座入座',
        active: isSitting,
        onClick: onFindSeat,
        icon: 'sofa' as const,
      },
      {
        id: 'docs',
        label: '插件',
        title: '社区插件与文档',
        active: isDocsOpen,
        onClick: onToggleDocs,
        icon: 'puzzle' as const,
      },
    ];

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
                top: '48%',
              }
        }
        className={`absolute z-[28] flex flex-col items-center gap-1.5 select-none touch-none ${
          isDragging
            ? 'cursor-grabbing scale-[1.03]'
            : 'cursor-grab transition-[left,top,transform] duration-200 ease-out'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-[34px] h-[34px] bg-transparent flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
          title={collapsed ? '展开快捷工具栏（可拖动移动）' : '收起快捷工具栏（可拖动移动）'}
          aria-label={collapsed ? '展开快捷工具栏' : '收起快捷工具栏'}
        >
          <PopStickerIcon
            name="collapse"
            className={`w-[32px] h-[32px] ${showRightChevron ? 'scale-x-[-1]' : ''}`}
          />
        </button>

        {!collapsed &&
          popTiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              aria-pressed={tile.active}
              title={tile.title}
              className={`group relative w-[56px] flex flex-col items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
                tile.active ? 'scale-105 drop-shadow-[0_0_8px_rgba(255,212,38,0.85)]' : ''
              }`}
            >
              <PopStickerIcon name={tile.icon} className="w-[50px] h-[44px]" />
              <span
                className={`-mt-1 px-1.5 py-[1px] rounded-md text-[9.5px] font-black leading-tight border-[1.5px] border-[#141928] ${
                  tile.active
                    ? 'bg-[#FFD426] text-[#141928]'
                    : 'bg-[#141928]/90 text-white'
                }`}
              >
                {tile.label}
              </span>
            </button>
          ))}
      </aside>
    );
  }

  const tiles = [
    {
      id: 'mini',
      label: '小窗',
      title: isMiniPlayer ? '关闭跨应用小窗' : '跨应用悬浮小窗',
      active: isMiniPlayer,
      onClick: onToggleMini,
      icon: <ComicMiniWindowIcon className="w-[38px] h-[32px]" />,
      hasDot: false,
      showSideTicks: false,
    },
    {
      id: 'pixel',
      label: '画板',
      title: '像素画板',
      active: isPixelOpen,
      onClick: onTogglePixel,
      icon: <ComicPaletteIcon className="w-[38px] h-[32px]" />,
      hasDot: false,
      showSideTicks: true,
    },
    {
      id: 'seat',
      label: '找座',
      title: '一键寻座入座',
      active: isSitting,
      onClick: onFindSeat,
      icon: <ComicSeatIcon className="w-[36px] h-[31px]" />,
      hasDot: false,
      showSideTicks: false,
    },
    {
      id: 'docs',
      label: '插件',
      title: '社区插件与文档',
      active: isDocsOpen,
      onClick: onToggleDocs,
      icon: <ComicPluginIcon className="w-[36px] h-[31px]" />,
      hasDot: !isDocsOpen,
      showSideTicks: false,
    },
  ] as const;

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
              top: '48%',
            }
      }
      className={`absolute z-[28] flex flex-col items-center gap-1.5 select-none touch-none ${
        isDragging
          ? 'cursor-grabbing scale-[1.03]'
          : 'cursor-grab transition-[left,top,transform] duration-200 ease-out'
      }`}
    >
      {/* Compact Comic Collapse / Drag Pill */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="h-[20px] px-2.5 rounded-full bg-white border-[2px] border-[#232B42] text-[#232B42] shadow-[0_2px_0_rgba(35,43,66,0.22)] hover:bg-[#F2F8FF] flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        title={collapsed ? '展开快捷工具栏（可拖动移动）' : '收起快捷工具栏（可拖动移动）'}
        aria-label={collapsed ? '展开快捷工具栏' : '收起快捷工具栏'}
      >
        {showRightChevron ? (
          <ChevronRight className="w-3.5 h-3.5 stroke-[2.8]" />
        ) : (
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.8]" />
        )}
      </button>

      {!collapsed &&
        tiles.map((tile) => (
          <div key={tile.id} className="relative flex items-center">
            {/* Signature yellow comic side-ticks beside the featured tile */}
            {tile.showSideTicks && !onLeftSide && (
              <ComicSideTicks className="pointer-events-none absolute -left-5 w-4 h-5" />
            )}
            <button
              type="button"
              onClick={tile.onClick}
              aria-pressed={tile.active}
              title={tile.title}
              className={`relative w-[52px] h-[54px] overflow-hidden flex flex-col items-center justify-between cursor-pointer ${
                tile.active ? 'anime-tool-tile-active' : 'anime-tool-tile'
              }`}
            >
              <span className="flex-1 w-full flex items-center justify-center bg-gradient-to-b from-white to-[#EFF6FF] pt-0.5">
                {tile.icon}
              </span>
              <span
                className={`w-full h-[17px] flex items-center justify-center text-[10px] font-extrabold leading-none tracking-tight border-t-[1.5px] border-[#232B42] ${
                  tile.active
                    ? 'bg-[#2C78F6] text-white'
                    : 'bg-[#2E374C] text-white'
                }`}
              >
                {tile.label}
              </span>
            </button>
            {tile.hasDot && (
              <span
                className="pointer-events-none absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FF4A5C] border-[1.8px] border-white shadow-xs"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
    </aside>
  );
};

