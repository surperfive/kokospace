import React, { useEffect, useRef } from 'react';
import { ListVideo, Loader2, Lock, MessageCircle, Send, Sparkles } from 'lucide-react';
import type { AvatarConfig, ChatChannel, ChatMessage, PlayerState } from '../types/metaverse';
import {
  CHAT_CHANNELS,
  type DmRecipient,
  formatChatTimestamp,
  getChatChannelMeta,
  normalizeChatChannel,
  resolveMessageSenderAvatar,
  shouldShowTimeDivider,
} from '../lib/chatChannels';
import { playTapSfx } from '../lib/mobileGameSfx';
import { ChatAvatarBadge } from './ChatAvatarBadge';
import { MobileBottomSheet } from './MobileBottomSheet';

interface DetectedChatVideoLink {
  url: string;
  titleHint?: string;
}

interface MobileChatSheetProps {
  messages: ChatMessage[];
  players: PlayerState[];
  localPlayerId: string;
  localAvatar: AvatarConfig;
  activeChannel: ChatChannel;
  onChangeChannel: (channel: ChatChannel) => void;
  unreadByChannel: Record<ChatChannel, number>;
  dmRecipients: DmRecipient[];
  activeDmRecipient: DmRecipient;
  onSelectDmTarget: (targetId: string) => void;
  chatInput: string;
  onChangeChatInput: (val: string) => void;
  onSubmitChat: (e: React.FormEvent) => void;
  onSendQuickPhrase: (phrase: string) => void;
  quickPhrases: readonly string[];
  chatEnqueueing: boolean;
  chatVideoLink: DetectedChatVideoLink | null;
  onClose: () => void;
}

const CHANNEL_SEND_BTN_CLASS: Record<ChatChannel, string> = {
  room: 'game-chat-send-room',
  global: 'game-chat-send-global',
  dm: 'game-chat-send-dm',
};

const CHANNEL_MY_BUBBLE_CLASS: Record<ChatChannel, string> = {
  room: 'game-chat-bubble-me-room',
  global: 'game-chat-bubble-me-global',
  dm: 'game-chat-bubble-me-dm',
};

const CHANNEL_PEER_BUBBLE_CLASS: Record<ChatChannel, string> = {
  room: 'game-chat-bubble-peer',
  global: 'game-chat-bubble-peer-global',
  dm: 'game-chat-bubble-peer-dm',
};

