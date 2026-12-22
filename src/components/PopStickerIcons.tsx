import React, { useEffect, useState } from 'react';

export const POP_STICKER_PNG_PATHS = {
  // Row 1: Top bar
  badgePalette: '/assets/ui-pop/badge_palette.png',
  badgeFocus: '/assets/ui-pop/badge_focus.png',
  shareCircle: '/assets/ui-pop/share_circle.png',
  badgeGear: '/assets/ui-pop/badge_gear.png',

  // Row 2: Tool dock
  collapse: '/assets/ui-pop/collapse.png',
  miniWindow: '/assets/ui-pop/mini_window.png',
  palette: '/assets/ui-pop/palette.png',
  sofa: '/assets/ui-pop/sofa.png',
  puzzle: '/assets/ui-pop/puzzle.png',

  // Row 3: Controls
  emojiBtn: '/assets/ui-pop/emoji_btn.png',
  micBtn: '/assets/ui-pop/mic_btn.png',
  megaphone: '/assets/ui-pop/megaphone.png',
  dpadWheel: '/assets/ui-pop/dpad_wheel.png',

  // Row 4: Bottom nav
  navMap: '/assets/ui-pop/nav_map.png',
  navWardrobe: '/assets/ui-pop/nav_wardrobe.png',
  navCinema: '/assets/ui-pop/nav_cinema.png',
  navChat: '/assets/ui-pop/nav_chat.png',
  navShop: '/assets/ui-pop/nav_shop.png',
} as const;

export const POP_STICKER_SVG_PATHS = {
  // Row 1: Top bar
  badgePalette: '/assets/ui-pop-svg/badge_palette.svg',
  badgeFocus: '/assets/ui-pop-svg/badge_focus.svg',
  shareCircle: '/assets/ui-pop-svg/share_circle.svg',
  badgeGear: '/assets/ui-pop-svg/badge_gear.svg',

  // Row 2: Tool dock
  collapse: '/assets/ui-pop-svg/collapse.svg',
  miniWindow: '/assets/ui-pop-svg/mini_window.svg',
  palette: '/assets/ui-pop-svg/palette.svg',
  sofa: '/assets/ui-pop-svg/sofa.svg',
  puzzle: '/assets/ui-pop-svg/puzzle.svg',

  // Row 3: Controls
  emojiBtn: '/assets/ui-pop-svg/emoji_btn.svg',
  micBtn: '/assets/ui-pop-svg/mic_btn.svg',
  megaphone: '/assets/ui-pop-svg/megaphone.svg',
  dpadWheel: '/assets/ui-pop-svg/dpad_wheel.svg',

  // Row 4: Bottom nav
  navMap: '/assets/ui-pop-svg/nav_map.svg',
  navWardrobe: '/assets/ui-pop-svg/nav_wardrobe.svg',
  navCinema: '/assets/ui-pop-svg/nav_cinema.svg',
  navChat: '/assets/ui-pop-svg/nav_chat.svg',
  navShop: '/assets/ui-pop-svg/nav_shop.svg',
} as const;

export const POP_STICKER_PATHS = POP_STICKER_SVG_PATHS;

export type PopStickerKey = keyof typeof POP_STICKER_SVG_PATHS;
export type PopStickerFormat = 'svg' | 'png';

interface PopStickerIconProps {
  name: PopStickerKey;
  format?: PopStickerFormat;
  className?: string;
  alt?: string;
  style?: React.CSSProperties;
}

export const PopStickerIcon: React.FC<PopStickerIconProps> = ({
  name,
  format = 'svg',
  className = 'w-10 h-10',
  alt = '',
  style,
}) => {
  const [fallbackToPng, setFallbackToPng] = useState(false);

  useEffect(() => {
    setFallbackToPng(false);
  }, [name, format]);

  const usePng = format === 'png' || fallbackToPng;
  const src = usePng ? POP_STICKER_PNG_PATHS[name] : POP_STICKER_SVG_PATHS[name];

  return (
    <img
      src={src}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      style={style}
      onError={() => {
        if (!usePng) setFallbackToPng(true);
      }}
      className={`object-contain select-none pointer-events-none ${className}`}
    />
  );
};

