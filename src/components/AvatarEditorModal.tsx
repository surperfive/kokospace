import React, { useEffect, useId, useRef, useState } from 'react';
import { Dices, Check, X, RotateCcw, Upload, Sparkles, UserCog } from 'lucide-react';
import { AvatarConfig, AvatarPartPluginItem, CustomAvatarLayers } from '../types/metaverse';
import { DEFAULT_AVATAR, HAIR_PALETTE, OUTFIT_PALETTE, SKIN_PALETTE } from '../data/maps';
import { AvatarPreviewCanvas, type PreviewPoseMode } from './AvatarPreviewCanvas';
import { MobileBottomSheet } from './MobileBottomSheet';
import { SlidingTabTrack } from './SlidingTabTrack';
import { usePopSheetPalette } from './PopSheetChrome';
import { useActiveUiTheme } from '../lib/popTheme';
import {
  getDefaultSwatchKindForTab,
  getNextPreviewPose,
  getPreviewPoseLabel,
  type WardrobeDirection,
  type WardrobeSwatchKind,
  type WardrobeTab,
} from '../lib/wardrobeStudio';
import { playTapSfx, playActionSfx } from '../lib/mobileGameSfx';

interface AvatarEditorModalProps {
  isOpen: boolean;
  isInitialLobby: boolean;
  name: string;
  avatar: AvatarConfig;
  roomId: string;
  pluginParts: AvatarPartPluginItem[];
  onChangeName: (name: string) => void;
  onChangeRoomId: (roomId: string) => void;
  onChangeAvatar: (avatar: AvatarConfig) => void;
  onSaveAndEnter: () => void;
  onClose?: () => void;
}

