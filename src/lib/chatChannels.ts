import type { AvatarConfig, ChatChannel, ChatMessage, PlayerState } from '../types/metaverse';

export interface ChatChannelMeta {
  id: ChatChannel;
  shortLabel: string;
  fullLabel: string;
  tagLabel: string;
  placeholder: string;
  emptyHint: string;
}

export const CHAT_CHANNELS: readonly ChatChannelMeta[] = [
  {
    id: 'room',
    shortLabel: '内部',
    fullLabel: '内部聊天',
    tagLabel: '内部',
    placeholder: '在房间内部说点什么…',
    emptyHint: '还没有内部聊天，发句话打个招呼吧',
  },
  {
    id: 'global',
    shortLabel: '全体',
    fullLabel: '全体聊天',
    tagLabel: '全体',
    placeholder: '发送全体广播消息…',
    emptyHint: '全体频道暂时安静，来发第一条动态吧',
  },
  {
    id: 'dm',
    shortLabel: '私信',
    fullLabel: '私信',
    tagLabel: '私信',
    placeholder: '发一条私密悄悄话…',
    emptyHint: '私信仅双方可见，选择对象开始聊天',
  },
] as const;

export interface DmRecipient {
  id: string;
  name: string;
  isCompanion?: boolean;
  accentColor?: string;
  avatar?: AvatarConfig;
}

export const DEFAULT_DM_COMPANION: DmRecipient = {
  id: 'npc:sipiqi',
  name: '见习修女',
  isCompanion: true,
  accentColor: '#7C5CFF',
};

export function normalizeChatChannel(raw?: unknown): ChatChannel {
  if (raw === 'global' || raw === 'dm' || raw === 'room') return raw;
  return 'room';
}

export function getChatChannelMeta(channel: ChatChannel): ChatChannelMeta {
  return CHAT_CHANNELS.find((c) => c.id === channel) ?? CHAT_CHANNELS[0];
}

/**
 * Filters chat messages strictly by channel.
 * - 'room': room-internal messages (including legacy messages with undefined channel)
 * - 'global': world-wide / all-room broadcast messages
 * - 'dm': private direct messages involving the local player (or DM system notices)
 */
export function filterMessagesByChannel(
  messages: readonly ChatMessage[],
  channel: ChatChannel,
  localPlayerId: string
): ChatMessage[] {
  return messages.filter((msg) => {
    const ch = normalizeChatChannel(msg.channel);
    if (ch !== channel) return false;
    if (channel === 'dm') {
      if (msg.isSystem) return true;
      return msg.playerId === localPlayerId || msg.targetPlayerId === localPlayerId;
    }
    return true;
  });
}

/**
 * Builds the selectable DM recipient list: all other online players in the room,
 * plus the resident room companion so private messaging always works even solo.
 */
export function resolveDmRecipients(
  players: readonly Pick<PlayerState, 'id' | 'name' | 'avatar'>[],
  localPlayerId: string
): DmRecipient[] {
  const peers: DmRecipient[] = players
    .filter((p) => p.id && p.id !== localPlayerId)
    .map((p) => ({
      id: p.id,
      name: p.name || '旅人',
      accentColor: p.avatar?.hairColor || '#4B7BFF',
      avatar: p.avatar,
    }));
  return [...peers, DEFAULT_DM_COMPANION];
}

/**
 * Resolves the active DM target, falling back cleanly to the first available recipient
 * if the previously selected peer left the room.
 */
export function resolveSelectedDmRecipient(
  recipients: readonly DmRecipient[],
  preferredId: string | null
): DmRecipient {
  if (preferredId) {
    const found = recipients.find((r) => r.id === preferredId);
    if (found) return found;
  }
  return recipients[0] ?? DEFAULT_DM_COMPANION;
}

/**
 * Formats the display sender prefix for a message inside its channel view.
 */
export function formatChatSenderLabel(msg: ChatMessage, localPlayerId: string): string {
  if (msg.isSystem) return msg.playerName || '系统';
  const ch = normalizeChatChannel(msg.channel);
  if (ch === 'dm') {
    if (msg.playerId === localPlayerId) {
      return `你 → ${msg.targetPlayerName || '同伴'}`;
    }
    return `${msg.playerName} → 你`;
  }
  return msg.playerId === localPlayerId ? `${msg.playerName}(我)` : msg.playerName;
}

/**
 * Determines whether a chat message should trigger a public overhead speech bubble.
 * Private DMs stay strictly private and never render over-head bubbles.
 */
