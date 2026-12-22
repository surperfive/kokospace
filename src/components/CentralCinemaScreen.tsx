import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// 只引类型：hls.js 本体压缩后 600KB+，改成用到时再动态 import（见下方 HLS effect）
import type Hls from 'hls.js';
import { canUseMseHls } from '../lib/mediaSupport';
import type { UiTheme } from '../lib/uiTheme';
import {
  Play,
  Pause,
  Maximize2,
  Minimize2,
  ListVideo,
  Volume2,
  VolumeX,
  Radio,
  SkipForward,
  FastForward,
  Loader2,
  AlertTriangle,
  RotateCcw,
  RotateCw,
  PictureInPicture2,
  X,
  MessageCircle,
  ChevronsLeftRight,
  Minimize,
} from 'lucide-react';
import {
  FloatingReaction,
  MapThemeDefinition,
  StageWidgetPlugin,
  VideoState,
} from '../types/metaverse';
import { computeEmbeddedBarLayout } from '../lib/cinemaOverlayLayout';
import { BUILTIN_VIDEOS } from '../data/maps';
import {
  MINI_QUICK_PHRASES,
  MINI_QUICK_REACTIONS,
  canSourceUseSystemVideoPip,
  computeMiniDimensions,
  enterVideoElementPip,
  exitVideoElementPip,
  formatMediaSessionChatArtist,
  isVideoElementInPip,
  type SystemPipResult,
  type WebKitPipVideoElement,
} from '../lib/mobilePip';

export interface CinemaPipControl {
  toggleSystemPip: () => Promise<SystemPipResult>;
  exitSystemPip: () => Promise<void>;
  isSystemPipActive: () => boolean;
}

interface CentralCinemaScreenProps {
  videoState: VideoState;
  serverTimeOffsetMs: number;
  screenWorldRect: { x: number; y: number; width: number; height: number };
  camera: { x: number; y: number; zoom: number };
  viewport: { width: number; height: number };
  accentColor: string;
  frameColor: string;
  /** 嵌入底图镂空拱窗时的前景遮罩配置（聚焦/小窗/被扛走时自动关闭） */
  frameOverlay?: MapThemeDefinition['screenFrameOverlay'];
  isTheaterFocused: boolean;
  onToggleTheaterFocus: () => void;
  /** 小窗模式：巨幕缩成可拖动的浮窗，走动时也能看。与影院聚焦互斥 */
  isMini?: boolean;
  onToggleMini?: () => void;
  /** 小窗被搬进系统级悬浮窗（Document PiP）时：铺满那个窗口，不再自己定位/拖动 */
  pipMode?: boolean;
  /** 把当前小窗弹出成独立悬浮窗 / 收回页面 */
  onTogglePip?: () => void;
  pipSupported?: boolean;
  /**
   * 画面让给小窗：小窗开着时为 true。
   * B 站 iframe 没法静音，同一时刻只能有一个实例在播，所以大屏这边退化成封面。
   * mp4/hls/YouTube/内置动画不受影响（大屏照常播）。
   */
  deferMedia?: boolean;
  /** 小窗镜像：静音起播，且不上报播放进度 / 不处理播完事件（避免和大屏重复触发） */
  silent?: boolean;
  /**
   * 递增信号：点「小窗」时由 App 递增，主屏据此**在用户手势的同一拍里**把声音打开。
   * 不能靠小窗自己开声音 —— 小窗元素是在 await requestWindow 之后才挂载的，
   * 用户激活已经失效，浏览器必拦。
   */
  unmuteSignal?: number;
  /** 小窗里飘过的聊天气泡（新消息短暂出现后消散） */
  miniChat?: { id: string; name: string; text: string }[];
  /** 小窗左下角「发言」：打开聊天面板 */
  onOpenChat?: () => void;
  /** 窗内聊天要用的完整消息列表（最近若干条） */
  miniMessages?: { id: string; playerName: string; text: string; isSystem?: boolean }[];
  /** 从悬浮窗直接发言 */
  onSendMiniChat?: (text: string) => void;
  /** 从悬浮窗直接点播（传链接，内部复用点播解析流程） */
  onEnqueueMini?: (url: string) => Promise<void> | void;
  onOpenQueue: () => void;
  onVideoControl: (action: 'play' | 'pause' | 'seek', currentTime?: number) => void;
  /** 当前用户是否是点播人：不是就只能看，进度条与播放键禁用 */
  canControlProgress?: boolean;
  /** 是否允许跳过当前影片（现在谁都可以） */
  canSkip?: boolean;
  /** 快进跳过步长（秒） */
  skipStepSec?: number;
  /** 自动跳过片尾（剩余秒数 <= 该值时切下一部，0 表示关闭） */
  autoSkipOutroSec?: number;
  /** 上报真实播放位置（点播人用它当权威时间源） */
  onPlaybackTime?: (time: number) => void;
  /** 当前这一部播完了 */
  onMediaEnded?: () => void;
  /** 队列里当前项之后还有内容 */
  hasNext?: boolean;
  onSkipNext?: () => void;
  /** 从小窗点击队列某一项直接跳播 */
  onJumpToItem?: (itemId: string) => void;
  /** 从小窗发送快捷表情互动 */
  onSendMiniReaction?: (emoji: string, label?: string) => void;
  /** 房间实时特效表情（用于内置画布系统画中画叠加显示） */
  reactions?: FloatingReaction[];
  /** 房间名称与在线人数（用于系统画中画 / 锁屏媒体信息卡） */
  roomName?: string;
  viewerCount?: number;
  /** 房间统一静音状态同步（让静音小窗也能直接开关主屏声音） */
  externalMuted?: boolean;
  onExternalMutedChange?: (muted: boolean) => void;
  activeWidgets: StageWidgetPlugin[];
  uiTheme?: UiTheme;
  /** 主屏暴露给外层的系统画中画控制句柄（手机跨应用小窗） */
  systemPipControlRef?: React.MutableRefObject<CinemaPipControl | null>;
  /** 系统画中画进入/退出状态回调 */
  onSystemPipChange?: (active: boolean) => void;
  /** 页面内小窗顶栏是否显示“弹出跨应用小窗”按钮（含 Document PiP 或系统视频 PiP） */
  canUseSystemPip?: boolean;
}

