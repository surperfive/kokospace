import type { VideoSourceType } from '../types/metaverse';

export type PipCapability = 'document' | 'video-standard' | 'video-webkit' | 'none';

export interface SystemPipResult {
  ok: boolean;
  active: boolean;
  mode?: 'standard' | 'webkit';
  reason?: 'unsupported' | 'iframe-source' | 'not-ready' | 'failed';
}

export interface WebKitPipVideoElement extends HTMLVideoElement {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: 'inline' | 'picture-in-picture' | 'fullscreen') => void;
  webkitPresentationMode?: 'inline' | 'picture-in-picture' | 'fullscreen';
}

export interface PipEnvironmentProbe {
  hasDocumentPip: boolean;
  hasStandardVideoPip: boolean;
  hasWebKitVideoPip: boolean;
}

/**
 * Pure capability resolver (easily unit-tested without browser globals).
 */
export function resolvePipCapability(probe: PipEnvironmentProbe): PipCapability {
  if (probe.hasDocumentPip) return 'document';
  if (probe.hasStandardVideoPip) return 'video-standard';
  if (probe.hasWebKitVideoPip) return 'video-webkit';
  return 'none';
}

/**
 * Detect what Picture-in-Picture mechanism the current browser supports.
 */
export function detectPipCapability(): PipCapability {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'none';
  }
  const hasDocumentPip = Boolean((window as unknown as Record<string, unknown>).documentPictureInPicture);
  const videoProto =
    typeof HTMLVideoElement !== 'undefined'
      ? (HTMLVideoElement.prototype as unknown as Record<string, unknown>)
      : null;

  const hasStandardVideoPip = Boolean(
    document.pictureInPictureEnabled &&
      videoProto &&
      typeof videoProto.requestPictureInPicture === 'function'
  );

  const hasWebKitVideoPip = Boolean(
    videoProto && typeof videoProto.webkitSetPresentationMode === 'function'
  );

  return resolvePipCapability({
    hasDocumentPip,
    hasStandardVideoPip,
    hasWebKitVideoPip,
  });
}

export function isSystemVideoPipSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const videoProto =
    typeof HTMLVideoElement !== 'undefined'
      ? (HTMLVideoElement.prototype as unknown as Record<string, unknown>)
      : null;

  const hasStandardVideoPip = Boolean(
    document.pictureInPictureEnabled &&
      videoProto &&
      typeof videoProto.requestPictureInPicture === 'function'
  );
  const hasWebKitVideoPip = Boolean(
    videoProto && typeof videoProto.webkitSetPresentationMode === 'function'
  );

  return hasStandardVideoPip || hasWebKitVideoPip;
}

export function canSourceUseSystemVideoPip(sourceType: VideoSourceType): boolean {
  return sourceType === 'mp4' || sourceType === 'hls' || sourceType === 'builtin';
}

export function isInAppWebViewUserAgent(ua: string): boolean {
  return /MicroMessenger|QQ\/|Weibo|DingTalk|BytedanceWebview|Douyin/i.test(ua);
}

/**
 * Human-friendly Chinese guidance when cross-app System PiP cannot start
 * and we fall back to the draggable in-page mini player.
 */
export function formatPipFallbackHint(
  sourceType: VideoSourceType,
  reason: SystemPipResult['reason'],
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): string {
  if (reason === 'iframe-source' || !canSourceUseSystemVideoPip(sourceType)) {
    return 'B站/YouTube 嵌入源暂不支持一键跨应用画中画，已为你打开页面内小窗（MP4 / 直播流 / 内置影片支持跨应用小窗）';
  }
  if (isInAppWebViewUserAgent(userAgent)) {
    return '微信/内置浏览器限制系统画中画，请用 Safari 或 Chrome 打开以启用跨应用小窗；当前已开启页面内小窗';
  }
  if (reason === 'not-ready') {
    return '视频正在缓冲加载中，请稍候再点「小窗」弹出跨应用画中画，当前已开启页面内小窗';
  }
  return '当前浏览器不支持系统级跨应用画中画，已开启页面内小窗（拖动顶栏可移动）';
}

export function isVideoElementInPip(video: HTMLVideoElement | null | undefined): boolean {
  if (!video || typeof document === 'undefined') return false;
  if (document.pictureInPictureElement === video) return true;
  const wk = video as WebKitPipVideoElement;
  return wk.webkitPresentationMode === 'picture-in-picture';
}

/**
 * Enter or exit system-level Video Picture-in-Picture on a given <video> element.
 * Supports both Standard Video PiP (Android Chrome/Edge, Desktop Chrome/Edge/Safari)
 * and iOS Safari WebKit Presentation Mode.
 */
