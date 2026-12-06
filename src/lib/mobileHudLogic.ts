export type SheetId =
  | null
  | 'scene'
  | 'shop'
  | 'queue'
  | 'ai'
  | 'chat'
  | 'avatar'
  | 'pixel'
  | 'docs'
  | 'settings'
  | 'room';

export type ContextCarryHint =
  | { kind: 'screen'; name: string }
  | { kind: 'npc'; name: string }
  | { kind: 'player'; name: string }
  | { kind: 'holding'; name: string }
  | { kind: 'held'; name: string }
  | null;

export interface ContextActionDescriptor {
  id: 'escape' | 'drop' | 'stand' | 'sit' | 'carry' | 'cheer';
  label: string;
  shortLabel: string;
  variant: 'start' | 'next' | 'warm' | 'mint';
  icon: 'drop' | 'stand' | 'sit' | 'carry' | 'cheer';
}

export interface CheerStreakState {
  count: number;
  lastAtMs: number;
}

export interface CheerStreakResult {
  next: CheerStreakState;
  emoji: string;
  label: string;
  badgeText: string | null;
}

/**
 * Single-active-sheet state machine transition for portrait mobile game HUD.
 * Tapping an already-open tab closes it cleanly; tapping another switches immediately.
 */
export function toggleSheet(current: SheetId, target: Exclude<SheetId, null>): SheetId {
  return current === target ? null : target;
}

/**
 * Resolves the primary right-thumb Context Action Orb based on current player state.
 * Priority: held > holding > sitting > nearby seat > nearby carry target > idle cheer.
 */
export function resolveContextAction(input: {
  carryHint: ContextCarryHint;
  nearbySeatLabel: string | null;
  isSitting: boolean;
}): ContextActionDescriptor {
  const { carryHint, nearbySeatLabel, isSitting } = input;

  if (carryHint?.kind === 'held') {
    return {
      id: 'escape',
      label: `从 ${carryHint.name} 身上下来`,
      shortLabel: '下来',
      variant: 'warm',
      icon: 'drop',
    };
  }

  if (carryHint?.kind === 'holding') {
    return {
      id: 'drop',
      label: carryHint.name === '巨幕' ? '放下巨幕' : `放下 ${carryHint.name}`,
      shortLabel: '放下',
      variant: 'warm',
      icon: 'drop',
    };
  }

  if (isSitting) {
    return {
      id: 'stand',
      label: '起身走动',
      shortLabel: '起身',
      variant: 'mint',
      icon: 'stand',
    };
  }

  if (nearbySeatLabel) {
    return {
      id: 'sit',
      label: `坐上 ${nearbySeatLabel}`,
      shortLabel: '坐下',
      variant: 'start',
      icon: 'sit',
    };
  }

  if (carryHint) {
    if (carryHint.kind === 'screen') {
      return {
        id: 'carry',
        label: '扛起巨幕',
        shortLabel: '扛幕',
        variant: 'next',
        icon: 'carry',
      };
    }
    if (carryHint.kind === 'player') {
      return {
        id: 'carry',
        label: `背起 ${carryHint.name}`,
        shortLabel: '背起',
        variant: 'next',
        icon: 'carry',
      };
    }
    return {
      id: 'carry',
      label: `举起 ${carryHint.name}`,
      shortLabel: '举起',
      variant: 'next',
      icon: 'carry',
    };
  }

  return {
    id: 'cheer',
    label: '快捷应援',
    shortLabel: '欢呼',
    variant: 'start',
    icon: 'cheer',
  };
}

/**
 * Computes an ergonomic default camera zoom tailored to portrait mobile game stages
 * as well as expanded wide-screen stages.
 */
export function computePortraitZoom(
  stageWidth: number,
  stageHeight: number,
  hasEmbeddedScreen: boolean
): number {
  const w = Math.max(280, stageWidth);
  const h = Math.max(400, stageHeight);

  if (w <= 540) {
    if (hasEmbeddedScreen) {
      // Illustrated maps are ~1600px wide with a 1080px cinema cutout;
      // 0.34–0.46 fits the arch, sofas, and avatar cleanly inside a 390–440px portrait viewport.
      const fit = (w / 960) * 1.02;
      return Number(Math.max(0.36, Math.min(0.48, fit)).toFixed(2));
    }
    const vectorFit = (w / 560) * 0.96;
    return Number(Math.max(0.58, Math.min(0.76, vectorFit)).toFixed(2));
  }

  if (hasEmbeddedScreen) {
    // Illustrated rooms are ~1600px wide; fill the wide tablet cabinet horizontally
    // so no bare canvas side strips appear while keeping the full stage and sofas visible.
    const wideFit = Math.max(w / 1540, h / 1180);
    return Number(Math.max(0.72, Math.min(0.88, wideFit)).toFixed(2));
  }

  return 0.94;
}

const CHEER_TIERS = [
  { emoji: '✨', label: '开心应援' },
  { emoji: '🎉', label: '全场欢呼' },
  { emoji: '🔥', label: '气氛拉满' },
  { emoji: '💖', label: '心动暴击' },
  { emoji: '👑', label: '超级应援' },
];

/**
 * Builds a playful mobile-game combo streak when tapping the Cheer button rapidly.
 */
export function nextCheerStreak(
  prev: CheerStreakState,
  nowMs: number,
  windowMs = 2400
): CheerStreakResult {
  const withinWindow = prev.count > 0 && nowMs - prev.lastAtMs <= windowMs;
  const count = withinWindow ? prev.count + 1 : 1;
  const tier = CHEER_TIERS[Math.min(count - 1, CHEER_TIERS.length - 1)];
  return {
    next: { count, lastAtMs: nowMs },
    emoji: tier.emoji,
    label: count >= 2 ? `${tier.label} ×${count}` : tier.label,
    badgeText: count >= 2 ? `×${count}` : null,
  };
}

/**
 * Computes unread badge count for the bottom Chat navigation tab.
 */
export function computeUnreadChatCount(
  totalMessages: number,
  seenCount: number,
  isChatOpen: boolean
): number {
  if (isChatOpen) return 0;
  return Math.max(0, totalMessages - Math.max(0, seenCount));
}

/**
 * Selects the latest compact messages for the bottom-left live chat ticker overlay.
 */
export function getVisibleChatTicker<T extends { id: string; text: string }>(
  messages: T[],
  limit = 3
): T[] {
  if (limit <= 0 || messages.length === 0) return [];
  return messages.slice(-limit);
}

export const QUICK_CHAT_PRESETS: readonly string[] = [
  '大家好呀 👋',
  '这部好好看！',
  '一起坐沙发看吧 🛋️',
  '求切下一部 🎬',
  '哈哈哈哈太好笑了 😂',
  '来舞台上一起玩！✨',
];

/**
 * Finds the nearest unoccupied sittable furniture item to a player's world coordinates.
 */
export function findNearestAvailableSeat<
  T extends { id: string; x: number; y: number; sittable?: boolean }
>(
  px: number,
  py: number,
  furniture: readonly T[],
  occupiedSeatIds: ReadonlySet<string> = new Set()
): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (const item of furniture) {
    if (!item.sittable) continue;
    if (occupiedSeatIds.has(item.id)) continue;
    const d = Math.hypot(item.x - px, item.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

/**
 * Computes a live social room level from room interactions (chats + queued videos).
 */
export function computeSocialLevel(chatCount: number, queueCount: number): number {
  const score = Math.max(0, chatCount) + Math.max(0, queueCount) * 2;
  return Math.min(99, 1 + Math.floor(score / 4));
}


