import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Maximize2,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import type { AvatarConfig, ChatChannel, ChatMessage, PlayerState } from '../types/metaverse';
import {
  CHAT_CHANNELS,
  type DmRecipient,
  filterMessagesByChannel,
  formatChatSenderLabel,
  getChatChannelMeta,
  resolveMessageSenderAvatar,
  resolveSelectedDmRecipient,
} from '../lib/chatChannels';
import {
  DOCK_DRAG_THRESHOLD_PX,
  clampChatBoxPosition,
  getDefaultChatBoxPosition,
  loadSavedChatBoxPosition,
  saveChatBoxPosition,
  type ChatBoxBoundsInput,
  type DockPosition,
} from '../lib/floatingDock';
import { playTapSfx } from '../lib/mobileGameSfx';
import { ChatAvatarBadge } from './ChatAvatarBadge';
import { SlidingTabTrack } from './SlidingTabTrack';
import type { UiTheme } from '../lib/uiTheme';

interface BottomLeftChatBoxProps {
  uiTheme?: UiTheme;
  messages: ChatMessage[];
  players: PlayerState[];
  localPlayerId: string;
  localAvatar: AvatarConfig;
  activeChannel: ChatChannel;
  onChangeChannel: (channel: ChatChannel) => void;
  unreadByChannel: Record<ChatChannel, number>;
  dmRecipients: DmRecipient[];
  selectedDmTargetId: string | null;
  onSelectDmTarget: (targetId: string) => void;
  onSendMessage: (
    text: string,
    channel: ChatChannel,
    target?: { id: string; name: string }
  ) => void;
  onOpenFullChat: () => void;
  isWideDesktop: boolean;
  showJoystick: boolean;
}

const TAB_ACTIVE_CLASS: Record<ChatChannel, string> = {
  room: 'hud-chat-tab-room',
  global: 'hud-chat-tab-global',
  dm: 'hud-chat-tab-dm',
};

const TAG_BADGE_CLASS: Record<ChatChannel, string> = {
  room: 'bg-[#E6EEFF] text-[#3561D1]',
  global: 'bg-[#E1F7F4] text-[#0E8F7B]',
  dm: 'bg-[#FBE7F3] text-[#C23B82]',
};

const MINI_MY_BUBBLE_CLASS: Record<ChatChannel, string> = {
  room: 'game-chat-bubble-me-room',
  global: 'game-chat-bubble-me-global',
  dm: 'game-chat-bubble-me-dm',
};

const MINI_PEER_BUBBLE_CLASS: Record<ChatChannel, string> = {
  room: 'game-chat-bubble-peer',
  global: 'game-chat-bubble-peer-global',
  dm: 'game-chat-bubble-peer-dm',
};

