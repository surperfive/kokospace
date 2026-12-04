import type { AvatarConfig, FurnitureType } from '../types/metaverse';

export type ShopCategory = 'outfit' | 'reaction' | 'furniture';

export type ShopItemRarity = 'classic' | 'rare' | 'limited';

export interface ShopOutfitPayload {
  hairStyle: AvatarConfig['hairStyle'];
  eyeStyle: AvatarConfig['eyeStyle'];
  outfitStyle: AvatarConfig['outfitStyle'];
  hairColor?: string;
  outfitColor?: string;
}

export interface ShopReactionPayload {
  emoji: string;
  label: string;
}

export interface ShopFurniturePayload {
  furnitureType: FurnitureType;
  sittable?: boolean;
  label: string;
}

export interface ShopItem {
  id: string;
  name: string;
  subtitle: string;
  category: ShopCategory;
  price: number;
  rarity: ShopItemRarity;
  previewImage?: string;
  previewEmoji?: string;
  accentGradient: string;
  outfit?: ShopOutfitPayload;
  reaction?: ShopReactionPayload;
  furniture?: ShopFurniturePayload;
}

export interface ShopState {
  coins: number;
  ownedIds: string[];
  lastCheckInDate: string | null;
}

export const INITIAL_SHOP_COINS = 680;
export const DAILY_CHECKIN_REWARD = 180;
const SHOP_STORAGE_KEY = 'koko_shop_state_v1';

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Outfits (real illustrated packs in /public/assets/avatar-parts/packs)
  {
    id: 'outfit_sailor',
    name: '学院水手套装',
    subtitle: '水手双麻花 + 星空蓝眸 + 学院水手服',
    category: 'outfit',
    price: 180,
    rarity: 'classic',
    previewImage: '/assets/avatar-parts/packs/sailor/body/front_idle_0.png',
    accentGradient: 'from-[#60A5FA] to-[#3B82F6]',
    outfit: {
      hairStyle: 'sailor',
      eyeStyle: 'sailor',
      outfitStyle: 'sailor',
    },
  },
  {
    id: 'outfit_sakura',
    name: '樱粉和风物语',
    subtitle: '樱粉长发 + 樱粉甜眸 + 绯红盘扣裙',
    category: 'outfit',
    price: 260,
    rarity: 'limited',
    previewImage: '/assets/avatar-parts/packs/sakura/body/front_idle_0.png',
    accentGradient: 'from-[#F472B6] to-[#FB7185]',
    outfit: {
      hairStyle: 'sakura',
      eyeStyle: 'sakura',
      outfitStyle: 'sakura',
    },
  },
  {
    id: 'outfit_explorer',
    name: '森林探险家',
    subtitle: '探险护目镜 + 琥珀双眸 + 探险套装',
    category: 'outfit',
    price: 200,
    rarity: 'classic',
    previewImage: '/assets/avatar-parts/packs/explorer/body/front_idle_0.png',
    accentGradient: 'from-[#34D399] to-[#10B981]',
    outfit: {
      hairStyle: 'explorer',
      eyeStyle: 'explorer',
      outfitStyle: 'explorer',
    },
  },
  {
    id: 'outfit_punk',
    name: '霓虹机车朋克',
    subtitle: '朋克护目镜 + 创可贴表情 + 机车夹克',
    category: 'outfit',
    price: 240,
    rarity: 'rare',
    previewImage: '/assets/avatar-parts/packs/punk/body/front_idle_0.png',
    accentGradient: 'from-[#818CF8] to-[#7C3AED]',
    outfit: {
      hairStyle: 'punk',
      eyeStyle: 'punk',
      outfitStyle: 'punk',
    },
  },
  {
    id: 'outfit_wuxia',
    name: '墨韵古风侠客',
    subtitle: '高束长马尾 + 洒脱神采 + 侠客锦袍',
    category: 'outfit',
    price: 280,
    rarity: 'limited',
    previewImage: '/assets/avatar-parts/packs/wuxia/body/front_idle_0.png',
    accentGradient: 'from-[#38BDF8] to-[#6366F1]',
    outfit: {
      hairStyle: 'wuxia',
      eyeStyle: 'punkGrin',
      outfitStyle: 'wuxia',
    },
  },

  // Social Reactions (unlocked into quick-reaction wheel & playable immediately)
  {
    id: 'react_rocket',
    name: '星际火箭起飞',
    subtitle: '全屏瞩目的观影打 Call 特效表情',
    category: 'reaction',
    price: 90,
    rarity: 'rare',
    previewEmoji: '🚀',
    accentGradient: 'from-[#3B82F6] to-[#6366F1]',
    reaction: { emoji: '🚀', label: '起飞啦' },
  },
  {
    id: 'react_boba',
    name: '观影珍珠奶茶',
    subtitle: '递给同桌好友一杯冰甜奶茶',
    category: 'reaction',
    price: 60,
    rarity: 'classic',
    previewEmoji: '🧋',
    accentGradient: 'from-[#F59E0B] to-[#F97316]',
    reaction: { emoji: '🧋', label: '干杯奶茶' },
  },
  {
    id: 'react_guitar',
    name: '舞台电吉他',
    subtitle: '登台演奏时的专属摇滚应援',
    category: 'reaction',
    price: 110,
    rarity: 'rare',
    previewEmoji: '🎸',
    accentGradient: 'from-[#EC4899] to-[#8B5CF6]',
    reaction: { emoji: '🎸', label: '炸场solo' },
  },
  {
    id: 'react_rainbow',
    name: '彩虹心动光波',
    subtitle: '治愈系全屋氛围彩虹气泡',
    category: 'reaction',
    price: 120,
    rarity: 'limited',
    previewEmoji: '🌈',
    accentGradient: 'from-[#38BDF8] to-[#A855F7]',
    reaction: { emoji: '🌈', label: '彩虹应援' },
  },

  // Room Furniture (places right next to player in the room)
  {
    id: 'furn_sofa_coral',
    name: '落日珊瑚双人沙发',
    subtitle: '柔软可入座 · 一键摆放到当前脚边',
    category: 'furniture',
    price: 150,
    rarity: 'classic',
    previewEmoji: '🛋️',
    accentGradient: 'from-[#FB923C] to-[#F97316]',
    furniture: { furnitureType: 'sofa_coral', sittable: true, label: '珊瑚沙发' },
  },
  {
    id: 'furn_beanbag_coral',
    name: '云朵懒人豆袋',
    subtitle: '舒适观影单人坐垫 · 随走随放',
    category: 'furniture',
    price: 100,
    rarity: 'classic',
    previewEmoji: '🟠',
    accentGradient: 'from-[#FBBF24] to-[#F59E0B]',
    furniture: { furnitureType: 'beanbag_coral', sittable: true, label: '懒人豆袋' },
  },
  {
    id: 'furn_lamp_warm',
    name: '暖光氛围落地灯',
    subtitle: '点亮影厅角落的柔和暖光',
    category: 'furniture',
    price: 120,
    rarity: 'rare',
    previewEmoji: '🏮',
    accentGradient: 'from-[#FDE047] to-[#F59E0B]',
    furniture: { furnitureType: 'lamp_warm', sittable: false, label: '暖光落地灯' },
  },
  {
    id: 'furn_plant_fern',
    name: '森系龟背竹盆栽',
    subtitle: '给观影客厅添一抹清新绿意',
    category: 'furniture',
    price: 80,
    rarity: 'classic',
    previewEmoji: '🪴',
    accentGradient: 'from-[#34D399] to-[#059669]',
    furniture: { furnitureType: 'plant_fern', sittable: false, label: '森系绿植' },
  },
];