export function shouldShowSpeechBubble(msg: Pick<ChatMessage, 'channel' | 'isSystem'>): boolean {
  if (msg.isSystem) return false;
  return normalizeChatChannel(msg.channel) !== 'dm';
}

/**
 * Computes unread message counts per channel relative to the last seen message counts.
 */
export function computeChannelUnreadCounts(
  messages: readonly ChatMessage[],
  seenCounts: Record<ChatChannel, number>,
  activeChannel: ChatChannel | null,
  localPlayerId: string
): Record<ChatChannel, number> {
  const out: Record<ChatChannel, number> = { room: 0, global: 0, dm: 0 };
  for (const ch of ['room', 'global', 'dm'] as const) {
    if (ch === activeChannel) {
      out[ch] = 0;
      continue;
    }
    const total = filterMessagesByChannel(messages, ch, localPlayerId).length;
    out[ch] = Math.max(0, total - Math.max(0, seenCounts[ch] ?? 0));
  }
  return out;
}

const FALLBACK_AVATAR_COLORS = [
  '#4B7BFF',
  '#7C5CFF',
  '#1CB5B8',
  '#F2749B',
  '#F59E42',
  '#43A8F5',
] as const;

export interface ResolvedSenderAvatar {
  avatar?: AvatarConfig;
  isCompanion: boolean;
  isHost: boolean;
  accentColor: string;
  initial: string;
}

/**
 * Formats a Unix epoch timestamp (ms) into crisp HH:mm for game chat bubbles.
 */
export function formatChatTimestamp(createdAt: number): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return '';
  const d = new Date(createdAt);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Returns true when two consecutive chat messages are far enough apart
 * to warrant a subtle centered timestamp divider (default: 3 minutes).
 */
export function shouldShowTimeDivider(
  prevCreatedAt: number | null | undefined,
  currCreatedAt: number,
  gapMs = 180_000
): boolean {
  if (!Number.isFinite(currCreatedAt) || currCreatedAt <= 0) return false;
  if (prevCreatedAt == null || !Number.isFinite(prevCreatedAt) || prevCreatedAt <= 0) {
    return false;
  }
  return currCreatedAt - prevCreatedAt >= gapMs;
}

/**
 * Picks a stable fallback pastel color & single-character initial for any speaker name/id.
 */
export function getDeterministicAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_AVATAR_COLORS[hash % FALLBACK_AVATAR_COLORS.length];
}

export function getSenderInitial(name?: string): string {
  const clean = (name || '').trim();
  if (!clean) return '旅';
  return Array.from(clean)[0] ?? '旅';
}

/**
 * Resolves live character avatar metadata for any chat message sender:
 * - Local player -> uses live `localAvatar` (reflects instant wardrobe changes)
 * - Resident companion (`npc:sipiqi`) -> flagged with `isCompanion: true`
 * - Online room peer -> uses live `PlayerState.avatar` & `isHost`
 * - Departed player -> deterministic pastel color + initial fallback
 */
export function resolveMessageSenderAvatar(
  msg: Pick<ChatMessage, 'playerId' | 'playerName' | 'isSystem'>,
  players: readonly Pick<PlayerState, 'id' | 'name' | 'avatar' | 'isHost'>[],
  localPlayerId: string,
  localAvatar?: AvatarConfig
): ResolvedSenderAvatar {
  const isCompanion = msg.playerId === DEFAULT_DM_COMPANION.id;
  const matchedPlayer = players.find((p) => p.id === msg.playerId);

  if (isCompanion) {
    return {
      isCompanion: true,
      isHost: false,
      accentColor: DEFAULT_DM_COMPANION.accentColor || '#7C5CFF',
      initial: '修',
    };
  }

  if (msg.playerId === localPlayerId) {
    const resolvedAvatar = localAvatar ?? matchedPlayer?.avatar;
    return {
      avatar: resolvedAvatar,
      isCompanion: false,
      isHost: Boolean(matchedPlayer?.isHost),
      accentColor: resolvedAvatar?.hairColor || '#4B7BFF',
      initial: getSenderInitial(msg.playerName),
    };
  }

  if (matchedPlayer) {
    return {
      avatar: matchedPlayer.avatar,
      isCompanion: false,
      isHost: Boolean(matchedPlayer.isHost),
      accentColor: matchedPlayer.avatar?.hairColor || getDeterministicAvatarColor(msg.playerId),
      initial: getSenderInitial(matchedPlayer.name || msg.playerName),
    };
  }

  return {
    isCompanion: false,
    isHost: false,
    accentColor: getDeterministicAvatarColor(msg.playerId || msg.playerName || 'guest'),
    initial: getSenderInitial(msg.playerName),
  };
}