const THEME_PRESETS = [
  { id: 'urban', label: '新版星旅', hairStyle: 'urban', eyeStyle: 'urban', outfitStyle: 'urban', hairColor: '#4B5066', outfitColor: '#24358E', thumb: '/assets/avatar-parts/packs/urban/body/front_idle_0.png' },
  { id: 'girl', label: '幻紫少女·Girl', hairStyle: 'girl', eyeStyle: 'girl', outfitStyle: 'girl', hairColor: '#EBD4F2', outfitColor: '#CFAAE6', thumb: '/assets/avatar-parts/packs/girl/body/front_idle_0.png' },
  { id: 'aoi', label: 'aoi', hairStyle: 'aoi', eyeStyle: 'aoi', outfitStyle: 'aoi', hairColor: '#CBE0FA', outfitColor: '#7286FA', thumb: '/assets/avatar-parts/packs/aoi/body/front_idle_0.png' },
  { id: 'default', label: '经典潮流', hairStyle: 'bob', eyeStyle: 'rainbow', outfitStyle: 'pleated', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/user-layers/body/front_idle_0.png' },
  { id: 'sailor', label: '学院水手', hairStyle: 'sailor', eyeStyle: 'sailor', outfitStyle: 'sailor', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/packs/sailor/body/front_idle_0.png' },
  { id: 'explorer', label: '探险家', hairStyle: 'explorer', eyeStyle: 'explorer', outfitStyle: 'explorer', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/packs/explorer/body/front_idle_0.png' },
  { id: 'punk', label: '朋克机车', hairStyle: 'punk', eyeStyle: 'punk', outfitStyle: 'punk', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/packs/punk/body/front_idle_0.png' },
  { id: 'wuxia', label: '古风侠客', hairStyle: 'wuxia', eyeStyle: 'punkGrin', outfitStyle: 'wuxia', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/packs/wuxia/body/front_idle_0.png' },
  { id: 'sakura', label: '樱粉和风', hairStyle: 'sakura', eyeStyle: 'sakura', outfitStyle: 'sakura', hairColor: '#FFE338', outfitColor: '#4589E8', thumb: '/assets/avatar-parts/packs/sakura/body/front_idle_0.png' },
];

const HAIR_OPTIONS = [
  { id: 'urban', label: '星旅蓝帽', thumb: '/assets/avatar-parts/packs/urban/haircap/front.png' },
  { id: 'girl', label: '幻紫耳机双尾', thumb: '/assets/avatar-parts/packs/girl/haircap/front.png' },
  { id: 'aoi', label: 'aoi', thumb: '/assets/avatar-parts/packs/aoi/haircap/front.png' },
  { id: 'bob', label: '原版鸭舌帽', thumb: '/assets/avatar-parts/user-layers/haircap/front.png' },
  { id: 'sailor', label: '水手双麻花', thumb: '/assets/avatar-parts/packs/sailor/haircap/front.png' },
  { id: 'explorer', label: '探险护目镜', thumb: '/assets/avatar-parts/packs/explorer/haircap/front.png' },
  { id: 'punk', label: '朋克护目镜', thumb: '/assets/avatar-parts/packs/punk/haircap/front.png' },
  { id: 'punkBandana', label: '朋克头巾', thumb: '/assets/avatar-parts/packs/punk/haircap/bandana_front.png' },
  { id: 'wuxia', label: '古风高马尾', thumb: '/assets/avatar-parts/packs/wuxia/haircap/front.png' },
  { id: 'sakura', label: '樱粉长发', thumb: '/assets/avatar-parts/packs/sakura/haircap/thumb.png' },
];

const EYE_OPTIONS = [
  { id: 'urban', label: '星旅蓝眸', thumb: '/assets/avatar-parts/packs/urban/head/front_calm.png' },
  { id: 'girl', label: '幻紫甜酷眸', thumb: '/assets/avatar-parts/packs/girl/head/front_calm.png' },
  { id: 'aoi', label: 'aoi', thumb: '/assets/avatar-parts/packs/aoi/head/front_calm.png' },
  { id: 'rainbow', label: '原版虹彩', thumb: '/assets/avatar-parts/user-layers/head/front_rainbow.png' },
  { id: 'happy', label: '虹彩大笑', thumb: '/assets/avatar-parts/user-layers/head/front_happy.png' },
  { id: 'surprised', label: '虹彩惊讶', thumb: '/assets/avatar-parts/user-layers/head/front_surprised.png' },
  { id: 'sailor', label: '星空蓝眸', thumb: '/assets/avatar-parts/packs/sailor/head/front_gentle.png' },
  { id: 'sailorHappy', label: '元气蓝眸笑', thumb: '/assets/avatar-parts/packs/sailor/head/front_happy.png' },
  { id: 'explorer', label: '探险琥珀眸', thumb: '/assets/avatar-parts/packs/explorer/head/front_happy.png' },
  { id: 'punk', label: '帅气创可贴', thumb: '/assets/avatar-parts/packs/punk/head/front_smile.png' },
  { id: 'punkGrin', label: '张扬露齿笑', thumb: '/assets/avatar-parts/packs/punk/head/front_grin.png' },
  { id: 'sakura', label: '樱粉甜眸', thumb: '/assets/avatar-parts/packs/sakura/head/front_gentle.png' },
  { id: 'sakuraHappy', label: '樱粉元气笑', thumb: '/assets/avatar-parts/packs/sakura/head/front_happy.png' },
  { id: 'sakuraSweet', label: '樱粉眯眼笑', thumb: '/assets/avatar-parts/packs/sakura/head/front_sweet.png' },
  { id: 'sakuraShy', label: '樱粉害羞', thumb: '/assets/avatar-parts/packs/sakura/head/front_shy.png' },
];

const OUTFIT_OPTIONS = [
  { id: 'urban', label: '蓝领西装', thumb: '/assets/avatar-parts/packs/urban/body/front_idle_0.png' },
  { id: 'girl', label: '紫调连帽短裤', thumb: '/assets/avatar-parts/packs/girl/body/front_idle_0.png' },
  { id: 'aoi', label: 'aoi', thumb: '/assets/avatar-parts/packs/aoi/body/front_idle_0.png' },
  { id: 'pleated', label: '原版百褶裙', thumb: '/assets/avatar-parts/user-layers/body/front_idle_0.png' },
  { id: 'sailor', label: '学院水手服', thumb: '/assets/avatar-parts/packs/sailor/body/front_idle_0.png' },
  { id: 'explorer', label: '探险家套装', thumb: '/assets/avatar-parts/packs/explorer/body/front_idle_0.png' },
  { id: 'punk', label: '朋克机车服', thumb: '/assets/avatar-parts/packs/punk/body/front_idle_0.png' },
  { id: 'wuxia', label: '古风侠客装', thumb: '/assets/avatar-parts/packs/wuxia/body/front_idle_0.png' },
  { id: 'sakura', label: '绯红盘扣裙', thumb: '/assets/avatar-parts/packs/sakura/body/front_idle_0.png' },
];

const CUSTOM_LAYER_SLOTS: Array<{ key: keyof CustomAvatarLayers; label: string }> = [
  { key: 'body', label: '服装' },
  { key: 'head', label: '五官' },
  { key: 'hairCap', label: '发型' },
];

const DIR_OPTIONS: Array<{ id: 'down' | 'left' | 'right' | 'up'; label: string }> = [
  { id: 'down', label: '正' },
  { id: 'left', label: '左' },
  { id: 'right', label: '右' },
  { id: 'up', label: '背' },
];

const POSE_OPTIONS: Array<{ id: PreviewPoseMode; label: string }> = [
  { id: 'idle', label: '待机' },
  { id: 'walk', label: '行走' },
  { id: 'carry', label: '举起' },
];

export const AvatarEditorModal: React.FC<AvatarEditorModalProps> = ({
  isOpen,
  isInitialLobby,
  name,
  avatar,
  roomId,
  pluginParts,
  onChangeName,
  onChangeRoomId,
  onChangeAvatar,
  onSaveAndEnter,
  onClose,
}) => {
  const uiTheme = useActiveUiTheme();
  const isPop = uiTheme === 'pop';
  const [previewDir, setPreviewDir] = useState<WardrobeDirection>('down');
  const [previewMode, setPreviewMode] = useState<PreviewPoseMode>('idle');
  const [activeTab, setActiveTab] = useState<WardrobeTab>('preset');
  const [swatchKind, setSwatchKind] = useState<WardrobeSwatchKind>('skin');
  const uploadSlotRef = useRef<keyof CustomAvatarLayers>('body');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPreviewDir('down');
    setPreviewMode('idle');
  }, [isOpen]);

  if (!isOpen) return null;

  void pluginParts;

  const triggerCustomLayerUpload = (slot: keyof CustomAvatarLayers) => {
    uploadSlotRef.current = slot;
    fileInputRef.current?.click();
  };

  const handleCustomLayerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const slot = uploadSlotRef.current;
      onChangeAvatar({
        ...avatar,
        customLayers: {
          ...avatar.customLayers,
          [slot]: reader.result,
        },
      });
    };
    reader.readAsDataURL(file);
  };

  const clearCustomLayer = (slot: keyof CustomAvatarLayers) => {
    const next = { ...(avatar.customLayers || {}) };
    delete next[slot];
    onChangeAvatar({
      ...avatar,
      customLayers: Object.keys(next).length > 0 ? next : undefined,
    });
  };

  const applyThemePreset = (preset: (typeof THEME_PRESETS)[number]) => {
    playTapSfx();
    onChangeAvatar({
      ...DEFAULT_AVATAR,
      hairStyle: preset.hairStyle,
      hairColor: preset.hairColor,
      eyeStyle: preset.eyeStyle,
      outfitStyle: preset.outfitStyle,
      outfitColor: preset.outfitColor,
      customLayers: undefined,
    });
  };

  const randomizeAvatar = () => {
    playActionSfx();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const hairStyle = pick(HAIR_OPTIONS).id;
    const outfitStyle = pick(OUTFIT_OPTIONS).id;
    onChangeAvatar({
      skinColor: pick(SKIN_PALETTE),
      hairStyle,
      hairColor:
        hairStyle === 'urban'
          ? '#4B5066'
          : hairStyle === 'girl'
            ? '#EBD4F2'
            : hairStyle === 'aoi'
              ? '#CBE0FA'
              : '#FFE338',
      eyeStyle: pick(EYE_OPTIONS).id,
      outfitStyle,
      outfitColor:
        outfitStyle === 'urban'
          ? '#24358E'
          : outfitStyle === 'girl'
            ? '#CFAAE6'
            : outfitStyle === 'aoi'
              ? '#7286FA'
              : '#4589E8',
      accessory: 'cap',
      customLayers: undefined,
    });
  };

  const resetDefaultAvatar = () => {
    playTapSfx();
    onChangeAvatar({ ...DEFAULT_AVATAR, customLayers: undefined });
    setPreviewDir('down');
    setPreviewMode('idle');
  };

  const wardrobeBody = (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={handleCustomLayerFile}
        className="hidden"
      />

      {/* Nickname & Room */}
      <div className={`grid gap-2 ${isInitialLobby ? 'grid-cols-[1.25fr_0.9fr]' : 'grid-cols-1'}`}>
        <input
          type="text"
          maxLength={24}
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="输入玩家昵称"
          aria-label="玩家昵称"
          className="w-full h-10 px-3.5 rounded-full candy-input text-xs font-bold"
        />
        {isInitialLobby && (
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-mono font-extrabold text-[#6F8EC9]">
              #
            </span>
            <input
              type="text"
              maxLength={32}
              value={roomId}
              onChange={(e) => onChangeRoomId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
              placeholder="lobby"
              aria-label="房间号"
              className="w-full h-10 pl-6 pr-3 rounded-full candy-input text-xs font-mono font-bold"
            />
          </div>
        )}
      </div>

      {/* 4-Tab Wardrobe Bar */}
      <SlidingTabTrack
        ariaLabel="换装分类切换"
        activeId={activeTab}
        onChange={setActiveTab}
        buttonBaseClassName="py-1.5 text-xs font-bold"
        items={[
          { id: 'preset', content: '套装' },
          { id: 'hair', content: '发型' },
          { id: 'eyes', content: '五官' },
          { id: 'outfit', content: '穿搭' },
        ]}
      />

      {/* Tab Content */}
      {activeTab === 'preset' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {THEME_PRESETS.map((preset) => {
              const isActive =
                !avatar.customLayers &&
                avatar.hairStyle === preset.hairStyle &&
                avatar.eyeStyle === preset.eyeStyle &&
                avatar.outfitStyle === preset.outfitStyle;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyThemePreset(preset)}
                  className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-2xl text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                    isActive ? 'candy-card-active' : 'candy-card'
                  }`}
                >
                  <span className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/95 shadow-inner">
                    <img
                      src={preset.thumb}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-full object-contain"
                    />
                  </span>
                  <span className="truncate max-w-full">{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-3 rounded-2xl candy-surface space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#2E5FC4] shrink-0">肤色</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {SKIN_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onChangeAvatar({ ...avatar, skinColor: c });
                    }}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      avatar.skinColor.toUpperCase() === c.toUpperCase()
                        ? 'border-white scale-115 ring-2 ring-[#2B82FF]'
                        : 'border-white/90'
                    }`}
                    aria-label={`肤色 ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#2E5FC4] shrink-0">发色</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {HAIR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onChangeAvatar({ ...avatar, hairColor: c });
                    }}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      avatar.hairColor.toUpperCase() === c.toUpperCase()
                        ? 'border-white scale-115 ring-2 ring-[#2B82FF]'
                        : 'border-white/90'
                    }`}
                    aria-label={`发色 ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#2E5FC4] shrink-0">衣色</span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {OUTFIT_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onChangeAvatar({ ...avatar, outfitColor: c });
                    }}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      avatar.outfitColor.toUpperCase() === c.toUpperCase()
                        ? 'border-white scale-115 ring-2 ring-[#2B82FF]'
                        : 'border-white/90'
                    }`}
                    aria-label={`衣色 ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'hair' && (
        <div className="grid grid-cols-4 gap-2">
          {HAIR_OPTIONS.map((opt) => {
            const active = !avatar.customLayers?.hairCap && avatar.hairStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTapSfx();
                  onChangeAvatar({
                    ...avatar,
                    hairStyle: opt.id,
                    customLayers: avatar.customLayers ? { ...avatar.customLayers, hairCap: undefined } : undefined,
                  });
                }}
                className={`flex flex-col items-center gap-1 py-2 px-1 rounded-2xl text-[10px] font-bold cursor-pointer ${
                  active ? 'candy-card-active' : 'candy-card'
                }`}
              >
                <span className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/95 shadow-inner">
                  <img src={opt.thumb} alt={opt.label} referrerPolicy="no-referrer" className="max-w-full max-h-full object-contain" />
                </span>
                <span className="truncate max-w-full">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'eyes' && (
        <div className="grid grid-cols-4 gap-2">
          {EYE_OPTIONS.map((opt) => {
            const active = !avatar.customLayers?.head && avatar.eyeStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTapSfx();
                  onChangeAvatar({
                    ...avatar,
                    eyeStyle: opt.id,
                    customLayers: avatar.customLayers ? { ...avatar.customLayers, head: undefined } : undefined,
                  });
                }}
                className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-2xl text-[10px] font-bold cursor-pointer ${
                  active ? 'candy-card-active' : 'candy-card'
                }`}
              >
                <span className="w-10 h-8 flex items-center justify-center rounded-xl bg-[#FFF3EB] shadow-inner">
                  <img src={opt.thumb} alt={opt.label} referrerPolicy="no-referrer" className="max-w-[92%] max-h-[90%] object-contain" />
                </span>
                <span className="truncate max-w-full">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'outfit' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl candy-surface">
            <span className="text-[11px] font-bold text-[#2E5FC4] shrink-0">配色</span>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {OUTFIT_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    onChangeAvatar({ ...avatar, outfitColor: c });
                  }}
                  style={{ backgroundColor: c }}
                  className={`w-5.5 h-5.5 rounded-full border-2 cursor-pointer ${
                    avatar.outfitColor.toUpperCase() === c.toUpperCase()
                      ? 'border-white scale-115 ring-2 ring-[#2B82FF]'
                      : 'border-white/90'
                  }`}
                  aria-label={`服饰颜色 ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {OUTFIT_OPTIONS.map((opt) => {
              const active = !avatar.customLayers?.body && avatar.outfitStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    onChangeAvatar({
                      ...avatar,
                      outfitStyle: opt.id,
                      customLayers: avatar.customLayers ? { ...avatar.customLayers, body: undefined } : undefined,
                    });
                  }}
                  className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-2xl text-[10px] font-bold cursor-pointer ${
                    active ? 'candy-card-active' : 'candy-card'
                  }`}
                >
                  <span className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/95 shadow-inner">
                    <img src={opt.thumb} alt={opt.label} referrerPolicy="no-referrer" className="max-w-full max-h-full object-contain" />
                  </span>
                  <span className="truncate max-w-full">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-2.5 rounded-2xl candy-surface">
            <div className="text-[10px] font-bold text-[#6481BE] mb-1.5">自定义 PNG 替换图层</div>
            <div className="grid grid-cols-3 gap-1.5">
              {CUSTOM_LAYER_SLOTS.map((slot) => {
                const hasCustom = Boolean(avatar.customLayers?.[slot.key]);
                return (
                  <div key={slot.key} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => triggerCustomLayerUpload(slot.key)}
                      className={`flex-1 h-8 inline-flex items-center justify-center gap-1 px-2 rounded-full text-[10px] font-bold cursor-pointer ${
                        hasCustom ? 'candy-btn-warm' : 'candy-btn-soft'
                      }`}
                    >
                      <Upload className="w-3 h-3 shrink-0" />
                      <span>{hasCustom ? `已换${slot.label}` : `换${slot.label}`}</span>
                    </button>
                    {hasCustom && (
                      <button
                        type="button"
                        onClick={() => clearCustomLayer(slot.key)}
                        aria-label={`还原${slot.label}`}
                        className="w-7 h-7 candy-icon-btn flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // Portrait Mobile Game Initial Title + Character Studio
  // =========================================================================
  if (isInitialLobby) {
    return (
      <div className="absolute inset-0 z-50 candy-sky-bg flex flex-col overflow-hidden">
        {/* Top Game Title Crest & Quick Utility Pebbles */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 36 36" className="w-9 h-9 candy-star-glow shrink-0" aria-hidden="true">
              <defs>
                <linearGradient id="kokoLogoGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#2783FF" />
                  <stop offset="55%" stopColor="#25AEE2" />
                  <stop offset="100%" stopColor="#2BCBA4" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="32" height="32" rx="11" fill="url(#kokoLogoGrad)" stroke="#FFFFFF" strokeWidth="3" />
              <path
                d="M18 8.2l2.45 5.1 5.6.82-4.05 3.95.95 5.58L18 21.02l-4.95 2.63.95-5.58-4.05-3.95 5.6-.82L18 8.2z"
                fill="#FFD147"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight text-[#1A49B2] leading-none">
                KokoSpace
              </h1>
              <p className="text-[11px] font-bold text-[#5274BE] mt-0.5">Q 版多人共看影院</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={randomizeAvatar}
              className="w-10 h-10 candy-icon-btn flex items-center justify-center cursor-pointer"
              title="随机搭配"
              aria-label="随机搭配"
            >
              <Dices className="w-4.5 h-4.5 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={resetDefaultAvatar}
              className="w-10 h-10 candy-icon-btn flex items-center justify-center cursor-pointer"
              title="恢复默认"
              aria-label="恢复默认"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Hero Avatar Showcase Pedestal */}
        <div className="px-4 py-2 flex flex-col items-center gap-2.5 shrink-0">
          <div
            data-testid="avatar-preview-stage"
            className="w-[188px] h-[188px] rounded-[32px] bg-white border-[4px] border-white shadow-[0_0_0_1.5px_rgba(173,195,246,0.85),0_7px_0_#B7C8F3,0_16px_28px_rgba(64,94,178,0.22)] overflow-hidden flex items-center justify-center"
          >
            <AvatarPreviewCanvas
              avatar={avatar}
              name={name}
              size={184}
              dir={previewDir}
              previewMode={previewMode}
              showStudioBackdrop
            />
          </div>

          {/* Compact Turn & Pose Strip */}
          <div className="w-full max-w-[330px] flex items-center gap-2">
            <SlidingTabTrack
              ariaLabel="预览朝向"
              activeId={previewDir}
              onChange={setPreviewDir}
              padPx={2}
              trackClassName="flex-1 candy-tab-track rounded-full"
              buttonBaseClassName="py-1 text-[11px] font-bold"
              items={DIR_OPTIONS.map((d) => ({ id: d.id, content: d.label }))}
            />
            <SlidingTabTrack
              ariaLabel="预览动作"
              activeId={previewMode}
              onChange={setPreviewMode}
              padPx={2}
              trackClassName="flex-1 candy-tab-track rounded-full"
              buttonBaseClassName="py-1 text-[11px] font-bold"
              items={POSE_OPTIONS.map((m) => ({ id: m.id, content: m.label }))}
            />
          </div>
        </div>

        {/* Lower Wardrobe Sheet + Thumb-Zone START CTA */}
        <div className="flex-1 min-h-0 mt-1 candy-sheet flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
            {wardrobeBody}
          </div>
          <div className="px-4 py-3 pb-safe bg-[#EFF5FF] border-t border-[#DCE7FC] shrink-0">
            <button
              type="button"
              data-start="true"
              onClick={() => {
                playActionSfx();
                onSaveAndEnter();
              }}
              className="w-full h-12 rounded-full candy-btn-start text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4.5 h-4.5 stroke-[2.6]" />
              <span>开始进入共看空间</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handlePopTabChange = (nextTab: WardrobeTab) => {
    setActiveTab(nextTab);
    setSwatchKind(getDefaultSwatchKindForTab(nextTab));
  };

  // =========================================================================
  // In-Game Slide-Up Wardrobe Bottom Sheet
  // =========================================================================
  return (
    <MobileBottomSheet
      title="角色换装"
      subtitle="实时同步 · 房间可见"
      icon={<UserCog className="w-4.5 h-4.5 text-white" />}
      popIcon="navWardrobe"
      height="tall"
      onClose={() => onClose?.()}
      headerRight={
        <>
          <button
            type="button"
            onClick={randomizeAvatar}
            className="w-9 h-9 candy-icon-btn flex items-center justify-center cursor-pointer"
            title="随机搭配"
            aria-label="随机搭配"
          >
            <Dices className="w-4 h-4 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={resetDefaultAvatar}
            className="w-9 h-9 candy-icon-btn flex items-center justify-center cursor-pointer"
            title="默认形象"
            aria-label="默认形象"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </>
      }
      footer={
        <button
          type="button"
          onClick={() => {
            playActionSfx();
            onSaveAndEnter();
          }}
          className="relative overflow-hidden w-full h-12 rounded-full candy-btn-start text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          {isPop && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 inset-y-0 flex items-center opacity-85"
            >
              <svg viewBox="0 0 44 44" className="w-10 h-10">
                <polygon points="18,44 38,0 44,0 26,44" fill="#111622" fillOpacity="0.9" />
                <polygon points="4,44 24,0 32,0 12,44" fill="#111622" fillOpacity="0.16" />
              </svg>
            </span>
          )}
          <Check className="relative z-10 w-4.5 h-4.5 stroke-[3]" />
          <span className="relative z-10">保存并应用形象</span>
        </button>
      }
    >
      {isPop ? (
        <PopWardrobeStudio
          name={name}
          avatar={avatar}
          previewDir={previewDir}
          previewMode={previewMode}
          activeTab={activeTab}
          swatchKind={swatchKind}
          fileInputRef={fileInputRef}
          onChangeName={onChangeName}
          onChangeAvatar={onChangeAvatar}
          onChangePose={setPreviewMode}
          onChangeTab={handlePopTabChange}
          onChangeSwatchKind={setSwatchKind}
          onApplyPreset={applyThemePreset}
          onTriggerCustomUpload={triggerCustomLayerUpload}
          onClearCustomLayer={clearCustomLayer}
          onCustomLayerFile={handleCustomLayerFile}
        />
      ) : (
        <div className="p-4 space-y-3.5">
          {/* Compact Horizontal Preview Strip */}
          <div className="p-3 rounded-3xl candy-surface flex items-center gap-3">
            <div
              data-testid="avatar-preview-stage"
              className="w-24 h-24 rounded-2xl bg-white border-[3px] border-white shadow-sm overflow-hidden flex items-center justify-center shrink-0"
            >
              <AvatarPreviewCanvas
                avatar={avatar}
                name={name}
                size={92}
                dir={previewDir}
                previewMode={previewMode}
                showStudioBackdrop
              />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <SlidingTabTrack
                ariaLabel="预览朝向"
                activeId={previewDir}
                onChange={setPreviewDir}
                padPx={2}
                buttonBaseClassName="py-1 text-[11px] font-bold"
                items={DIR_OPTIONS.map((d) => ({ id: d.id, content: d.label }))}
              />
              <SlidingTabTrack
                ariaLabel="预览动作"
                activeId={previewMode}
                onChange={setPreviewMode}
                padPx={2}
                buttonBaseClassName="py-1 text-[11px] font-bold"
                items={POSE_OPTIONS.map((m) => ({ id: m.id, content: m.label }))}
              />
            </div>
          </div>

          {wardrobeBody}
        </div>
      )}
    </MobileBottomSheet>
  );
};

interface PopWardrobeStudioProps {
  name: string;
  avatar: AvatarConfig;
  previewDir: WardrobeDirection;
  previewMode: PreviewPoseMode;
  activeTab: WardrobeTab;
  swatchKind: WardrobeSwatchKind;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onChangeName: (name: string) => void;
  onChangeAvatar: (avatar: AvatarConfig) => void;
  onChangePose: (pose: PreviewPoseMode) => void;
  onChangeTab: (tab: WardrobeTab) => void;
  onChangeSwatchKind: (kind: WardrobeSwatchKind) => void;
  onApplyPreset: (preset: (typeof THEME_PRESETS)[number]) => void;
  onTriggerCustomUpload: (slot: keyof CustomAvatarLayers) => void;
  onClearCustomLayer: (slot: keyof CustomAvatarLayers) => void;
  onCustomLayerFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const PopWardrobeTile: React.FC<{
  label: string;
  thumb: string;
  active: boolean;
  onClick: () => void;
  thumbBgClass?: string;
}> = ({ label, thumb, active, onClick, thumbBgClass = 'bg-white' }) => {
  const palette = usePopSheetPalette();
  const uid = useId().replace(/:/g, '');
  const cornerGradId = `ward-tile-corner-${uid}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="relative overflow-hidden flex flex-col items-center gap-0.5 pt-2 pb-1.5 px-0.5 rounded-[12px] bg-white cursor-pointer transition-transform duration-120 hover:-translate-y-0.5 active:translate-y-0.5"
      style={
        active
          ? {
              border: `2.4px solid ${palette.cardActiveBorder}`,
              boxShadow: `0 0 0 1.5px #111622, 0 2.5px 0 #111622`,
            }
          : {
              border: '1.8px solid #111622',
              boxShadow: '0 2px 0 rgba(17, 22, 34, 0.12)',
            }
      }
    >
      {/* Top-left corner accent: bold notched dark-ink badge when active, soft merged gradient when idle */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute top-0 left-0 w-[18px] h-[18px]"
      >
        <defs>
          <linearGradient id={cornerGradId} x1="2" y1="2" x2="12" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? palette.tabRim : palette.idleSlashA} stopOpacity={active ? 0.98 : 0.72} />
            <stop offset="65%" stopColor={palette.idleSlashB} stopOpacity={active ? 0.85 : 0.36} />
            <stop offset="100%" stopColor={palette.idleSlashB} stopOpacity="0" />
          </linearGradient>
        </defs>
        {active ? (
          <>
            <polygon points="0,0 18,0 0,18" fill="#111622" />
            <polygon points="0,0 12.5,0 0,12.5" fill={palette.tabRim} />
          </>
        ) : (
          <polygon points="0,0 20,0 0,20" fill={`url(#${cornerGradId})`} />
        )}
      </svg>

      <span
        className={`relative z-10 w-[44px] h-[44px] flex items-center justify-center rounded-[10px] ${thumbBgClass}`}
      >
        <img
          src={thumb}
          alt={label}
          referrerPolicy="no-referrer"
          className="max-w-full max-h-full object-contain"
        />
      </span>
      <span className="relative z-10 text-[9.5px] font-black tracking-[-0.02em] text-[#111622] truncate max-w-full leading-tight">
        {label}
      </span>
    </button>
  );
};

const PopWardrobeStudio: React.FC<PopWardrobeStudioProps> = ({
  name,
  avatar,
  previewDir,
  previewMode,
  activeTab,
  swatchKind,
  fileInputRef,
  onChangeName,
  onChangeAvatar,
  onChangePose,
  onChangeTab,
  onChangeSwatchKind,
  onApplyPreset,
  onTriggerCustomUpload,
  onClearCustomLayer,
  onCustomLayerFile,
}) => {
  const palette = usePopSheetPalette();
  const uid = useId().replace(/:/g, '');
  const stageCornerId = `pop-ward-stage-corner-${uid}`;
  const stageDotsId = `pop-ward-stage-dots-${uid}`;

  const swatchConfig =
    swatchKind === 'hair'
      ? {
          label: '发色',
          palette: HAIR_PALETTE,
          selected: avatar.hairColor,
          ariaPrefix: '发色',
          onSelect: (c: string) => onChangeAvatar({ ...avatar, hairColor: c }),
        }
      : swatchKind === 'outfit'
        ? {
            label: '衣色',
            palette: OUTFIT_PALETTE,
            selected: avatar.outfitColor,
            ariaPrefix: '服饰颜色',
            onSelect: (c: string) => onChangeAvatar({ ...avatar, outfitColor: c }),
          }
        : {
            label: '肤色',
            palette: SKIN_PALETTE,
            selected: avatar.skinColor,
            ariaPrefix: '肤色',
            onSelect: (c: string) => onChangeAvatar({ ...avatar, skinColor: c }),
          };

  return (
    <div className="px-2.5 pt-2 pb-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={onCustomLayerFile}
        className="hidden"
      />

      <div className="grid grid-cols-[118px_minmax(0,1fr)] min-[420px]:grid-cols-[136px_minmax(0,1fr)] gap-2 items-stretch">
        {/* ===============================================================
            LEFT COLUMN: Full-Height Character Studio Card
           =============================================================== */}
        <div className="relative overflow-hidden rounded-[20px] border-[2.2px] border-[#111622] bg-white shadow-[0_3px_0_rgba(17,22,34,0.16)] flex flex-col items-center justify-between pt-2 pb-3 px-1">
          {/* Comic Backdrop Texture (Merged corner gradient + star watermark + sparkles + slashes) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 140 360"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute inset-0 w-full h-full"
          >
            <defs>
              <linearGradient id={stageCornerId} x1="4" y1="4" x2="26" y2="26" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={palette.idleSlashA} stopOpacity="0.95" />
                <stop offset="52%" stopColor={palette.idleSlashB} stopOpacity="0.65" />
                <stop offset="100%" stopColor={palette.idleSlashB} stopOpacity="0" />
              </linearGradient>
              <pattern id={stageDotsId} width="10" height="10" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="1.4" fill="#CBD5E1" fillOpacity="0.38" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="140" height="130" fill={`url(#${stageDotsId})`} opacity="0.65" />
            {/* Faint giant star silhouette behind chibi preview */}
            <path
              d="M70 116 L86 158 L130 161 L95 188 L106 232 L70 208 L34 232 L45 188 L10 161 L54 158 Z"
              fill="#EFF3F9"
              fillOpacity="0.72"
            />
            <polygon points="0,0 44,0 0,44" fill={`url(#${stageCornerId})`} />
            {/* Bottom-right diagonal speed slashes matching mockup */}
            <polygon points="88,360 122,324 134,324 100,360" fill={palette.bandAccentSlash} fillOpacity="0.72" />
            <polygon points="108,360 140,326 140,340 120,360" fill={palette.idleSlashA} fillOpacity="0.85" />
          </svg>

          {/* Subtle Pose Cycle Pill (待机 / 行走 / 举起) */}
          <div className="relative z-20 w-full flex items-center justify-end pr-0.5">
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                onChangePose(getNextPreviewPose(previewMode));
              }}
              aria-label={`切换动作（当前：${getPreviewPoseLabel(previewMode)}）`}
              title="点击切换待机 / 行走 / 举起"
              className="px-2 py-0.5 rounded-full bg-white/95 border-[1.6px] border-[#111622] text-[9.5px] font-black text-[#111622] shadow-[0_1.5px_0_#111622] cursor-pointer hover:brightness-95 active:translate-y-0.5"
            >
              {getPreviewPoseLabel(previewMode)}
            </button>
          </div>

          {/* Floating Character Showcase + Pedestal Ellipse + Compact Nickname Pill */}
          <div className="relative z-10 flex flex-col items-center my-auto pb-2">
            <div
              data-testid="avatar-preview-stage"
              className="relative flex flex-col items-center justify-center"
            >
              {/* Playful corner star & plus accents */}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="pointer-events-none absolute -left-0.5 bottom-7 w-4 h-4 z-20"
              >
                <path
                  d="M10 1 Q11.5 8.5 19 10 Q11.5 11.5 10 19 Q8.5 11.5 1 10 Q8.5 8.5 10 1 Z"
                  fill={palette.sparkleLight}
                  stroke="#111622"
                  strokeWidth="1.4"
                />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="pointer-events-none absolute right-0 top-1 w-3.5 h-3.5 z-0"
              >
                <path
                  d="M8 2 V14 M2 8 H14"
                  stroke={palette.cardSparkle}
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>

              <div className="relative z-10">
                <AvatarPreviewCanvas
                  avatar={avatar}
                  name={name}
                  size={112}
                  dir={previewDir}
                  previewMode={previewMode}
                  showStudioBackdrop={false}
                  hideName
                  characterZoom={1.38}
                  originYRatio={0.68}
                />
              </div>

              {/* Clean layered studio pedestal ellipse anchored right under the feet */}
              <div
                aria-hidden="true"
                className="relative z-0 -mt-[24px] w-[88px] h-[18px] rounded-full bg-[#E5ECF4] border border-[#D4DFEC] flex items-center justify-center shadow-[0_2px_6px_rgba(15,23,42,0.08)]"
              >
                <div className="w-[62px] h-[9px] rounded-full bg-[#D5DFEB]" />
              </div>
            </div>

            {/* Compact Nickname Edit Pill */}
            <input
              type="text"
              maxLength={24}
              value={name}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="输入昵称"
              aria-label="玩家昵称"
              className="mt-2.5 w-[100px] min-[420px]:w-[114px] h-[25px] px-2 rounded-full bg-[#F5F8FC] border-[1.6px] border-[#111622]/25 focus:border-[#111622] text-[10px] font-black text-center text-[#111622] outline-none transition-colors"
            />
          </div>
        </div>

        {/* ===============================================================
            RIGHT COLUMN: 4-Tab Bar + White Selector Card + Bottom Swatches
           =============================================================== */}
        <div className="min-w-0 flex flex-col gap-2">
          {/* 4-Tab Wardrobe Bar with Corner Star Accent */}
          <div className="relative">
            <SlidingTabTrack
              ariaLabel="换装分类切换"
              activeId={activeTab}
              onChange={onChangeTab}
              buttonBaseClassName="py-1.5 text-[11.5px] font-black"
              items={[
                { id: 'preset', content: '套装' },
                { id: 'hair', content: '发型' },
                { id: 'eyes', content: '五官' },
                { id: 'outfit', content: '穿搭' },
              ]}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="pointer-events-none absolute -top-1.5 -right-1 z-20 w-[18px] h-[18px]"
            >
              <path
                d="M10 1.5 L12.4 7.2 L18.5 7.8 L13.8 11.8 L15.2 17.8 L10 14.5 L4.8 17.8 L6.2 11.8 L1.5 7.8 L7.6 7.2 Z"
                fill={palette.bandAccentSlash}
                stroke="#111622"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Rounded White Selector Grid Card + Docked Swatch Row */}
          <div className="flex-1 min-h-0 flex flex-col rounded-[20px] border-[2.2px] border-[#111622] bg-white shadow-[0_3px_0_rgba(17,22,34,0.16)] overflow-hidden">
            {/* Scrollable 3x3 Grid Region */}
            <div className="flex-1 min-h-0 max-h-[304px] overflow-y-auto overscroll-contain p-1.5 space-y-2">
              {activeTab === 'preset' && (
                <div className="grid grid-cols-3 gap-1">
                  {THEME_PRESETS.map((preset) => {
                    const isActive =
                      !avatar.customLayers &&
                      avatar.hairStyle === preset.hairStyle &&
                      avatar.eyeStyle === preset.eyeStyle &&
                      avatar.outfitStyle === preset.outfitStyle;
                    return (
                      <PopWardrobeTile
                        key={preset.id}
                        label={preset.label}
                        thumb={preset.thumb}
                        active={isActive}
                        onClick={() => onApplyPreset(preset)}
                      />
                    );
                  })}
                </div>
              )}

              {activeTab === 'hair' && (
                <div className="grid grid-cols-3 gap-1">
                  {HAIR_OPTIONS.map((opt) => {
                    const active = !avatar.customLayers?.hairCap && avatar.hairStyle === opt.id;
                    return (
                      <PopWardrobeTile
                        key={opt.id}
                        label={opt.label}
                        thumb={opt.thumb}
                        active={active}
                        onClick={() => {
                          playTapSfx();
                          onChangeAvatar({
                            ...avatar,
                            hairStyle: opt.id,
                            customLayers: avatar.customLayers
                              ? { ...avatar.customLayers, hairCap: undefined }
                              : undefined,
                          });
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {activeTab === 'eyes' && (
                <div className="grid grid-cols-3 gap-1">
                  {EYE_OPTIONS.map((opt) => {
                    const active = !avatar.customLayers?.head && avatar.eyeStyle === opt.id;
                    return (
                      <PopWardrobeTile
                        key={opt.id}
                        label={opt.label}
                        thumb={opt.thumb}
                        active={active}
                        thumbBgClass="bg-[#FFF4EB]"
                        onClick={() => {
                          playTapSfx();
                          onChangeAvatar({
                            ...avatar,
                            eyeStyle: opt.id,
                            customLayers: avatar.customLayers
                              ? { ...avatar.customLayers, head: undefined }
                              : undefined,
                          });
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {activeTab === 'outfit' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-1">
                    {OUTFIT_OPTIONS.map((opt) => {
                      const active = !avatar.customLayers?.body && avatar.outfitStyle === opt.id;
                      return (
                        <PopWardrobeTile
                          key={opt.id}
                          label={opt.label}
                          thumb={opt.thumb}
                          active={active}
                          onClick={() => {
                            playTapSfx();
                            onChangeAvatar({
                              ...avatar,
                              outfitStyle: opt.id,
                              customLayers: avatar.customLayers
                                ? { ...avatar.customLayers, body: undefined }
                                : undefined,
                            });
                          }}
                        />
                      );
                    })}
                  </div>

                  {/* Custom PNG Layer Replacement Strip */}
                  <div className="p-2 rounded-[14px] border-[1.6px] border-[#111622]/20 bg-[#F8FAFC]">
                    <div className="text-[10px] font-bold text-[#5C697A] mb-1.5">自定义 PNG 替换图层</div>
                    <div className="grid grid-cols-3 gap-1">
                      {CUSTOM_LAYER_SLOTS.map((slot) => {
                        const hasCustom = Boolean(avatar.customLayers?.[slot.key]);
                        return (
                          <div key={slot.key} className="flex items-center gap-0.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onTriggerCustomUpload(slot.key)}
                              className={`flex-1 h-7 inline-flex items-center justify-center gap-0.5 px-1.5 rounded-full text-[9.5px] font-extrabold cursor-pointer truncate ${
                                hasCustom ? 'candy-btn-warm' : 'candy-btn-soft'
                              }`}
                            >
                              <Upload className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{hasCustom ? `已换${slot.label}` : `换${slot.label}`}</span>
                            </button>
                            {hasCustom && (
                              <button
                                type="button"
                                onClick={() => onClearCustomLayer(slot.key)}
                                aria-label={`还原${slot.label}`}
                                className="w-6 h-6 candy-icon-btn flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Docked Bottom Swatch Strip (matching reference 肤色 bar, with 肤/发/衣 switch) */}
            <div className="shrink-0 border-t-[2px] border-[#111622]/15 bg-[#FAFCFF] px-2 py-2 flex items-center justify-between gap-1">
              <div className="flex items-center gap-0.5 shrink-0">
                {(
                  [
                    { id: 'skin' as const, short: '肤色', compact: '肤' },
                    { id: 'hair' as const, short: '发色', compact: '发' },
                    { id: 'outfit' as const, short: '衣色', compact: '衣' },
                  ] as const
                ).map((item) => {
                  const selected = swatchKind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        onChangeSwatchKind(item.id);
                      }}
                      aria-pressed={selected}
                      className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black cursor-pointer transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#111622] text-white'
                          : 'text-[#5C697A] hover:text-[#111622] hover:bg-[#E9EEF5]'
                      }`}
                    >
                      {selected ? item.short : item.compact}
                    </button>
                  );
                })}
              </div>

              <div
                className={
                  swatchKind === 'skin'
                    ? 'flex items-center gap-1 flex-nowrap justify-end pr-0.5'
                    : 'grid grid-cols-5 gap-1.5 justify-items-center pr-0.5'
                }
              >
                {swatchConfig.palette.map((c) => {
                  const isSelected = swatchConfig.selected.toUpperCase() === c.toUpperCase();
                  const sizeCls = 'w-[17px] h-[17px]';
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        swatchConfig.onSelect(c);
                      }}
                      style={{
                        backgroundColor: c,
                        ...(isSelected ? { boxShadow: `0 0 0 1.5px #FFFFFF, 0 0 0 3.2px ${palette.tabRim}` } : {}),
                      }}
                      className={`${sizeCls} rounded-full border-[1.4px] cursor-pointer transition-transform ${
                        isSelected
                          ? 'border-white scale-110'
                          : 'border-[#111622]/18 hover:scale-105'
                      }`}
                      aria-label={`${swatchConfig.ariaPrefix} ${c}`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

