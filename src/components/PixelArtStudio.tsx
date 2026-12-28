import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  PaintBucket,
  Pencil,
  Pipette,
  Redo2,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { loadPixelArts, removePixelArt, savePixelArt, type PixelArt } from '../lib/pixelArtStore';
import { CandyToggle } from './CandyToggle';
import { MobileBottomSheet } from './MobileBottomSheet';
import { playTapSfx, playActionSfx } from '../lib/mobileGameSfx';

/**
 * 像素画板。
 *
 * 交互骨架参考 Piskel（MIT，https://github.com/piskelapp/piskel）：
 * 铅笔 / 橡皮 / 油漆桶 / 取色 + 网格 + 镜像 + 撤销栈，成品导出 PNG。
 * 调色板用两个常见的开源配色：Sweetie 16（GrafxKid，CC0）与 PICO-8。
 *
 * 之所以没用现成的编辑器组件（dotting / pixel-art-react / pixel-dust）：
 * 它们要么是整站应用，要么自带一套样式和画布交互，嵌进来改造成本比按这套骨架重写更高。
 */

const SWEETIE_16 = [
  '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57',
  '#ffcd75', '#a7f070', '#38b764', '#257179',
  '#29366f', '#3b5dc9', '#41a6f6', '#73eff7',
  '#f4f4f4', '#94b0c2', '#566c86', '#333c57',
];

const PICO_8 = [
  '#000000', '#1d2b53', '#7e2553', '#008751',
  '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
  '#ff004d', '#ffa300', '#ffec27', '#00e436',
  '#29adff', '#83769c', '#ff77a8', '#ffccaa',
];

const SIZES = [16, 24, 32] as const;
type Size = (typeof SIZES)[number];
type Tool = 'pen' | 'eraser' | 'fill' | 'pick';

interface PixelArtStudioProps {
  open: boolean;
  onClose: () => void;
  /** 挂到房间里：App 会切进场景编辑，让用户点一下位置 */
  onHang: (dataUrl: string) => void;
}

const rgbToHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