const SHOWCASE_ROWS: readonly {
  title: string;
  items: readonly { key: PopStickerKey; label: string }[];
}[] = [
  {
    title: '顶部栏图标',
    items: [
      { key: 'badgePalette', label: '风格切换' },
      { key: 'badgeFocus', label: '展开 / 聚焦' },
      { key: 'shareCircle', label: '分享邀请' },
      { key: 'badgeGear', label: '设置' },
    ],
  },
  {
    title: '右侧工具栏图标',
    items: [
      { key: 'collapse', label: '收起' },
      { key: 'miniWindow', label: '小窗' },
      { key: 'palette', label: '画板' },
      { key: 'sofa', label: '找座' },
      { key: 'puzzle', label: '插件' },
    ],
  },
  {
    title: '操作与摇杆控件',
    items: [
      { key: 'emojiBtn', label: '表情' },
      { key: 'micBtn', label: '语音' },
      { key: 'megaphone', label: '欢呼喇叭' },
      { key: 'dpadWheel', label: '方向摇杆' },
    ],
  },
  {
    title: '底部导航图标',
    items: [
      { key: 'navMap', label: '地图' },
      { key: 'navWardrobe', label: '换装' },
      { key: 'navCinema', label: '点播' },
      { key: 'navChat', label: '聊天' },
      { key: 'navShop', label: '商店' },
    ],
  },
];

export const PopStickerShowcase: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  const [viewMode, setViewMode] = useState<'svg' | 'png' | 'compare'>('compare');

  return (
    <div className={`space-y-4 p-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'compare', label: 'SVG / PNG 对比' },
              { id: 'svg', label: '仅看 SVG' },
              { id: 'png', label: '仅看 PNG' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setViewMode(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                viewMode === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-[10.5px] font-semibold text-slate-500">
          SVG 283KB（gzip 105KB）· 原 PNG 661KB 已保留
        </span>
      </div>

      {SHOWCASE_ROWS.map((row) => (
        <section key={row.title} className="space-y-2">
          <h4 className="text-xs font-extrabold text-slate-500 tracking-wide">
            {row.title}
          </h4>
          <div
            className="grid gap-2.5"
            style={{
              gridTemplateColumns:
                viewMode === 'compare'
                  ? `repeat(${Math.min(row.items.length, 3)}, minmax(0, 1fr))`
                  : `repeat(${row.items.length}, minmax(0, 1fr))`,
            }}
          >
            {row.items.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl border border-slate-200/80 bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#f1f5f9_100%)] p-2.5 flex flex-col items-center justify-center gap-1.5"
              >
                {viewMode === 'compare' ? (
                  <div className="w-full grid grid-cols-2 gap-1.5 items-center">
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-full h-12 flex items-center justify-center">
                        <PopStickerIcon
                          name={item.key}
                          format="svg"
                          className="max-w-full max-h-full w-auto h-full"
                        />
                      </div>
                      <span className="text-[9px] font-bold text-emerald-700 leading-none">
                        SVG
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-1 border-l border-slate-200/70 pl-1.5">
                      <div className="w-full h-12 flex items-center justify-center">
                        <PopStickerIcon
                          name={item.key}
                          format="png"
                          className="max-w-full max-h-full w-auto h-full"
                        />
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 leading-none">
                        PNG
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-14 flex items-center justify-center">
                    <PopStickerIcon
                      name={item.key}
                      format={viewMode}
                      className="max-w-full max-h-full w-auto h-full"
                    />
                  </div>
                )}
                <span className="text-[11px] font-bold text-slate-700 leading-none truncate max-w-full">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
