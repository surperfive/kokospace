import React, { useEffect, useState } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { AvatarConfig } from '../types/metaverse';
import { getAvatarPortraitCacheKey, renderAvatarPortraitDataUrl } from '../lib/avatarPaperDoll';

export interface ChatAvatarBadgeProps {
  avatar?: AvatarConfig;
  isCompanion?: boolean;
  isHost?: boolean;
  accentColor?: string;
  initial?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md';
  isMe?: boolean;
  onClick?: () => void;
  title?: string;
}

const SIZE_STYLES: Record<
  NonNullable<ChatAvatarBadgeProps['size']>,
  { box: string; ring: string; initialText: string; badge: string }
> = {
  xs: {
    box: 'w-[18px] h-[18px]',
    ring: 'ring-[1.5px] ring-white shadow-[0_1px_4px_rgba(32,64,148,0.16)]',
    initialText: 'text-[9px]',
    badge: 'hidden',
  },
  sm: {
    box: 'w-[20px] h-[20px]',
    ring: 'ring-[1.5px] ring-white shadow-[0_1.5px_4px_rgba(32,64,148,0.16)]',
    initialText: 'text-[9px]',
    badge: 'hidden',
  },
  md: {
    box: 'w-[32px] h-[32px]',
    ring: 'ring-[1.5px] ring-white shadow-[0_3px_9px_rgba(34,68,154,0.18)]',
    initialText: 'text-[12px]',
    badge: 'w-3.5 h-3.5',
  },
};

export const ChatAvatarBadge: React.FC<ChatAvatarBadgeProps> = ({
  avatar,
  isCompanion = false,
  isHost = false,
  accentColor = '#4B7BFF',
  initial = '旅',
  name = '',
  size = 'md',
  isMe = false,
  onClick,
  title,
}) => {
  const avatarKey = avatar ? getAvatarPortraitCacheKey(avatar) : '';
  const [portraitUrl, setPortraitUrl] = useState<string | null>(() =>
    avatar && !isCompanion ? renderAvatarPortraitDataUrl(avatar) : null
  );

  useEffect(() => {
    if (!avatar || isCompanion) {
      setPortraitUrl(null);
      return;
    }

    const immediate = renderAvatarPortraitDataUrl(avatar);
    if (immediate) {
      setPortraitUrl(immediate);
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (cancelled) return;
      attempts += 1;
      const rendered = renderAvatarPortraitDataUrl(avatar);
      if (rendered) {
        setPortraitUrl(rendered);
        window.clearInterval(timer);
      } else if (attempts >= 16) {
        window.clearInterval(timer);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarKey, isCompanion]);

  const s = SIZE_STYLES[size];
  const backdropClass = isCompanion
    ? 'bg-gradient-to-b from-[#FFF5F9] via-[#F2ECFF] to-[#E5DBFF]'
    : isMe
      ? 'bg-gradient-to-b from-[#E5F2FF] via-[#DCE7FF] to-[#E6DCFF]'
      : 'bg-gradient-to-b from-[#EFF6FF] via-[#E4EEFF] to-[#DCE6FF]';

  const content = (
    <div
      className={`relative shrink-0 ${s.box} rounded-full ${s.ring} ${backdropClass} select-none`}
    >
      <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
        {isCompanion ? (
          <img
            src="/npc/sipiqi_rig.svg"
            alt={name || '见习修女'}
            draggable={false}
            className="w-full h-full object-contain scale-[1.55] translate-y-[12%] pointer-events-none"
          />
        ) : portraitUrl ? (
          <img
            src={portraitUrl}
            alt={name || '玩家头像'}
            draggable={false}
            className="w-full h-full object-contain scale-[1.08] translate-y-[4%] pointer-events-none"
          />
        ) : (
          <span
            className={`w-full h-full flex items-center justify-center font-extrabold text-white ${s.initialText}`}
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #6D6CFF 100%)`,
            }}
          >
            {initial}
          </span>
        )}
      </div>

      {/* Host crown badge or Companion sparkle badge (full chat drawer size only) */}
      {size === 'md' && isHost && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-to-br from-[#FFD452] to-[#F98B2B] text-white ring-[1.5px] ring-white flex items-center justify-center shadow-xs"
          title="房主"
          aria-hidden="true"
        >
          <Crown className="w-2.5 h-2.5 stroke-[2.6]" />
        </span>
      )}
      {size === 'md' && !isHost && isCompanion && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-to-br from-[#F174B3] to-[#7C5CFF] text-white ring-[1.5px] ring-white flex items-center justify-center shadow-xs"
          title="空间伙伴"
          aria-hidden="true"
        >
          <Sparkles className="w-2.5 h-2.5 stroke-[2.5]" />
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={title || `查看 ${name}`}
        className="shrink-0 rounded-full cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B7BFF]"
      >
        {content}
      </button>
    );
  }

  return content;
};