export async function enterVideoElementPip(
  video: HTMLVideoElement | null | undefined
): Promise<SystemPipResult> {
  if (!video || typeof document === 'undefined') {
    return { ok: false, active: false, reason: 'not-ready' };
  }

  try {
    video.disablePictureInPicture = false;
  } catch {
    /* ignore readonly */
  }

  if (isVideoElementInPip(video)) {
    return {
      ok: true,
      active: true,
      mode: document.pictureInPictureElement === video ? 'standard' : 'webkit',
    };
  }

  const wk = video as WebKitPipVideoElement;

  // Prefer iOS/Safari WebKit presentation mode when available and standard PiP is unavailable
  const canStandard = Boolean(
    document.pictureInPictureEnabled && typeof video.requestPictureInPicture === 'function'
  );
  const canWebKit = Boolean(
    typeof wk.webkitSetPresentationMode === 'function' &&
      (!wk.webkitSupportsPresentationMode || wk.webkitSupportsPresentationMode('picture-in-picture'))
  );

  if (!canStandard && !canWebKit) {
    return { ok: false, active: false, reason: 'unsupported' };
  }

  // Ensure video has started playing / has a frame; do NOT await unnecessarily if already ready
  if (video.readyState < 1) {
    try {
      await video.play();
    } catch {
      /* ignore autoplay error, still try PiP */
    }
  }

  if (canStandard) {
    try {
      await video.requestPictureInPicture();
      return { ok: true, active: true, mode: 'standard' };
    } catch {
      // Fall through to WebKit API if available (some iOS/macOS WebKit builds expose both)
    }
  }

  if (canWebKit) {
    try {
      wk.webkitSetPresentationMode!('picture-in-picture');
      const entered = wk.webkitPresentationMode === 'picture-in-picture' || true;
      return { ok: entered, active: entered, mode: 'webkit' };
    } catch {
      return { ok: false, active: false, reason: 'failed' };
    }
  }

  return { ok: false, active: false, reason: 'failed' };
}

export async function exitVideoElementPip(
  video?: HTMLVideoElement | null
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  let exited = false;

  if (document.pictureInPictureElement) {
    try {
      await document.exitPictureInPicture();
      exited = true;
    } catch {
      /* ignore */
    }
  }

  const wk = video as WebKitPipVideoElement | null | undefined;
  if (wk && wk.webkitPresentationMode === 'picture-in-picture' && typeof wk.webkitSetPresentationMode === 'function') {
    try {
      wk.webkitSetPresentationMode('inline');
      exited = true;
    } catch {
      /* ignore */
    }
  }

  return exited;
}

export interface MiniDimensions {
  width: number;
  height: number;
}

/**
 * Compute responsive dimensions for the in-page mini-window.
 * Supports compact corner mode (while roaming the room) and expanded mode
 * (comfortable chat/queue browsing on narrow mobile screens).
 */
export function computeMiniDimensions(
  viewportWidth: number,
  viewportHeight: number,
  expanded: boolean,
  hasActivePanel: boolean = false
): MiniDimensions {
  const safeW = Math.max(280, viewportWidth);
  const safeH = Math.max(420, viewportHeight);

  if (expanded) {
    const width = Math.round(Math.min(safeW - 16, 404));
    const chromeHeight = hasActivePanel && safeW < 520 ? 188 : 96;
    const rawHeight = Math.round(width * (9 / 16)) + chromeHeight;
    const maxAllowedH = Math.max(230, safeH - 156);
    return {
      width,
      height: Math.min(rawHeight, maxAllowedH),
    };
  }

  const width = Math.round(Math.min(safeW * 0.68, 312));
  const chromeHeight = hasActivePanel ? 132 : 82;
  const rawHeight = Math.round(width * (9 / 16)) + chromeHeight;
  const maxAllowedH = Math.max(200, safeH - 160);
  return {
    width,
    height: Math.min(rawHeight, maxAllowedH),
  };
}

/**
 * Format Media Session `artist` line so mobile lockscreen / OS PiP media cards
 * display live room chat previews while switching to other apps.
 */
export function formatMediaSessionChatArtist(opts: {
  latestChat?: { name: string; text: string } | null;
  roomName?: string;
  viewerCount?: number;
}): string {
  const { latestChat, roomName = '2D 社交观影空间', viewerCount = 1 } = opts;
  if (latestChat && latestChat.text.trim()) {
    const cleanText = latestChat.text.trim().replace(/\s+/g, ' ');
    const clipped = cleanText.length > 26 ? `${cleanText.slice(0, 26)}…` : cleanText;
    return `💬 ${latestChat.name}: ${clipped}`;
  }
  return `${roomName} · ${Math.max(1, viewerCount)}人共看`;
}

export const MINI_QUICK_REACTIONS: readonly { emoji: string; label: string }[] = [
  { emoji: '👏', label: '鼓掌' },
  { emoji: '❤️', label: '比心' },
  { emoji: '🔥', label: '好燃' },
  { emoji: '😂', label: '笑死' },
  { emoji: '✨', label: '绝了' },
];

export const MINI_QUICK_PHRASES: readonly string[] = [
  '666 🔥',
  '这段太好看了',
  '哈哈哈哈 😂',
  '求切下一部 🎬',
];

