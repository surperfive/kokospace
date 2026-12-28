import React, { useEffect, useRef, useState } from 'react';
import { Dices, Check, X, RotateCcw, Upload, Sparkles, UserCog } from 'lucide-react';
import { AvatarConfig, AvatarPartPluginItem, CustomAvatarLayers } from '../types/metaverse';
import { DEFAULT_AVATAR, HAIR_PALETTE, OUTFIT_PALETTE, SKIN_PALETTE } from '../data/maps';
import { AvatarPreviewCanvas, type PreviewPoseMode } from './AvatarPreviewCanvas';
import { MobileBottomSheet } from './MobileBottomSheet';
import { SlidingTabTrack } from './SlidingTabTrack';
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

type WardrobeTab = 'preset' | 'hair' | 'eyes' | 'outfit';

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
  const [previewDir, setPreviewDir] = useState<'down' | 'left' | 'right' | 'up'>('down');
  const [previewMode, setPreviewMode] = useState<PreviewPoseMode>('idle');
  const [activeTab, setActiveTab] = useState<WardrobeTab>('preset');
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

  // =========================================================================
  // In-Game Slide-Up Wardrobe Bottom Sheet
  // =========================================================================
  return (
    <MobileBottomSheet
      title="角色换装"
      subtitle="实时同步给房间里的所有伙伴"
      icon={<UserCog className="w-4.5 h-4.5 text-white" />}
      popIcon="navWardrobe"
      height="tall"
      onClose={() => onClose?.()}
      headerRight={
        <div className="flex items-center gap-1.5">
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
        </div>
      }
      footer={
        <button
          type="button"
          onClick={() => {
            playActionSfx();
            onSaveAndEnter();
          }}
          className="w-full h-12 rounded-full candy-btn-start text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Check className="w-4.5 h-4.5 stroke-[3]" />
          <span>保存并应用形象</span>
        </button>
      }
    >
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
    </MobileBottomSheet>
  );
};