export const MobileChatSheet: React.FC<MobileChatSheetProps> = ({
  messages,
  players,
  localPlayerId,
  localAvatar,
  activeChannel,
  onChangeChannel,
  unreadByChannel,
  dmRecipients,
  activeDmRecipient,
  onSelectDmTarget,
  chatInput,
  onChangeChatInput,
  onSubmitChat,
  onSendQuickPhrase,
  quickPhrases,
  chatEnqueueing,
  chatVideoLink,
  onClose,
}) => {
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const channelMeta = getChatChannelMeta(activeChannel);

  useEffect(() => {
    bottomSentinelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeChannel]);

  const handleQuickDmPeer = (playerId: string) => {
    const canDm = dmRecipients.some((r) => r.id === playerId);
    if (!canDm) return;
    playTapSfx();
    onSelectDmTarget(playerId);
    onChangeChannel('dm');
  };

  return (
    <MobileBottomSheet
      title="空间聊天室"
      subtitle={`当前频道：${channelMeta.fullLabel}${
        activeChannel === 'dm' ? ` · 私聊 ${activeDmRecipient.name}` : ' · 支持贴链接点播'
      }`}
      icon={<MessageCircle className="w-4.5 h-4.5 text-white" />}
      height="standard"
      onClose={onClose}
      footer={
        <form onSubmit={onSubmitChat} className="space-y-2">
          {/* Quick-Chat Phrase Chips (Zero ugly scrollbar!) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {quickPhrases.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  playTapSfx();
                  onSendQuickPhrase(phrase);
                }}
                className="px-3 py-1.5 rounded-full candy-btn-soft text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          {/* Rounded Game Chat Input + Channel-Themed Send Orb */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => onChangeChatInput(e.target.value)}
              maxLength={300}
              placeholder={
                activeChannel === 'dm'
                  ? `私信 ${activeDmRecipient.name}…`
                  : channelMeta.placeholder
              }
              aria-label={`在${channelMeta.fullLabel}输入消息`}
              className="flex-1 min-w-0 h-11 px-4 rounded-full candy-input text-[12.5px] font-medium"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              className={`h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition-all ${
                chatInput.trim()
                  ? `${CHANNEL_SEND_BTN_CLASS[activeChannel]} text-white cursor-pointer hover:brightness-105 active:scale-95`
                  : 'bg-[#DCE7FC] text-[#8FA8DC] cursor-not-allowed'
              }`}
              aria-label="发送"
              title="发送"
            >
              <Send className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {chatEnqueueing ? (
            <div className="px-1 text-[11px] text-[#2884F8] font-bold flex items-center gap-1.5">
              <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
              <span className="truncate">正在解析链接并点播…</span>
            </div>
          ) : activeChannel !== 'dm' && chatVideoLink ? (
            <div className="px-1 text-[11px] text-[#229EC9] font-bold flex items-center gap-1.5">
              <ListVideo className="w-3 h-3 shrink-0" />
              <span className="truncate">
                检测到视频链接 · 发送后自动入队
                {chatVideoLink.titleHint ? `「${chatVideoLink.titleHint}」` : ''}
              </span>
            </div>
          ) : null}
        </form>
      }
    >
      <div className="flex flex-col min-h-full">
        {/* Sticky Channel Switcher + Optional DM Target Strip */}
        <div className="sticky top-0 z-10 px-4 pt-3 pb-2.5 bg-[#F6F9FF]/96 border-b border-[#E3ECFD] space-y-2">
          <div
            role="tablist"
            aria-label="空间聊天频道"
            className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#E6EFFF] shadow-[inset_0_1px_2px_rgba(32,64,148,0.08)]"
          >
            {CHAT_CHANNELS.map((ch) => {
              const selected = ch.id === activeChannel;
              const unread = unreadByChannel[ch.id] ?? 0;
              const activeClass =
                ch.id === 'room'
                  ? 'hud-chat-tab-room'
                  : ch.id === 'global'
                    ? 'hud-chat-tab-global'
                    : 'hud-chat-tab-dm';
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    playTapSfx();
                    onChangeChannel(ch.id);
                  }}
                  className={`h-8 rounded-xl text-[11.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    selected ? activeClass : 'text-[#4B68AD] hover:bg-white/65'
                  }`}
                >
                  <span>{ch.fullLabel}</span>
                  {unread > 0 && !selected && (
                    <span className="min-w-4 h-4 px-1 rounded-full bg-[#F97A42] text-white text-[9px] font-extrabold tabular-nums flex items-center justify-center">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeChannel === 'dm' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#B64886] shrink-0 mr-0.5">
                <Lock className="w-3 h-3" />
                <span>私聊对象</span>
              </span>
              {dmRecipients.map((recipient) => {
                const selected = recipient.id === activeDmRecipient.id;
                return (
                  <button
                    key={recipient.id}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      onSelectDmTarget(recipient.id);
                    }}
                    className={`h-7 pl-1 pr-2.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-all ${
                      selected
                        ? 'hud-chat-tab-dm'
                        : 'bg-white text-[#7C4D8C] border border-[#ECCCE3] hover:bg-[#FFF5FB]'
                    }`}
                  >
                    <ChatAvatarBadge
                      size="xs"
                      avatar={recipient.avatar}
                      isCompanion={recipient.isCompanion}
                      accentColor={recipient.accentColor}
                      initial={Array.from(recipient.name)[0] ?? '旅'}
                      name={recipient.name}
                    />
                    <span>{recipient.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Modern Game Chat Message Stream (Avatars + Left/Right Directional Speech Bubbles) */}
        <div
          data-testid="full-chat-message-list"
          className="flex-1 px-4 py-3.5 space-y-3.5 text-xs"
        >
          {messages.length === 0 && (
            <div className="py-10 px-6 text-center rounded-3xl candy-surface text-[#6B85BE] font-semibold flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-[#E5EEFF] text-[#4B7BFF] flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </div>
              <p className="text-[12px] leading-relaxed">{channelMeta.emptyHint}</p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const showDivider = shouldShowTimeDivider(prevMsg?.createdAt, msg.createdAt);
            const timeLabel = formatChatTimestamp(msg.createdAt);

            if (msg.isSystem) {
              return (
                <React.Fragment key={msg.id}>
                  {showDivider && timeLabel && (
                    <div className="flex justify-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E6EEFF]/80 text-[#728CC2] text-[10px] font-bold tabular-nums">
                        {timeLabel}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-center px-2">
                    <div className="game-chat-sys-pill inline-flex items-start gap-1.5 max-w-[92%] px-3.5 py-1.5 text-[11px] font-semibold leading-relaxed text-[#4C6AB0] text-center">
                      <Sparkles className="w-3.5 h-3.5 text-[#5F86F6] shrink-0 mt-0.5" />
                      <span>{msg.text}</span>
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            const isMine = msg.playerId === localPlayerId;
            const ch = normalizeChatChannel(msg.channel);
            const avatarInfo = resolveMessageSenderAvatar(
              msg,
              players,
              localPlayerId,
              localAvatar
            );
            const canQuickDm = !isMine && dmRecipients.some((r) => r.id === msg.playerId);

            return (
              <React.Fragment key={msg.id}>
                {showDivider && timeLabel && (
                  <div className="flex justify-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E6EEFF]/80 text-[#728CC2] text-[10px] font-bold tabular-nums">
                      {timeLabel}
                    </span>
                  </div>
                )}

                <div
                  data-chat-side={isMine ? 'right' : 'left'}
                  className={`flex items-start gap-2.5 game-chat-bubble-in ${
                    isMine ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {/* Circular Framed Game Character Portrait */}
                  <ChatAvatarBadge
                    size="md"
                    avatar={avatarInfo.avatar}
                    isCompanion={avatarInfo.isCompanion}
                    isHost={avatarInfo.isHost}
                    accentColor={avatarInfo.accentColor}
                    initial={avatarInfo.initial}
                    name={msg.playerName}
                    isMe={isMine}
                    onClick={canQuickDm ? () => handleQuickDmPeer(msg.playerId) : undefined}
                    title={canQuickDm ? `点击私信 ${msg.playerName}` : msg.playerName}
                  />

                  {/* Sender Header + Directional Speech Bubble */}
                  <div
                    className={`flex flex-col max-w-[76%] min-w-0 ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 mb-1 px-1 ${
                        isMine ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-extrabold truncate max-w-[140px] ${
                          ch === 'dm'
                            ? 'text-[#B93B7E]'
                            : isMine
                              ? 'text-[#2D5AD8]'
                              : 'text-[#31559E]'
                        }`}
                      >
                        {ch === 'dm'
                          ? isMine
                            ? `私信 ${msg.targetPlayerName || '同伴'}`
                            : msg.playerName
                          : isMine
                            ? `${msg.playerName || '我'}`
                            : msg.playerName}
                      </span>

                      {avatarInfo.isHost && (
                        <span className="px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#FFF2CC] to-[#FFE2A6] text-[#B86A08] border border-[#F5CD79] text-[9px] font-extrabold leading-tight">
                          房主
                        </span>
                      )}
                      {avatarInfo.isCompanion && (
                        <span className="px-1.5 py-[1px] rounded-full bg-[#F2E9FF] text-[#7A4CE0] border border-[#DFCFFF] text-[9px] font-extrabold leading-tight">
                          伙伴
                        </span>
                      )}
                      {ch === 'global' && (
                        <span className="px-1.5 py-[1px] rounded-full bg-[#E1F7F4] text-[#0E8F7B] text-[9px] font-extrabold leading-tight">
                          全体
                        </span>
                      )}
                      {ch === 'dm' && (
                        <span className="px-1.5 py-[1px] rounded-full bg-[#FBE7F3] text-[#C23B82] text-[9px] font-extrabold leading-tight">
                          私密
                        </span>
                      )}
                      {timeLabel && (
                        <span className="text-[9.5px] font-semibold text-[#8CA3D2] tabular-nums">
                          {timeLabel}
                        </span>
                      )}
                    </div>

                    {/* Speech Bubble */}
                    <div
                      className={`relative px-3.5 py-2.5 text-[12.5px] font-medium leading-[1.48] break-words ${
                        isMine
                          ? `${CHANNEL_MY_BUBBLE_CLASS[ch]} rounded-[18px] rounded-tr-[5px] text-white`
                          : `${CHANNEL_PEER_BUBBLE_CLASS[ch]} rounded-[18px] rounded-tl-[5px] text-[#1D3570]`
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          <div ref={bottomSentinelRef} className="h-0.5" />
        </div>
      </div>
    </MobileBottomSheet>
  );
};
