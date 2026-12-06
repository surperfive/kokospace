/** 聊天气泡总存活时长：短句够读完两遍，长句也来得及看 */
export const CHAT_BUBBLE_LIFETIME_MS = 10000;

/** 气泡弹出弹性动画时长（从头顶尖角位置轻快弹出并微幅回弹） */
export const CHAT_BUBBLE_POP_MS = 340;

/** 弹出阶段透明度快速显现时长 */
const CHAT_BUBBLE_POP_FADE_MS = 140;

/** 最后这段时间用于慢慢消散：上浮、淡出、轻微柔化 */
export const CHAT_BUBBLE_FADE_MS = 4200;

/** 消散期间气泡缓慢上浮的像素数 */
const CHAT_BUBBLE_RISE_PX = 26;

export interface ChatBubbleVisual {
  text: string;
  /** 1 = 完全不透明，0 = 已消失 */
  alpha: number;
  /** 需要向上偏移的像素数（弹出初期为负值，消散期缓慢增大） */
  rise: number;
  /** 缩放系数（弹出期 0.56 → ~1.05 → 1.00，消散期 1.00 → 0.94） */
  scale: number;
  /** 消散末期的柔和扩散模糊半径（像素），正常展示期为 0 */
  blurPx: number;
}

export interface SpeechBubbleMetrics {
  fontSize: number;
  lineHeight: number;
  padX: number;
  padY: number;
  minWidth: number;
  maxLineWidth: number;
  borderRadius: number;
  tailHeight: number;
  tailHalfWidth: number;
  maxLines: number;
}

export interface SpeechBubbleLayout {
  lines: string[];
  width: number;
  height: number;
  metrics: SpeechBubbleMetrics;
}

/**
 * 按「还剩多久过期」算出气泡当前应该长什么样：
 * 1) 前 340ms：弹性弹出（从头顶尖角缩放弹起 + 微幅过冲回弹）
 * 2) 中间停留期：清晰稳定展示
 * 3) 后 4200ms：缓慢上浮、柔焦并慢慢消散
 * 返回 null 表示已经彻底消失，不该再画。
 */
export function bubbleVisual(
  text: string,
  expiresAt: number,
  nowMs: number,
  lifetimeMs = CHAT_BUBBLE_LIFETIME_MS
): ChatBubbleVisual | null {
  const remaining = expiresAt - nowMs;
  if (remaining <= 0) return null;

  const elapsed = Math.max(0, lifetimeMs - remaining);

  // Phase 1: 弹出弹性入场（easeOutBack 轻快弹出 + 微幅回弹）
  if (elapsed < CHAT_BUBBLE_POP_MS) {
    const p = Math.max(0, Math.min(1, elapsed / CHAT_BUBBLE_POP_MS));
    const c1 = 1.85;
    const c3 = c1 + 1;
    const back = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

    const alphaT = Math.max(0, Math.min(1, elapsed / CHAT_BUBBLE_POP_FADE_MS));
    const alpha = alphaT * alphaT * (3 - 2 * alphaT);
    const scale = Number((0.56 + 0.44 * back).toFixed(4));
    const rise = Number((-12 * (1 - back)).toFixed(2));
    return { text, alpha, rise, scale, blurPx: 0 };
  }

  // Phase 2: 清晰停留期
  if (remaining >= CHAT_BUBBLE_FADE_MS) {
    return { text, alpha: 1, rise: 0, scale: 1, blurPx: 0 };
  }

  // Phase 3: 慢慢消散期（平滑淡出 + 缓慢上浮 + 微缩柔化）
  const t = 1 - remaining / CHAT_BUBBLE_FADE_MS;
  const eased = t * t * (3 - 2 * t);
  const blurPx =
    t <= 0.35 ? 0 : Number((Math.pow((t - 0.35) / 0.65, 1.6) * 2.6).toFixed(2));
  return {
    text,
    alpha: Number((1 - eased).toFixed(4)),
    rise: Number((eased * CHAT_BUBBLE_RISE_PX).toFixed(2)),
    scale: Number((1 - eased * 0.06).toFixed(4)),
    blurPx,
  };
}

/**
 * 根据角色世界缩放比例返回更大气、移动端竖屏下也清晰易读的头顶气泡尺寸参数。
 */
export function getSpeechBubbleMetrics(worldScale: number): SpeechBubbleMetrics {
  if (worldScale >= 2.2) {
    return {
      fontSize: 27,
      lineHeight: 35,
      padX: 26,
      padY: 16,
      minWidth: 118,
      maxLineWidth: 370,
      borderRadius: 20,
      tailHeight: 13,
      tailHalfWidth: 11,
      maxLines: 3,
    };
  }
  if (worldScale > 1.35) {
    return {
      fontSize: 22,
      lineHeight: 29,
      padX: 20,
      padY: 13,
      minWidth: 96,
      maxLineWidth: 300,
      borderRadius: 17,
      tailHeight: 11,
      tailHalfWidth: 9,
      maxLines: 3,
    };
  }
  return {
    fontSize: 18,
    lineHeight: 24,
    padX: 16,
    padY: 10,
    minWidth: 82,
    maxLineWidth: 244,
    borderRadius: 14,
    tailHeight: 9,
    tailHalfWidth: 7.5,
    maxLines: 3,
  };
}