export const CentralCinemaScreen: React.FC<CentralCinemaScreenProps> = ({
  videoState,
  serverTimeOffsetMs,
  screenWorldRect,
  camera,
  viewport,
  accentColor,
  frameColor,
  frameOverlay,
  isTheaterFocused,
  onToggleTheaterFocus,
  isMini = false,
  onToggleMini,
  pipMode = false,
  onTogglePip,
  pipSupported = false,
  deferMedia = false,
  /** 小窗镜像：静音起播、不参与控片与进度上报 */
  silent = false,
  unmuteSignal = 0,
  miniChat = [],
  onOpenChat,
  /** 窗内聊天：完整消息列表 + 发送；以及窗内点播（传链接直接入队） */
  miniMessages = [],
  onSendMiniChat,
  onEnqueueMini,
  onOpenQueue,
  onVideoControl,
  canControlProgress = true,
  canSkip = canControlProgress,
  skipStepSec = 30,
  autoSkipOutroSec = 0,
  onPlaybackTime,
  onMediaEnded,
  hasNext = false,
  onSkipNext,
  onJumpToItem,
  onSendMiniReaction,
  reactions = [],
  roomName = '2D 社交观影空间',
  viewerCount = 1,
  externalMuted,
  onExternalMutedChange,
  activeWidgets,
  uiTheme = 'classic',
  systemPipControlRef,
  onSystemPipChange,
  canUseSystemPip = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const builtinCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasPipVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [isSystemPipActive, setIsSystemPipActive] = useState(false);
  const systemPipActiveRef = useRef(false);
  const miniChatRef = useRef(miniChat);
  miniChatRef.current = miniChat;
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const onSystemPipChangeRef = useRef(onSystemPipChange);
  onSystemPipChangeRef.current = onSystemPipChange;
  const [miniExpanded, setMiniExpanded] = useState(false);
  const [miniRecentEmoji, setMiniRecentEmoji] = useState<string | null>(null);
  const [mediaSessionChatHint, setMediaSessionChatHint] = useState<{
    name: string;
    text: string;
  } | null>(null);

  /**
   * 触屏设备（手机/平板）：浏览器的"带声音自动播放"基本全拦，连 muted 属性都要在元素
   * 创建前就带上 iOS 才认。所以移动端**一律静音起播**，画面先动起来，声音交给
   * 左下角「点这里开声音」补一次 —— 这比让人对着黑屏点播放强得多。
   */
  const prefersMutedAutoplay =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

  /** 小窗镜像永远静音起播：声音由房间里的大屏负责，两个播放器同时出声会有回声 */
  const [muted, setMuted] = useState(silent || prefersMutedAutoplay);
  /**
   * 浏览器自动播放策略会拦「带声音的自动播放」。中途进房/新点播时我们会降级成静音起播，
   * 画面照常走但不该让用户以为坏了 —— 用它驱动一个「点一下开声音」的浮层。
   */
  const [autoplayMuted, setAutoplayMuted] = useState(prefersMutedAutoplay && !silent);
  /** 房间在播、本地却被浏览器拦下：超过几秒仍没动就露出「点一下」兜底 */
  const [localStuck, setLocalStuck] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    // 坑：没存过时 getItem 返回 null，而 Number(null) 是 0 不是 NaN。
    // 原来直接把 Number(...) 交给 Number.isFinite 判断，新访客会被当成「存过 0」，
    // 于是一进房间音量就是 0 —— 画面在播、muted 也是 false，但一点声音都没有。
    const raw = localStorage.getItem('koko_cinema_volume');
    if (raw == null || raw === '') return 0.8;
    const saved = Number(raw);
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.8;
  });
  const [displayTime, setDisplayTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [isLiveStream, setIsLiveStream] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [seekDraft, setSeekDraft] = useState<number | null>(null);
  const seekTimerRef = useRef<number | null>(null);
  const displayedSecRef = useRef(-1);
  /** B 站对齐：拖动中的草稿值 / 触发 iframe 重建的计数器 / 上次重建时的对齐秒数 */
  const [biliDraft, setBiliDraft] = useState<number | null>(null);
  const [biliSyncNonce, setBiliSyncNonce] = useState(0);
  const biliAlignedSecRef = useRef(0);

  /** 小窗被拖动到的位置（fixed 坐标）；null = 默认贴右下角 */
  const [miniPos, setMiniPos] = useState<{ x: number; y: number } | null>(null);
  const miniDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const miniBoxRef = useRef<HTMLDivElement | null>(null);

  /** 小窗里的窗内面板：'chat' 聊天 / 'queue' 点播。悬浮窗脱离页面后，
   *  主页面的抽屉在另一个窗口里根本看不见，所以这两件事必须在窗内做完。 */
  const [miniPanel, setMiniPanel] = useState<'chat' | 'queue' | null>(null);
  const [miniChatDraft, setMiniChatDraft] = useState('');
  const [miniQueueDraft, setMiniQueueDraft] = useState('');
  const [miniEnqueuing, setMiniEnqueuing] = useState(false);
  const [miniEnqueueMsg, setMiniEnqueueMsg] = useState<string | null>(null);
  const [miniSeenChat, setMiniSeenChat] = useState(() => miniMessages.length);
  const miniChatListRef = useRef<HTMLDivElement | null>(null);

  // 聊天面板打开 / 来新消息时：清掉未读、滚到最新一条
  useEffect(() => {
    if (miniPanel !== 'chat') return;
    setMiniSeenChat(miniMessages.length);
    const el = miniChatListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [miniPanel, miniMessages.length]);

  // 系统画中画开启时，同步把最新聊天弹幕预览到手机锁屏 / OS 媒体控制卡上（5 秒自动回退）
  const latestMiniChat = miniChat.length > 0 ? miniChat[miniChat.length - 1] : null;
  useEffect(() => {
    if (isMini || !isSystemPipActive || !latestMiniChat) return;
    setMediaSessionChatHint({ name: latestMiniChat.name, text: latestMiniChat.text });
    const timer = window.setTimeout(() => {
      setMediaSessionChatHint(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [isMini, isSystemPipActive, latestMiniChat?.id, latestMiniChat?.name, latestMiniChat?.text]);

  const item = videoState.currentItem;
  const isHls = item.sourceType === 'hls';
  const isMp4 = item.sourceType === 'mp4';
  const isVideoStream = isMp4 || isHls;
  const isYouTube = item.sourceType === 'youtube';
  const isBilibili = item.sourceType === 'bilibili';

  // 外部静音状态同步到主屏真实音频播放器
  useEffect(() => {
    if (silent || externalMuted === undefined) return;
    setMuted(externalMuted);
    if (!externalMuted) setAutoplayMuted(false);
    const el = videoRef.current;
    if (el) {
      el.muted = externalMuted;
      if (!externalMuted && el.volume === 0) el.volume = 0.8;
    }
    if (isYouTube) {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        try {
          win.postMessage(
            JSON.stringify({ event: 'command', func: externalMuted ? 'mute' : 'unMute', args: [] }),
            '*'
          );
        } catch {
          /* ignore */
        }
      }
    }
  }, [silent, externalMuted, isYouTube]);

  // 回调放进 ref，避免父组件每次渲染都重建事件监听
  const onPlaybackTimeRef = useRef(onPlaybackTime);
  onPlaybackTimeRef.current = onPlaybackTime;
  const onMediaEndedRef = useRef(onMediaEnded);
  onMediaEndedRef.current = onMediaEnded;
  const onVideoControlRef = useRef(onVideoControl);
  onVideoControlRef.current = onVideoControl;
  const onSkipNextRef = useRef(onSkipNext);
  onSkipNextRef.current = onSkipNext;

  const updateSystemPipState = useCallback((active: boolean) => {
    if (systemPipActiveRef.current === active) return;
    systemPipActiveRef.current = active;
    setIsSystemPipActive(active);
    onSystemPipChangeRef.current?.(active);
  }, []);

  /** 确保内置动画画布已绑定到隐藏 <video> 流（兼容 iOS Safari 同步触发系统画中画） */
  const primeBuiltinCanvasPipVideo = useCallback((): HTMLVideoElement | null => {
    if (isMini) return null;
    const canvas = builtinCanvasRef.current;
    const pipVideo = canvasPipVideoRef.current;
    if (!canvas || !pipVideo) return null;

    const captureFn = (
      canvas as HTMLCanvasElement & { captureStream?: (frameRate?: number) => MediaStream }
    ).captureStream;
    if (typeof captureFn !== 'function') return null;

    const existing = canvasStreamRef.current;
    const hasLiveTrack = Boolean(
      existing && existing.getVideoTracks().some((t) => t.readyState === 'live')
    );

    if (!hasLiveTrack) {
      if (existing) {
        existing.getTracks().forEach((t) => t.stop());
      }
      try {
        const stream = captureFn.call(canvas, 24);
        canvasStreamRef.current = stream;
        pipVideo.srcObject = stream;
      } catch {
        return null;
      }
    } else if (pipVideo.srcObject !== existing) {
      pipVideo.srcObject = existing;
    }

    pipVideo.muted = true;
    pipVideo.playsInline = true;
    if (pipVideo.paused) {
      pipVideo.play().catch(() => {});
    }
    return pipVideo;
  }, [isMini]);

  // 内置影片下提前预热隐藏画布视频流，保证 iOS Safari 点「小窗」时可同步进入画中画
  useEffect(() => {
    if (isMini || item.sourceType !== 'builtin') {
      if (canvasStreamRef.current) {
        canvasStreamRef.current.getTracks().forEach((t) => t.stop());
        canvasStreamRef.current = null;
      }
      if (canvasPipVideoRef.current) {
        canvasPipVideoRef.current.srcObject = null;
      }
      return;
    }
    const timer = window.setTimeout(() => {
      primeBuiltinCanvasPipVideo();
    }, 180);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isMini, item.sourceType, item.id, primeBuiltinCanvasPipVideo]);

  // 组件卸载时释放画布捕获流
  useEffect(() => {
    return () => {
      if (canvasStreamRef.current) {
        canvasStreamRef.current.getTracks().forEach((t) => t.stop());
        canvasStreamRef.current = null;
      }
    };
  }, []);

  // 监听原生 Video PiP（Android Chrome / Desktop）与 iOS Safari WebKit PresentationMode 事件
  useEffect(() => {
    if (isMini) return;
    const targets: HTMLVideoElement[] = [];
    if (videoRef.current) targets.push(videoRef.current);
    if (canvasPipVideoRef.current) targets.push(canvasPipVideoRef.current);
    if (targets.length === 0) return;

    const onEnter = () => updateSystemPipState(true);
    const onLeave = () => {
      const stillInPip =
        isVideoElementInPip(videoRef.current) || isVideoElementInPip(canvasPipVideoRef.current);
      updateSystemPipState(stillInPip);
    };
    const onWebKitChange = (ev: Event) => {
      const el = ev.currentTarget as WebKitPipVideoElement | null;
      const inPip = el?.webkitPresentationMode === 'picture-in-picture';
      if (inPip) updateSystemPipState(true);
      else onLeave();
    };

    for (const el of targets) {
      el.addEventListener('enterpictureinpicture', onEnter);
      el.addEventListener('leavepictureinpicture', onLeave);
      el.addEventListener('webkitpresentationmodechanged', onWebKitChange);
    }
    return () => {
      for (const el of targets) {
        el.removeEventListener('enterpictureinpicture', onEnter);
        el.removeEventListener('leavepictureinpicture', onLeave);
        el.removeEventListener('webkitpresentationmodechanged', onWebKitChange);
      }
    };
  }, [isMini, item.id, item.sourceType, retryNonce, updateSystemPipState]);

  // 手机锁屏/跨应用画中画媒体控制（Media Session API + 实时弹幕预览 + 进度条同步）
  useEffect(() => {
    if (isMini || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: item.title || '共享影院',
          artist: formatMediaSessionChatArtist({
            latestChat: mediaSessionChatHint,
            roomName,
            viewerCount,
          }),
          album: item.sourceType === 'builtin' ? '内置放映厅' : '房间同步点播',
        });
      }
      ms.playbackState = videoState.isPlaying ? 'playing' : 'paused';
    } catch {
      /* ignore */
    }

    const safeSetHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* unsupported action on this mobile browser */
      }
    };

    safeSetHandler('play', canControlProgress ? () => onVideoControlRef.current('play') : null);
    safeSetHandler('pause', canControlProgress ? () => onVideoControlRef.current('pause') : null);
    safeSetHandler('nexttrack', canSkip && hasNext ? () => onSkipNextRef.current?.() : null);
    safeSetHandler(
      'seekbackward',
      canControlProgress
        ? () => {
            const cur = videoRef.current?.currentTime ?? displayTime;
            onVideoControlRef.current('seek', Math.max(0, cur - 10));
          }
        : null
    );
    safeSetHandler(
      'seekforward',
      canControlProgress
        ? () => {
            const cur = videoRef.current?.currentTime ?? displayTime;
            onVideoControlRef.current('seek', cur + 10);
          }
        : null
    );
    safeSetHandler(
      'seekto',
      canControlProgress
        ? (details) => {
            if (typeof details.seekTime !== 'number' || !Number.isFinite(details.seekTime)) return;
            const el = videoRef.current;
            if (el) {
              try {
                el.currentTime = details.seekTime;
              } catch {
                /* ignore */
              }
            }
            onVideoControlRef.current('seek', details.seekTime);
          }
        : null
    );

    return () => {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('nexttrack', null);
      safeSetHandler('seekbackward', null);
      safeSetHandler('seekforward', null);
      safeSetHandler('seekto', null);
    };
  }, [
    isMini,
    item.title,
    item.sourceType,
    videoState.isPlaying,
    canControlProgress,
    canSkip,
    hasNext,
    mediaSessionChatHint,
    roomName,
    viewerCount,
  ]);

  // 同步当前播放位置到系统画中画 / 锁屏进度条（MediaSession.setPositionState）
  useEffect(() => {
    if (isMini || !isSystemPipActive || isLiveStream) return;
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession as MediaSession & {
      setPositionState?: (state?: MediaPositionState) => void;
    };
    if (typeof ms.setPositionState !== 'function') return;
    const activeDur =
      isVideoStream && mediaDuration > 0 && Number.isFinite(mediaDuration)
        ? mediaDuration
        : item.durationSec || 0;
    if (activeDur <= 0) return;
    try {
      ms.setPositionState({
        duration: activeDur,
        playbackRate: videoState.isPlaying ? 1 : 0,
        position: Math.max(0, Math.min(activeDur, displayTime)),
      });
    } catch {
      /* ignore out-of-range position errors */
    }
  }, [
    isMini,
    isSystemPipActive,
    isLiveStream,
    isVideoStream,
    mediaDuration,
    item.durationSec,
    videoState.isPlaying,
    displayTime,
  ]);

  // 向外暴露跨应用系统画中画控制句柄
  useEffect(() => {
    if (isMini || !systemPipControlRef) return;
    systemPipControlRef.current = {
      toggleSystemPip: async (): Promise<SystemPipResult> => {
        if (systemPipActiveRef.current) {
          await exitVideoElementPip(videoRef.current);
          await exitVideoElementPip(canvasPipVideoRef.current);
          updateSystemPipState(false);
          return { ok: true, active: false };
        }

        if (!canSourceUseSystemVideoPip(item.sourceType)) {
          return { ok: false, active: false, reason: 'iframe-source' };
        }

        const targetVideo =
          item.sourceType === 'builtin' ? primeBuiltinCanvasPipVideo() : videoRef.current;

        if (!targetVideo) {
          return { ok: false, active: false, reason: 'not-ready' };
        }

        const res = await enterVideoElementPip(targetVideo);
        if (res.ok && res.active) {
          updateSystemPipState(true);
        }
        return res;
      },
      exitSystemPip: async () => {
        await exitVideoElementPip(videoRef.current);
        await exitVideoElementPip(canvasPipVideoRef.current);
        updateSystemPipState(false);
      },
      isSystemPipActive: () => systemPipActiveRef.current,
    };
    return () => {
      if (systemPipControlRef) systemPipControlRef.current = null;
    };
  }, [
    isMini,
    systemPipControlRef,
    item.sourceType,
    primeBuiltinCanvasPipVideo,
    updateSystemPipState,
  ]);
  /** 内置短片是循环动画，用"时间回绕"或到达时长判断跑完一轮 */
  const prevBuiltinTimeRef = useRef<number | null>(null);
  const builtinItemRef = useRef<string>('');
  const endedSentKeyRef = useRef<string | null>(null);
  /** 上次上报「播完了」的时间：服务端没认（各端时钟偏差）时用来重试 */
  const lastEndedSentAtRef = useRef(0);

  /** YouTube IFrame postMessage 状态跟踪 */
  const ytTimeRef = useRef<number | null>(null);
  const ytPlayerStateRef = useRef<number>(-1);
  const ytLastSeekCommandMsRef = useRef<number>(0);
  const ytRemoteSyncMsRef = useRef<number>(0);
  const initialVideoSeekDoneRef = useRef<boolean>(false);
  /** YouTube 是否已尝试过「静音换自动播放」，每部片只试一次，避免反复 mute */
  const ytAutoMuteTriedRef = useRef<boolean>(false);
  const ytAutoMuteTimerRef = useRef<number | null>(null);

  const sendYouTubeCmd = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args,
        }),
        '*'
      );
    } catch {
      /* ignore */
    }
  }, []);

  const registerYouTubeListeners = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'listening', id: item.id }), '*');
      sendYouTubeCmd('addEventListener', ['onStateChange']);
    } catch {
      /* ignore */
    }
  }, [item.id, sendYouTubeCmd]);

  /** 点「小窗」时由 App 递增：立刻把主屏的声音打开（用户手势还在，浏览器不会拦） */
  const lastUnmuteSignalRef = useRef(unmuteSignal);
  useEffect(() => {
    if (unmuteSignal === lastUnmuteSignalRef.current) return;
    lastUnmuteSignalRef.current = unmuteSignal;
    if (silent) return; // 小窗镜像本身不出声
    const el = videoRef.current;
    setMuted(false);
    setAutoplayMuted(false);
    if (el) {
      el.muted = false;
      if (el.volume === 0) el.volume = 0.8;
      if (videoState.isPlaying && el.paused) el.play().catch(() => {});
    }
    if (isYouTube) {
      sendYouTubeCmd('setVolume', [Math.round((volume || 0.8) * 100)]);
      sendYouTubeCmd('unMute');
      if (videoState.isPlaying) sendYouTubeCmd('playVideo');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unmuteSignal]);

  const getExpectedTime = () => {
    if (!videoState.isPlaying) return videoState.currentTime;
    const nowServer = Date.now() + serverTimeOffsetMs;
    const elapsed = Math.max(0, (nowServer - videoState.updatedAtMs) / 1000);
    const total = videoState.currentTime + elapsed;
    const dur =
      (isVideoStream || isYouTube) && mediaDuration > 0
        ? mediaDuration
        : item.durationSec;
    if (dur && dur > 0 && Number.isFinite(dur)) {
      // B 站和 mp4 一样是线性播放，到片尾就停在 dur（用于判断「播完」）；
      // 只有内置待机短片需要取模，让它无限循环
      return isVideoStream || isYouTube || isBilibili ? Math.min(total, dur) : total % dur;
    }
    return total;
  };

  /** 当前真实播放位置：video 元素或 YouTube 汇报，其它用服务端时钟 */
  const currentPlaybackTime = () => {
    const el = videoRef.current;
    if (isVideoStream && el && el.readyState >= 1 && Number.isFinite(el.currentTime)) {
      return el.currentTime;
    }
    if (isYouTube && ytTimeRef.current != null && Number.isFinite(ytTimeRef.current)) {
      return ytTimeRef.current;
    }
    return getExpectedTime();
  };

  // 换片或手动重试时重置状态
  useEffect(() => {
    setMediaDuration(0);
    setIsLiveStream(false);
    setMediaError(null);
    setIsBuffering(isVideoStream);
    setSeekDraft(null);
    displayedSecRef.current = -1;
    ytTimeRef.current = null;
    ytPlayerStateRef.current = -1;
    initialVideoSeekDoneRef.current = false;
    ytAutoMuteTriedRef.current = false;
    if (ytAutoMuteTimerRef.current != null) {
      window.clearTimeout(ytAutoMuteTimerRef.current);
      ytAutoMuteTimerRef.current = null;
    }
    setAutoplayMuted(false);
    setDisplayTime(videoState.currentTime || 0);
    endedSentKeyRef.current = null;
    if (seekTimerRef.current) {
      window.clearTimeout(seekTimerRef.current);
      seekTimerRef.current = null;
    }
    return () => {
      if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, retryNonce]);

  // HLS.js 挂载 / 销毁与错误恢复
  useEffect(() => {
    if (!isHls) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    const el = videoRef.current;
    if (!el) return;

    let mediaRecoverAttempts = 0;
    let networkRecoverAttempts = 0;
    let disposed = false;

    if (canUseMseHls()) {
      // 动态加载：只有真的要播 m3u8 才拉这 600KB，不拖累首屏
      let hls: Hls | null = null;

      import('hls.js')
        .then(({ default: HlsCtor }) => {
          if (disposed || !videoRef.current) return;

          const instance = new HlsCtor({
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 30,
          });
          hls = instance;
          hlsRef.current = instance;

          instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
            if (disposed) return;
            setMediaError(null);
            if (videoState.isPlaying) {
              el.play().catch(() => {
                el.muted = true;
                setMuted(true);
                setAutoplayMuted(true);
                el.play().catch(() => {});
              });
            }
          });

          instance.on(HlsCtor.Events.LEVEL_UPDATED, (_evt: unknown, data: any) => {
            if (disposed) return;
            if (data?.details) {
              setIsLiveStream(Boolean(data.details.live));
              if (
                !data.details.live &&
                Number.isFinite(data.details.totalduration) &&
                data.details.totalduration > 0
              ) {
                setMediaDuration(data.details.totalduration);
              }
            }
          });

          instance.on(HlsCtor.Events.ERROR, (_evt: unknown, data: any) => {
            if (disposed || !data.fatal) return;
            if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && networkRecoverAttempts < 1) {
              networkRecoverAttempts += 1;
              instance.startLoad();
              return;
            }
            if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && mediaRecoverAttempts < 1) {
              mediaRecoverAttempts += 1;
              instance.recoverMediaError();
              return;
            }
            setIsBuffering(false);
            setMediaError(`HLS 播放失败 (${data.details || '网络或跨域受限'})`);
            instance.destroy();
            if (hlsRef.current === instance) hlsRef.current = null;
          });

          instance.loadSource(item.url);
          instance.attachMedia(el);
        })
        .catch(() => {
          if (disposed) return;
          setIsBuffering(false);
          setMediaError('HLS 播放组件加载失败，检查网络后重试');
        });

      return () => {
        disposed = true;
        if (hls) {
          hls.destroy();
          if (hlsRef.current === hls) hlsRef.current = null;
        }
      };
    }

    if (el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = item.url;
      return () => {
        el.removeAttribute('src');
        el.load();
      };
    }

    setIsBuffering(false);
    setMediaError('当前浏览器不支持 HLS (.m3u8) 流媒体播放');
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHls, item.id, item.url, retryNonce]);

  // 同步音量与静音到 <video>
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideoStream) return;
    el.volume = volume;
    el.muted = muted;
  }, [volume, muted, isVideoStream, item.id, retryNonce]);

  /**
   * 后台播放：把这一页登记成一个「正在播放的媒体会话」。
   *
   * 桌面浏览器本来就不会因为切标签页而暂停 <video>（实测切后台 5 秒 currentTime 照样推进），
   * 但没有 MediaSession 时，Android 和部分桌面浏览器不会把它当媒体处理 ——
   * 后台不显示媒体通知、锁屏和耳机按键也控制不了，系统更容易把标签页冻结掉。
   * 注册之后，切到别的网页/别的 App，声音继续，还能用系统媒体面板暂停、快进。
   */
  useEffect(() => {
    if (silent || !isVideoStream) return;
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    try {
      ms.metadata = new MediaMetadata({
        title: item.title || 'KokoSpace',
        artist: 'KokoSpace 共看影院',
        album: 'KokoSpace',
        artwork: item.thumbnail ? [{ src: item.thumbnail, sizes: '512x512' }] : [],
      });
    } catch {
      /* 老浏览器没有 MediaMetadata 构造函数，忽略 */
    }

    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* 该浏览器不支持这个动作 */
      }
    };

    set('play', () => onVideoControlRef.current('play'));
    set('pause', () => onVideoControlRef.current('pause'));
    set('seekbackward', () => {
      const el = videoRef.current;
      if (el && Number.isFinite(el.currentTime)) {
        onVideoControlRef.current('seek', Math.max(0, el.currentTime - 10));
      }
    });
    set('seekforward', () => {
      const el = videoRef.current;
      if (el && Number.isFinite(el.currentTime)) {
        onVideoControlRef.current('seek', el.currentTime + 10);
      }
    });
    set('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        onVideoControlRef.current('seek', details.seekTime);
      }
    });
    set('nexttrack', onSkipNext ? () => onSkipNext() : null);

    return () => {
      for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'nexttrack'] as MediaSessionAction[]) {
        set(a, null);
      }
    };
  }, [isVideoStream, silent, item.id, item.title, item.thumbnail, onSkipNext]);

  // 系统媒体面板上的播放/暂停按钮要跟着房间状态走
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = videoState.isPlaying ? 'playing' : 'paused';
    } catch {
      /* 忽略 */
    }
  }, [videoState.isPlaying]);

  /**
   * 切回前台时把播放状态重新压回元素上。
   *
   * 移动端（尤其 iOS）切到后台会把整个页面挂起，回来时元素停在 paused；
   * 部分浏览器还会在后台把音量/静音重置成默认值。这里只在「房间在播、元素却没动」
   * 时才补一次 play()，不会打断用户主动暂停。
   */
  useEffect(() => {
    if (silent || !isVideoStream) return;
    const heal = () => {
      if (document.visibilityState === 'hidden') return;
      const el = videoRef.current;
      if (!el) return;
      el.volume = volume;
      el.muted = muted;
      if (videoState.isPlaying && el.paused && !el.ended) {
        el.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', heal);
    window.addEventListener('pageshow', heal);
    window.addEventListener('focus', heal);
    return () => {
      document.removeEventListener('visibilitychange', heal);
      window.removeEventListener('pageshow', heal);
      window.removeEventListener('focus', heal);
    };
  }, [isVideoStream, silent, videoState.isPlaying, volume, muted]);

  // 点播人上报真实播放位置（mp4 / hls）：seek 中 / 未就绪 / 直播流时不上报
  useEffect(() => {
    if (!isVideoStream) return;
    const el = videoRef.current;
    if (!el) return;
    const report = () => {
      if (isLiveStream || el.seeking || el.readyState < 2) return;
      if (!Number.isFinite(el.currentTime)) return;
      onPlaybackTimeRef.current?.(el.currentTime);
    };
    el.addEventListener('timeupdate', report);
    el.addEventListener('seeked', report);
    report();
    return () => {
      el.removeEventListener('timeupdate', report);
      el.removeEventListener('seeked', report);
    };
  }, [isVideoStream, isLiveStream, item.url, retryNonce]);

  // <video> 播放/暂停同步
  useEffect(() => {
    if (!isVideoStream) return;
    const el = videoRef.current;
    if (!el) return;

    if (videoState.isPlaying && el.paused) {
      el.play().catch(() => {
        el.muted = true;
        setMuted(true);
        setAutoplayMuted(true);
        el.play().catch(() => {});
      });
    } else if (!videoState.isPlaying && !el.paused) {
      el.pause();
    }
  }, [videoState.isPlaying, item.id, item.url, isVideoStream, retryNonce]);

  /**
   * 播放守护：房间在播，本地就必须在播。
   *
   * 只靠 autoPlay 属性和 onCanPlay 会漏：自动播放被浏览器策略拒掉之后，
   * 浏览器会停下缓冲，canplay 可能再也不触发，onCanPlay 里的补播就永远跑不到，
   * 客人看到的就是一张静止画面 —— 只能自己去点。
   * 这里每 700ms 查一次，没在播就补一次；被拒就降级静音再补。
   */
  useEffect(() => {
    if (!isVideoStream || !videoState.isPlaying || mediaError) {
      setLocalStuck(false);
      return;
    }
    let attempts = 0;
    const id = window.setInterval(() => {
      const el = videoRef.current;
      if (!el) return;
      // 已经在播，或已经播完（ended 也满足 paused），守护结束
      if (!el.paused || el.ended) {
        window.clearInterval(id);
        setLocalStuck(false);
        return;
      }
      if (el.readyState < 1) return; // 连元数据都没到，再等等
      attempts += 1;
      if (attempts === 8) setLocalStuck(true); // 约 5.6s 还没动：露出兜底按钮
      if (attempts > 40) {
        window.clearInterval(id);
        return;
      }
      el.play().catch(() => {
        el.muted = true;
        setMuted(true);
        setAutoplayMuted(true);
        el.play().catch(() => {});
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [isVideoStream, videoState.isPlaying, item.id, retryNonce, mediaError]);

  // YouTube IFrame Player API postMessage 监听与双向同步
  useEffect(() => {
    if (!isYouTube) return;

    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }
      let data: Record<string, any>;
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data || typeof data !== 'object') return;

      if (data.event === 'onReady') {
        setIsBuffering(false);
        sendYouTubeCmd('setVolume', [Math.round(volume * 100)]);
        sendYouTubeCmd(muted ? 'mute' : 'unMute');
        if (videoState.isPlaying) {
          sendYouTubeCmd('playVideo');
        } else {
          sendYouTubeCmd('pauseVideo');
        }
      }

      if (data.event === 'infoDelivery' && data.info && typeof data.info === 'object') {
        const info = data.info;
        if (typeof info.duration === 'number' && Number.isFinite(info.duration) && info.duration > 0) {
          setMediaDuration(info.duration);
        }
        if (typeof info.currentTime === 'number' && Number.isFinite(info.currentTime)) {
          ytTimeRef.current = info.currentTime;
          if (canControlProgress) {
            onPlaybackTimeRef.current?.(info.currentTime);
          }
        }
        if (typeof info.playerState === 'number') {
          const prevYtState = ytPlayerStateRef.current;
          ytPlayerStateRef.current = info.playerState;
          if (info.playerState === 3) {
            setIsBuffering(true);
          } else if (info.playerState === 1 || info.playerState === 2 || info.playerState === 5) {
            setIsBuffering(false);
          }
          /**
           * 自动播放被浏览器拦下时，YouTube 会停在「已就绪待播」(5) 不动。
           * 观察 2 秒仍然没走，就静音重试一次 —— 静音播放是策略放行的。
           */
          if (info.playerState === 5 && videoState.isPlaying && !ytAutoMuteTriedRef.current) {
            if (ytAutoMuteTimerRef.current == null) {
              ytAutoMuteTimerRef.current = window.setTimeout(() => {
                ytAutoMuteTimerRef.current = null;
                if (ytPlayerStateRef.current !== 5 || ytAutoMuteTriedRef.current) return;
                ytAutoMuteTriedRef.current = true;
                setMuted(true);
                setAutoplayMuted(true);
                sendYouTubeCmd('mute');
                sendYouTubeCmd('playVideo');
              }, 2000);
            }
          } else if (ytAutoMuteTimerRef.current != null) {
            window.clearTimeout(ytAutoMuteTimerRef.current);
            ytAutoMuteTimerRef.current = null;
          }
          // 控片人在 YouTube 内置按钮点击暂停/继续时，同步到全房间
          if (
            canControlProgress &&
            Date.now() - ytRemoteSyncMsRef.current > 1200 &&
            ((prevYtState === 1 && info.playerState === 2) ||
              (prevYtState === 2 && info.playerState === 1))
          ) {
            const nextAction = info.playerState === 2 ? 'pause' : 'play';
            if (
              (nextAction === 'pause' && videoState.isPlaying) ||
              (nextAction === 'play' && !videoState.isPlaying)
            ) {
              ytRemoteSyncMsRef.current = Date.now();
              onVideoControl(nextAction, ytTimeRef.current ?? getExpectedTime());
            }
          }
          // YouTube 的 ENDED 状态同样不限定控片人：谁看到都能报，服务端校验
          if (info.playerState === 0) {
            const endKey = `${item.id}:${videoState.updatedAtMs}`;
            if (endedSentKeyRef.current !== endKey) {
              endedSentKeyRef.current = endKey;
              onMediaEndedRef.current?.();
            }
          }
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (ytAutoMuteTimerRef.current != null) {
        window.clearTimeout(ytAutoMuteTimerRef.current);
        ytAutoMuteTimerRef.current = null;
      }
    };
  }, [
    isYouTube,
    item.id,
    videoState.isPlaying,
    videoState.updatedAtMs,
    canControlProgress,
    muted,
    volume,
    onVideoControl,
    sendYouTubeCmd,
  ]);

  // YouTube 音量与静音同步
  useEffect(() => {
    if (!isYouTube) return;
    sendYouTubeCmd('setVolume', [Math.round(volume * 100)]);
    sendYouTubeCmd(muted ? 'mute' : 'unMute');
  }, [isYouTube, volume, muted, sendYouTubeCmd]);

  // YouTube 播放状态与进度下行命令
  useEffect(() => {
    if (!isYouTube) return;
    const ytState = ytPlayerStateRef.current;
    if (videoState.isPlaying && ytState !== 1 && ytState !== 3) {
      ytRemoteSyncMsRef.current = Date.now();
      sendYouTubeCmd('playVideo');
    } else if (!videoState.isPlaying && ytState === 1) {
      ytRemoteSyncMsRef.current = Date.now();
      sendYouTubeCmd('pauseVideo');
    }

    const expected = getExpectedTime();
    const cur = ytTimeRef.current;
    if (
      !canControlProgress &&
      cur != null &&
      Math.abs(expected - cur) > 1.5 &&
      Date.now() - ytLastSeekCommandMsRef.current > 800
    ) {
      ytLastSeekCommandMsRef.current = Date.now();
      ytRemoteSyncMsRef.current = Date.now();
      sendYouTubeCmd('seekTo', [expected, true]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isYouTube, videoState.isPlaying, videoState.currentTime, videoState.updatedAtMs, canControlProgress, sendYouTubeCmd]);

  // 逐帧：UI 进度 + 非点播人持续追踪权威时间（含缓冲后的追赶）
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = videoRef.current;
      const serverTime = getExpectedTime();

      if (isVideoStream && !isLiveStream && el && !canControlProgress && !el.seeking) {
        if (!videoState.isPlaying) {
          if (el.readyState >= 1 && Math.abs(serverTime - el.currentTime) > 0.3) {
            try {
              el.currentTime = serverTime;
            } catch {
              /* ignore */
            }
          }
          if (el.playbackRate !== 1) el.playbackRate = 1;
        } else if (el.readyState >= 2) {
          const drift = serverTime - el.currentTime;
          const abs = Math.abs(drift);
          if (abs > 0.3) {
            try {
              el.currentTime = serverTime;
            } catch {
              /* ignore */
            }
            if (el.playbackRate !== 1) el.playbackRate = 1;
          } else if (abs > 0.06) {
            el.playbackRate = 1 + Math.max(-0.1, Math.min(0.1, drift * 0.6));
          } else if (el.playbackRate !== 1) {
            el.playbackRate = 1;
          }
        }
      } else if (isVideoStream && el && el.playbackRate !== 1) {
        el.playbackRate = 1;
      }

      if (
        isYouTube &&
        !canControlProgress &&
        ytTimeRef.current != null &&
        Date.now() - ytLastSeekCommandMsRef.current > 2500 &&
        Math.abs(serverTime - ytTimeRef.current) > 2.2
      ) {
        ytLastSeekCommandMsRef.current = Date.now();
        sendYouTubeCmd('seekTo', [serverTime, true]);
      }

      const t =
        isVideoStream && el && el.readyState >= 1 && Number.isFinite(el.currentTime)
          ? el.currentTime
          : isYouTube && ytTimeRef.current != null && Number.isFinite(ytTimeRef.current)
            ? ytTimeRef.current
            : serverTime;

      const sec = Math.floor(t);
      if (sec !== displayedSecRef.current) {
        displayedSecRef.current = sec;
        setDisplayTime(t);
      }

      if (item.sourceType === 'builtin' && builtinCanvasRef.current) {
        const canvas = builtinCanvasRef.current;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawBuiltinVectorFilm(ctx, canvas.width, canvas.height, serverTime, item.builtinMode || 'cosmos');
          if (!isMini && systemPipActiveRef.current) {
            drawPipCanvasHudOverlay(ctx, canvas.width, canvas.height, {
              title: item.title,
              viewerCount,
              currentTime: serverTime,
              duration: item.durationSec || 180,
              isPlaying: videoState.isPlaying,
              messages: miniChatRef.current,
              reactions: reactionsRef.current,
            });
          }
        }
      }

      const activeDur =
        (isVideoStream || isYouTube) && mediaDuration > 0 && Number.isFinite(mediaDuration)
          ? mediaDuration
          : item.durationSec || 0;
      if (
        !isLiveStream &&
        autoSkipOutroSec > 0 &&
        canControlProgress &&
        videoState.isPlaying &&
        hasNext &&
        activeDur > autoSkipOutroSec + 5 &&
        t >= activeDur - autoSkipOutroSec
      ) {
        const endKey = `${item.id}:${videoState.updatedAtMs}`;
        if (endedSentKeyRef.current !== endKey) {
          endedSentKeyRef.current = endKey;
          onMediaEndedRef.current?.();
        }
      }

      // B 站播放器没有 ended 事件：用房间时钟 + 已知时长判断播完，自动推进下一部。
      // 时长来自 /api/parse-video 或浏览器 JSONP；拿不到时长就退化成「播完停住」。
      //
      // 这里**不限定控片人**：控片人切后台时 rAF 会被浏览器暂停，他本人也可能已经
      // 退出房间，只让他一个人上报会让整屋人永远停在片尾。现在任何人在前台看着
      // 都能上报，服务端按「已播到 90%」校验 + expectedItemId 去重。
      // 4 秒节流是为了服务端拒绝时（时钟偏差）还能重试，而不是发一次就死心。
      //
      // 也不限定 isPlaying：暂停时 getExpectedTime() 返回的是 currentTime 而不是外推值，
      // 它若已经贴在片尾，说明是「播完停住」而不是「暂停在中间」。这种状态以前会被
      // 整段跳过，房间永远停在最后一帧。暂停时多等 3 秒，给「想重看」的人留余地。
      const biliAtTail = activeDur > 5 && t >= activeDur - 0.5;
      const biliHoldOk =
        videoState.isPlaying ||
        Date.now() + serverTimeOffsetMs - videoState.updatedAtMs > 3000;
      if (isBilibili && !isLiveStream && biliAtTail && biliHoldOk) {
        const endKey = `${item.id}:${videoState.updatedAtMs}`;
        const nowMs = Date.now();
        const retryDue = nowMs - lastEndedSentAtRef.current > 4000;
        if (endedSentKeyRef.current !== endKey || retryDue) {
          endedSentKeyRef.current = endKey;
          lastEndedSentAtRef.current = nowMs;
          onMediaEndedRef.current?.();
        }
      }

      if (item.sourceType === 'builtin' && canControlProgress) {
        if (builtinItemRef.current !== item.id) {
          builtinItemRef.current = item.id;
          prevBuiltinTimeRef.current = null;
        }
        const dur = item.durationSec || 180;
        const prev = prevBuiltinTimeRef.current;
        const rawElapsed = videoState.isPlaying
          ? Math.max(0, (Date.now() + serverTimeOffsetMs - videoState.updatedAtMs) / 1000)
          : 0;
        const rawTotal = videoState.currentTime + rawElapsed;
        const wrappedAtEnd = prev != null && dur > 5 && prev > dur - 2 && serverTime < 2;
        const reachedEnd = videoState.isPlaying && dur > 5 && rawTotal >= dur;
        if (wrappedAtEnd || reachedEnd) {
          const endKey = `${item.id}:${videoState.updatedAtMs}`;
          if (endedSentKeyRef.current !== endKey) {
            endedSentKeyRef.current = endKey;
            onMediaEndedRef.current?.();
          }
        }
        prevBuiltinTimeRef.current = serverTime;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    videoState,
    serverTimeOffsetMs,
    item.id,
    item.sourceType,
    item.builtinMode,
    item.durationSec,
    isVideoStream,
    isYouTube,
    isLiveStream,
    canControlProgress,
    mediaDuration,
    autoSkipOutroSec,
    hasNext,
    sendYouTubeCmd,
    isMini,
  ]);

  // 切到手机桌面或其他 App 时浏览器会暂停 rAF：内置影片在系统画中画期间用定时器兜底续帧，防止悬浮画面卡住
  useEffect(() => {
    if (isMini || !isSystemPipActive || item.sourceType !== 'builtin') return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) return;
      const canvas = builtinCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const nowServer = Date.now() + serverTimeOffsetMs;
      const elapsed = videoState.isPlaying
        ? Math.max(0, (nowServer - videoState.updatedAtMs) / 1000)
        : 0;
      const t = videoState.currentTime + elapsed;
      drawBuiltinVectorFilm(ctx, canvas.width, canvas.height, t, item.builtinMode || 'cosmos');
      drawPipCanvasHudOverlay(ctx, canvas.width, canvas.height, {
        title: item.title,
        viewerCount,
        currentTime: t,
        duration: item.durationSec || 180,
        isPlaying: videoState.isPlaying,
        messages: miniChatRef.current,
        reactions: reactionsRef.current,
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [
    isMini,
    isSystemPipActive,
    item.sourceType,
    item.builtinMode,
    item.title,
    item.durationSec,
    viewerCount,
    serverTimeOffsetMs,
    videoState.isPlaying,
    videoState.updatedAtMs,
    videoState.currentTime,
  ]);

  const formatSec = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  // Convert world rect to screen rect unless Theater Focus mode is enabled
  const screenLeft = viewport.width / 2 + (screenWorldRect.x - camera.x) * camera.zoom;
  const screenTop = viewport.height / 2 + (screenWorldRect.y - camera.y) * camera.zoom;
  const screenW = screenWorldRect.width * camera.zoom;
  const screenH = screenWorldRect.height * camera.zoom;

  // 聚焦模式按 16:9 推尺寸。
  // 原来是固定 min(94vw,960px) × min(58vh,540px)：竖屏手机上变成 367×489 的竖条，
  // 16:9 的视频缩在里面只有 206px 高，上下两百多像素全是黑边。
  // 现在用宽度推高度（视频区 16:9 + 标题栏/控制条约 72px），再用视口高度兜底。
  const focusWidth = Math.min(viewport.width * 0.94, 1100);
  const focusHeight = Math.min(
    focusWidth * (9 / 16) + 72,
    Math.max(240, viewport.height * 0.82)
  );

  /** 手机/桌面页面内小窗尺寸：支持紧凑悬浮态 ↔ 宽卡展开态自由切换 */
  const { width: miniWidth, height: miniHeight } = computeMiniDimensions(
    viewport.width,
    viewport.height,
    miniExpanded,
    Boolean(miniPanel)
  );

  /** 拖/转屏之后把窗口拉回视口内；上边界留出顶部导航（56px），否则会被压在导航栏下面 */
  const clampMiniPos = (x: number, y: number) => {
    const w = miniBoxRef.current?.offsetWidth ?? miniWidth;
    const h = miniBoxRef.current?.offsetHeight ?? miniHeight;
    return {
      x: Math.max(8, Math.min(Math.max(8, viewport.width - w - 8), x)),
      y: Math.max(66, Math.min(Math.max(66, viewport.height - h - 86), y)),
    };
  };

  useEffect(() => {
    if (!isMini || !miniPos) return;
    const next = clampMiniPos(miniPos.x, miniPos.y);
    if (next.x !== miniPos.x || next.y !== miniPos.y) setMiniPos(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMini, viewport.width, viewport.height, miniWidth, miniHeight]);

  // 拖动用 Pointer Events：鼠标和手指走同一套，坐标相对舞台容器计算（兼容居中竖屏画幅）
  const handleMiniPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMini) return;
    // 顶栏上的按钮不参与拖动
    if ((e.target as HTMLElement).closest('button')) return;
    const box = miniBoxRef.current?.getBoundingClientRect();
    const parentBox = (miniBoxRef.current?.offsetParent as HTMLElement | null)?.getBoundingClientRect();
    if (!box) return;
    miniDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: box.left - (parentBox?.left ?? 0),
      originY: box.top - (parentBox?.top ?? 0),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMiniPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = miniDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setMiniPos(
      clampMiniPos(
        drag.originX + (e.clientX - drag.startX),
        drag.originY + (e.clientY - drag.startY)
      )
    );
  };

  const endMiniDrag = () => {
    miniDragRef.current = null;
  };

  /** 嵌入房间背景镂空拱窗模式：画面铺满窗口，拱门/吊灯/音箱前景图盖在边缘之上，控制条内缩在无遮挡区域 */
  const isEmbedded = Boolean(frameOverlay) && !isTheaterFocused && !isMini && !pipMode;

  const containerStyle: React.CSSProperties = pipMode
    ? { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', zIndex: 1 }
    : isMini
    ? {
        position: 'absolute',
        left: miniPos ? `${miniPos.x}px` : undefined,
        right: miniPos ? undefined : '10px',
        top: miniPos ? `${miniPos.y}px` : '68px',
        width: `${miniWidth}px`,
        height: `${miniHeight}px`,
        zIndex: 38,
      }
    : isTheaterFocused
    ? {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${Math.round(focusWidth)}px`,
        height: `${Math.round(focusHeight)}px`,
        zIndex: 45,
      }
    : isEmbedded
    ? {
        position: 'absolute',
        left: `${screenLeft}px`,
        top: `${screenTop}px`,
        width: `${screenW}px`,
        height: `${screenH}px`,
      }
    : {
        position: 'absolute',
        left: `${screenLeft}px`,
        top: `${screenTop}px`,
        width: `${screenW}px`,
        height: `${screenH}px`,
        zIndex: 12,
      };

  const duration =
    (isVideoStream || isYouTube) && mediaDuration > 0 && Number.isFinite(mediaDuration)
      ? Math.floor(mediaDuration)
      : item.durationSec || 180;

  /** B 站滑块范围：拿不到时长时给 1 小时兜底，避免拖不动 */
  const biliRangeMax = Math.max(60, item.durationSec && item.durationSec > 0 ? item.durationSec : 3600);

  /** B 站「对齐所有人」：把目标时间写进房间状态，所有人的 iframe 按 ?t= 重建 */
  const alignBilibili = () => {
    if (!canControlProgress) return;
    const target = Math.max(0, Math.min(biliRangeMax - 1, biliDraft ?? displayTime));
    setBiliDraft(null);
    onVideoControl('seek', target);
  };

  // iframe 起播点锁定，避免重新渲染重加载 iframe；YouTube 追加 origin 激活 postMessage
  // B 站没有 JS API，只能靠 biliSyncNonce 主动重建 iframe 来「对齐」到目标时间点
  const iframeStartRef = useRef(0);
  const iframeSrc = useMemo(() => {
    if (item.sourceType !== 'youtube' && item.sourceType !== 'bilibili') return item.url;
    const start = Math.floor(getExpectedTime());
    iframeStartRef.current = start;
    if (item.sourceType === 'bilibili') biliAlignedSecRef.current = start;
    try {
      const u = new URL(item.url);
      if (item.sourceType === 'youtube') {
        u.searchParams.set('enablejsapi', '1');
        u.searchParams.set('origin', window.location.origin);
        u.searchParams.set('autoplay', videoState.isPlaying ? '1' : '0');
        // 小窗镜像必须静音起播，不然和大屏的 YouTube 一起出声
        if (silent) u.searchParams.set('mute', '1');
        if (start >= 3) u.searchParams.set('start', String(start));
      } else {
        // B 站播放器是黑盒：只能通过 URL 的 t 参数决定起播点
        if (start >= 1) u.searchParams.set('t', String(start));
        u.searchParams.set('autoplay', videoState.isPlaying ? '1' : '0');
      }
      return u.toString();
    } catch {
      return item.url;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.url, item.sourceType, retryNonce, biliSyncNonce]);

  /**
   * B 站对齐：房间里有人 seek 后，videoState.currentTime 会跳到新位置。
   * 因为 iframe 内部时间读不到也控制不了，唯一的手段是把 iframe 按新时间点重建。
   * 差值小于 2 秒不重建 —— 避免暂停/恢复这种小抖动也触发整段重载。
   */
  useEffect(() => {
    if (!isBilibili) return;
    const target = videoState.currentTime;
    if (!Number.isFinite(target) || target < 0) return;
    if (Math.abs(target - biliAlignedSecRef.current) > 2) {
      setBiliSyncNonce((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBilibili, videoState.currentTime, videoState.updatedAtMs]);

  /** 换片时清掉 B 站对齐草稿 */
  useEffect(() => {
    setBiliDraft(null);
    biliAlignedSecRef.current = 0;
  }, [item.id]);

  /** 点浮层开声音：这是一次真实用户手势，浏览器会放行带声音播放 */
  const handleUnmuteClick = () => {
    const nextVol = volume > 0 ? volume : 0.8;
    setMuted(false);
    setAutoplayMuted(false);
    onExternalMutedChange?.(false);
    const el = videoRef.current;
    if (el) {
      el.muted = false;
      el.volume = nextVol;
      if (videoState.isPlaying && el.paused) el.play().catch(() => {});
    }
    if (isYouTube) {
      sendYouTubeCmd('setVolume', [Math.round(nextVol * 100)]);
      sendYouTubeCmd('unMute');
      if (videoState.isPlaying) sendYouTubeCmd('playVideo');
    }
  };

  const showBottomControls =
    item.sourceType === 'builtin' || isVideoStream || isYouTube;

  /** 大屏把 B 站画面让给小窗（小窗那边的 iframe 才是唯一解，避免双重出声） */
  const deferBiliIframe = !isMini && deferMedia && item.sourceType === 'bilibili';

  /** 按实际渲染宽度（而非浏览器窗口宽度）决定顶栏是否精简，避免桌面端居中竖屏画幅里标题被挤扁 */
  const renderedWidth = isTheaterFocused ? focusWidth : isMini ? miniWidth : screenW;
  const isCompactHeader = isMini || renderedWidth < 520;
  const displayedPlaySec = seekDraft ?? Math.min(duration, Math.floor(displayTime));
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (displayedPlaySec / duration) * 100)) : 0;
  const biliCurrentSec = biliDraft ?? Math.min(biliRangeMax, Math.floor(displayTime));
  const biliProgressPct =
    biliRangeMax > 0 ? Math.min(100, Math.max(0, (biliCurrentSec / biliRangeMax) * 100)) : 0;
  const showSkipInTopBar = isMini || !showBottomControls;
  const embeddedBarLayout = isEmbedded
    ? computeEmbeddedBarLayout({
        screenLeft,
        screenTop,
        screenWidth: screenW,
        viewportWidth: viewport.width,
        isCompactHeader,
        topSideInsetPct: frameOverlay?.topSideInsetPct ?? 16,
        bottomSideInsetPct: frameOverlay?.bottomSideInsetPct ?? 9.5,
      })
    : null;

  return (
    <>
      {isTheaterFocused && (
        <div
          className="absolute inset-0 z-40 bg-[#1B2B54]/72 transition-opacity"
          onClick={onToggleTheaterFocus}
        />
      )}
      <div
        ref={miniBoxRef}
        style={{
          ...containerStyle,
          backgroundColor: isEmbedded ? undefined : frameColor,
        }}
        className={`group ${
          isEmbedded ? 'overflow-visible pointer-events-none' : 'overflow-hidden'
        } flex flex-col select-none ${
          pipMode || isEmbedded
            ? 'rounded-none border-0 shadow-none'
            : isMini
            ? 'rounded-2xl border-[2.5px] border-white/90 shadow-[0_14px_34px_rgba(15,23,42,0.45)]'
            : 'rounded-2xl border-[3px] border-white/85 shadow-2xl transition-[box-shadow] duration-200'
        } ${isTheaterFocused ? 'ring-4 ring-white/25' : ''}`}
      >
        {/* Top Screen Header Strip（嵌入模式上移至屏幕上方拱框处，且水平/顶部自动夹紧在安全可视区内） */}
        <div
          data-testid="cinema-top-bar"
          onPointerDown={isMini && !pipMode ? handleMiniPointerDown : undefined}
          onPointerMove={isMini && !pipMode ? handleMiniPointerMove : undefined}
          onPointerUp={isMini && !pipMode ? endMiniDrag : undefined}
          onPointerCancel={isMini && !pipMode ? endMiniDrag : undefined}
          style={
            isMini && !pipMode
              ? { touchAction: 'none', cursor: 'grab' }
              : isEmbedded && embeddedBarLayout
              ? {
                  left: `${embeddedBarLayout.topBar.leftPx}px`,
                  right: `${embeddedBarLayout.topBar.rightPx}px`,
                  ...(embeddedBarLayout.topBar.bottomCss
                    ? { bottom: embeddedBarLayout.topBar.bottomCss }
                    : { top: `${embeddedBarLayout.topBar.topPx ?? 0}px` }),
                }
              : undefined
          }
          className={
            isEmbedded
              ? `absolute z-[22] pointer-events-auto flex items-center justify-between gap-2 rounded-full cinema-player-glass text-white text-[11px] transition-colors ${
                  isCompactHeader ? 'px-2.5 py-1' : 'px-3 py-1.5'
                }`
              : `flex items-center justify-between gap-2 bg-[#162242]/92 text-white text-xs shrink-0 border-b border-white/15 ${
                  isMini ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
                }`
          }
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Radio className="w-3.5 h-3.5 text-[#FB923C] shrink-0" />
            <span className="font-semibold tracking-tight truncate text-white" title={item.title}>
              {item.title}
            </span>
            {isLiveStream && (
              <span className="px-1.5 py-0.5 rounded-full bg-red-500/90 text-white text-[9px] font-bold tracking-wider flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
            )}
            {!isCompactHeader && <span className="text-white/30">·</span>}
            {!isCompactHeader && (
              <span className="text-white/60 truncate text-[11px]">
                控片: {videoState.controllerName || item.addedBy}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!isMini &&
              renderedWidth >= 600 &&
              activeWidgets.map((w) => (
                <span
                  key={w.id}
                  className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono tabular-nums text-amber-300"
                >
                  {w.renderBadgeText()}
                </span>
              ))}
            {!isMini && (
              <button
                type="button"
                onClick={onOpenQueue}
                className={`${
                  isCompactHeader ? 'w-6 h-6 justify-center' : 'px-2.5 py-1 gap-1'
                } rounded-full text-white/80 hover:text-white hover:bg-white/14 text-[11px] font-medium inline-flex items-center transition-colors cursor-pointer`}
                title="打开点播片单"
                aria-label="打开点播片单"
              >
                <ListVideo className="w-3.5 h-3.5" />
                {!isCompactHeader && <span>片单</span>}
              </button>
            )}
            {showSkipInTopBar && canSkip && (hasNext || !videoState.isPlaceholder) && (
              <button
                type="button"
                onClick={() => onSkipNext?.()}
                className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                title={hasNext ? '跳过当前，播放下一部' : '跳过当前点播视频'}
                aria-label="跳过当前影片"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
            {isMini ? (
              <>
                {!pipMode && (pipSupported || canUseSystemPip) && (
                  <button
                    type="button"
                    onClick={() => onTogglePip?.()}
                    className="h-6 px-2 rounded-full bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-xs hover:brightness-105 cursor-pointer shrink-0"
                    title="弹出系统跨应用小窗（切到微信或桌面也能看）"
                    aria-label="弹出系统跨应用小窗"
                  >
                    <PictureInPicture2 className="w-3 h-3" />
                    <span>跨应用</span>
                  </button>
                )}
                {!pipMode && (
                  <button
                    type="button"
                    onClick={() => setMiniExpanded((v) => !v)}
                    className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                    title={miniExpanded ? '收窄为紧凑小窗' : '放大手机小窗（更方便聊天和点播）'}
                    aria-label={miniExpanded ? '收窄为紧凑小窗' : '放大手机小窗'}
                  >
                    {miniExpanded ? (
                      <Minimize className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronsLeftRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                {!pipMode && (
                  <button
                    type="button"
                    onClick={onToggleTheaterFocus}
                    className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                    title="放大为影院视图"
                    aria-label="放大为影院视图"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleMini?.()}
                  className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                  title={pipMode ? '关闭小窗' : '收起小窗，回到房间里的巨幕'}
                  aria-label="关闭小窗"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onToggleTheaterFocus}
                className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                title={isTheaterFocused ? '返回 2D 空间视图' : '影院放大聚焦'}
                aria-label={isTheaterFocused ? '返回 2D 空间视图' : '影院放大聚焦'}
              >
                {isTheaterFocused ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Media Viewport */}
        <div
          data-testid="cinema-video-viewport"
          style={isEmbedded ? { backgroundColor: '#0F172A' } : undefined}
          className={`relative flex-1 bg-zinc-950 overflow-hidden ${
            isEmbedded ? 'z-[12] pointer-events-auto' : ''
          }`}
        >
          {item.sourceType === 'builtin' && (
            <>
              <canvas
                ref={builtinCanvasRef}
                width={640}
                height={320}
                className="w-full h-full object-cover block"
              />
              {!isMini && (
                <video
                  ref={canvasPipVideoRef}
                  muted
                  playsInline
                  autoPlay
                  disablePictureInPicture={false}
                  x-webkit-airplay="allow"
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 right-0 w-[2px] h-[2px] opacity-[0.001]"
                />
              )}
            </>
          )}

          {isVideoStream && (
            <video
              key={`${item.id}-${retryNonce}`}
              ref={videoRef}
              src={isMp4 ? item.url : undefined}
              autoPlay={videoState.isPlaying}
              muted={muted}
              playsInline
              disablePictureInPicture={false}
              x-webkit-airplay="allow"
              onLoadStart={() => {
                setIsBuffering(true);
                setMediaError(null);
              }}
              onWaiting={() => setIsBuffering(true)}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                const d = el.duration;
                if (d === Infinity || !Number.isFinite(d)) {
                  setIsLiveStream(true);
                } else if (d > 0) {
                  setIsLiveStream(false);
                  setMediaDuration(d);
                  if (!initialVideoSeekDoneRef.current) {
                    initialVideoSeekDoneRef.current = true;
                    const expected = getExpectedTime();
                    /**
                     * 中途进房（房间已经播了一段）：带声音的自动播放几乎必被浏览器拦，
                     * 被拦之后还要多走一次「拒绝 → 降级静音 → 重播」，画面会先停一下。
                     * 干脆一开始就静音起播，保证零点击就有画面；声音交给左下角浮层一键恢复。
                     */
                    if ((expected > 3 || prefersMutedAutoplay) && videoState.isPlaying) {
                      el.muted = true;
                      setMuted(true);
                      setAutoplayMuted(true);
                    }
                    if (expected > 1.5 && el.currentTime < 1) {
                      try {
                        el.currentTime = Math.min(expected, Math.max(0, d - 0.5));
                      } catch {
                        /* ignore */
                      }
                    }
                  }
                }
              }}
              onDurationChange={(e) => {
                const d = e.currentTarget.duration;
                if (d === Infinity || !Number.isFinite(d)) {
                  setIsLiveStream(true);
                } else if (d > 0) {
                  setIsLiveStream(false);
                  setMediaDuration(d);
                }
              }}
              onCanPlay={(e) => {
                setIsBuffering(false);
                setMediaError(null);
                const el = e.currentTarget;
                el.volume = volume;
                if (videoState.isPlaying && el.paused) {
                  el.play().catch(() => {
                    el.muted = true;
                    setMuted(true);
                    setAutoplayMuted(true);
                    el.play().catch(() => {});
                  });
                }
              }}
              onPlaying={() => {
                setIsBuffering(false);
                setMediaError(null);
                setLocalStuck(false);
              }}
              onError={() => {
                if (isMp4 || !canUseMseHls()) {
                  setIsBuffering(false);
                  setMediaError('视频加载失败，链接可能已失效或存在防盗链限制');
                }
              }}
              onEnded={() => {
                // 不限定控片人：浏览器保证这个事件只在真正播完时触发，
                // 控片人切后台/退房时别人也能把片子推走
                if (isLiveStream) return;
                const endKey = `${item.id}:${videoState.updatedAtMs}`;
                if (endedSentKeyRef.current === endKey) return;
                endedSentKeyRef.current = endKey;
                onMediaEndedRef.current?.();
              }}
              className={
                isEmbedded
                  ? 'w-full h-full object-cover bg-black'
                  : 'w-full h-full object-contain bg-black'
              }
            />
          )}

          {(isYouTube || item.sourceType === 'bilibili') && !deferBiliIframe && (
            <iframe
              key={`${item.id}-${iframeSrc}-${retryNonce}`}
              ref={isYouTube ? iframeRef : undefined}
              src={iframeSrc}
              title={item.title}
              referrerPolicy={isBilibili ? 'no-referrer' : undefined}
              onLoad={() => {
                if (isYouTube) {
                  registerYouTubeListeners();
                  window.setTimeout(registerYouTubeListeners, 500);
                }
              }}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          )}

          {/*
           * B 站播放器是黑盒：没法静音、没法脚本控制，两个 iframe 同时播会双重出声。
           * 所以同一时刻只允许一个 B 站 iframe 活着 —— 小窗开着时画面让给小窗，
           * 大屏这边保留画框但不再加载播放器（不然会有回声）。
           */}
          {deferBiliIframe && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-zinc-950 text-center px-3">
              {item.thumbnail && (
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-25"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
              <div className="relative text-[11px] font-medium text-white/90">B 站画面在小窗播放</div>
              <div className="relative text-[10px] leading-tight text-white/60">
                B 站播放器不能被静音，同时开两个会有回声 —— 点小窗的 ✕ 就能回到这里播
              </div>
            </div>
          )}

          {/* 自动播放被浏览器拦下后已静音起播：给一个一次点击就能开声音的入口 */}
          {(isVideoStream || isYouTube) && autoplayMuted && !silent && !mediaError && !localStuck && (
            <button
              type="button"
              onClick={handleUnmuteClick}
              className={`absolute z-30 flex items-center gap-1.5 rounded-full bg-[#16254A]/88 px-3.5 py-1.5 text-[11px] font-bold text-white border-2 border-white/60 shadow-lg transition-colors hover:bg-[#1E3368] cursor-pointer ${
                isEmbedded ? 'bottom-12 left-[11%]' : 'bottom-3 left-3'
              }`}
              title="浏览器默认拦截带声音的自动播放，点一下即可开启声音"
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0 text-[#5EC4FF]" />
              已静音自动播放 · 点这里开声音
            </button>
          )}

          {/* Buffering Spinner (non-blocking) */}
          {isBuffering && !mediaError && videoState.isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
              <div className="px-3.5 py-1.5 rounded-full bg-[#16254A]/90 border border-white/35 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#42B8FF]" />
                <span>缓冲中…</span>
              </div>
            </div>
          )}

          {/* Broken-link / Error Recovery Overlay（小窗里只留一行 + 图标按钮，塞不下文案） */}
          {mediaError && isMini && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-[#142244]/94 text-white text-center px-2">
              <AlertTriangle className="w-4 h-4 text-[#FFCA3A]" />
              <div className="text-[10px] font-semibold">无法播放当前影片</div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMediaError(null);
                    setRetryNonce((n) => n + 1);
                  }}
                  className="px-2 py-0.5 rounded-full bg-white/18 hover:bg-white/28 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="重试加载"
                >
                  <RotateCcw className="w-3 h-3" />
                  重试
                </button>
                <button
                  type="button"
                  onClick={() => onSkipNext?.()}
                  className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  title="跳过此片"
                >
                  <SkipForward className="w-3 h-3" />
                  跳过
                </button>
              </div>
            </div>
          )}

          {mediaError && !isMini && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-4 bg-[#142244]/92 text-white text-center">
              <AlertTriangle className="w-7 h-7 text-[#FFCA3A]" />
              <div className="space-y-1 max-w-xs">
                <div className="text-xs font-bold">无法播放当前影片</div>
                <p className="text-[11px] text-[#B8CCFA] leading-relaxed">{mediaError}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMediaError(null);
                    setRetryNonce((n) => n + 1);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重试加载</span>
                </button>
                {onSkipNext && (
                  <button
                    type="button"
                    onClick={onSkipNext}
                    className="candy-btn-start px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>跳过此片</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 房间在播、本地却被浏览器拦死：给一个只需点一下的兜底（不动房间状态） */}
          {videoState.isPlaying && localStuck && !mediaError && isVideoStream && (
            <button
              type="button"
              onClick={() => {
                const el = videoRef.current;
                if (!el) return;
                setLocalStuck(false);
                el.play().catch(() => {
                  el.muted = true;
                  setMuted(true);
                  setAutoplayMuted(true);
                  el.play().catch(() => {});
                });
              }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/45 cursor-pointer"
              title="浏览器拦下了自动播放，点一下继续"
            >
              <div className="w-14 h-14 rounded-full bg-white/95 text-zinc-900 flex items-center justify-center shadow-lg">
                <Play className="w-6 h-6 ml-0.5 fill-current" />
              </div>
              <span className="text-[11px] text-white/85">浏览器拦下了自动播放，点一下继续</span>
            </button>
          )}

          {/* Paused Overlay */}
          {!videoState.isPlaying && !mediaError && (item.sourceType === 'builtin' || isVideoStream) && (
            <button
              type="button"
              onClick={() => canControlProgress && onVideoControl('play', currentPlaybackTime())}
              disabled={!canControlProgress}
              title={canControlProgress ? '继续播放' : `由「${videoState.controllerName || '点播人'}」控片，你只能观看`}
              className={`absolute inset-0 flex items-center justify-center bg-black/35 transition-colors ${
                canControlProgress ? 'hover:bg-black/45 cursor-pointer' : 'cursor-not-allowed'
              }`}
            >
              <div
                className={`${
                  isMini ? 'w-9 h-9' : 'w-14 h-14'
                } rounded-full bg-white/95 text-zinc-900 flex items-center justify-center shadow-lg`}
              >
                <Play className={`${isMini ? 'w-4 h-4' : 'w-6 h-6'} ml-0.5 fill-current`} />
              </div>
            </button>
          )}

          {/* 小窗专属：实时弹幕叠加 + 窗内完整互动面板（对齐并增强电脑小窗体验） */}
          {isMini && (
            <>
              {/* 点击发送表情时的轻量居中反馈气泡 */}
              {miniRecentEmoji && (
                <div className="pointer-events-none absolute top-2 right-2 z-30 px-2 py-0.5 rounded-full bg-[#152448]/85 border border-white/25 text-xs shadow-md animate-bounce">
                  {miniRecentEmoji}
                </div>
              )}

              {/* 窗内聊天面板（支持实时消息 + 一键快捷弹幕短语） */}
              {miniPanel === 'chat' && (
                <div
                  className={`absolute right-0 top-0 bottom-0 z-40 flex flex-col bg-[#152448]/95 text-white border-l border-white/20 shadow-[-10px_0_18px_rgba(0,0,0,0.35)] ${
                    miniExpanded ? 'w-[66%] max-w-[300px]' : 'w-[78%] max-w-[260px]'
                  }`}
                >
                  <div className="flex items-center justify-between px-2 py-1 border-b border-white/15 shrink-0">
                    <span className="text-[11px] font-bold">房间聊天</span>
                    <div className="flex items-center gap-1">
                      {!pipMode && onOpenChat && (
                        <button
                          type="button"
                          onClick={onOpenChat}
                          className="px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[9.5px] text-white/85 cursor-pointer"
                          title="打开完整多频道聊天室"
                        >
                          全屏
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMiniPanel(null)}
                        className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
                        aria-label="收起聊天"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div
                    ref={miniChatListRef}
                    className="flex-1 overflow-y-auto px-2 py-1.5 space-y-1 text-[11px] leading-snug"
                  >
                    {miniMessages.length === 0 && (
                      <div className="text-[10px] text-white/45">还没有人说话，说点什么吧</div>
                    )}
                    {miniMessages.map((m) => (
                      <div key={m.id} className={m.isSystem ? 'text-white/50 text-[10px]' : ''}>
                        {!m.isSystem && (
                          <span className="mr-1 font-semibold" style={{ color: '#69C6FF' }}>
                            {m.playerName}
                          </span>
                        )}
                        <span className="break-words">{m.text}</span>
                      </div>
                    ))}
                  </div>
                  {/* 手机端快捷短语：免打字一键发弹幕 */}
                  <div className="px-1.5 py-1 border-t border-white/10 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                    {MINI_QUICK_PHRASES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => {
                          onSendMiniChat?.(phrase);
                          setMiniSeenChat(miniMessages.length + 1);
                        }}
                        className="px-2 py-0.5 rounded-full bg-white/12 hover:bg-white/22 text-[10px] text-white/90 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = miniChatDraft.trim();
                      if (!text) return;
                      onSendMiniChat?.(text);
                      setMiniChatDraft('');
                      setMiniSeenChat(miniMessages.length + 1);
                    }}
                    className="flex items-center gap-1 p-1.5 border-t border-white/15 shrink-0"
                  >
                    <input
                      value={miniChatDraft}
                      onChange={(e) => setMiniChatDraft(e.target.value)}
                      placeholder="说点什么…"
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-full bg-white/12 text-[11px] text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#49B2FF]"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      发送
                    </button>
                  </form>
                </div>
              )}

              {/* 窗内点播面板（贴链接入队 + 点击队列直接切播 + 内置频道快捷切） */}
              {miniPanel === 'queue' && (
                <div
                  className={`absolute right-0 top-0 bottom-0 z-40 flex flex-col bg-[#152448]/95 text-white border-l border-white/20 shadow-[-10px_0_18px_rgba(0,0,0,0.35)] px-2 py-1.5 gap-1.5 ${
                    miniExpanded ? 'w-[70%] max-w-[320px]' : 'w-[82%] max-w-[270px]'
                  }`}
                >
                  <div className="flex items-center justify-between shrink-0">
                    <span className="text-[11px] font-bold">点播与片单</span>
                    <div className="flex items-center gap-1">
                      {!pipMode && (
                        <button
                          type="button"
                          onClick={onOpenQueue}
                          className="px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[9.5px] text-white/85 cursor-pointer"
                          title="打开完整点播与 AI 找片抽屉"
                        >
                          全部
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMiniPanel(null)}
                        className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
                        aria-label="收起点播"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const url = miniQueueDraft.trim();
                      if (!url || miniEnqueuing) return;
                      setMiniEnqueuing(true);
                      setMiniEnqueueMsg('解析中…');
                      try {
                        await Promise.race([
                          Promise.resolve(onEnqueueMini?.(url)),
                          new Promise((_, reject) =>
                            window.setTimeout(() => reject(new Error('timeout')), 15000)
                          ),
                        ]);
                        setMiniQueueDraft('');
                        setMiniEnqueueMsg('已加入队列');
                      } catch (err) {
                        setMiniEnqueueMsg(
                          (err as Error)?.message === 'timeout'
                            ? '还在解析（网络较慢），稍后到片单里看'
                            : '点播失败，换条链接试试'
                        );
                      } finally {
                        setMiniEnqueuing(false);
                      }
                    }}
                    className="flex items-center gap-1 shrink-0"
                  >
                    <input
                      value={miniQueueDraft}
                      onChange={(e) => setMiniQueueDraft(e.target.value)}
                      placeholder="贴 B 站 / YouTube / 视频链接"
                      className="flex-1 min-w-0 px-2.5 py-1 rounded-full bg-white/12 text-[11px] text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#49B2FF]"
                    />
                    <button
                      type="submit"
                      disabled={miniEnqueuing}
                      className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] disabled:opacity-50 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      {miniEnqueuing ? '…' : '点播'}
                    </button>
                  </form>
                  <div className="text-[10px] text-white/55 leading-snug min-h-[12px]">
                    {miniEnqueueMsg ?? '支持 B站 / YouTube / MP4，点击下方队列可直切'}
                  </div>
                  {/* 内置推荐片源快捷点播 */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 pb-0.5">
                    {BUILTIN_VIDEOS.slice(0, 3).map((bv) => (
                      <button
                        key={bv.id}
                        type="button"
                        onClick={() => void onEnqueueMini?.(bv.url)}
                        className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[9.5px] text-[#93C5FD] whitespace-nowrap cursor-pointer shrink-0"
                      >
                        + {bv.title.split('·')[0].split('(')[0].trim()}
                      </button>
                    ))}
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-1 text-[11px]">
                    {videoState.queue.map((q, i) => {
                      const isCur = q.id === videoState.currentItem.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => onJumpToItem?.(q.id)}
                          className={`w-full text-left px-1.5 py-0.5 rounded-lg truncate transition-colors cursor-pointer ${
                            isCur
                              ? 'bg-[#2BCBA4]/20 text-[#6AE0BE] font-semibold'
                              : 'text-white/85 hover:bg-white/10'
                          }`}
                          title={`点击播放：${q.title}`}
                        >
                          {i + 1}. {q.title}
                        </button>
                      );
                    })}
                    {videoState.queue.length === 0 && (
                      <div className="text-[10px] text-white/45">队列是空的，点上方推荐或贴链接点播</div>
                    )}
                  </div>
                </div>
              )}

              {/* 容器底边固定，新消息贴着底部出现、旧消息在上方消散 */}
              <div className="absolute right-1.5 bottom-1.5 z-20 flex flex-col items-end gap-1 max-w-[68%] pointer-events-none">
                {miniChat.map((m) => (
                  <div
                    key={m.id}
                    className="animate-mini-chat max-w-full line-clamp-2 rounded-xl rounded-br-[4px] bg-[#152448]/85 border border-white/20 px-2 py-1 text-[10px] leading-snug text-white shadow-lg"
                  >
                    <span className="mr-1 font-semibold" style={{ color: '#69C6FF' }}>
                      {m.name}
                    </span>
                    <span className="break-words">{m.text}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 嵌入底图镂空拱窗时的前景遮罩：拱门/吊灯/麦克风标牌/左右音箱覆盖在视频边缘之上 */}
        {isEmbedded && frameOverlay && (
          <img
            src={frameOverlay.src}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 z-[13] w-full h-full select-none"
          />
        )}

        {/* 小窗专属底部双行互动控栏：进度条 + 播控/静音/表情欢呼/点播/聊天（手机端与电脑小窗共用） */}
        {isMini && (
          <div
            data-testid="cinema-mini-bar"
            className="flex flex-col gap-1 px-2 py-1.5 bg-[#101A36]/96 text-white shrink-0 border-t border-white/15"
          >
            {showBottomControls && !isLiveStream && (
              <div className="flex items-center gap-1.5">
                <span className="font-mono tabular-nums text-[9px] text-white/75 min-w-[26px] shrink-0">
                  {formatSec(displayedPlaySec)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1}
                  value={displayedPlaySec}
                  onChange={(e) => {
                    if (!canControlProgress) return;
                    const v = Number(e.target.value);
                    setSeekDraft(v);
                    if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
                    seekTimerRef.current = window.setTimeout(() => {
                      seekTimerRef.current = null;
                      onVideoControl('seek', v);
                      setSeekDraft(null);
                    }, 180);
                  }}
                  disabled={!canControlProgress}
                  style={{
                    background:
                      uiTheme === 'classic'
                        ? `linear-gradient(90deg, #4BA3FF 0%, #816BFF ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`
                        : `linear-gradient(90deg, #FFE24A 0%, #FFB51A ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                  }}
                  className={`flex-1 min-w-[40px] cinema-range ${
                    canControlProgress ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  }`}
                  aria-label="小窗播放进度"
                />
                <span className="font-mono tabular-nums text-[9px] text-white/55 min-w-[26px] text-right shrink-0">
                  {formatSec(duration)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-1">
              {/* Left: Play/Pause + Quick +/-10s + Audio Mute */}
              <div className="flex items-center gap-1 shrink-0">
                {showBottomControls && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!canControlProgress) return;
                      onVideoControl(
                        videoState.isPlaying ? 'pause' : 'play',
                        currentPlaybackTime()
                      );
                    }}
                    disabled={!canControlProgress}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform ${
                      canControlProgress
                        ? 'bg-white text-[#1E2B4D] hover:scale-105 active:scale-95 cursor-pointer'
                        : 'bg-white/20 text-white/45 cursor-not-allowed'
                    }`}
                    title={videoState.isPlaying ? '暂停' : '播放'}
                    aria-label={videoState.isPlaying ? '暂停播放' : '继续播放'}
                  >
                    {videoState.isPlaying ? (
                      <Pause className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    )}
                  </button>
                )}

                {showBottomControls && canControlProgress && !isLiveStream && miniExpanded && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onVideoControl('seek', Math.max(0, currentPlaybackTime() - 10))
                      }
                      className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center cursor-pointer"
                      title="快退 10 秒"
                      aria-label="快退 10 秒"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onVideoControl(
                          'seek',
                          Math.min(Math.max(0, duration - 1), currentPlaybackTime() + 10)
                        )
                      }
                      className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center cursor-pointer"
                      title="快进 10 秒"
                      aria-label="快进 10 秒"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </>
                )}

                {(isVideoStream || isYouTube) && (
                  <button
                    type="button"
                    onClick={() => {
                      const curMuted = externalMuted ?? muted;
                      const next = !curMuted;
                      if (onExternalMutedChange) {
                        onExternalMutedChange(next);
                      } else {
                        setMuted(next);
                        setAutoplayMuted(false);
                        const el = videoRef.current;
                        if (el) {
                          el.muted = next;
                          if (!next) el.volume = volume > 0 ? volume : 0.8;
                        }
                      }
                    }}
                    className="w-6 h-6 rounded-full text-white/85 hover:text-white hover:bg-white/14 inline-flex items-center justify-center cursor-pointer"
                    title={(externalMuted ?? muted) ? '开启房间声音' : '静音画面'}
                    aria-label={(externalMuted ?? muted) ? '开启声音' : '静音'}
                  >
                    {(externalMuted ?? muted) ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#5EC4FF]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              {/* Center: Quick Emoji Cheer Chips (Expanded or Wide) */}
              <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar min-w-0">
                {(miniExpanded ? MINI_QUICK_REACTIONS : MINI_QUICK_REACTIONS.slice(0, 3)).map(
                  (rx) => (
                    <button
                      key={rx.emoji}
                      type="button"
                      onClick={() => {
                        onSendMiniReaction?.(rx.emoji, rx.label);
                        setMiniRecentEmoji(rx.emoji);
                        window.setTimeout(() => {
                          setMiniRecentEmoji((prev) => (prev === rx.emoji ? null : prev));
                        }, 1200);
                      }}
                      className="w-6 h-6 rounded-full hover:bg-white/15 active:scale-90 text-xs flex items-center justify-center cursor-pointer shrink-0 transition-transform"
                      title={`发送互动表情 ${rx.label}`}
                      aria-label={`发送${rx.label}`}
                    >
                      {rx.emoji}
                    </button>
                  )
                )}
              </div>

              {/* Right: Queue & Chat Drawer Toggles */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMiniPanel((p) => (p === 'queue' ? null : 'queue'))}
                  className={`h-6 px-2 rounded-full flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-colors ${
                    miniPanel === 'queue'
                      ? 'bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] text-white'
                      : 'bg-white/14 hover:bg-white/22 text-white/95'
                  }`}
                  title="点播与切换队列"
                  aria-label="点播"
                >
                  <ListVideo className="w-3 h-3" />
                  <span>点播</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMiniPanel((p) => (p === 'chat' ? null : 'chat'))}
                  className={`relative h-6 px-2 rounded-full flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-colors ${
                    miniPanel === 'chat'
                      ? 'bg-gradient-to-r from-[#2783FF] to-[#2BCBA4] text-white'
                      : 'bg-white/14 hover:bg-white/22 text-white/95'
                  }`}
                  title="聊天与快捷弹幕"
                  aria-label="聊天"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>聊天</span>
                  {miniPanel !== 'chat' && miniMessages.length > miniSeenChat && (
                    <span className="absolute -top-1 -right-1 min-w-[13px] h-3.5 px-[3px] rounded-full bg-[#F97A42] border border-white text-white text-[9px] font-bold leading-3 text-center">
                      {Math.min(9, miniMessages.length - miniSeenChat)}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Modern Music-Player Dock（嵌入模式移至屏幕底缘下方，避免遮挡字幕与原生控条） */}
        {showBottomControls && !isMini && (
          <div
            data-testid="cinema-bottom-bar"
            style={
              isEmbedded && embeddedBarLayout
                ? {
                    left: `${embeddedBarLayout.bottomBar.leftPx}px`,
                    right: `${embeddedBarLayout.bottomBar.rightPx}px`,
                    top: embeddedBarLayout.bottomBar.topCss,
                  }
                : undefined
            }
            className={
              isEmbedded
                ? 'absolute z-[22] pointer-events-auto flex flex-col gap-1 px-3 py-1.5 rounded-[16px] cinema-player-glass text-white'
                : 'flex flex-col gap-1.5 px-4 py-2 bg-[#101A36]/95 text-white shrink-0 border-t border-white/12'
            }
          >
            {/* Row 1: Sleek Full-Width Scrubber + Flanking Tabular Timecodes */}
            {isLiveStream ? (
              <div className="flex items-center justify-between gap-2 text-[10px] text-white/75">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-500/90 text-white text-[9px] font-bold tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
                <span className="flex-1 h-[3px] rounded-full bg-gradient-to-r from-rose-500/80 via-indigo-400/70 to-sky-400/60" />
                <span className="text-white/65 shrink-0">实时同步</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums text-[10px] text-white/80 min-w-[30px] shrink-0">
                  {formatSec(displayedPlaySec)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1}
                  value={displayedPlaySec}
                  onChange={(e) => {
                    if (!canControlProgress) return;
                    const v = Number(e.target.value);
                    setSeekDraft(v);
                    if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
                    seekTimerRef.current = window.setTimeout(() => {
                      seekTimerRef.current = null;
                      const el = videoRef.current;
                      if (isVideoStream && el) {
                        try {
                          el.currentTime = v;
                        } catch {
                          /* ignore */
                        }
                      } else if (isYouTube) {
                        ytLastSeekCommandMsRef.current = Date.now();
                        ytTimeRef.current = v;
                        sendYouTubeCmd('seekTo', [v, true]);
                      }
                      onVideoControl('seek', v);
                      setSeekDraft(null);
                    }, 200);
                  }}
                  disabled={!canControlProgress}
                  style={{
                    background:
                      uiTheme === 'classic'
                        ? `linear-gradient(90deg, #4BA3FF 0%, #816BFF ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`
                        : `linear-gradient(90deg, #FFE24A 0%, #FFB51A ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                  }}
                  className={`flex-1 min-w-[60px] cinema-range ${
                    canControlProgress ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  }`}
                  aria-label="播放进度"
                />
                <span className="font-mono tabular-nums text-[10px] text-white/55 min-w-[30px] text-right shrink-0">
                  {formatSec(duration)}
                </span>
              </div>
            )}

            {/* Row 2: Balanced 3-Column Transport Row (Modern Music Player Feel) */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {/* Left slot: +SkipStep chip or Watch-only badge */}
              <div className="flex items-center justify-start min-w-0">
                {!isLiveStream && canControlProgress ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!canControlProgress) return;
                      const nextT = Math.min(Math.max(0, duration - 1), currentPlaybackTime() + skipStepSec);
                      const el = videoRef.current;
                      if (isVideoStream && el) {
                        try {
                          el.currentTime = nextT;
                        } catch {
                          /* ignore */
                        }
                      } else if (isYouTube) {
                        ytLastSeekCommandMsRef.current = Date.now();
                        ytTimeRef.current = nextT;
                        sendYouTubeCmd('seekTo', [nextT, true]);
                      }
                      onVideoControl('seek', nextT);
                    }}
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums text-white/75 hover:text-white hover:bg-white/12 inline-flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                    title={`快进跳过 ${skipStepSec} 秒（可在点播单中调整跳过选项）`}
                  >
                    <FastForward className="w-3 h-3" />
                    <span>+{skipStepSec}s</span>
                  </button>
                ) : !canControlProgress ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[9px] text-white/65 shrink-0">
                    只看
                  </span>
                ) : null}
              </div>

              {/* Center slot: Hero Play/Pause + Clean SkipForward */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!canControlProgress) return;
                    const nextAction = videoState.isPlaying ? 'pause' : 'play';
                    if (isYouTube) {
                      sendYouTubeCmd(nextAction === 'play' ? 'playVideo' : 'pauseVideo');
                    }
                    onVideoControl(nextAction, currentPlaybackTime());
                  }}
                  disabled={!canControlProgress}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                    canControlProgress
                      ? uiTheme === 'classic'
                        ? 'bg-white text-[#1E3B8A] shadow-[0_4px_12px_rgba(32,64,158,0.42)] hover:scale-105 active:scale-95 cursor-pointer'
                        : 'bg-white text-[#232B42] border-[2px] border-[#232B42] shadow-[0_2px_0_rgba(15,23,42,0.5)] hover:scale-105 active:scale-95 cursor-pointer'
                      : 'bg-white/25 text-white/50 cursor-not-allowed'
                  }`}
                  aria-label={videoState.isPlaying ? '暂停同步播放' : '开始同步播放'}
                >
                  {videoState.isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                {canSkip && (hasNext || !videoState.isPlaceholder) && (
                  <button
                    type="button"
                    onClick={() => onSkipNext?.()}
                    className="w-6 h-6 rounded-full text-white/85 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                    title={hasNext ? '跳过当前，播放下一部' : '跳过当前点播视频'}
                    aria-label="跳过当前影片"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Right slot: Quiet Volume Controls or Sync Tag */}
              <div className="flex items-center justify-end gap-1.5 min-w-0">
                {isVideoStream || isYouTube ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !muted;
                        setMuted(next);
                        setAutoplayMuted(false);
                        onExternalMutedChange?.(next);
                        const el = videoRef.current;
                        if (el) {
                          el.muted = next;
                          if (!next) el.volume = volume > 0 ? volume : 0.8;
                        }
                      }}
                      className="w-6 h-6 rounded-full text-white/80 hover:text-white hover:bg-white/14 inline-flex items-center justify-center transition-colors cursor-pointer"
                      title={muted ? '取消静音' : '静音画面'}
                      aria-label={muted ? '取消静音' : '静音画面'}
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {!isCompactHeader && (
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          setVolume(nextVol);
                          localStorage.setItem('koko_cinema_volume', String(nextVol));
                          if (nextVol > 0 && muted) {
                            setMuted(false);
                            setAutoplayMuted(false);
                            onExternalMutedChange?.(false);
                            const el = videoRef.current;
                            if (el) el.muted = false;
                          }
                        }}
                        style={{
                          background: `linear-gradient(90deg, #93C5FD 0%, #A78BFA ${
                            (muted ? 0 : volume) * 100
                          }%, rgba(255,255,255,0.22) ${(muted ? 0 : volume) * 100}%)`,
                        }}
                        className="w-14 cinema-range cursor-pointer"
                        aria-label="影院音量"
                        title={`影院音量 ${Math.round((muted ? 0 : volume) * 100)}%`}
                      />
                    )}
                  </>
                ) : (
                  <span className="text-[10px] text-white/50 truncate">
                    {videoState.isPlaying ? '同步放映中' : '已暂停'}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* B 站专用对齐条：嵌入模式移至屏幕底缘下方，不遮挡 B 站字幕与原生控制栏 */}
        {isBilibili && (
          <div
            data-testid="cinema-bottom-bar"
            style={
              isEmbedded && embeddedBarLayout
                ? {
                    left: `${embeddedBarLayout.bottomBar.leftPx}px`,
                    right: `${embeddedBarLayout.bottomBar.rightPx}px`,
                    top: embeddedBarLayout.bottomBar.topCss,
                  }
                : undefined
            }
            className={
              isEmbedded
                ? 'absolute z-[22] pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-[16px] cinema-player-glass text-white text-xs'
                : 'flex items-center gap-2 px-3.5 py-1.5 bg-[#101A36]/95 text-white text-xs shrink-0 border-t border-white/12'
            }
          >
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#FB7299]/25 text-[#FB7299] font-bold shrink-0 leading-none">
              B站
            </span>
            <input
              type="range"
              min={0}
              max={biliRangeMax}
              step={1}
              value={biliCurrentSec}
              onChange={(e) => setBiliDraft(Number(e.target.value))}
              disabled={!canControlProgress}
              style={{
                background: `linear-gradient(90deg, #FB7299 0%, #F472B6 ${biliProgressPct}%, rgba(255,255,255,0.22) ${biliProgressPct}%)`,
              }}
              className={`flex-1 min-w-[50px] cinema-range ${
                canControlProgress ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
              }`}
              aria-label="B 站对齐时间轴"
              title="B 站播放器不可控：拖到目标时间点，再点右侧「对齐所有人」"
            />
            <span
              className="font-mono tabular-nums text-[10px] text-white/75 shrink-0"
              title={[
                item.durationSec && item.durationSec > 0
                  ? `时长 ${formatSec(item.durationSec)}`
                  : '时长未知：播完不会自动跳，请手动点「跳过」',
                `房间时钟 ${formatSec(displayTime)}`,
                videoState.isPlaying ? '播放中' : '已暂停',
                endedSentKeyRef.current ? '已上报片尾' : '未上报片尾',
              ].join(' · ')}
            >
              {formatSec(biliDraft ?? displayTime)} /{' '}
              {item.durationSec && item.durationSec > 0 ? formatSec(item.durationSec) : '--:--'}
            </span>
            <button
              type="button"
              onClick={alignBilibili}
              disabled={!canControlProgress}
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 transition-colors ${
                canControlProgress
                  ? 'bg-[#FB7299] hover:bg-[#e05f84] text-white cursor-pointer'
                  : 'bg-white/10 text-zinc-400 cursor-not-allowed'
              }`}
              title={
                canControlProgress
                  ? 'B 站没有控制接口：把所有人（包括自己）的画面重新加载到这个时间点。播放/暂停只在各自本地生效。'
                  : `由「${videoState.controllerName || '点播人'}」控片`
              }
            >
              对齐所有人
            </button>
            {onSkipNext && canSkip && (
              <button
                type="button"
                onClick={onSkipNext}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 bg-white/12 hover:bg-white/22 text-white/90 cursor-pointer transition-colors"
                title="直接切到队列下一部"
              >
                跳过
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
};

function drawBuiltinVectorFilm(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  mode: 'cosmos' | 'lofi' | 'mp4'
) {
  if (mode === 'lofi') {
    // Evening balcony skyline flat vector animation
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1E293B');
    sky.addColorStop(0.6, '#3B4268');
    sky.addColorStop(1, '#7C4D5E');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Moon
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.22, 22, 0, Math.PI * 2);
    ctx.fill();

    // City silhouette
    const buildings = [
      { x: 20, w: 65, h: 120 },
      { x: 95, w: 55, h: 160 },
      { x: 165, w: 80, h: 105 },
      { x: 260, w: 70, h: 175 },
      { x: 345, w: 90, h: 130 },
      { x: 450, w: 60, h: 155 },
      { x: 525, w: 95, h: 115 },
    ];
    buildings.forEach((b, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#181E2E' : '#232B40';
      ctx.fillRect(b.x, h - b.h, b.w, b.h);
      // Warm twinkling windows
      for (let wy = h - b.h + 14; wy < h - 25; wy += 20) {
        for (let wx = b.x + 10; wx < b.x + b.w - 14; wx += 16) {
          const lit = ((wx * 7 + wy * 13 + Math.floor(t * 0.5)) % 5) !== 0;
          ctx.fillStyle = lit ? 'rgba(251, 191, 36, 0.8)' : 'rgba(255,255,255,0.08)';
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    });

    // Floating warm string lights
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.quadraticCurveTo(w * 0.5, h * 0.76, w, h * 0.62);
    ctx.stroke();

    for (let i = 1; i <= 11; i++) {
      const u = i / 12;
      const lx = u * w;
      const ly = (1 - u) * (1 - u) * (h * 0.65) + 2 * (1 - u) * u * (h * 0.76) + u * u * (h * 0.62);
      const glow = 0.7 + 0.3 * Math.sin(t * 2 + i);
      ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
      ctx.beginPath();
      ctx.arc(lx, ly + 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle film title card
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('暮色阳台 · Lo-Fi 共看频道', 20, 28);
    return;
  }

  // Cosmos vector animation
  ctx.fillStyle = '#182235';
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars
  for (let i = 0; i < 36; i++) {
    const sx = ((i * 97 + t * 8) % (w + 20)) - 10;
    const sy = (i * 53) % h;
    const alpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coral ringed planet
  const px = w * 0.28;
  const py = h * 0.52 + Math.sin(t * 0.7) * 6;
  ctx.fillStyle = '#FF785A';
  ctx.beginPath();
  ctx.arc(px, py, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(px, py, 94, 22, -0.25, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric spacecraft gliding smoothly
  const shipX = w * 0.55 + Math.cos(t * 0.6) * 45;
  const shipY = h * 0.44 + Math.sin(t * 1.1) * 14;
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(Math.sin(t * 0.8) * 0.06);

  // Thruster trail
  ctx.fillStyle = 'rgba(255, 90, 54, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.lineTo(-68 - Math.sin(t * 18) * 8, 0);
  ctx.lineTo(-36, 6);
  ctx.closePath();
  ctx.fill();

  // Hull
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(-26, -18);
  ctx.lineTo(-36, -8);
  ctx.lineTo(-36, 8);
  ctx.lineTo(-26, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(10, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * 手机跨应用系统画中画期间，把观影状态栏、进度条、最新弹幕和互动表情绘制到内置影片画布上，
 * 让用户在切到微信或桌面悬浮观看时，也能体验类似电脑小窗的房间共看氛围。
 */
function drawPipCanvasHudOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    title: string;
    viewerCount: number;
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    messages: { id: string; name: string; text: string }[];
    reactions: FloatingReaction[];
  }
) {
  ctx.save();

  // 1. 顶部轻量化共看信息胶囊
  const badgeText = `${opts.isPlaying ? '● 共看中' : '❚❚ 已暂停'} · ${opts.title} · ${Math.max(1, opts.viewerCount)}人`;
  ctx.font = '600 11.5px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.textBaseline = 'middle';
  const clippedBadge = badgeText.length > 34 ? `${badgeText.slice(0, 34)}…` : badgeText;
  const badgeW = Math.min(w - 24, ctx.measureText(clippedBadge).width + 20);
  drawRoundedPill(ctx, 12, 10, badgeW, 22, 11);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
  ctx.fill();
  ctx.fillStyle = opts.isPlaying ? '#6AE0BE' : '#FCD34D';
  ctx.fillText(clippedBadge.slice(0, 5), 22, 21);
  const dotW = ctx.measureText(clippedBadge.slice(0, 5)).width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(clippedBadge.slice(5), 22 + dotW, 21, Math.max(40, badgeW - 20 - dotW));

  // 2. 右上角实时互动表情浮动
  const now = Date.now();
  const activeRx = opts.reactions.filter((r) => now - r.createdAt < 2400).slice(-3);
  activeRx.forEach((rx, idx) => {
    const age = (now - rx.createdAt) / 2400;
    ctx.globalAlpha = Math.max(0, 1 - age * 0.85);
    ctx.font = '20px sans-serif';
    ctx.fillText(rx.emoji, w - 36 - idx * 24, 34 - age * 14);
  });
  ctx.globalAlpha = 1;

  // 3. 底部最新房间聊天气泡
  const recent = opts.messages.slice(-2);
  if (recent.length > 0) {
    ctx.font = '600 12.5px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    const padX = 11;
    const pillH = 24;
    const gap = 5;
    const startY = h - 18 - (recent.length - 1) * (pillH + gap) - pillH / 2;

    recent.forEach((m, idx) => {
      const cy = startY + idx * (pillH + gap);
      const namePart = `${m.name}: `;
      const maxText = m.text.length > 26 ? `${m.text.slice(0, 26)}…` : m.text;
      const nameW = ctx.measureText(namePart).width;
      const textW = ctx.measureText(maxText).width;
      const pillW = Math.min(w - 24, nameW + textW + padX * 2);
      const x = 12;
      const y = cy - pillH / 2;

      drawRoundedPill(ctx, x, y, pillW, pillH, 12);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();

      ctx.fillStyle = '#FCD34D';
      ctx.fillText(namePart, x + padX, cy);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(maxText, x + padX + nameW, cy, Math.max(40, pillW - padX * 2 - nameW));
    });
  }

  // 4. 底部极细播放进度条
  if (opts.duration > 0) {
    const pct = Math.max(0, Math.min(1, opts.currentTime / opts.duration));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, h - 3, w, 3);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, h - 3, w * pct, 3);
  }

  ctx.restore();
}

