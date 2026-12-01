import React, { useState } from 'react';
import { Trash2, Check, Palette, RotateCcw, Map as MapIcon } from 'lucide-react';
import { FurnitureType, MapId, MapThemeDefinition } from '../types/metaverse';
import type { LocalScenePreset } from '../lib/scenePresets';
import { MobileBottomSheet } from './MobileBottomSheet';
import { playTapSfx, playActionSfx } from '../lib/mobileGameSfx';

interface SceneEditorModalProps {
  isOpen: boolean;
  maps: MapThemeDefinition[];
  currentMapId: MapId;
  savedScenes: LocalScenePreset[];
  isEditingOnCanvas: boolean;
  selectedBrush: FurnitureType | 'erase';
  onClose: () => void;
  onSelectMap: (mapId: MapId) => void;
  onToggleCanvasEditMode: (editing: boolean) => void;
  onSelectBrush: (brush: FurnitureType | 'erase') => void;
  onResetFurniture: () => void;
  onSaveSceneLocal: (roomName: string) => Promise<void>;
  onLoadLocalScene: (preset: LocalScenePreset) => void;
  onDeleteLocalScene: (sceneId: string) => Promise<void>;
  onOpenPixelStudio: () => void;
}

const BRUSH_ITEMS: Array<{ type: FurnitureType | 'erase'; label: string; category: string }> = [
  { type: 'beanbag_coral', label: '珊瑚懒人座', category: '座位' },
  { type: 'beanbag_cream', label: '奶油抱枕座', category: '座位' },
  { type: 'sofa_coral', label: '珊瑚双人椅', category: '座位' },
  { type: 'sofa_slate', label: '深灰双人椅', category: '座位' },
  { type: 'plant_olive', label: '橄榄盆栽', category: '装饰' },
  { type: 'plant_fern', label: '蕨类绿植', category: '装饰' },
  { type: 'lamp_warm', label: '暖光落地灯', category: '装饰' },
  { type: 'table_round', label: '圆木茶几', category: '装饰' },
  { type: 'erase', label: '移除家具', category: '工具' },
];