/** 避头点标点（CJK 行首禁则：避免句末叹号、逗号、句号孤立掉到下一行开头） */
const LINE_START_FORBIDDEN_PUNCT = new Set([
  '，', '。', '！', '？', '、', '；', '：', '”', '’', '）', '】', '》', '…',
  ',', '.', '!', '?', ';', ':', ')', ']',
]);

/**
 * 支持中英文混排的多行自动换行，遵守基础行首标点禁则，超出 maxLines 时末行补省略号。
 */
export function wrapSpeechBubbleText(
  text: string,
  maxLineWidth: number,
  measureWidth: (segment: string) => number,
  maxLines = 3
): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const chars = Array.from(normalized);
  const lines: string[] = [];
  let current = '';
  let idx = 0;

  while (idx < chars.length) {
    const ch = chars[idx];
    const candidate = current ? current + ch : ch;
    const isForbiddenStart = LINE_START_FORBIDDEN_PUNCT.has(ch);

    if (current && measureWidth(candidate) > maxLineWidth) {
      if (isForbiddenStart && measureWidth(candidate) <= maxLineWidth * 1.09) {
        // 允许极轻微标点悬挂，避免孤立的「！」或「。」掉到下一行开头
        current = candidate;
        idx += 1;
        continue;
      }
      if (isForbiddenStart && Array.from(current).length > 1) {
        // 把前一个字连同标点一起带到下一行，保持排版均衡
        const prevChars = Array.from(current);
        const carry = prevChars.pop()!;
        lines.push(prevChars.join('').trimEnd());
        current = carry + ch;
        idx += 1;
        if (lines.length === maxLines) {
          break;
        }
        continue;
      }
      lines.push(current.trimEnd());
      current = ch === ' ' ? '' : ch;
      if (lines.length === maxLines) {
        break;
      }
    } else {
      current = candidate;
    }
    idx += 1;
  }

  if (lines.length < maxLines && current.trim()) {
    lines.push(current.trim());
  }

  // 若仍有剩余字符未放下，则对最后一行做优雅截断并追加省略号
  if (idx < chars.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && measureWidth(`${last}…`) > maxLineWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

/**
 * 计算头顶气泡的最终行数、宽度和高度。
 */
export function computeSpeechBubbleLayout(
  text: string,
  worldScale: number,
  measureWidth: (segment: string) => number
): SpeechBubbleLayout {
  const metrics = getSpeechBubbleMetrics(worldScale);
  const lines = wrapSpeechBubbleText(text, metrics.maxLineWidth, measureWidth, metrics.maxLines);
  const widestLine = lines.reduce((acc, line) => Math.max(acc, measureWidth(line)), 0);
  const width = Math.max(metrics.minWidth, Math.ceil(widestLine + metrics.padX * 2));
  const height = Math.ceil(Math.max(1, lines.length) * metrics.lineHeight + metrics.padY * 2);

  return {
    lines,
    width,
    height,
    metrics,
  };
}

export interface SpeechBubbleViewportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SpeechBubblePlacement {
  left: number;
  top: number;
  tailX: number;
}

/**
 * 将气泡框约束在当前可视视口内（永远不被屏幕左/右/上/下边缘裁切），
 * 同时让底部尖角 tailX 尽量精确指向说话者头顶正上方。
 */
export function clampSpeechBubblePlacement(
  anchorX: number,
  anchorHeadTopY: number,
  layout: {
    width: number;
    height: number;
    metrics: Pick<SpeechBubbleMetrics, 'borderRadius' | 'tailHeight' | 'tailHalfWidth'>;
  },
  viewBounds?: SpeechBubbleViewportBounds,
  edgePad = 14
): SpeechBubblePlacement {
  const { width, height, metrics } = layout;
  let left = anchorX - width / 2;
  let top = anchorHeadTopY - height - metrics.tailHeight;

  if (viewBounds) {
    const minLeft = viewBounds.minX + edgePad;
    const maxLeft = Math.max(minLeft, viewBounds.maxX - edgePad - width);
    left = Math.max(minLeft, Math.min(maxLeft, left));

    const minTop = viewBounds.minY + edgePad;
    const maxTop = Math.max(minTop, viewBounds.maxY - edgePad - height - metrics.tailHeight);
    top = Math.max(minTop, Math.min(maxTop, top));
  }

  const cornerInset = Math.min(metrics.borderRadius, width / 2 - metrics.tailHalfWidth - 2);
  const minTailX = left + cornerInset + metrics.tailHalfWidth + 2;
  const maxTailX = left + width - cornerInset - metrics.tailHalfWidth - 2;
  const tailX =
    maxTailX >= minTailX
      ? Math.max(minTailX, Math.min(maxTailX, anchorX))
      : left + width / 2;

  return { left, top, tailX };
}

/**
 * 置顶绘制排序：普通角色按 Y 轴由远到近，当前玩家（isMe）始终压在最顶层。
 */
export function sortSpeechBubblesForTopmost<T extends { y: number; isMe: boolean }>(
  items: readonly T[]
): T[] {
  return [...items].sort((a, b) => {
    if (a.isMe !== b.isMe) return a.isMe ? 1 : -1;
    return a.y - b.y;
  });
}