export const BottomLeftChatBox: React.FC<BottomLeftChatBoxProps> = ({
  uiTheme = 'classic',
  messages,
  players,
  localPlayerId,
  localAvatar,
  activeChannel,
  onChangeChannel,
  unreadByChannel,
  dmRecipients,
  selectedDmTargetId,
  onSelectDmTarget,
  onSendMessage,
  onOpenFullChat,
  isWideDesktop,
  showJoystick,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [draft, setDraft] = useState('');
  const [pos, setPos] = useState<DockPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const boxRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const hasCustomPosRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const cleanupWindowListenersRef = useRef<(() => void) | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const channelMeta = getChatChannelMeta(activeChannel);
  const activeDmRecipient = useMemo(
    () => resolveSelectedDmRecipient(dmRecipients, selectedDmTargetId),
    [dmRecipients, selectedDmTargetId]
  );

  const visibleMessages = useMemo(
    () => filterMessagesByChannel(messages, activeChannel, localPlayerId),
    [messages, activeChannel, localPlayerId]
  );

  const latestMessage = visibleMessages[visibleMessages.length - 1] ?? null;
  const latestAvatarInfo = useMemo(() => {
    if (!latestMessage || latestMessage.isSystem) return null;
    return resolveMessageSenderAvatar(latestMessage, players, localPlayerId, localAvatar);
  }, [latestMessage, players, localPlayerId, localAvatar]);

  const measureBounds = (): ChatBoxBoundsInput | null => {
    const el = boxRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return null;
    return {
      stageWidth: parent.clientWidth,
      stageHeight: parent.clientHeight,
      boxWidth: el.offsetWidth || (isWideDesktop ? 304 : 236),
      boxHeight: el.offsetHeight || (collapsed ? 36 : isWideDesktop ? 186 : 154),
      isWideDesktop,
      showJoystick,
    };
  };

  // Keep chat box cleanly clamped inside stage margins on mount, resize, collapse, or mode switch
  useEffect(() => {
    const syncPosition = () => {
      const bounds = measureBounds();
      if (!bounds) return;
      setPos((prev) => {
        if (!prev) {
          const saved = loadSavedChatBoxPosition();
          if (saved) {
            hasCustomPosRef.current = true;
            return clampChatBoxPosition(saved, bounds);
          }
          return getDefaultChatBoxPosition(bounds);
        }
        if (!hasCustomPosRef.current) {
          return getDefaultChatBoxPosition(bounds);
        }
        return clampChatBoxPosition(prev, bounds);
      });
    };

    syncPosition();
    const el = boxRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      if (!dragRef.current?.moved) syncPosition();
    });
    ro.observe(parent);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsed, isWideDesktop, showJoystick]);

  // Clean up any active window drag listeners if unmounted mid-drag
  useEffect(() => {
    return () => {
      cleanupWindowListenersRef.current?.();
      cleanupWindowListenersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el || collapsed) return;
    el.scrollTop = el.scrollHeight;
  }, [visibleMessages.length, activeChannel, collapsed]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    // Never hijack text inputs or scrolling inside the message list
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, [data-chat-scroll="true"]')) {
      return;
    }

    const bounds = measureBounds();
    if (!bounds) return;
    const current = pos ?? getDefaultChatBoxPosition(bounds);

    cleanupWindowListenersRef.current?.();

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: current.x,
      startY: current.y,
      moved: false,
    };

    const onWindowMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== moveEvent.pointerId) return;

      const dx = moveEvent.clientX - drag.startClientX;
      const dy = moveEvent.clientY - drag.startClientY;

      if (!drag.moved) {
        if (Math.hypot(dx, dy) < DOCK_DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        suppressNextClickRef.current = true;
        hasCustomPosRef.current = true;
        setIsDragging(true);
      }

      const liveBounds = measureBounds();
      if (!liveBounds) return;
      const clamped = clampChatBoxPosition(
        { x: drag.startX + dx, y: drag.startY + dy },
        liveBounds
      );
      setPos(clamped);
    };

    const onWindowEnd = (endEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== endEvent.pointerId) return;
      const wasDragged = drag.moved;
      dragRef.current = null;
      cleanup();

      if (!wasDragged) return;

      setIsDragging(false);
      const liveBounds = measureBounds();
      if (liveBounds) {
        const dx = endEvent.clientX - drag.startClientX;
        const dy = endEvent.clientY - drag.startClientY;
        const finalized = clampChatBoxPosition(
          { x: drag.startX + dx, y: drag.startY + dy },
          liveBounds
        );
        hasCustomPosRef.current = true;
        setPos(finalized);
        saveChatBoxPosition(finalized);
      }

      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      cleanupWindowListenersRef.current = null;
    };

    cleanupWindowListenersRef.current = cleanup;
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (suppressNextClickRef.current) {
      e.stopPropagation();
      e.preventDefault();
      suppressNextClickRef.current = false;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    playTapSfx();
    onSendMessage(
      trimmed,
      activeChannel,
      activeChannel === 'dm'
        ? { id: activeDmRecipient.id, name: activeDmRecipient.name }
        : undefined
    );
    setDraft('');
  };

  const widthClass = isWideDesktop ? 'w-[304px]' : 'w-[236px] max-w-[calc(100%-152px)]';
  const fallbackAnchorClass = isWideDesktop
    ? showJoystick
      ? 'left-5 bottom-[120px]'
      : 'left-5 bottom-4'
    : showJoystick
      ? uiTheme === 'pop'
        ? 'left-3 bottom-[210px]'
        : 'left-3 bottom-[178px]'
      : uiTheme === 'pop'
        ? 'left-3 bottom-[112px]'
        : 'left-3 bottom-[86px]';

  const positionStyle: React.CSSProperties | undefined = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : undefined;

  const totalOtherUnread =
    (activeChannel === 'room' ? 0 : unreadByChannel.room) +
    (activeChannel === 'global' ? 0 : unreadByChannel.global) +
    (activeChannel === 'dm' ? 0 : unreadByChannel.dm);

  if (collapsed) {
    return (
      <section
        ref={boxRef}
        aria-label="左下角聊天框"
        data-dragging={isDragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
        style={positionStyle}
        className={`absolute z-25 touch-none select-none ${widthClass} ${
          pos ? '' : fallbackAnchorClass
        } ${isDragging ? 'scale-[1.02] cursor-grabbing' : 'cursor-grab'}`}
      >
        <button
          type="button"
          onClick={() => {
            playTapSfx();
            setCollapsed(false);
          }}
          className="w-full h-9 px-2 rounded-full hud-chat-box flex items-center gap-1.5 text-left cursor-inherit hover:brightness-[1.02] transition-all"
          aria-label="展开左下角聊天框"
          title="拖动可移动位置，轻点展开聊天框"
        >
          <GripVertical className="w-3.5 h-3.5 text-[#7A95CC] shrink-0" aria-hidden="true" />
          {latestAvatarInfo ? (
            <ChatAvatarBadge
              size="xs"
              avatar={latestAvatarInfo.avatar}
              isCompanion={latestAvatarInfo.isCompanion}
              accentColor={latestAvatarInfo.accentColor}
              initial={latestAvatarInfo.initial}
              name={latestMessage?.playerName}
              isMe={latestMessage?.playerId === localPlayerId}
            />
          ) : (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${TAG_BADGE_CLASS[activeChannel]}`}
            >
              {channelMeta.shortLabel}
            </span>
          )}
          <span className="flex-1 min-w-0 text-[11px] font-semibold text-[#234186] truncate">
            {latestMessage
              ? `${latestMessage.isSystem ? '' : `${formatChatSenderLabel(latestMessage, localPlayerId)}: `}${latestMessage.text}`
              : channelMeta.emptyHint}
          </span>
          {totalOtherUnread > 0 && (
            <span className="min-w-4 h-4 px-1 rounded-full bg-[#F97A42] text-white text-[9px] font-extrabold tabular-nums flex items-center justify-center shrink-0">
              {totalOtherUnread > 9 ? '9+' : totalOtherUnread}
            </span>
          )}
          <ChevronUp className="w-3.5 h-3.5 text-[#496EC4] shrink-0" />
        </button>
      </section>
    );
  }

  return (
    <section
      ref={boxRef}
      aria-label="左下角聊天框"
      data-dragging={isDragging ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onClickCapture={handleClickCapture}
      onWheel={(e) => e.stopPropagation()}
      style={positionStyle}
      className={`absolute z-25 ${widthClass} ${
        pos ? '' : fallbackAnchorClass
      } rounded-[20px] hud-chat-box overflow-hidden flex flex-col transition-shadow ${
        isDragging ? 'scale-[1.015] shadow-[0_16px_34px_rgba(24,46,110,0.24)] select-none' : ''
      }`}
    >
      {/* Draggable Header: Grip + 3 Channel Tabs (内部 / 全体 / 私信) + Expand/Collapse Actions */}
      <div
        data-testid="chat-box-drag-handle"
        title="按住顶部可拖动聊天框"
        className={`px-2 pt-1.5 pb-1 flex items-center justify-between gap-1 touch-none select-none ${
          uiTheme === 'classic'
            ? 'border-b border-[#DCE7FF]/80 bg-white/55'
            : 'border-b-[1.5px] border-[#D3E3FA] bg-[#EFF6FF]/90'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div className="flex items-center gap-1 min-w-0">
          <GripVertical
            className={`w-3.5 h-3.5 shrink-0 ${
              uiTheme === 'classic' ? 'text-[#7A95CC]' : 'text-[#5D739C]'
            }`}
            aria-hidden="true"
          />
          <SlidingTabTrack
            ariaLabel="聊天频道切换"
            activeId={activeChannel}
            onChange={onChangeChannel}
            padPx={2}
            popStyle="compact"
            trackClassName={
              uiTheme === 'classic'
                ? 'rounded-full bg-[#E8F0FF]/90 border border-[#D4E2FF] min-w-[120px]'
                : 'rounded-full bg-[#DCEAFF] border border-[#B9D3FA] min-w-[120px]'
            }
            buttonBaseClassName="h-[22px] px-2 text-[10px] font-extrabold"
            items={CHAT_CHANNELS.map((ch) => {
              const isActive = ch.id === activeChannel;
              const unread = unreadByChannel[ch.id] ?? 0;
              return {
                id: ch.id,
                activeIndicatorClass: TAB_ACTIVE_CLASS[ch.id],
                inactiveTextClass:
                  uiTheme === 'classic'
                    ? 'text-[#4F6FB8] hover:text-[#23489F]'
                    : 'text-[#3B4B6B] hover:text-[#1E263B]',
                content: (
                  <>
                    <span>{ch.shortLabel}</span>
                    {unread > 0 && !isActive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#FF4A5C] shrink-0"
                        aria-label={`${ch.fullLabel}有${unread}条未读`}
                      />
                    )}
                  </>
                ),
              };
            })}
          />
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              onOpenFullChat();
            }}
            className={`w-6 h-6 rounded-full hover:bg-white flex items-center justify-center cursor-pointer transition-colors ${
              uiTheme === 'classic' ? 'text-[#466BC4]' : 'text-[#232B42]'
            }`}
            title="打开完整聊天室"
            aria-label="打开完整聊天室"
          >
            <Maximize2 className="w-3 h-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSfx();
              setCollapsed(true);
            }}
            className={`w-6 h-6 rounded-full hover:bg-white flex items-center justify-center cursor-pointer transition-colors ${
              uiTheme === 'classic' ? 'text-[#466BC4]' : 'text-[#232B42]'
            }`}
            title="收起聊天框"
            aria-label="收起聊天框"
          >
            <ChevronDown className="w-3.5 h-3.5 stroke-[2.6]" />
          </button>
        </div>
      </div>

      {/* DM Target Selector Bar (Only in 私信 tab) */}
      {activeChannel === 'dm' && (
        <div className="px-2 py-1 bg-[#FFF4FA]/75 border-b border-[#F6D6EA]/80 flex items-center gap-1 overflow-x-auto no-scrollbar touch-none select-none">
          <span className="text-[9.5px] font-bold text-[#B64886] shrink-0">对象:</span>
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
                className={`h-[22px] pl-0.5 pr-2 rounded-full text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 transition-all ${
                  selected
                    ? 'hud-chat-tab-dm'
                    : 'bg-white/90 text-[#7C4D8C] border border-[#ECCCE3] hover:bg-white'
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

      {/* Scrollable Live Message List with Mini Game Avatars + Directional Bubbles */}
      <div
        ref={listRef}
        data-testid="bottom-left-chat-feed"
        data-chat-scroll="true"
        className={`hud-chat-scroll overflow-y-auto overscroll-contain px-2 py-1 space-y-1 ${
          isWideDesktop ? 'h-[112px]' : 'h-[82px]'
        }`}
      >
        {visibleMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-1 px-2 text-[#6B85BE]">
            <MessageCircle className="w-3.5 h-3.5 opacity-65" />
            <span className="text-[10px] font-semibold leading-snug">
              {channelMeta.emptyHint}
            </span>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            if (msg.isSystem) {
              return (
                <div key={msg.id} className="flex justify-center">
                  <div className="game-chat-sys-pill inline-flex items-start gap-1 max-w-[94%] px-2 py-[2px] text-[9px] font-semibold leading-[1.3] text-[#526FB3]">
                    <Sparkles className="w-2.5 h-2.5 text-[#5F86F6] shrink-0 mt-[1.5px]" />
                    <span className="[overflow-wrap:anywhere]">{msg.text}</span>
                  </div>
                </div>
              );
            }

            const isMine = msg.playerId === localPlayerId;
            const avatarInfo = resolveMessageSenderAvatar(
              msg,
              players,
              localPlayerId,
              localAvatar
            );

            return (
              <div
                key={msg.id}
                data-chat-side={isMine ? 'right' : 'left'}
                className={`flex items-start gap-1.5 ${
                  isMine ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <ChatAvatarBadge
                  size="sm"
                  avatar={avatarInfo.avatar}
                  isCompanion={avatarInfo.isCompanion}
                  isHost={avatarInfo.isHost}
                  accentColor={avatarInfo.accentColor}
                  initial={avatarInfo.initial}
                  name={msg.playerName}
                  isMe={isMine}
                />

                <div
                  className={`flex flex-col max-w-[70%] min-w-0 ${
                    isMine ? 'items-end' : 'items-start'
                  }`}
                >
                  <span
                    className={`text-[8.5px] font-bold leading-none mb-[2px] px-0.5 truncate max-w-full ${
                      activeChannel === 'dm'
                        ? 'text-[#B93B7E]'
                        : isMine
                          ? 'text-[#315AD0]'
                          : 'text-[#4667B0]'
                    }`}
                  >
                    {activeChannel === 'dm'
                      ? isMine
                        ? `→ ${msg.targetPlayerName || '同伴'}`
                        : msg.playerName
                      : isMine
                        ? '我'
                        : msg.playerName}
                  </span>
                  <div
                    data-testid="mini-chat-bubble"
                    className={`max-w-full px-2 py-[3px] text-[10px] font-medium leading-[1.3] [overflow-wrap:anywhere] ${
                      isMine
                        ? `${MINI_MY_BUBBLE_CLASS[activeChannel]} rounded-[10px] rounded-tr-[3px] text-white`
                        : `${MINI_PEER_BUBBLE_CLASS[activeChannel]} rounded-[10px] rounded-tl-[3px] text-[#1D3570]`
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inline Quick Input Bar */}
      <form
        onSubmit={handleSubmit}
        className={`px-2 pb-1.5 pt-1 flex items-center gap-1.5 ${
          uiTheme === 'classic'
            ? 'border-t border-[#DCE7FF]/80 bg-white/55'
            : 'border-t-[1.5px] border-[#D3E3FA] bg-[#F4F9FF]/90'
        }`}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={160}
          placeholder={
            activeChannel === 'dm'
              ? `私信 ${activeDmRecipient.name}…`
              : channelMeta.placeholder
          }
          aria-label={`在${channelMeta.fullLabel}输入消息`}
          className={`flex-1 min-w-0 h-7 px-2.5 rounded-full bg-white text-[11px] font-semibold focus:outline-none focus:ring-2 ${
            uiTheme === 'classic'
              ? 'border border-[#CFE0FF] text-[#1D3C8A] placeholder:text-[#869ED0] focus:border-[#4B7BFF] focus:ring-[#4B7BFF]/20'
              : 'border-[1.5px] border-[#232B42]/75 text-[#1E263B] placeholder:text-[#7F93B8] focus:border-[#2C78F6] focus:ring-[#3B82F6]/25'
          }`}
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all ${
            uiTheme === 'classic'
              ? draft.trim()
                ? `${TAB_ACTIVE_CLASS[activeChannel]} cursor-pointer hover:brightness-105 active:scale-95`
                : 'bg-[#E5EEFF] text-[#8DA6D9] cursor-not-allowed'
              : draft.trim()
                ? `${TAB_ACTIVE_CLASS[activeChannel]} border-[1.5px] border-[#232B42] cursor-pointer hover:brightness-105 active:scale-95`
                : 'bg-[#DCE8FC] border-[1.5px] border-[#B6CCF5] text-[#6B82B0] cursor-not-allowed'
          }`}
          title={`发送到${channelMeta.fullLabel}`}
          aria-label={`发送到${channelMeta.fullLabel}`}
        >
          <Send className="w-3 h-3 stroke-[2.5]" />
        </button>
      </form>
    </section>
  );
};
