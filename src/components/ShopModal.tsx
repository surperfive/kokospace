import React, { useMemo, useState } from 'react';
import { Check, Coins, Gift, ShoppingBag, Sparkles } from 'lucide-react';
import type { AvatarConfig } from '../types/metaverse';
import {
  DAILY_CHECKIN_REWARD,
  canClaimDailyReward,
  getShopItemsByCategory,
  getTodayDateKey,
  type ShopCategory,
  type ShopItem,
  type ShopState,
} from '../lib/shopCatalog';
import { MobileBottomSheet } from './MobileBottomSheet';
import { playActionSfx, playTapSfx } from '../lib/mobileGameSfx';

interface ShopModalProps {
  isOpen: boolean;
  shopState: ShopState;
  currentAvatar: AvatarConfig;
  onClaimDaily: () => void;
  onBuyItem: (item: ShopItem) => void;
  onEquipOutfit: (item: ShopItem) => void;
  onUseReaction: (item: ShopItem) => void;
  onPlaceFurniture: (item: ShopItem) => void;
  onClose: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{ id: ShopCategory; label: string }> = [
  { id: 'outfit', label: '套装穿搭' },
  { id: 'reaction', label: '特效表情' },
  { id: 'furniture', label: '房间好物' },
];

const RARITY_META: Record<ShopItem['rarity'], { label: string; cls: string }> = {
  classic: { label: '精选', cls: 'bg-[#E5EEFF] text-[#3563C8]' },
  rare: { label: '稀有', cls: 'bg-[#EDE7FF] text-[#6B4CE6]' },
  limited: { label: '限定', cls: 'bg-[#FFE8F0] text-[#D93D76]' },
};

export const ShopModal: React.FC<ShopModalProps> = ({
  isOpen,
  shopState,
  currentAvatar,
  onClaimDaily,
  onBuyItem,
  onEquipOutfit,
  onUseReaction,
  onPlaceFurniture,
  onClose,
}) => {
  const [category, setCategory] = useState<ShopCategory>('outfit');
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const canClaimToday = canClaimDailyReward(shopState, todayKey);
  const items = useMemo(() => getShopItemsByCategory(category), [category]);
  const ownedSet = useMemo(() => new Set(shopState.ownedIds), [shopState.ownedIds]);

  if (!isOpen) return null;

  const isOutfitEquipped = (item: ShopItem): boolean => {
    if (!item.outfit) return false;
    return (
      currentAvatar.outfitStyle === item.outfit.outfitStyle &&
      currentAvatar.hairStyle === item.outfit.hairStyle
    );
  };

  return (
    <MobileBottomSheet
      title="星光商店"
      subtitle="穿搭套装 · 互动特效 · 房间装饰好物"
      icon={<ShoppingBag className="w-4.5 h-4.5 text-white" />}
      height="tall"
      onClose={onClose}
      headerRight={
        <div
          className="h-9 px-3 rounded-full bg-gradient-to-r from-[#FFF4D1] to-[#FFE7A3] border border-white shadow-[0_3px_10px_rgba(245,158,11,0.22)] flex items-center gap-1.5"
          title="星光币余额"
        >
          <Coins className="w-4 h-4 text-[#D97706] stroke-[2.4]" />
          <span className="text-xs font-extrabold text-[#92400E] tabular-nums">
            {shopState.coins}
          </span>
        </div>
      }
    >
      {/* Daily Check-in Bonus Strip */}
      <div className="px-3.5 pt-3 pb-2">
        <div className="rounded-2xl p-3 bg-gradient-to-r from-[#EEF4FF] via-[#F2EEFF] to-[#FFF2F8] border border-white shadow-[0_4px_14px_rgba(79,86,216,0.1)] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#4B7BFF] to-[#8B5CF6] text-white flex items-center justify-center shrink-0 shadow-[0_4px_10px_rgba(99,102,241,0.32)]">
              <Gift className="w-4.5 h-4.5 stroke-[2.2]" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#1E47A3] truncate">
                每日观影签到礼
              </div>
              <div className="text-[11px] font-medium text-[#647EB8] truncate">
                领取 +{DAILY_CHECKIN_REWARD} 星光币，点播或欢呼也能攒币
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!canClaimToday}
            onClick={() => {
              playActionSfx();
              onClaimDaily();
            }}
            className={`h-9 px-3.5 rounded-full text-[11px] font-extrabold shrink-0 whitespace-nowrap transition-all ${
              canClaimToday
                ? 'hud-dock-item-active cursor-pointer'
                : 'bg-white/80 text-[#7B92C4] cursor-default'
            }`}
          >
            {canClaimToday ? `领 +${DAILY_CHECKIN_REWARD}` : '今日已签'}
          </button>
        </div>
      </div>

      {/* Category Segmented Tabs */}
      <div className="sticky top-0 z-10 px-3.5 py-2 border-b border-[#DCE7FF] bg-[#F4F8FF]">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full candy-tab-track">
          {CATEGORY_TABS.map((t) => {
            const active = category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playTapSfx();
                  setCategory(t.id);
                }}
                className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  active ? 'hud-dock-item-active' : 'text-[#3968C6]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Column Product Showcase Grid */}
      <div className="p-3.5 grid grid-cols-2 gap-2.5">
        {items.map((item) => {
          const owned = ownedSet.has(item.id);
          const equipped = owned && item.category === 'outfit' && isOutfitEquipped(item);
          const affordable = shopState.coins >= item.price;
          const rarity = RARITY_META[item.rarity];

          return (
            <div
              key={item.id}
              className="rounded-3xl candy-card p-2.5 flex flex-col justify-between gap-2"
            >
              <div>
                {/* Preview Stage */}
                <div className="relative h-24 rounded-2xl bg-gradient-to-b from-[#EDF4FF] to-[#F7F5FF] border border-white/80 flex items-center justify-center overflow-hidden">
                  <span
                    className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold ${rarity.cls}`}
                  >
                    {rarity.label}
                  </span>
                  {owned && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow-xs">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}

                  {item.previewImage ? (
                    <img
                      src={item.previewImage}
                      alt={item.name}
                      draggable={false}
                      className="h-20 w-20 object-contain drop-shadow-[0_6px_10px_rgba(37,88,196,0.22)] select-none"
                    />
                  ) : (
                    <div
                      className={`w-13 h-13 rounded-2xl bg-gradient-to-br ${item.accentGradient} flex items-center justify-center shadow-[0_6px_14px_rgba(79,86,216,0.24)]`}
                    >
                      <span className="text-2xl leading-none select-none">{item.previewEmoji}</span>
                    </div>
                  )}
                </div>

                {/* Title & Subtitle */}
                <div className="mt-2 px-0.5">
                  <div className="text-xs font-extrabold text-[#1D449B] truncate">{item.name}</div>
                  <div className="text-[10px] font-medium text-[#6C85BC] mt-0.5 line-clamp-1">
                    {item.subtitle}
                  </div>
                </div>
              </div>

              {/* Action CTA */}
              {!owned ? (
                <button
                  type="button"
                  onClick={() => {
                    if (affordable) playActionSfx();
                    else playTapSfx();
                    onBuyItem(item);
                  }}
                  className={`w-full h-9 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    affordable
                      ? 'candy-btn-start'
                      : 'bg-[#E8EFFD] text-[#7D94C5]'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">{item.price} 兑换</span>
                </button>
              ) : item.category === 'outfit' ? (
                <button
                  type="button"
                  disabled={equipped}
                  onClick={() => {
                    playActionSfx();
                    onEquipOutfit(item);
                  }}
                  className={`w-full h-9 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all ${
                    equipped
                      ? 'bg-[#E3FBF1] text-[#0E8E61] cursor-default'
                      : 'hud-dock-item-active cursor-pointer'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                      <span>穿戴中</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>一键穿戴</span>
                    </>
                  )}
                </button>
              ) : item.category === 'reaction' ? (
                <button
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    onUseReaction(item);
                  }}
                  className="w-full h-9 rounded-full hud-dock-item-active text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{item.previewEmoji}</span>
                  <span>立即发送</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    onPlaceFurniture(item);
                  }}
                  className="w-full h-9 rounded-full candy-btn-mint text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>放到身边</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </MobileBottomSheet>
  );
};