export const PixelArtStudio: React.FC<PixelArtStudioProps> = ({ open, onClose, onHang }) => {
  const [size, setSize] = useState<Size>(32);
  const [pixels, setPixels] = useState<string[]>(() => new Array(32 * 32).fill(''));
  const [color, setColor] = useState('#ffcd75');
  const [tool, setTool] = useState<Tool>('pen');
  const [mirror, setMirror] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [paletteName, setPaletteName] = useState<'sweetie' | 'pico'>('sweetie');
  const [arts, setArts] = useState<PixelArt[]>([]);
  const [title, setTitle] = useState('');
  const [past, setPast] = useState<string[][]>([]);
  const [future, setFuture] = useState<string[][]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pixelsRef = useRef(pixels);
  pixelsRef.current = pixels;
  const paintingRef = useRef(false);
  const strokeSnapshotRef = useRef(false);

  const palette = paletteName === 'sweetie' ? SWEETIE_16 : PICO_8;

  useEffect(() => {
    if (open) setArts(loadPixelArts());
  }, [open]);

  /** 改尺寸时保留左上角能对上的像素，不整张清掉 */
  const changeSize = useCallback((next: Size) => {
    setSize(next);
    setPixels((prev) => {
      const grid = new Array(next * next).fill('');
      const oldSize = Math.round(Math.sqrt(prev.length));
      for (let y = 0; y < Math.min(oldSize, next); y++) {
        for (let x = 0; x < Math.min(oldSize, next); x++) {
          grid[y * next + x] = prev[y * oldSize + x] || '';
        }
      }
      return grid;
    });
    setPast([]);
    setFuture([]);
  }, []);

  /** 画布重绘 */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < pixels.length; i++) {
      const c = pixels[i];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(i % size, Math.floor(i / size), 1, 1);
    }
  }, [pixels, size]);

  const pushHistory = useCallback(() => {
    setPast((prev) => [...prev.slice(-39), pixelsRef.current.slice()]);
    setFuture([]);
  }, []);

  const applyPixel = useCallback(
    (x: number, y: number) => {
      const n = size;
      if (x < 0 || y < 0 || x >= n || y >= n) return;
      const value = tool === 'eraser' ? '' : color;
      const idx = y * n + x;
      const mirrorIdx = y * n + (n - 1 - x);
      setPixels((prev) => {
        if (prev[idx] === value && (!mirror || prev[mirrorIdx] === value)) return prev;
        const next = prev.slice();
        next[idx] = value;
        if (mirror) next[mirrorIdx] = value;
        return next;
      });
    },
    [color, mirror, size, tool]
  );

  const floodFill = useCallback(
    (x: number, y: number) => {
      const n = size;
      if (x < 0 || y < 0 || x >= n || y >= n) return;
      const target = pixelsRef.current[y * n + x] || '';
      if (target === color) return;
      const next = pixelsRef.current.slice();
      const stack = [[x, y]];
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        if (cx < 0 || cy < 0 || cx >= n || cy >= n) continue;
        const i = cy * n + cx;
        if ((next[i] || '') !== target) continue;
        next[i] = color;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      setPixels(next);
    },
    [color, size]
  );

  const cellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * size);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * size);
    return { x: Math.max(0, Math.min(size - 1, x)), y: Math.max(0, Math.min(size - 1, y)) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { x, y } = cellFromEvent(e);
    if (tool === 'pick') {
      const picked = pixelsRef.current[y * size + x];
      if (picked) setColor(picked);
      setTool('pen');
      return;
    }
    pushHistory();
    if (tool === 'fill') {
      floodFill(x, y);
      return;
    }
    paintingRef.current = true;
    strokeSnapshotRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyPixel(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!paintingRef.current) return;
    const { x, y } = cellFromEvent(e);
    applyPixel(x, y);
  };

  const endStroke = () => {
    paintingRef.current = false;
  };

  const handleUndo = () => {
    setPast((prev) => {
      if (!prev.length) return prev;
      const snapshot = prev[prev.length - 1];
      setFuture((f) => [pixelsRef.current.slice(), ...f].slice(0, 40));
      setPixels(snapshot);
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFuture((prev) => {
      if (!prev.length) return prev;
      const snapshot = prev[0];
      setPast((p) => [...p.slice(-39), pixelsRef.current.slice()]);
      setPixels(snapshot);
      return prev.slice(1);
    });
  };

  const handleClear = () => {
    pushHistory();
    setPixels(new Array(size * size).fill(''));
  };

  /** 导出成 size×size 的 PNG dataURL（每个格子 1px，渲染时用 pixelated 放大） */
  const exportPng = useCallback(() => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    for (let i = 0; i < pixels.length; i++) {
      const c = pixels[i];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(i % size, Math.floor(i / size), 1, 1);
    }
    return canvas.toDataURL('image/png');
  }, [pixels, size]);

  const hasContent = pixels.some(Boolean);

  const handleSave = () => {
    if (!hasContent) return;
    setArts(savePixelArt({ title: title.trim() || '无名像素画', dataUrl: exportPng() }));
  };

  const handleHang = () => {
    if (!hasContent) return;
    const dataUrl = exportPng();
    setArts(savePixelArt({ title: title.trim() || '无名像素画', dataUrl }));
    onHang(dataUrl);
  };

  /** 点已有作品：解回像素网格，可以继续改 */
  const loadArt = (art: PixelArt) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      const grid = new Array(size * size).fill('');
      for (let i = 0; i < size * size; i++) {
        if (data[i * 4 + 3] > 16) grid[i] = rgbToHex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      }
      setPixels(grid);
      setPast([]);
      setFuture([]);
      setTitle(art.title);
    };
    img.src = art.dataUrl;
  };

  const toolButtons = useMemo(
    () =>
      [
        { id: 'pen' as Tool, label: '铅笔', icon: Pencil },
        { id: 'eraser' as Tool, label: '橡皮', icon: Eraser },
        { id: 'fill' as Tool, label: '油漆桶', icon: PaintBucket },
        { id: 'pick' as Tool, label: '吸管', icon: Pipette },
      ] as const,
    []
  );

  // Z 撤销、Shift+Z 重做（Ctrl/Cmd+Z 也照旧）；Ctrl+Y 走 Windows 习惯
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // 正在输入作品名时不要抢键，否则打不出字母 z
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, past, future]);

  if (!open) return null;

  return (
    <MobileBottomSheet
      title="像素画板"
      subtitle="绘制专属像素画并挂到房间墙上"
      icon={<Pencil className="w-4.5 h-4.5 text-white" />}
      popIcon="palette"
      height="tall"
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              handleSave();
            }}
            disabled={!hasContent}
            className="candy-btn-soft h-11 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            存到画作
          </button>
          <button
            type="button"
            onClick={() => {
              playActionSfx();
              handleHang();
            }}
            disabled={!hasContent}
            className="candy-btn-start h-11 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.8]" />
            挂到墙上
          </button>
        </div>
      }
    >
      <div className="p-4 space-y-3.5">
        {/* Centered Touch Pixel Canvas */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-full max-w-[280px] rounded-2xl p-2 candy-surface">
            <div
              className="relative rounded-xl overflow-hidden border border-[#CFDDFB]"
              style={{
                width: '100%',
                aspectRatio: '1 / 1',
                backgroundColor: '#ffffff',
                backgroundImage:
                  'linear-gradient(45deg, #E8F0FF 25%, transparent 25%, transparent 75%, #E8F0FF 75%), linear-gradient(45deg, #E8F0FF 25%, transparent 25%, transparent 75%, #E8F0FF 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 8px 8px',
              }}
            >
              <canvas
                ref={canvasRef}
                width={size}
                height={size}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onPointerLeave={endStroke}
                style={{
                  width: '100%',
                  height: '100%',
                  imageRendering: 'pixelated',
                  touchAction: 'none',
                  cursor: tool === 'pick' ? 'crosshair' : 'cell',
                }}
              />
              {showGrid && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(37,88,196,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,88,196,0.12) 1px, transparent 1px)',
                    backgroundSize: `${100 / size}% ${100 / size}%`,
                  }}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <div className="candy-tab-track p-0.5 rounded-full flex items-center gap-0.5">
              {SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    changeSize(s);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    size === s ? 'candy-tab-active' : 'text-[#4D6EAE]'
                  }`}
                >
                  {s}×{s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleUndo}
              disabled={!past.length}
              className="candy-icon-btn w-9 h-9 flex items-center justify-center disabled:opacity-35 cursor-pointer"
              aria-label="撤销"
            >
              <Undo2 className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!future.length}
              className="candy-icon-btn w-9 h-9 flex items-center justify-center disabled:opacity-35 cursor-pointer"
              aria-label="重做"
            >
              <Redo2 className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="candy-icon-btn w-9 h-9 flex items-center justify-center cursor-pointer"
              aria-label="清空画布"
            >
              <Trash2 className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Drawing Tools */}
        <div className="grid grid-cols-4 gap-1.5">
          {toolButtons.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playTapSfx();
                setTool(t.id);
              }}
              className={`h-10 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                tool === t.id ? 'candy-card-active' : 'candy-btn-soft'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Mirror & Grid CandyToggles */}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl candy-surface">
          <CandyToggle
            size="sm"
            checked={mirror}
            onChange={() => {
              playTapSfx();
              setMirror((v) => !v);
            }}
            label="对称绘制"
          />
          <CandyToggle
            size="sm"
            checked={showGrid}
            onChange={() => {
              playTapSfx();
              setShowGrid((v) => !v);
            }}
            label="辅助网格"
          />
        </div>

        {/* Palette */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label
              className="relative w-8 h-8 rounded-xl border-[2.5px] border-white shadow-[0_0_0_1.5px_#B6C7F2,0_3px_0_#B6C7F2] overflow-hidden shrink-0 cursor-pointer"
              style={{ backgroundColor: color }}
              title="自定义颜色"
            >
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <span className="text-[11px] font-mono font-bold text-[#4868AC]">{color}</span>
            <div className="ml-auto candy-tab-track p-0.5 rounded-full flex items-center gap-0.5">
              {(['sweetie', 'pico'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    setPaletteName(p);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                    paletteName === p ? 'candy-tab-active' : 'text-[#4D6EAE]'
                  }`}
                >
                  {p === 'sweetie' ? 'Sweetie 16' : 'PICO-8'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1.5 p-2 rounded-2xl candy-surface">
            {palette.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  playTapSfx();
                  setColor(c);
                }}
                style={{ backgroundColor: c }}
                className={`aspect-square rounded-lg cursor-pointer ${
                  color.toLowerCase() === c.toLowerCase()
                    ? 'ring-2 ring-white shadow-[0_0_0_3.5px_#2783FF]'
                    : 'ring-1 ring-black/12'
                }`}
                title={c}
              />
            ))}
          </div>
        </div>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={24}
          placeholder="给画作起个名字…"
          className="w-full h-10 px-3.5 rounded-full candy-input text-xs font-medium"
        />

        {arts.length > 0 && (
          <div>
            <div className="text-[11px] font-bold text-[#4868AC] mb-1.5">我的画作（点击继续画）</div>
            <div className="flex gap-2 flex-wrap">
              {arts.map((a) => (
                <div key={a.id} className="relative">
                  <button
                    type="button"
                    onClick={() => loadArt(a)}
                    className="w-11 h-11 rounded-xl candy-card overflow-hidden cursor-pointer p-0.5"
                    title={a.title}
                  >
                    <img
                      src={a.dataUrl}
                      alt={a.title}
                      className="w-full h-full object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setArts(removePixelArt(a.id))}
                    className="absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#E6556B] border border-white text-white flex items-center justify-center cursor-pointer shadow"
                    aria-label="删除画作"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
};