export const SceneEditorModal: React.FC<SceneEditorModalProps> = ({
  isOpen,
  maps,
  currentMapId,
  savedScenes,
  isEditingOnCanvas,
  selectedBrush,
  onClose,
  onSelectMap,
  onToggleCanvasEditMode,
  onSelectBrush,
  onResetFurniture,
  onSaveSceneLocal,
  onLoadLocalScene,
  onDeleteLocalScene,
  onOpenPixelStudio,
}) => {
  const [tab, setTab] = useState<'maps' | 'furniture' | 'presets'>('maps');
  const [sceneName, setSceneName] = useState('我的专属影院布置');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (saving || !sceneName.trim()) return;
    setSaving(true);
    try {
      await onSaveSceneLocal(sceneName.trim());
      playActionSfx();
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileBottomSheet
      title="空间场景与布置"
      subtitle="切换主题地图、点选摆放家具或存档方案"
      icon={<MapIcon className="w-4.5 h-4.5 text-white" />}
      height="standard"
      onClose={onClose}
      footer={
        tab === 'furniture' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                onClose();
                onOpenPixelStudio();
              }}
              className="h-11 px-3 rounded-full candy-btn-next text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Palette className="w-4 h-4 stroke-[2.5]" />
              <span>像素画板挂画</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playActionSfx();
                onToggleCanvasEditMode(!isEditingOnCanvas);
                if (!isEditingOnCanvas) onClose();
              }}
              className={`h-11 px-3 rounded-full text-xs font-extrabold cursor-pointer ${
                isEditingOnCanvas ? 'candy-btn-warm' : 'candy-btn-start'
              }`}
            >
              {isEditingOnCanvas ? '退出画布摆放' : '进入画布摆放'}
            </button>
          </div>
        ) : undefined
      }
    >
      {/* Sticky Segmented Tabs */}
      <div className="sticky top-0 z-10 px-4 py-2.5 border-b border-[#DCE7FF] bg-[#F2F7FF]">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full candy-tab-track">
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('maps');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              tab === 'maps' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            地图 · {maps.length}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('furniture');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              tab === 'furniture' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            家具布置
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setTab('presets');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-all tabular-nums cursor-pointer ${
              tab === 'presets' ? 'candy-tab-active' : 'text-[#3968C6]'
            }`}
          >
            方案 · {savedScenes.length}
          </button>
        </div>
      </div>

      <div className="p-4">
        {tab === 'maps' && (
          <div className="grid grid-cols-2 gap-3">
            {maps.map((m) => {
              const active = m.id === currentMapId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    onSelectMap(m.id);
                  }}
                  className={`group rounded-3xl overflow-hidden text-left transition-all cursor-pointer ${
                    active ? 'candy-card-active' : 'candy-card'
                  }`}
                >
                  <div className="aspect-[16/10] w-full bg-[#DCE8FF] overflow-hidden relative">
                    <img
                      src={m.coverImage}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${m.mapSvg ? 'object-[50%_42%]' : ''}`}
                    />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#189F76] text-white text-[10px] font-extrabold flex items-center gap-0.5 shadow-sm">
                        <Check className="w-3 h-3 stroke-[3]" />
                        当前
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className={`text-xs font-extrabold truncate ${active ? 'text-white' : 'text-[#1E4FB8]'}`}>
                      {m.name}
                    </div>
                    <div className={`text-[10px] mt-0.5 truncate ${active ? 'text-white/90' : 'text-[#6682BF]'}`}>
                      {m.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'furniture' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#5270AE]">选好画笔后点底部按钮即可在地图点选放置</div>
              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  onResetFurniture();
                }}
                className="h-9 px-3 rounded-full candy-btn-soft text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                重置
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {BRUSH_ITEMS.map((b) => {
                const active = selectedBrush === b.type;
                return (
                  <button
                    key={b.type}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onSelectBrush(b.type);
                    }}
                    className={`px-2.5 py-3 rounded-2xl text-left cursor-pointer ${
                      active ? 'candy-card-active' : 'candy-card'
                    }`}
                  >
                    <div className={`text-xs font-extrabold truncate ${active ? 'text-white' : 'text-[#1F4FB6]'}`}>
                      {b.label}
                    </div>
                    <div className={`text-[10px] font-medium mt-0.5 ${active ? 'text-white/85' : 'text-[#748EC7]'}`}>
                      {b.category}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'presets' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sceneName}
                onChange={(e) => setSceneName(e.target.value)}
                maxLength={40}
                placeholder="为当前布局命名"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full candy-input text-xs font-semibold"
              />
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !sceneName.trim()}
                className="h-10 px-4 rounded-full candy-btn-start text-xs font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {savedFeedback && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                <span>{savedFeedback ? '已存' : '存档'}</span>
              </button>
            </div>

            {savedScenes.length === 0 ? (
              <div className="py-10 text-center space-y-1.5 rounded-3xl candy-surface">
                <div className="text-xs font-extrabold text-[#2557BE]">还没有保存过场景方案</div>
                <p className="text-[11px] font-medium text-[#708AC4]">布置好家具后可一键存档复用</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedScenes.map((preset) => (
                  <div
                    key={preset.sceneId}
                    className="p-3 rounded-2xl candy-card flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#1E4FB8] truncate">{preset.roomName}</div>
                      <div className="text-[11px] font-medium text-[#6B86C1] mt-0.5 tabular-nums">
                        {maps.find((m) => m.id === preset.mapId)?.name || preset.mapId} · {preset.furniture.length} 件家具
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playActionSfx();
                          onLoadLocalScene(preset);
                          onClose();
                        }}
                        className="h-9 px-3.5 rounded-full candy-btn-start text-[11px] font-extrabold cursor-pointer"
                      >
                        应用
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSfx();
                          void onDeleteLocalScene(preset.sceneId);
                        }}
                        className="w-9 h-9 candy-icon-btn flex items-center justify-center text-[#D6485C] cursor-pointer"
                        aria-label="删除方案"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
};