export const DEFAULT_SHOP_STATE: ShopState = {
  coins: INITIAL_SHOP_COINS,
  ownedIds: [],
  lastCheckInDate: null,
};

export function getShopItemsByCategory(category: ShopCategory): ShopItem[] {
  return SHOP_ITEMS.filter((item) => item.category === category);
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(state: ShopState, todayKey: string): boolean {
  return state.lastCheckInDate !== todayKey;
}

export function claimDailyReward(
  state: ShopState,
  todayKey: string
): { nextState: ShopState; claimed: boolean; reward: number } {
  if (!canClaimDailyReward(state, todayKey)) {
    return { nextState: state, claimed: false, reward: 0 };
  }
  return {
    nextState: {
      ...state,
      coins: state.coins + DAILY_CHECKIN_REWARD,
      lastCheckInDate: todayKey,
    },
    claimed: true,
    reward: DAILY_CHECKIN_REWARD,
  };
}

export function purchaseShopItem(
  state: ShopState,
  itemId: string
): {
  nextState: ShopState;
  ok: boolean;
  reason?: 'not_found' | 'already_owned' | 'insufficient_coins';
  item?: ShopItem;
} {
  const item = SHOP_ITEMS.find((x) => x.id === itemId);
  if (!item) return { nextState: state, ok: false, reason: 'not_found' };
  if (state.ownedIds.includes(item.id)) {
    return { nextState: state, ok: false, reason: 'already_owned', item };
  }
  if (state.coins < item.price) {
    return { nextState: state, ok: false, reason: 'insufficient_coins', item };
  }
  return {
    nextState: {
      ...state,
      coins: state.coins - item.price,
      ownedIds: [...state.ownedIds, item.id],
    },
    ok: true,
    item,
  };
}

export function getOwnedReactionItems(ownedIds: readonly string[]): ShopReactionPayload[] {
  const ownedSet = new Set(ownedIds);
  return SHOP_ITEMS.filter(
    (item): item is ShopItem & { reaction: ShopReactionPayload } =>
      item.category === 'reaction' && Boolean(item.reaction) && ownedSet.has(item.id)
  ).map((item) => item.reaction);
}

export function loadShopState(): ShopState {
  try {
    const raw = localStorage.getItem(SHOP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SHOP_STATE };
    const parsed = JSON.parse(raw) as Partial<ShopState>;
    const coins =
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) && parsed.coins >= 0
        ? Math.floor(parsed.coins)
        : INITIAL_SHOP_COINS;
    const ownedIds = Array.isArray(parsed.ownedIds)
      ? parsed.ownedIds.filter((id): id is string => typeof id === 'string')
      : [];
    const lastCheckInDate =
      typeof parsed.lastCheckInDate === 'string' ? parsed.lastCheckInDate : null;
    return { coins, ownedIds, lastCheckInDate };
  } catch {
    return { ...DEFAULT_SHOP_STATE };
  }
}

export function saveShopState(state: ShopState): void {
  try {
    localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage quota errors */
  }
}
