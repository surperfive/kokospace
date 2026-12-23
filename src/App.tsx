import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Megaphone,
  Smile,
  Share2,
  Check,
  Power,
  RefreshCw,
  Armchair,
  ArrowUpFromLine,
  Hand,
  ArrowDownToLine,
  Smartphone,
  Maximize2,
  Radio,
  Map as MapIcon,
  ShoppingBag,
  ListVideo,
  MessageCircle,
  UserCog,
  Settings,
  Palette,
  X,
} from 'lucide-react';
import {
  AvatarConfig,
  ChatChannel,
  ChatMessage,
  FloatingReaction,
  FurnitureItem,
  FurnitureType,
  MapId,
  PlayerState,
  VideoSourceType,
  VideoState,
} from './types/metaverse';
import { BUILTIN_MAPS, BUILTIN_VIDEOS, DEFAULT_AVATAR } from './data/maps';
import {
  deleteLocalScene,
  loadLocalScenes,
  saveLocalScene,
  type LocalScenePreset,
} from './lib/scenePresets';
import { pluginRegistry } from './lib/pluginRegistry';
import { SpatialAudioManager } from './lib/spatialAudio';
import { P2PRoom, isP2PEnabled, setLinkModePreference } from './lib/p2pRoom';
import { CARRY, SCREEN_CARRY_TARGET, extractBiliPage, getMapBounds } from './lib/roomCore';
import { detectVideoLink } from './lib/videoLink';
import { CHAT_BUBBLE_LIFETIME_MS } from './lib/chatBubble';
import { extractBvid, fetchBilibiliMetaJsonp } from './lib/bilibiliMeta';
import {
  clearWatchHistory,
  loadWatchHistory,
  pushWatchHistory,
  removeWatchHistory,
  type WatchHistoryItem,
} from './lib/watchHistory';
import {
  MetaverseCanvas,
  type MetaverseCanvasControl,
  type MetaverseHudContext,
} from './components/MetaverseCanvas';
import { MobileJoystick } from './components/MobileJoystick';
import { DraggableToolDock } from './components/DraggableToolDock';
import { BottomLeftChatBox } from './components/BottomLeftChatBox';
import { AvatarEditorModal } from './components/AvatarEditorModal';
import { VideoQueueDrawer } from './components/VideoQueueDrawer';
import { SceneEditorModal } from './components/SceneEditorModal';
import { DeveloperDocsModal } from './components/DeveloperDocsModal';
import { PixelArtStudio } from './components/PixelArtStudio';
import { ShopModal } from './components/ShopModal';
import { MobileBottomSheet } from './components/MobileBottomSheet';
import { MobileChatSheet } from './components/MobileChatSheet';
import { MobileSettingsSheet } from './components/MobileSettingsSheet';
import { AnimeProfileAvatar, ChatAvatarBadge } from './components/ChatAvatarBadge';
import {
  ComicChatBubbleIcon,
  ComicClapperboardIcon,
  ComicDiamondEmblem,
  ComicExpandIcon,
  ComicGearIcon,
  ComicMapIcon,
  ComicShareIcon,
  ComicShopIcon,
  ComicThemeSwitchIcon,
  ComicWardrobeIcon,
} from './components/AnimeHudIcons';
import { PopStickerIcon, PopStickerShowcase } from './components/PopStickerIcons';
import {
  getUiThemeMeta,
  loadUiTheme,
  saveUiTheme,
  toggleUiTheme,
  type UiTheme,
} from './lib/uiTheme';
import {
  computeChannelUnreadCounts,
  filterMessagesByChannel,
  resolveDmRecipients,
  resolveSelectedDmRecipient,
  shouldShowSpeechBubble,
} from './lib/chatChannels';
import {
  canClaimDailyReward,
  claimDailyReward,
  getOwnedReactionItems,
  getTodayDateKey,
  loadShopState,
  purchaseShopItem,
  saveShopState,
  type ShopItem,
  type ShopState,
} from './lib/shopCatalog';
import { useDocumentPip } from './hooks/useDocumentPip';
import {
  formatPipFallbackHint,
  isSystemVideoPipSupported,
} from './lib/mobilePip';
import {
  computeSocialLevel,
  computeUnreadChatCount,
  findNearestAvailableSeat,
  nextCheerStreak,
  QUICK_CHAT_PRESETS,
  resolveContextAction,
  toggleSheet,
  type CheerStreakState,
  type SheetId,
} from './lib/mobileHudLogic';
import {
  isSfxEnabled,
  playActionSfx,
  playCheerSfx,
  playCloseSheetSfx,
  playOpenSheetSfx,
  playTapSfx,
  setSfxEnabled,
} from './lib/mobileGameSfx';

function getInitialRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  const r = params.get('room');
  return r ? r.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'lobby' : 'lobby';
}

export default function App() {
  // 本地场景方案（没有账号体系，全在本机 localStorage）
  const [savedScenes, setSavedScenes] = useState<LocalScenePreset[]>(() => loadLocalScenes());
  // 本机点播记录（不需要登录，按设备存）
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>(() => loadWatchHistory());

  const autoStart = new URLSearchParams(window.location.search).get('autostart') === '1';
  // Entry & Local Identity State
  const [hasEnteredRoom, setHasEnteredRoom] = useState(autoStart);
  const [showAvatarModal, setShowAvatarModal] = useState(!autoStart);
  const [roomId, setRoomId] = useState<string>(() => getInitialRoomId());
  const [playerName, setPlayerName] = useState<string>(() => {
    return localStorage.getItem('koko_name') || `旅人${Math.floor(100 + Math.random() * 899)}`;
  });
  const [avatar, setAvatar] = useState<AvatarConfig>(() => {
    try {
      const saved = localStorage.getItem('koko_avatar');
      if (!saved) return DEFAULT_AVATAR;
      const parsed = JSON.parse(saved) as Partial<AvatarConfig>;
      // 旧版未修改过的默认小人平滑升级为新默认形象，保留用户已自定义过的穿搭
      const isLegacyV1Default =
        parsed.skinColor === '#FCD5B5' &&
        parsed.hairStyle === 'bob' &&
        parsed.hairColor === '#2C2623' &&
        parsed.outfitColor === '#FF5A36' &&
        parsed.accessory === 'headphones';
      const isLegacyV2Default =
        parsed.skinColor === '#FDB892' &&
        parsed.hairStyle === 'bun' &&
        parsed.hairColor === '#FF6268' &&
        parsed.outfitStyle === 'hoodie' &&
        parsed.outfitColor === '#FCE041' &&
        parsed.accessory === 'none';
      const isLegacyV3Default =
        !parsed.customLayers &&
        parsed.skinColor === '#FCE2D4' &&
        parsed.hairStyle === 'bob' &&
        parsed.hairColor === '#FFE338' &&
        parsed.eyeStyle === 'rainbow' &&
        parsed.outfitStyle === 'pleated' &&
        parsed.outfitColor === '#4589E8' &&
        parsed.accessory === 'cap';
      if (isLegacyV1Default || isLegacyV2Default || isLegacyV3Default) return DEFAULT_AVATAR;
      return { ...DEFAULT_AVATAR, ...parsed };
    } catch {
      return DEFAULT_AVATAR;
    }
  });

  // Plugin Registry Subscription
  const [pluginTick, setPluginTick] = useState(0);
  useEffect(() => {
    return pluginRegistry.subscribe(() => setPluginTick((t) => t + 1));
  }, []);
  const [shopState, setShopState] = useState<ShopState>(() => loadShopState());
  const hasDailyShopReward = canClaimDailyReward(shopState, getTodayDateKey());
  const allMaps = pluginRegistry.getActiveMaps();
  const activeReactions = useMemo(() => {
    void pluginTick;
    const base = pluginRegistry.getActiveReactions();
    const unlocked = getOwnedReactionItems(shopState.ownedIds);
    const seen = new Set(base.map((r) => r.emoji));
    return [...base, ...unlocked.filter((r) => !seen.has(r.emoji))];
  }, [pluginTick, shopState.ownedIds]);
  const activeAvatarParts = pluginRegistry.getActiveAvatarParts();
  const activeWidgets = pluginRegistry.getActiveWidgets();
  const allPlugins = pluginRegistry.getAllPlugins();

  // Room Authoritative State
  const [localPlayerId, setLocalPlayerId] = useState<string>('');
  const [mapId, setMapId] = useState<MapId>('sunset-rooftop');
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [furniture, setFurniture] = useState<FurnitureItem[]>(BUILTIN_MAPS[0].defaultFurniture);
  /** 巨幕底边中心的世界坐标；null = 还没人搬过，用地图默认位置 */
  const [screenAnchor, setScreenAnchor] = useState<{ x: number; y: number } | null>(null);
  const [videoState, setVideoState] = useState<VideoState>({
    currentItem: BUILTIN_VIDEOS[0],
    isPlaying: true,
    currentTime: 0,
    updatedAtMs: Date.now(),
    queue: [],
    isPlaceholder: true,
  });
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState(0);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatBubbles, setChatBubbles] = useState<Map<string, { text: string; expiresAt: number }>>(
    () => new Map()
  );

  // UI & Portrait Mobile Game HUD Controls
  const [isMicOn, setIsMicOn] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [nearbyCount, setNearbyCount] = useState(0);
  const [inStageZone, setInStageZone] = useState(false);
  const [joystickVec, setJoystickVec] = useState({ dx: 0, dy: 0 });
  const [isTheaterFocused, setIsTheaterFocused] = useState(false);
  /** 小窗模式：巨幕缩成可拖动的浮窗，和影院聚焦互斥 */
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  /** 手机/浏览器系统级视频画中画（跨 App 悬浮小窗）是否正在播放 */
  const [isSystemPipActive, setIsSystemPipActive] = useState(false);
  /** 共享静音状态（让小窗控栏静音键同步控制主屏音轨） */
  const [cinemaMuted, setCinemaMuted] = useState<boolean>(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  );
  /** 竖屏手游单活动底栏抽屉状态机（同时只打开一个面板） */
  const [activeSheet, setActiveSheet] = useState<SheetId>(null);
  /** 竖屏手游配置开关 */
  const [sfxEnabledState, setSfxEnabledState] = useState<boolean>(() => isSfxEnabled());
  const [showJoystick, setShowJoystick] = useState<boolean>(() => {
    const saved = localStorage.getItem('koko_show_joystick');
    return saved === null ? true : saved === '1';
  });
  const [showChatTicker, setShowChatTicker] = useState<boolean>(() => {
    const saved = localStorage.getItem('koko_show_chat_ticker');
    return saved === null ? true : saved === '1';
  });
  const [uiTheme, setUiTheme] = useState<UiTheme>(() => loadUiTheme());
  const [showPopSvgPreview, setShowPopSvgPreview] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('svgPreview') === '1';
    } catch {
      return false;
    }
  });
  const [isWideDesktop, setIsWideDesktop] = useState(false);
  const [rightRailCollapsed, setRightRailCollapsed] = useState(false);
  const [activeChatChannel, setActiveChatChannel] = useState<ChatChannel>('room');
  const [selectedDmTargetId, setSelectedDmTargetId] = useState<string | null>(null);
  const [seenChannelCounts, setSeenChannelCounts] = useState<Record<ChatChannel, number>>({
    room: 0,
    global: 1,
    dm: 0,
  });
  const [seenChatCount, setSeenChatCount] = useState(0);
  const [cheerStreak, setCheerStreak] = useState<CheerStreakState>({ count: 0, lastAtMs: 0 });
  const [cheerBadgeText, setCheerBadgeText] = useState<string | null>(null);
  const cheerTimerRef = useRef<number | null>(null);
  const canvasControlRef = useRef<MetaverseCanvasControl | null>(null);
  const [hudContext, setHudContext] = useState<MetaverseHudContext>({
    carryHint: null,
    nearbySeatLabel: null,
    isSitting: false,
    isAutoWalking: false,
    zoom: 0.44,
  });
  /** 画板导出后待挂的画（挂到墙上时塞进 furniture.art） */
  const [pendingArt, setPendingArt] = useState<string | null>(null);
  const [showEmojiMenu, setShowEmojiMenu] = useState(false);
  const [chatInput, setChatInput] = useState('');
  /** 聊天里贴链接触发的点播正在解析（慢的时候要十几秒，得让用户看到还在跑） */
  const [chatEnqueueing, setChatEnqueueing] = useState(false);
  /** 小窗里飘过的聊天气泡（3 秒自动消散） */
  const [miniChatFeed, setMiniChatFeed] = useState<
    { id: string; name: string; text: string; at: number }[]
  >([]);
  const [isEditingScene, setIsEditingScene] = useState(false);
  const [selectedBrush, setSelectedBrush] = useState<FurnitureType | 'erase'>('beanbag_coral');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [skipStepSec, setSkipStepSec] = useState<number>(() => {
    const saved = Number(localStorage.getItem('koko_skip_step_sec'));
    return [15, 30, 60, 90].includes(saved) ? saved : 30;
  });
  const [autoSkipOutroSec, setAutoSkipOutroSec] = useState<number>(() => {
    const saved = Number(localStorage.getItem('koko_skip_outro_sec'));
    return [0, 10, 15, 30].includes(saved) ? saved : 0;
  });
  // 连接方式：off=云端模式；connecting=正在打洞；direct=已直连房主；cloud=直连失败回落
  const [linkMode, setLinkMode] = useState<'off' | 'connecting' | 'direct' | 'cloud'>(() =>
    isP2PEnabled() ? 'connecting' : 'off'
  );
  // 手动断开：与网络掉线区分开。true 时连接 effect 不重连、不发送任何业务消息。
  const [manuallyDisconnected, setManuallyDisconnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const manuallyDisconnectedRef = useRef<boolean>(false);
  /** 云端模式下点状态胶囊手动重试直连（由连接 effect 注入） */
  const p2pRetryRef = useRef<(() => void) | null>(null);
  /** 切换连接方式（由连接 effect 注入）：'direct' 自己当房主开直连，'cloud' 关掉直连回云端 */
  const linkSwitchRef = useRef<((mode: 'direct' | 'cloud') => void) | null>(null);
  const p2pRef = useRef<P2PRoom | null>(null);
  const p2pEnabledRef = useRef<boolean>(isP2PEnabled());
  const p2pHostRef = useRef<string | null>(null);
  const p2pFallbackRef = useRef<number | null>(null);
  /** 直连失败过就别再自动重试：否则「join → 自动直连 → 12 秒超时 → 回落 → join」会死循环 */
  const p2pGaveUpRef = useRef(false);
  const isP2PHostRef = useRef(false);
  const audioMgrRef = useRef<SpatialAudioManager | null>(null);
  const playersRef = useRef<PlayerState[]>([]);
  const localIdRef = useRef<string>('');
  const videoStateRef = useRef(videoState);
  const serverOffsetRef = useRef(serverTimeOffsetMs);
  /** 点播人 mp4 元素的真实播放位置（由影院组件回传），比时钟外推可靠 */
  const playbackTimeRef = useRef<number | null>(null);
  /** B 站使用提示只对每部片子弹一次 */
  const biliHintedRef = useRef<string | null>(null);
  playersRef.current = players;
  localIdRef.current = localPlayerId;
  videoStateRef.current = videoState;
  serverOffsetRef.current = serverTimeOffsetMs;
  manuallyDisconnectedRef.current = manuallyDisconnected;
  /**
   * 云端 → 直连时，把「现在屏幕上这份状态」交给新房主核心。
   * 用 ref 而不是闭包捕获，保证点击那一刻拿到的是最新值。
   */
  const linkStateRef = useRef({ mapId, furniture, videoState, chatHistory, screenAnchor });
  linkStateRef.current = { mapId, furniture, videoState, chatHistory, screenAnchor };

  /** 当前用户是不是房主（只有房主能决定全屋走直连还是云端） */
  const isRoomHost = useMemo(
    () => players.some((p) => p.id === localPlayerId && p.isHost),
    [players, localPlayerId]
  );

  const currentMapTheme = useMemo(() => {
    return allMaps.find((m) => m.id === mapId) || allMaps[0] || BUILTIN_MAPS[0];
  }, [allMaps, mapId]);

  /** 队列里当前项之后还有内容，或待机状态下可切内置片库下一部 → 显示「下一部」 */
  const hasNext = useMemo(() => {
    const q = videoState.queue || [];
    const idx = q.findIndex((it) => it.id === videoState.currentItem.id);
    if (idx >= 0 && idx < q.length - 1) return true;
    return Boolean(videoState.isPlaceholder && q.length === 0);
  }, [videoState.queue, videoState.currentItem.id, videoState.isPlaceholder]);

  /** 跳过不需要投票：房间里谁都能直接切下一部 */
  const canSkipVideo = true;

  /** 聊天框里有没有可点播的视频链接：只用来给输入提示，真正点播在提交时做 */
  const chatVideoLink = useMemo(() => detectVideoLink(chatInput), [chatInput]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  /** 点「小窗」时递增：主屏趁机在用户手势里把声音打开 */
  const [unmuteSignal, setUnmuteSignal] = useState(0);

  /** 小窗的独立悬浮窗（Document PiP）：切到别的应用也能继续看 */
  const pip = useDocumentPip({
    width: 380,
    height: 300,
    // 用户用浏览器自带的「返回标签页」关掉悬浮窗时，小窗模式一起退出
    onClosed: () => setIsMiniPlayer(false),
  });

  // 业务消息统一出口：P2P 模式下交给房主，否则走云端 WebSocket。
  // 注意语音信令（webrtc:signal）不走这里 —— 它必须走云端的转发通道。
  const sendGame = useCallback((payload: string) => {
    if (manuallyDisconnectedRef.current) return;
    const p2p = p2pRef.current;
    if (p2p) {
      p2p.send(payload);
      return;
    }
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    }
  }, []);

  // Sync document state for testability and clear unread chat count when chat sheet opens
  useEffect(() => {
    document.body.dataset.state = hasEnteredRoom ? 'playing' : 'title';
  }, [hasEnteredRoom]);

  useEffect(() => {
    if (activeSheet === 'chat') {
      setSeenChatCount(chatHistory.length);
    }
  }, [activeSheet, chatHistory.length]);

  useEffect(() => {
    if (!activeSheet && !showEmojiMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEmojiMenu(false);
        setActiveSheet(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSheet, showEmojiMenu]);

  const openOrToggleSheet = useCallback((target: Exclude<SheetId, null>) => {
    setShowEmojiMenu(false);
    setActiveSheet((prev) => {
      const next = toggleSheet(prev, target);
      if (next) playOpenSheetSfx();
      else playCloseSheetSfx();
      return next;
    });
  }, []);

  const closeActiveSheet = useCallback(() => {
    setActiveSheet(null);
  }, []);

  // Initialize Spatial Audio Manager
  useEffect(() => {
    const mgr = new SpatialAudioManager(
      (targetId, signal) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: 'webrtc:signal', targetId, signal })
          );
        }
      },
      (level) => {
        setPlayers((prev) =>
          prev.map((p) => (p.id === localIdRef.current ? { ...p, speakingLevel: level } : p))
        );
      }
    );
    audioMgrRef.current = mgr;

    // 移动端切后台会挂起 AudioContext，回来时不会自己恢复 —— 不补这一下，
    // 别人说话你就听不见了（自己说话别人还能听到，因为麦克风是另一条链路）。
    const resumeAudio = () => {
      if (document.visibilityState === 'visible') mgr.resume();
    };
    document.addEventListener('visibilitychange', resumeAudio);
    window.addEventListener('pageshow', resumeAudio);

    return () => {
      document.removeEventListener('visibilitychange', resumeAudio);
      window.removeEventListener('pageshow', resumeAudio);
      mgr.destroy();
      audioMgrRef.current = null;
    };
  }, []);

  // Update Web Audio API spatial gains whenever player positions or mic states change
  useEffect(() => {
    const me = players.find((p) => p.id === localPlayerId);
    audioMgrRef.current?.updateSpatialGains(me, players);
  }, [players, localPlayerId]);

  // Clean up expired floating reactions
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 2400;
      setReactions((prev) => prev.filter((r) => r.createdAt > cutoff));
    }, 600);
    return () => window.clearInterval(timer);
  }, []);

  // WebSocket Connection & Reconnection Loop
  useEffect(() => {
    if (!hasEnteredRoom || manuallyDisconnected) return;
    let closedByUser = false;
    // 换房间/重新进房是一次全新的连接机会，之前放弃过直连也重新试一次
    p2pGaveUpRef.current = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    // 默认与前端同源（Workers / 本地 Express 都是这种）。
    // 若前端单独托管在别处（如 GitHub Pages），用 VITE_WS_URL 指向 WS 服务端。
    const wsOrigin =
      (import.meta.env.VITE_WS_URL as string | undefined)?.replace(/\/+$/, '') ||
      `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

    // clientId / joinPayload 提到 connect 外面：手动重试直连时还要用同一份身份
    const clientId =
      sessionStorage.getItem('koko_client_id') || `p_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('koko_client_id', clientId);

    const joinPayload = {
      type: 'room:join',
      roomId,
      playerId: clientId,
      uid: null,
      name: playerName,
      avatar,
    };

    const connect = () => {
      // room 参数让 Cloudflare Durable Object 能把连接路由到对应房间；
      // 本地 Express 服务器的 ws path 匹配会忽略 query，两端都兼容。
      const ws = new WebSocket(`${wsOrigin}/ws?room=${encodeURIComponent(roomId)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify(joinPayload));

        // 心跳：部分 CDN / 反代（如 EdgeOne）对空闲 WebSocket 有 300s 超时，
        // 看电影时没人走动就会断。25s 一次轻量消息保活；服务端不认识这个 type，会直接忽略。
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'client:ping', t: Date.now() }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        // ── 房主主动关掉直连 ──────────────────────────────────────────────
        // 服务端只允许房主发这条。收到就说明「这屋子回云端了」，正在直连的客人立刻回落，
        // 不要等 DataChannel 自己断（那要 7 秒心跳超时）。
        if (msg.type === 'p2p:off') {
          // 房主主动关的，不是失败：不算「放弃直连」，房主再开回来时还要自动跟随
          if (p2pEnabledRef.current) fallbackToCloud('房主已切回云端模式', false);
          return;
        }

        // ── 进房时房主已经在直连 ──────────────────────────────────────────
        // room:init 带着 linkMode，不用等房主再广播一次 p2p:host
        // （房主在后台标签时 setInterval 会被节流，广播可能要等半分钟）。
        if (
          msg.type === 'room:init' &&
          !p2pEnabledRef.current &&
          !p2pGaveUpRef.current &&
          msg.linkMode === 'direct' &&
          typeof msg.hostId === 'string' &&
          msg.hostId !== clientId
        ) {
          p2pHostRef.current = msg.hostId;
          p2pEnabledRef.current = true;
          setLinkMode('connecting');
          startP2P('guest', clientId, msg.hostId);
          armP2PFallback();
        }

        // ── 房主宣告：即使本端是云端模式，也自动跟随到 P2P ────────────────
        // 否则「房主用 p2p=1、别人用普通链接」会变成两个世界，看起来就是「没同步」。
        if (msg.type === 'p2p:host' && typeof msg.hostId === 'string') {
          p2pHostRef.current = msg.hostId;
          // 房主可能被别人接管过：本地 isHost 跟着服务端改，否则「切换连接方式」的入口
          // 会留在旧房主身上，点了也发不出去（服务端只认新房主）。
          setPlayers((prev) =>
            prev.map((p) => (p.isHost === (p.id === msg.hostId) ? p : { ...p, isHost: p.id === msg.hostId }))
          );
          // 云端模式下收到房主宣告 → 自动跟随到 P2P，避免一端直连一端云端（表现为「没同步」）
          // 房主主动宣告不受「放弃直连」限制：房主刷新回来会重新宣告，
          // 这时客人应该再试一次，而不是永远停在云端。
          if (!p2pEnabledRef.current && msg.hostId !== clientId) {
            p2pEnabledRef.current = true;
            setLinkMode('connecting');
            startP2P('guest', clientId, msg.hostId);
            armP2PFallback();
          }
          return;
        }

        // ── P2P 模式分流 ────────────────────────────────────────────────
        // 云端 WebSocket 只做三件事：拿 hostId、转发信令、当兜底。
        // 业务消息一律走房主的 DataChannel，收到云端的业务广播要丢弃（那是幽灵状态）。
        if (p2pEnabledRef.current) {
          if (msg.type === 'p2p:signal') {
            void p2pRef.current?.handleSignal(msg.fromId, msg.signal);
            return;
          }
          if (msg.type === 'room:init') {
            // 云端只告诉我们谁是房主；真正的房间状态稍后由房主通过 DataChannel 下发。
            // 房主刷新后云端可能会把 hostId 判给别人，所以本地记一份「我曾经是房主」。
            const hostKey = `koko_p2p_host_${roomId}`;
            const iWasHost = sessionStorage.getItem(hostKey) === msg.playerId;
            const role = msg.hostId === msg.playerId || iWasHost ? 'host' : 'guest';
            if (role === 'host') sessionStorage.setItem(hostKey, msg.playerId);
            // 记住房主 id：云端模式下点「重试直连」要用它，否则只能等 p2p:host 广播
            if (typeof msg.hostId === 'string' && msg.hostId) p2pHostRef.current = msg.hostId;
            if (!p2pRef.current) {
              startP2P(role, msg.playerId, p2pHostRef.current || msg.hostId || msg.playerId);
              // 房主显式认领身份：刷新后云端可能把 hostId 判给了别人，
              // 这一条让云端把房主改回来，后来的人才知道该连谁。
              if (role === 'host' && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'p2p:host' }));
              }
              armP2PFallback();
            }
            // 还没直连成功时，先用云端 init 渲染（手机打洞失败也不会一片空白）
            if (!p2pRef.current?.connected) dispatchMessage(msg);
            return;
          }
          /**
           * 直连还没建立好之前，云端广播照常消费。
           * 以前这里无条件丢弃，客人进房后要干等直连建好（现在最长 12 秒），
           * 这段时间别人的走动、聊天、视频状态全是静止的 —— 看起来就是「进房很慢」。
           * 只有真正连上之后才切换成「只信 DataChannel」，避免两条通路打架。
           */
          if (p2pRef.current?.connected && msg.type !== 'webrtc:signal') return;
        }

        dispatchMessage(msg);
      };

      /**
       * 回落到云端模式。
       * 关键：必须把 p2pEnabledRef 也关掉 —— 否则分流逻辑会继续丢弃云端业务消息，
       * 表现就是「显示云端，但谁都不同步」。
       */
      function fallbackToCloud(reason: string, gaveUp = true) {
        if (p2pFallbackRef.current) {
          window.clearTimeout(p2pFallbackRef.current);
          p2pFallbackRef.current = null;
        }
        if (gaveUp) p2pGaveUpRef.current = true;
        p2pEnabledRef.current = false;
        isP2PHostRef.current = false;
        try {
          p2pRef.current?.close();
        } catch {
          /* ignore */
        }
        p2pRef.current = null;
        setLinkMode('cloud');
        showToast(reason);
        // 重新 join 一次，拉全量房间状态（含已在线玩家的位置）
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(joinPayload));
        }
      }

      /**
       * 直连超时回落云端。
       * 12 秒而不是 6 秒：信令本身要走一趟云端（offer 上行 + answer 下行），
       * 链路差的时候单程就要 2~3 秒，6 秒会在「其实能打通」的情况下误判失败，
       * 白白回落到云端模式 —— 表现就是「今天特别卡」。
       */
      function armP2PFallback() {
        if (p2pFallbackRef.current) window.clearTimeout(p2pFallbackRef.current);
        p2pFallbackRef.current = window.setTimeout(() => {
          if (p2pRef.current && !p2pRef.current.connected) {
            fallbackToCloud('直连超时，已切回云端房间（刷新页面可重试直连）');
          }
        }, 12000);
      }

      /** 云端模式下点状态胶囊重试直连，不必刷新整页（每次 connect 重挂一次，幂等） */
      p2pRetryRef.current = () => {
        if (p2pRef.current?.connected) return;
        const hostId = p2pHostRef.current;
        if (!hostId) {
          showToast('还没拿到房主信息，稍等一下再试');
          return;
        }
        p2pGaveUpRef.current = false;
        p2pEnabledRef.current = true;
        setLinkMode('connecting');
        startP2P('guest', clientId, hostId);
        armP2PFallback();
      };

      /**
       * 切换连接方式（只有房主会调）。
       * direct：自己当房主开直连，把当前云端状态交给新房主核心，并广播 p2p:host 让客人跟过来。
       * cloud：广播 p2p:off 让所有客人回落，然后自己也回云端重新 join 拉全量状态。
       */
      linkSwitchRef.current = (mode) => {
        if (mode === 'direct') {
          if (p2pRef.current) return;
          setLinkModePreference('direct');
          p2pGaveUpRef.current = false;
          p2pEnabledRef.current = true;
          setLinkMode('connecting');
          startP2P('host', clientId, clientId, linkStateRef.current);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'p2p:host' }));
          }
          armP2PFallback();
          return;
        }
        setLinkModePreference('cloud');
        if (ws.readyState === WebSocket.OPEN) {
          // 先把房主核心的最新状态推给云端，再关直连：
          // 否则云端还停在最多 5 秒前的快照，切回来视频会往回跳。
          const state = p2pRef.current?.snapshotState();
          if (state) ws.send(JSON.stringify({ type: 'room:snapshot', state }));
          ws.send(JSON.stringify({ type: 'p2p:off' }));
        }
        if (p2pEnabledRef.current) {
          fallbackToCloud('已切回云端模式');
        } else {
          setLinkMode('cloud');
        }
      };

      /** 建 P2P 会话（房主 / 客人共用），供 room:init 与 p2p:host 两条路径调用 */
      function startP2P(
        role: 'host' | 'guest',
        selfId: string,
        hostId: string,
        initialState?: unknown
      ) {
        if (p2pRef.current) return p2pRef.current;
        const room = new P2PRoom({
          roomId,
          selfId,
          hostId,
          role,
          initialState,
          sendSignal: (targetId, signal) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'p2p:signal', targetId, signal }));
            }
          },
          // 房主把权威状态镜像到云端：房主关机/断网后，接管的人还能接着播同一部片
          onSnapshot: (state) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'room:snapshot', state }));
            }
          },
          // 还没客人直连上时，把房主的指令也发给云端，让「正在建连」的客人不至于看到静止画面
          onMirrorCommand: (json) => {
            if (ws.readyState === WebSocket.OPEN) ws.send(json);
          },
          onMessage: (payload) => {
            try {
              dispatchMessage(payload);
            } catch (err) {
              console.warn('[p2p] dispatch failed', err);
            }
          },
          onStatus: (status, detail) => {
            if (status === 'failed') {
              fallbackToCloud(detail || '直连失败，已切回云端房间');
            } else if (status === 'connected') {
              if (p2pFallbackRef.current) window.clearTimeout(p2pFallbackRef.current);
              setLinkMode('direct');
              // 房主自己就是服务器，没有「直连房主」这回事，别弹这条
              if (role === 'guest') showToast('已直连房主，延迟更低');
            }
          },
        });
        p2pRef.current = room;
        isP2PHostRef.current = role === 'host';
        room.start(joinPayload);
        return room;
      }

      function dispatchMessage(msgIn: Record<string, any>) {
        const msg = msgIn;
        switch (msg.type) {
          case 'room:init': {
            setLocalPlayerId(msg.playerId);
            audioMgrRef.current?.setLocalId(msg.playerId);
            setMapId(msg.mapId);
            // 兜底：万一列表里没有自己（P2P 客人尚未拿到房主 init、或房间状态异常），
            // 补一条自己的记录，否则画布上会「看不到自己的角色」。
            const initPlayers: PlayerState[] = Array.isArray(msg.players) ? [...msg.players] : [];
            if (msg.playerId && !initPlayers.some((p) => p.id === msg.playerId)) {
              const initSpawn = getMapBounds(msg.mapId).spawnPoint;
              initPlayers.push({
                id: msg.playerId,
                name: playerName,
                avatar,
                x: initSpawn.x,
                y: initSpawn.y,
                dir: 'up',
                isMoving: false,
                isSitting: false,
                seatId: null,
                isMicOn: false,
                isBroadcasting: false,
                isHost: false,
              });
            }
            setPlayers(initPlayers);
            setFurniture(msg.furniture || []);
            setScreenAnchor(msg.screenAnchor ?? null);
            if (msg.videoState) setVideoState(msg.videoState);
            if (msg.serverTimeMs) {
              setServerTimeOffsetMs(msg.serverTimeMs - Date.now());
            }
            if (Array.isArray(msg.chatHistory)) {
              setChatHistory(msg.chatHistory);
            }
            // Initiate WebRTC audio peer connections for existing players
            for (const p of (msg.players || []) as PlayerState[]) {
              if (p.id !== msg.playerId) {
                audioMgrRef.current?.connectToPeer(p.id);
              }
            }
            break;
          }
          case 'player:joined': {
            const incoming = msg.player as PlayerState;
            setPlayers((prev) => {
              if (prev.some((p) => p.id === incoming.id)) {
                return prev.map((p) => (p.id === incoming.id ? incoming : p));
              }
              return [...prev, incoming];
            });
            audioMgrRef.current?.connectToPeer(incoming.id);
            // 房主：有人进来就再宣告一次，保证后到的人也知道该连谁
            if (isP2PHostRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'p2p:host' }));
            }
            break;
          }
          case 'player:moved': {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === msg.playerId
                  ? {
                      ...p,
                      x: msg.x,
                      y: msg.y,
                      dir: msg.dir,
                      isMoving: msg.isMoving,
                      isSitting: msg.isSitting,
                      seatId: msg.seatId,
                    }
                  : p
              )
            );
            // 扛着巨幕的人走动时，屏幕位置跟着这条消息一起过来
            if (msg.screenAnchor) setScreenAnchor(msg.screenAnchor);
            break;
          }
          case 'player:carried': {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === msg.playerId
                  ? {
                      ...p,
                      carryTarget: msg.carryTarget ?? null,
                      carriedBy: msg.carriedBy ?? null,
                      isMoving: false,
                    }
                  : p
              )
            );
            break;
          }
          case 'screen:moved': {
            setScreenAnchor(msg.anchor ?? null);
            break;
          }
          case 'player:avatar_updated': {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === msg.playerId ? { ...p, name: msg.name, avatar: msg.avatar } : p
              )
            );
            break;
          }
          case 'player:audio_updated': {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === msg.playerId
                  ? { ...p, isMicOn: msg.isMicOn, isBroadcasting: msg.isBroadcasting }
                  : p
              )
            );
            break;
          }
          case 'player:reaction': {
            setReactions((prev) => [
              ...prev.slice(-24),
              {
                id: msg.id,
                playerId: msg.playerId,
                playerName: msg.playerName,
                emoji: msg.emoji,
                label: msg.label,
                x: msg.x,
                y: msg.y,
                createdAt: Date.now(),
              },
            ]);
            break;
          }
          case 'player:chat': {
            const chatMsg = msg.message as ChatMessage;
            setChatHistory((prev) => [...prev.slice(-79), chatMsg]);
            if (shouldShowSpeechBubble(chatMsg)) {
              setChatBubbles((prev) => {
                const next = new Map(prev);
                next.set(chatMsg.playerId, {
                  text: chatMsg.text,
                  expiresAt: Date.now() + CHAT_BUBBLE_LIFETIME_MS,
                });
                return next;
              });
            }
            break;
          }
          case 'video:rejected': {
            showToast(msg.reason || '只有点播人可以改播放进度');
            break;
          }
          case 'video:queued': {
            const pos = Number(msg.position) || 0;
            const total = Number(msg.total) || 0;
            const title = msg.item?.title || '该视频';
            if (msg.already) {
              showToast(`「${title}」已在播放队列第 ${pos} 位`);
            } else if (total > pos) {
              showToast(`已加入队列：第 ${pos} 位 / 共 ${total} 部，当前片播完自动播放`);
            } else {
              showToast('已加入队列，当前片播完自动播放');
            }
            break;
          }
          case 'video:synced': {
            if (msg.videoState) {
              const nextItem = msg.videoState.currentItem;
              if (msg.videoState.currentItem?.id !== videoStateRef.current.currentItem.id) {
                playbackTimeRef.current = null;
              }
              // B 站播放器是黑盒：进片时提示一次正确用法，否则房主会去拖 B 站自带进度条
              if (
                nextItem?.sourceType === 'bilibili' &&
                nextItem.id &&
                biliHintedRef.current !== nextItem.id
              ) {
                biliHintedRef.current = nextItem.id;
                showToast('B 站播放器无法被控制：请用巨幕下方的时间轴「对齐所有人」，别用 B 站自带的进度条');
              }
              setVideoState(msg.videoState);
            }
            if (typeof msg.serverTimeMs === 'number') {
              // 单条消息的 offset 含网络单程延迟，逐条套用会来回抖；
              // 120ms 死区内不动，超出才半量跟随，时钟才稳。
              setServerTimeOffsetMs((prev) => {
                const measured = msg.serverTimeMs - Date.now();
                if (Math.abs(measured - prev) < 120) return prev;
                return Math.round(prev + (measured - prev) * 0.5);
              });
            }
            if (msg.triggeredBy && msg.triggeredBy !== playerName && !msg.silent) {
              showToast(`${msg.triggeredBy} 同步更新了中央巨幕播放状态`);
            }
            break;
          }
          case 'scene:updated': {
            if (msg.mapId) setMapId(msg.mapId);
            if (Array.isArray(msg.furniture)) setFurniture(msg.furniture);
            setScreenAnchor(msg.screenAnchor ?? null);
            if (msg.updatedBy) {
              showToast(`${msg.updatedBy} 更新了空间场景配置`);
            }
            break;
          }
          case 'player:left': {
            setPlayers((prev) =>
              prev
                .filter((p) => p.id !== msg.playerId)
                .map((p) => ({ ...p, isHost: p.id === msg.newHostId }))
            );
            audioMgrRef.current?.removePeer(msg.playerId);
            break;
          }
          case 'webrtc:signal': {
            audioMgrRef.current?.handleSignal(msg.fromId, msg.signal);
            break;
          }
        }
      }

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };
    };

    /** 云端模式下点状态胶囊重试直连，不必刷新整页 */
    connect();
    return () => {
      closedByUser = true;
      p2pRetryRef.current = null;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      p2pRef.current?.close();
      p2pRef.current = null;
      wsRef.current?.close();
    };
  }, [hasEnteredRoom, roomId, manuallyDisconnected]);

  // 换片时清掉上一部的真实播放位置，防止进度上报定时器把旧时间写进新视频
  useEffect(() => {
    playbackTimeRef.current = null;
  }, [videoState.currentItem.id]);

  // Actions & Handlers
  // 点播人每 2 秒上报一次**真实播放位置**（不是时钟外推值）：
  // 视频缓冲、解码慢、切后台都会让真实位置落后，只有元素自己知道。
  // 上报后服务端广播静默同步，所有人重新对齐。
  useEffect(() => {
    if (!hasEnteredRoom || manuallyDisconnected) return;
    if (!videoState.controllerId || videoState.controllerId !== localPlayerId) return;
    const timer = window.setInterval(() => {
      const vs = videoStateRef.current;
      let t: number;
      if (
        vs.currentItem.sourceType === 'mp4' ||
        vs.currentItem.sourceType === 'hls' ||
        vs.currentItem.sourceType === 'youtube'
      ) {
        if (playbackTimeRef.current == null || !Number.isFinite(playbackTimeRef.current)) return;
        t = playbackTimeRef.current;
      } else if (vs.currentItem.sourceType === 'builtin') {
        // 内置短片由时钟直接绘制，外推即是真实位置；若已到片尾则直接推进下一部
        const nowServer = Date.now() + serverOffsetRef.current;
        const elapsed = vs.isPlaying ? Math.max(0, (nowServer - vs.updatedAtMs) / 1000) : 0;
        t = vs.currentTime + elapsed;
        const dur = vs.currentItem.durationSec;
        if (vs.isPlaying && dur && dur > 5 && t >= dur) {
          sendGame(
            JSON.stringify({
              type: 'video:control',
              action: 'next',
              expectedItemId: vs.currentItem.id,
            })
          );
          return;
        }
      } else if (vs.currentItem.sourceType === 'bilibili') {
        // B 站 iframe 读不到进度，本来就不该上报 progress —— 那会把 updatedAtMs
        // 一直刷新，反过来把服务端看门狗饿死。只在片尾时上报「播完了」。
        //
        // 放在这个 setInterval 里而不是只靠 rAF：标签页切后台时 rAF 会整个暂停，
        // setInterval 只是被节流（约每分钟一次），还能兜住最后一次。
        //
        // 暂停时用 currentTime 本身（不外加已播时间）：它若贴在片尾，说明是
        // 「播完停住」而不是「暂停在中间」。暂停状态多等 3 秒再上报。
        const nowServer = Date.now() + serverOffsetRef.current;
        const elapsed = vs.isPlaying ? Math.max(0, (nowServer - vs.updatedAtMs) / 1000) : 0;
        const t = vs.isPlaying ? vs.currentTime + elapsed : vs.currentTime;
        const dur = vs.currentItem.durationSec;
        const atTail = !!dur && dur > 5 && t >= dur - 0.5;
        const holdOk = vs.isPlaying || nowServer - vs.updatedAtMs > 3000;
        if (atTail && holdOk) {
          sendGame(
            JSON.stringify({
              type: 'video:control',
              action: 'ended',
              expectedItemId: vs.currentItem.id,
            })
          );
        }
        return;
      } else {
        return;
      }
      sendGame(JSON.stringify({ type: 'video:control', action: 'progress', currentTime: t }));
    }, 2000);
    return () => window.clearInterval(timer);
  }, [hasEnteredRoom, manuallyDisconnected, localPlayerId, videoState.controllerId, sendGame]);

  const handleSaveAvatarAndEnter = async () => {
    const cleanName = playerName.trim() || '旅人';
    setPlayerName(cleanName);
    localStorage.setItem('koko_name', cleanName);
    localStorage.setItem('koko_avatar', JSON.stringify(avatar));

    sendGame(
      JSON.stringify({
        type: 'player:update_avatar',
        name: cleanName,
        avatar,
      })
    );

    setHasEnteredRoom(true);
    setShowAvatarModal(false);
    setActiveSheet(null);
  };

  /** 手动断开整个房间连接 / 重新连接。断开后所有收发都停，再点恢复。 */
  const handleToggleConnection = () => {
    if (manuallyDisconnected) {
      setLinkMode(isP2PEnabled() ? 'connecting' : 'off');
      setManuallyDisconnected(false);
      showToast('正在重新连接房间…');
      return;
    }
    if (p2pFallbackRef.current) {
      window.clearTimeout(p2pFallbackRef.current);
      p2pFallbackRef.current = null;
    }
    // 停麦并关闭所有语音 peer，避免断开后还留着别人的声音
    for (const p of playersRef.current) {
      if (p.id !== localIdRef.current) audioMgrRef.current?.removePeer(p.id);
    }
    audioMgrRef.current?.disableMic();
    setIsMicOn(false);
    setIsBroadcasting(false);
    setNearbyCount(0);
    // 清掉远端玩家，画布上只留自己；重连时 room:init 会拉回全量状态
    setPlayers((prev) => prev.filter((p) => p.id === localIdRef.current));
    setManuallyDisconnected(true);
    setLinkMode('off');
    showToast('已断开房间连接，点「重新连接」恢复');
  };

  const systemVideoPipSupported = useMemo(() => isSystemVideoPipSupported(), []);

  /**
   * 快捷栏「小窗」体验：
   *  1. 桌面 Chrome/Edge（支持 Document PiP）：直接弹出独立可互动的悬浮小窗
   *  2. 手机端：先打开功能对齐电脑小窗的「页面内互动小窗」（支持播控、静音、进度拖拽、快捷表情、聊天短语、队列直切与放大收窄），
   *     并可点小窗右上角「跨应用」一键切出 iOS Safari / Android Chrome 系统级画中画悬浮窗
   */
  const handleToggleMini = useCallback(async () => {
    if (isSystemPipActive) {
      await canvasControlRef.current?.exitSystemPip();
      setIsSystemPipActive(false);
      showToast('已关闭系统画中画小窗');
      return;
    }
    if (isMiniPlayer) {
      pip.close();
      setIsMiniPlayer(false);
      return;
    }
    setIsTheaterFocused(false);
    // 先趁用户手势还在，把主屏声音打开
    setCinemaMuted(false);
    setUnmuteSignal((n) => n + 1);

    // 路径 A：桌面宽屏非触控（支持 Document PiP）：直接弹出独立可互动的悬浮小窗
    const isMobileLike =
      !isWideDesktop ||
      (typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches));
    if (!isMobileLike && pip.supported) {
      const ok = await pip.open();
      if (ok) {
        setIsMiniPlayer(true);
        return;
      }
    }

    // 路径 B：手机端 / Safari：先打开功能丰富的手机小窗，随时可点「跨应用」切出系统画中画
    setIsMiniPlayer(true);
    if (systemVideoPipSupported) {
      showToast('已打开手机小窗 · 支持点播/聊天/控条，点「跨应用」可切出系统浮窗');
    } else {
      showToast(formatPipFallbackHint(videoStateRef.current.currentItem.sourceType, 'unsupported'));
    }
  }, [isSystemPipActive, isMiniPlayer, isWideDesktop, pip, systemVideoPipSupported, showToast]);

  /** 小窗顶栏的「跨应用」按钮：弹出桌面独立窗或手机系统级画中画悬浮窗 */
  const handleTogglePip = useCallback(async () => {
    if (pip.container) {
      pip.close();
      return;
    }
    if (pip.supported) {
      const ok = await pip.open();
      if (ok) {
        showToast('已弹出独立悬浮窗，切到别的应用也能继续看');
        return;
      }
    }
    if (systemVideoPipSupported && canvasControlRef.current) {
      const res = await canvasControlRef.current.toggleSystemPip();
      if (res.ok && res.active) {
        setIsMiniPlayer(false);
        setIsSystemPipActive(true);
        showToast('已开启跨应用画中画小窗，切到微信或桌面也能继续看');
        return;
      }
      showToast(formatPipFallbackHint(videoStateRef.current.currentItem.sourceType, res.reason));
      return;
    }
    showToast(formatPipFallbackHint(videoStateRef.current.currentItem.sourceType, 'unsupported'));
  }, [pip, systemVideoPipSupported, showToast]);

  const handleToggleTheaterFocus = useCallback(() => {
    setIsTheaterFocused((prev) => {
      const next = !prev;
      if (next) {
        setIsMiniPlayer(false);
        pip.close();
        void canvasControlRef.current?.exitSystemPip();
        setIsSystemPipActive(false);
      }
      return next;
    });
  }, [pip]);

  /**
   * 新聊天消息 → 塞进小窗气泡队列。
   * 用 chatHistory 的末尾来判断「有新消息」，这样云端 WS 和 P2P 两条链路都能覆盖到。
   */
  const lastChatIdRef = useRef<string>('');
  useEffect(() => {
    const last = chatHistory[chatHistory.length - 1];
    if (!last || last.id === lastChatIdRef.current) return;
    lastChatIdRef.current = last.id;
    // 系统播报不弹气泡；进房时补进来的历史消息也不弹
    if (last.isSystem) return;
    if (Date.now() - last.createdAt > 5000) return;
    setMiniChatFeed((prev) => [
      ...prev.slice(-2),
      { id: last.id, name: last.playerName, text: last.text, at: Date.now() },
    ]);
  }, [chatHistory]);

  // 气泡动画 3 秒，过期就移出队列（动画结束后不再占位）
  useEffect(() => {
    if (!miniChatFeed.length) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 3200;
      setMiniChatFeed((prev) => {
        const next = prev.filter((m) => m.at > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 400);
    return () => window.clearInterval(timer);
  }, [miniChatFeed.length]);

  /** 扛起 / 放下：target 传 '@screen'、玩家 id，或 null（放下手里的东西） */
  const handleCarry = useCallback(
    (target: string | null) => {
      sendGame(JSON.stringify({ type: 'player:carry', target }));
    },
    [sendGame]
  );

  const handleMoveLocalPlayer = useCallback(
    (next: {
      x: number;
      y: number;
      dir: 'down' | 'up' | 'left' | 'right';
      isMoving: boolean;
      isSitting: boolean;
      seatId: string | null;
    }) => {
      setPlayers((prev) =>
        prev.map((p) => (p.id === localIdRef.current ? { ...p, ...next } : p))
      );
      // 扛着巨幕时本地立刻跟手：服务端不会把「自己的移动」回显给自己，
      // 不在这里补一下，自己这边的巨幕会一直停在原地。
      const me = playersRef.current.find((p) => p.id === localIdRef.current);
      if (me?.carryTarget === SCREEN_CARRY_TARGET) {
        setScreenAnchor({ x: next.x, y: next.y - CARRY.screenLift });
      }
      sendGame(
        JSON.stringify({
          type: 'player:move',
          ...next,
        })
      );
    },
    [sendGame]
  );

  const toggleMic = async () => {
    if (manuallyDisconnected) {
      showToast('连接已断开，请先重新连接');
      return;
    }
    if (isMicOn) {
      audioMgrRef.current?.disableMic();
      setIsMicOn(false);
      setIsBroadcasting(false);
      sendGame(
        JSON.stringify({ type: 'player:audio_state', isMicOn: false, isBroadcasting: false })
      );
      return;
    }
    const ok = await audioMgrRef.current?.enableMic();
    if (!ok) {
      showToast('无法访问麦克风，请检查浏览器权限');
      return;
    }
    setIsMicOn(true);
    sendGame(
      JSON.stringify({ type: 'player:audio_state', isMicOn: true, isBroadcasting })
    );
  };

  const toggleBroadcast = async () => {
    if (manuallyDisconnected) {
      showToast('连接已断开，请先重新连接');
      return;
    }
    const next = !isBroadcasting;
    if (next && !isMicOn) {
      const ok = await audioMgrRef.current?.enableMic();
      if (!ok) {
        showToast('请先允许麦克风权限以开启舞台广播');
        return;
      }
      setIsMicOn(true);
      setIsBroadcasting(true);
      sendGame(
        JSON.stringify({ type: 'player:audio_state', isMicOn: true, isBroadcasting: true })
      );
      showToast('已开启全房间舞台广播');
      return;
    }
    setIsBroadcasting(next);
    sendGame(
      JSON.stringify({ type: 'player:audio_state', isMicOn, isBroadcasting: next })
    );
    showToast(next ? '已开启全房间舞台广播' : '已切换回空间距离语音');
  };

  const sendReaction = (emoji: string, label?: string) => {
    sendGame(
      JSON.stringify({
        type: 'player:reaction',
        emoji,
        label,
      })
    );
    setShowEmojiMenu(false);
  };

  /** 发一条聊天（左下角聊天框、主聊天室和悬浮窗共用）：支持内部/全体/私信频道；贴了视频链接就顺手点播 */
  const handleSendChatText = (
    raw: string,
    channel: ChatChannel = activeChatChannel,
    target?: { id: string; name: string }
  ) => {
    const text = raw.trim();
    if (!text) return;
    const dmTarget =
      channel === 'dm'
        ? target ?? resolveSelectedDmRecipient(dmRecipients, selectedDmTargetId)
        : undefined;
    sendGame(
      JSON.stringify({
        type: 'player:chat',
        text,
        channel,
        ...(dmTarget ? { targetPlayerId: dmTarget.id, targetPlayerName: dmTarget.name } : {}),
      })
    );
    if (channel !== 'dm') {
      const link = detectVideoLink(text);
      if (link) {
        showToast('识别到视频链接，正在点播…');
        setChatEnqueueing(true);
        // 解析要等服务端抓元信息（海外源偶尔要十几秒），期间输入框下方常驻一条状态
        void handleEnqueueUrl(link.url, link.titleHint).finally(() => setChatEnqueueing(false));
      }
    }
  };

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendChatText(chatInput, activeChatChannel);
    setChatInput('');
  };

  /** 影院组件回传 mp4 真实播放位置，供点播人上报使用 */
  const handlePlaybackTime = useCallback((t: number) => {
    playbackTimeRef.current = t;
  }, []);

  /** 这一部播完了：谁看到都能上报，服务端校验「已经播到接近片尾」后推进 */
  const handleMediaEnded = useCallback(() => {
    const vs = videoStateRef.current;
    playbackTimeRef.current = null;
    sendGame(
      JSON.stringify({
        type: 'video:control',
        action: 'ended',
        expectedItemId: vs.currentItem.id,
      })
    );
  }, [sendGame]);

  /** 手动跳到下一部 */
  const handleSkipNext = useCallback(() => {
    const vs = videoStateRef.current;
    playbackTimeRef.current = null;
    sendGame(
      JSON.stringify({
        type: 'video:control',
        action: 'next',
        expectedItemId: vs.currentItem.id,
      })
    );
  }, [sendGame]);

  /** 跳到队列中指定影片 */
  const handleJumpToItem = useCallback(
    (itemId: string) => {
      playbackTimeRef.current = null;
      sendGame(
        JSON.stringify({
          type: 'video:control',
          action: 'jump_to',
          itemId,
        })
      );
    },
    [sendGame]
  );

  const handleChangeSkipStepSec = useCallback((sec: number) => {
    setSkipStepSec(sec);
    localStorage.setItem('koko_skip_step_sec', String(sec));
  }, []);

  const handleChangeAutoSkipOutroSec = useCallback((sec: number) => {
    setAutoSkipOutroSec(sec);
    localStorage.setItem('koko_skip_outro_sec', String(sec));
  }, []);

  const handleVideoControl = (action: 'play' | 'pause' | 'seek', currentTime?: number) => {
    // 进度只由点播人控制；别人点了只给提示，不发消息
    const controllerId = videoState.controllerId;
    if (controllerId && controllerId !== localPlayerId) {
      showToast(`「${videoState.controllerName || '点播人'}」在控片，只有他能改进度`);
      return;
    }
    sendGame(
      JSON.stringify({
        type: 'video:control',
        action,
        currentTime,
      })
    );
  };

  const handleEnqueueUrl = async (rawInput: string, title: string, preset?: WatchHistoryItem) => {
    const input = rawInput.trim();
    if (!input) return;
    const userTitle = title.trim();
    let resolvedTitle = userTitle;
    let thumbnail: string | undefined;
    let durationSec: number | undefined;
    let sourceType: string | undefined;
    let canonicalUrl: string | undefined;
    let bvid = extractBvid(input);

    if (preset) {
      // 从「我的点播记录」重新入队：元信息都是现成的，不用再解析一次
      resolvedTitle = userTitle || preset.title;
      thumbnail = preset.thumbnail;
      durationSec = preset.durationSec;
      sourceType = preset.sourceType;
      canonicalUrl = preset.url;
    } else {
      try {
        const controller = new AbortController();
        // 短链要跟一次 302；链路差的时候服务端实测要 5~9 秒，给足 15 秒再放弃
        const timer = window.setTimeout(() => controller.abort(), 15000);
        const res = await fetch('/api/parse-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: input }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (res.ok) {
          const meta = (await res.json()) as {
            sourceType?: string;
            titleHint?: string;
            thumbnail?: string;
            durationSec?: number;
            bvid?: string;
            canonicalUrl?: string;
          };
          if (!resolvedTitle && meta.titleHint) resolvedTitle = meta.titleHint;
          if (meta.thumbnail) thumbnail = meta.thumbnail;
          if (typeof meta.durationSec === 'number' && meta.durationSec > 0) {
            durationSec = meta.durationSec;
          }
          if (meta.sourceType) sourceType = meta.sourceType;
          if (meta.canonicalUrl) canonicalUrl = meta.canonicalUrl;
          if (meta.bvid) bvid = meta.bvid;
        }
      } catch {
        // 无后端或解析超时（如 P2P/Workers 环境）时回退为直接入队，由 RoomCore 做基础解析
      }
    }

    // 只给了 b23 短链、服务端又没解析出来：直接入队只会变成一个打不开的 mp4，不如明说
    if (!bvid && !preset && /b23\.tv\//i.test(input)) {
      showToast('短链解析失败，请改用含 BV 号的链接');
      return;
    }

    // 服务端拿不到元信息（Cloudflare 出口被 B 站 412 风控）时，用浏览器自己的 IP 走 JSONP 补一次。
    // 时长决定「播完能不能自动跳下一部」，标题决定列表里显示什么 —— 两个都靠它。
    // 注意 sourceType 可能因为 /api/parse-video 超时而为空，只要抠到了 BV 就仍然要补，
    // 否则这类片子会永远缺时长 → 播完卡在 B 站推荐页不推进。
    const needsBiliMeta =
      !!bvid &&
      (sourceType === 'bilibili' || !sourceType) &&
      (!durationSec || !resolvedTitle || /^Bilibili 视频\s*\(/i.test(resolvedTitle));
    if (needsBiliMeta && bvid) {
      const biliPage = extractBiliPage(input);
      // 第一次 5 秒，失败再给 5 秒：B 站这个接口偶尔会抖，
      // 单次超时就放弃的话，时长缺失会让这部片播完永远停在最后一帧。
      let meta = await fetchBilibiliMetaJsonp(bvid, biliPage, 5000);
      if (!meta) meta = await fetchBilibiliMetaJsonp(bvid, biliPage, 5000);
      if (meta) {
        if (!durationSec && meta.durationSec) durationSec = meta.durationSec;
        // 用户手填的标题优先；服务端在 Worker 上只能给「Bilibili 视频 (BVxxx)」这种兜底标题，
        // 用 JSONP 拿到的真实标题覆盖它
        if (meta.title && !userTitle) resolvedTitle = meta.title;
        if (!thumbnail && meta.thumbnail) thumbnail = meta.thumbnail;
      }
    }

    // 时长是「播完自动跳下一部」的唯一依据：B 站 iframe 是黑盒，
    // 没有 ended 事件，也没法读播放进度。真拿不到时长就只会停在它的推荐页，
    // 这里至少提前说清楚，别让人干等。
    if (bvid && !durationSec) {
      showToast('没拿到这部片的时长，播完需要手动点「跳过」');
    }

    // 入队用规范地址：短链/分享文案在服务端和房主端都解析不了，只有 BV 是稳定标识。
    // 分 P 序号要保留 —— 丢了的话服务端会把 embedUrl 拼成 page=1，播的和时长对不上。
    const biliPageForUrl = extractBiliPage(input);
    const enqueueUrl =
      canonicalUrl ||
      (bvid
        ? `https://www.bilibili.com/video/${bvid}${
            biliPageForUrl > 1 ? `?p=${biliPageForUrl}` : ''
          }`
        : input);

    // 记录到本机点播历史：同一个地址只留最新一条，重播会把它顶到最前面
    setWatchHistory(
      pushWatchHistory({
        url: enqueueUrl,
        title: resolvedTitle || enqueueUrl,
        sourceType: (sourceType || 'mp4') as VideoSourceType,
        thumbnail,
        durationSec,
      })
    );

    sendGame(
      JSON.stringify({
        type: 'video:control',
        action: 'enqueue',
        item: {
          url: enqueueUrl,
          title: resolvedTitle,
          thumbnail,
          durationSec,
          sourceType,
        },
      })
    );
  };

  const handleRemoveHistory = (url: string) => {
    setWatchHistory(removeWatchHistory(url));
  };

  const handleClearHistory = () => {
    setWatchHistory(clearWatchHistory());
    showToast('已清空本机点播记录');
  };

  const handleRemoveFromQueue = (itemId: string) => {
    sendGame(
      JSON.stringify({
        type: 'video:control',
        action: 'remove_queue',
        itemId,
      })
    );
  };

  const handleSelectMap = (nextMapId: MapId) => {
    const theme = allMaps.find((m) => m.id === nextMapId) || BUILTIN_MAPS[0];
    setMapId(nextMapId);
    setFurniture(theme.defaultFurniture);
    sendGame(
      JSON.stringify({
        type: 'scene:update',
        mapId: nextMapId,
        furniture: theme.defaultFurniture,
      })
    );
  };

  const handlePlaceOrRemoveFurniture = (worldX: number, worldY: number) => {
    let updated: FurnitureItem[];
    if (selectedBrush === 'erase') {
      const target = furniture.find((f) => !f.builtInOnMap && Math.hypot(f.x - worldX, f.y - worldY) < 38);
      if (!target) return;
      updated = furniture.filter((f) => f.id !== target.id);
    } else {
      if (furniture.length >= 40) {
        showToast('单个房间最多摆放 40 件家具');
        return;
      }
      if (selectedBrush === 'art_frame' && !pendingArt) {
        showToast('先画一张，再点房间挂上去');
        return;
      }
      const sittable = ['sofa_coral', 'sofa_slate', 'beanbag_coral', 'beanbag_cream'].includes(
        selectedBrush
      );
      const newItem: FurnitureItem = {
        id: `furn_${Date.now().toString(36)}`,
        type: selectedBrush,
        x: Math.round(worldX),
        y: Math.round(worldY),
        sittable,
        label: sittable ? '自定义座位' : selectedBrush === 'art_frame' ? '像素画' : undefined,
        art: selectedBrush === 'art_frame' ? pendingArt ?? undefined : undefined,
      };
      updated = [...furniture, newItem];
    }
    setFurniture(updated);
    sendGame(
      JSON.stringify({
        type: 'scene:update',
        furniture: updated,
      })
    );
  };

  /** 画板「挂到房间」：带着这张画进场景编辑，下一次点房间就把画框放到那儿 */
  const handleHangArt = (dataUrl: string) => {
    setPendingArt(dataUrl);
    setActiveSheet(null);
    setIsEditingScene(true);
    setSelectedBrush('art_frame');
    showToast('点一下房间的墙，把画挂上去');
  };

  const updateShopState = (next: ShopState) => {
    setShopState(next);
    saveShopState(next);
  };

  const handleClaimDailyCoins = () => {
    const res = claimDailyReward(shopState, getTodayDateKey());
    if (!res.claimed) {
      showToast('今日星光币已领取，明天再来吧');
      return;
    }
    updateShopState(res.nextState);
    showToast(`签到成功！获得 +${res.reward} 星光币`);
  };

  const handleEquipShopOutfit = (item: ShopItem) => {
    if (!item.outfit) return;
    const nextAvatar: AvatarConfig = {
      ...avatar,
      hairStyle: item.outfit.hairStyle,
      eyeStyle: item.outfit.eyeStyle,
      outfitStyle: item.outfit.outfitStyle,
      ...(item.outfit.hairColor ? { hairColor: item.outfit.hairColor } : {}),
      ...(item.outfit.outfitColor ? { outfitColor: item.outfit.outfitColor } : {}),
    };
    setAvatar(nextAvatar);
    localStorage.setItem('koko_avatar', JSON.stringify(nextAvatar));
    sendGame(
      JSON.stringify({
        type: 'player:update_avatar',
        name: playerName.trim() || '旅人',
        avatar: nextAvatar,
      })
    );
    showToast(`已换上「${item.name}」`);
  };

  const handleUseShopReaction = (item: ShopItem) => {
    if (!item.reaction) return;
    sendReaction(item.reaction.emoji, item.reaction.label);
    setActiveSheet(null);
    showToast(`发送特效表情 ${item.reaction.emoji}`);
  };

  const handlePlaceShopFurniture = (item: ShopItem) => {
    if (!item.furniture) return;
    const me = playersRef.current.find((p) => p.id === localIdRef.current);
    const px = Math.max(
      80,
      Math.min(currentMapTheme.worldWidth - 80, (me?.x ?? currentMapTheme.spawnPoint.x) + 46)
    );
    const py = Math.max(
      180,
      Math.min(currentMapTheme.worldHeight - 80, (me?.y ?? currentMapTheme.spawnPoint.y) + 28)
    );
    const newItem: FurnitureItem = {
      id: `shop_${item.furniture.furnitureType}_${Date.now().toString(36)}`,
      type: item.furniture.furnitureType,
      x: Math.round(px),
      y: Math.round(py),
      sittable: item.furniture.sittable,
      label: item.furniture.label,
    };
    const updated = [...furniture, newItem];
    setFurniture(updated);
    sendGame(JSON.stringify({ type: 'scene:update', furniture: updated }));
    setActiveSheet(null);
    showToast(`已将「${item.name}」摆放到身边`);
  };

  const handleBuyShopItem = (item: ShopItem) => {
    const res = purchaseShopItem(shopState, item.id);
    if (!res.ok) {
      if (res.reason === 'insufficient_coins') {
        showToast('星光币不足，可先领取每日签到奖励');
      }
      return;
    }
    updateShopState(res.nextState);
    if (item.category === 'outfit') {
      handleEquipShopOutfit(item);
    } else if (item.category === 'reaction') {
      showToast(`已解锁「${item.name}」，已加入快捷表情面板`);
    } else {
      showToast(`已兑换「${item.name}」，点“放到身边”即可摆放`);
    }
  };

  const handleResetFurniture = () => {    const defaults = currentMapTheme.defaultFurniture;
    setFurniture(defaults);
    sendGame(
      JSON.stringify({
        type: 'scene:update',
        furniture: defaults,
      })
    );
  };

  const handleSaveSceneLocal = async (roomName: string) => {
    const next = saveLocalScene({
      roomName,
      mapId,
      furniture,
      defaultVideoUrl: videoState.currentItem.url,
    });
    setSavedScenes(next);
    showToast('场景布局已保存到本机');
  };

  const handleLoadLocalScene = (preset: LocalScenePreset) => {
    setMapId(preset.mapId);
    setFurniture(preset.furniture);
    sendGame(
      JSON.stringify({
        type: 'scene:update',
        mapId: preset.mapId,
        furniture: preset.furniture,
      })
    );
    showToast(`已应用场景「${preset.roomName}」`);
  };

  const handleDeleteLocalScene = async (sceneId: string) => {
    setSavedScenes(deleteLocalScene(sceneId));
    showToast('已删除本机场景');
  };

  const copyInviteLink = () => {
    // 房主在 P2P 模式下复制链接必须带上 p2p=1，否则别人进来是云端模式，连不到房主
    const p2pSuffix = p2pEnabledRef.current ? '&p2p=1' : '';
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomId)}${p2pSuffix}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    showToast(`已复制房间「${roomId}」邀请链接`);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const connectionLabel = manuallyDisconnected
    ? '已断开'
    : linkMode === 'direct'
      ? '直连'
      : linkMode === 'connecting'
        ? '连接中'
        : '云端';

  const contextAction = useMemo(
    () =>
      resolveContextAction({
        carryHint: hudContext.carryHint,
        nearbySeatLabel: hudContext.nearbySeatLabel,
        isSitting: hudContext.isSitting,
      }),
    [hudContext.carryHint, hudContext.nearbySeatLabel, hudContext.isSitting]
  );

  const unreadChatCount = computeUnreadChatCount(
    chatHistory.length,
    seenChatCount,
    activeSheet === 'chat'
  );
  const dmRecipients = useMemo(
    () => resolveDmRecipients(players, localPlayerId),
    [players, localPlayerId]
  );
  const activeDmRecipient = useMemo(
    () => resolveSelectedDmRecipient(dmRecipients, selectedDmTargetId),
    [dmRecipients, selectedDmTargetId]
  );
  const activeChannelMessages = useMemo(
    () => filterMessagesByChannel(chatHistory, activeChatChannel, localPlayerId),
    [chatHistory, activeChatChannel, localPlayerId]
  );
  const unreadByChannel = useMemo(
    () =>
      computeChannelUnreadCounts(
        chatHistory,
        seenChannelCounts,
        activeChatChannel,
        localPlayerId
      ),
    [chatHistory, seenChannelCounts, activeChatChannel, localPlayerId]
  );

  // Mark currently active channel's messages as read whenever viewing or switching tabs
  useEffect(() => {
    const count = activeChannelMessages.length;
    setSeenChannelCounts((prev) =>
      prev[activeChatChannel] === count ? prev : { ...prev, [activeChatChannel]: count }
    );
  }, [activeChatChannel, activeChannelMessages.length]);

  const handlePrimaryActionOrb = () => {
    if (contextAction.id === 'sit' || contextAction.id === 'stand') {
      canvasControlRef.current?.toggleSit();
      return;
    }
    if (
      contextAction.id === 'carry' ||
      contextAction.id === 'drop' ||
      contextAction.id === 'escape'
    ) {
      canvasControlRef.current?.toggleCarry();
      return;
    }
    // Idle Cheer Combo Streak
    const res = nextCheerStreak(cheerStreak, Date.now());
    setCheerStreak(res.next);
    setCheerBadgeText(res.badgeText);
    playCheerSfx(res.next.count);
    sendReaction(res.emoji, res.label);
    if (cheerTimerRef.current) window.clearTimeout(cheerTimerRef.current);
    cheerTimerRef.current = window.setTimeout(() => {
      setCheerBadgeText(null);
    }, 2400);
  };

  const socialLevel = computeSocialLevel(chatHistory.length, videoState.queue.length);
  const socialXpScore = Math.max(0, chatHistory.length) + Math.max(0, videoState.queue.length) * 2;
  const socialXpPct = Math.min(100, Math.max(38, (((socialXpScore % 4) + 1) / 4) * 100));

  const contextActionBtnClass =
    contextAction.variant === 'warm'
      ? 'hud-hero-orb-warm'
      : contextAction.variant === 'next'
      ? 'hud-hero-orb-next'
      : contextAction.variant === 'mint'
      ? 'hud-hero-orb-mint'
      : 'hud-hero-orb-start';

  const renderContextActionIcon = () => {
    switch (contextAction.icon) {
      case 'sit':
        return <Armchair className="w-5 h-5 stroke-[2.5]" />;
      case 'stand':
        return <ArrowUpFromLine className="w-5 h-5 stroke-[2.6]" />;
      case 'carry':
        return <Hand className="w-5 h-5 stroke-[2.5]" />;
      case 'drop':
        return <ArrowDownToLine className="w-5 h-5 stroke-[2.6]" />;
      default:
        return <Megaphone className="w-[21px] h-[21px] stroke-[2.3]" />;
    }
  };

  const handleAutoFindSeat = () => {
    const me = players.find((p) => p.id === localPlayerId);
    const px = me?.x ?? currentMapTheme.spawnPoint.x;
    const py = me?.y ?? currentMapTheme.spawnPoint.y;
    const occupied = new Set(
      players
        .filter((p) => p.id !== localPlayerId && p.isSitting && p.seatId)
        .map((p) => p.seatId as string)
    );
    const seat = findNearestAvailableSeat(px, py, furniture, occupied);
    if (!seat) {
      playTapSfx();
      showToast('当前座位已满，可点击地板自由漫步');
      return;
    }
    playActionSfx();
    canvasControlRef.current?.walkTo(seat.x, seat.y, seat.id);
    showToast(`正在前往「${seat.label || '观影座位'}」…`);
  };

  const handleSelectUiTheme = useCallback(
    (next: UiTheme) => {
      if (next === uiTheme) return;
      setUiTheme(next);
      saveUiTheme(next);
      showToast(`已切换为「${getUiThemeMeta(next).name}」界面`);
    },
    [uiTheme, showToast]
  );

  const handleToggleUiTheme = useCallback(() => {
    const next = toggleUiTheme(uiTheme);
    setUiTheme(next);
    saveUiTheme(next);
    showToast(`已切换为「${getUiThemeMeta(next).name}」界面`);
  }, [uiTheme, showToast]);

  return (
    <div
      data-ui-theme={uiTheme}
      className="relative w-full h-[100dvh] candy-sky-bg flex items-center justify-center overflow-hidden"
    >
      {/* Desktop Outer Stage Ratio Switcher (only shown when top info bar is hidden, e.g. welcome screen or theater focus) */}
      {(!hasEnteredRoom || isTheaterFocused) && (
        <button
          type="button"
          onClick={() => {
            playTapSfx();
            setIsWideDesktop((v) => !v);
          }}
          className={`${
            isWideDesktop ? 'flex' : 'hidden min-[540px]:flex'
          } fixed top-3 right-3 z-50 h-9 px-3.5 rounded-full candy-dock text-[#2358C6] text-xs font-extrabold items-center gap-1.5 cursor-pointer hover:brightness-105`}
          title={isWideDesktop ? '切换回竖屏手游画幅' : '展开桌面宽屏视野'}
          aria-label={isWideDesktop ? '切换回竖屏手游画幅' : '展开桌面宽屏视野'}
        >
          {isWideDesktop ? <Smartphone className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{isWideDesktop ? '竖屏' : '宽屏'}</span>
        </button>
      )}

      {/* Portrait Mobile Game Stage Cabinet */}
      <div className={`mobile-game-stage ${isWideDesktop ? 'mobile-game-stage-wide' : ''}`}>
        <main className="relative w-full h-full overflow-hidden">
          {hasEnteredRoom && (
            <MetaverseCanvas
              mapTheme={currentMapTheme}
              players={players}
              localPlayerId={localPlayerId}
              localFallback={{ name: playerName, avatar }}
              furniture={furniture}
              videoState={videoState}
              serverTimeOffsetMs={serverTimeOffsetMs}
              reactions={reactions}
              chatBubbles={chatBubbles}
              joystickVector={joystickVec}
              isEditingScene={isEditingScene}
              selectedBrush={selectedBrush}
              isTheaterFocused={isTheaterFocused}
              isMini={isMiniPlayer}
              onToggleMini={handleToggleMini}
              pipContainer={pip.container}
              onTogglePip={handleTogglePip}
              pipSupported={pip.supported}
              canUseSystemPip={systemVideoPipSupported}
              onSystemPipChange={setIsSystemPipActive}
              unmuteSignal={unmuteSignal}
              miniChat={miniChatFeed}
              onOpenChat={() => openOrToggleSheet('chat')}
              miniMessages={chatHistory}
              onSendMiniChat={handleSendChatText}
              onEnqueueMini={(url) => handleEnqueueUrl(url, '')}
              activeWidgets={activeWidgets}
              onMoveLocalPlayer={handleMoveLocalPlayer}
              onCarry={handleCarry}
              screenAnchor={screenAnchor}
              onPlaceOrRemoveFurniture={handlePlaceOrRemoveFurniture}
              onToggleTheaterFocus={handleToggleTheaterFocus}
              onOpenQueue={() => openOrToggleSheet('queue')}
              onVideoControl={handleVideoControl}
              onPlaybackTime={handlePlaybackTime}
              onMediaEnded={handleMediaEnded}
              hasNext={hasNext}
              onSkipNext={handleSkipNext}
              onJumpToItem={handleJumpToItem}
              onSendMiniReaction={sendReaction}
              externalMuted={cinemaMuted}
              onExternalMutedChange={setCinemaMuted}
              canControlProgress={
                !videoState.controllerId || videoState.controllerId === localPlayerId
              }
              canSkip={canSkipVideo}
              skipStepSec={skipStepSec}
              autoSkipOutroSec={autoSkipOutroSec}
              onProximityUpdate={(count, stage) => {
                setNearbyCount(count);
                setInStageZone(stage);
              }}
              canvasControlRef={canvasControlRef}
              onHudContextChange={setHudContext}
              hideLegacyControls
              uiTheme={uiTheme}
            />
          )}

          {/* =================================================================
              ZONE 1: Top HUD (Switches cleanly between Neo-Pop Anime & Cloud-Candy Glass)
             ================================================================= */}
          {hasEnteredRoom && !isTheaterFocused && (uiTheme === 'anime' || uiTheme === 'pop') && (
            <header
              className={`absolute z-30 pointer-events-none flex items-start justify-between gap-2 ${
                isWideDesktop ? 'top-3 inset-x-4' : 'top-2.5 inset-x-2.5'
              }`}
            >
              {/* Left: Crisp Profile Card (Dedicated Pop-Sticker Cut-Paper card in 'pop', Neo-Pop Anime in 'anime') */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('room')}
                className={`pointer-events-auto h-[58px] pl-1.5 pr-2.5 flex items-center gap-2 cursor-pointer text-left ${
                  uiTheme === 'pop' ? 'pop-profile-card' : 'anime-profile-card'
                } ${isWideDesktop ? 'w-[244px]' : 'w-[202px] max-w-[55%]'}`}
                title={`${currentMapTheme.name} · ${Math.max(1, players.length)}人在线（点击查看房间成员）`}
                aria-label={`${playerName} Lv.${socialLevel} ${currentMapTheme.name} ${Math.max(1, players.length)}人在线`}
              >
                <div
                  className={
                    uiTheme === 'pop'
                      ? 'rounded-[11px] ring-[1.5px] ring-[#FFE924] shrink-0'
                      : 'shrink-0'
                  }
                >
                  <AnimeProfileAvatar avatar={avatar} name={playerName} />
                </div>
                <div className="min-w-0 flex-1 flex flex-col justify-center gap-[3px]">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span
                      className={`font-display font-black leading-none truncate ${
                        uiTheme === 'pop'
                          ? 'text-[13.5px] text-[#0E1118] tracking-tight'
                          : 'text-[13px] text-[#1E263B]'
                      }`}
                    >
                      {playerName}
                    </span>
                    {uiTheme === 'pop' ? (
                      <span
                        className="w-[20px] h-[20px] rounded-[7px] bg-[#0E1118] border-[1.5px] border-[#0E1118] flex items-center justify-center shrink-0"
                        style={{ boxShadow: '1.5px 1.5px 0 #FFE924' }}
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 16 16" className="w-[12px] h-[12px]" fill="none">
                          <path
                            d="M8 1.4 L10.2 5.8 L14.6 8 L10.2 10.2 L8 14.6 L5.8 10.2 L1.4 8 L5.8 5.8 Z"
                            fill="#22D3EE"
                          />
                          <circle cx="8" cy="8" r="1.7" fill="#FFFFFF" />
                        </svg>
                      </span>
                    ) : (
                      <ComicDiamondEmblem className="w-[18px] h-[18px] shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-1 leading-none min-w-0">
                    <span
                      className={`text-[10.5px] tabular-nums shrink-0 ${
                        uiTheme === 'pop'
                          ? 'font-black text-[#0E1118]'
                          : 'font-extrabold text-[#2B364F]'
                      }`}
                    >
                      Lv.{socialLevel}
                    </span>
                    <span
                      className={`text-[9.5px] font-bold ${
                        uiTheme === 'pop' ? 'text-[#9CA3AF]' : 'text-[#7A8BAE]'
                      }`}
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span
                      className={`text-[9.5px] truncate ${
                        uiTheme === 'pop'
                          ? 'font-bold text-[#4B5563]'
                          : 'font-bold text-[#607399]'
                      }`}
                    >
                      {manuallyDisconnected ? '已离线' : `${Math.max(1, players.length)}人在线`}
                    </span>
                  </div>
                  {/* Progress Bar (striped electric gold on obsidian track in 'pop') */}
                  <div
                    className={`w-full rounded-full overflow-hidden mt-[1px] ${
                      uiTheme === 'pop'
                        ? 'h-[8.5px] bg-[#141928] border-[1.8px] border-[#0E1118]'
                        : 'h-[8px] bg-[#414D66] border-[1.5px] border-[#232B42]'
                    }`}
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        uiTheme === 'pop'
                          ? 'pop-xp-bar-fill'
                          : 'bg-gradient-to-r from-[#FFE54D] via-[#FFD124] to-[#FFB314]'
                      }`}
                      style={{ width: `${socialXpPct}%` }}
                    />
                  </div>
                </div>
              </button>

              {/* Right: Separate Crisp Comic Squircle Action Buttons + One-Tap UI Theme Switch */}
              <div
                className={`pointer-events-auto flex items-center shrink-0 ${
                  isWideDesktop ? 'gap-2' : 'gap-1.5'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    handleToggleUiTheme();
                  }}
                  className={
                    uiTheme === 'pop'
                      ? `${
                          isWideDesktop ? 'w-[46px] h-[46px]' : 'w-[42px] h-[42px]'
                        } bg-transparent flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95`
                      : `${
                          isWideDesktop ? 'w-[42px] h-[42px]' : 'w-[38px] h-[38px]'
                        } anime-top-btn flex items-center justify-center cursor-pointer`
                  }
                  title={`切换界面风格（当前：${getUiThemeMeta(uiTheme).name}）`}
                  aria-label="切换界面风格"
                >
                  {uiTheme === 'pop' ? (
                    <PopStickerIcon name="badgePalette" className="w-full h-full" />
                  ) : (
                    <ComicThemeSwitchIcon className="w-[21px] h-[21px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    setIsWideDesktop((v) => !v);
                  }}
                  className={
                    uiTheme === 'pop' && !isWideDesktop
                      ? 'hidden min-[540px]:flex w-[42px] h-[42px] bg-transparent items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95'
                      : `${
                          isWideDesktop
                            ? 'flex h-[42px] px-2.5 gap-1'
                            : 'hidden min-[540px]:flex w-[38px] h-[38px] justify-center'
                        } anime-top-btn text-[11px] font-extrabold items-center cursor-pointer whitespace-nowrap`
                  }
                  title={isWideDesktop ? '切换回竖屏模式' : '切换为宽屏模式'}
                  aria-label={isWideDesktop ? '切换回竖屏模式' : '切换为宽屏模式'}
                >
                  {isWideDesktop ? (
                    <>
                      <Smartphone className="w-4 h-4 stroke-[2.4] shrink-0" />
                      <span>竖屏</span>
                    </>
                  ) : uiTheme === 'pop' ? (
                    <PopStickerIcon name="badgeFocus" className="w-full h-full" />
                  ) : (
                    <ComicExpandIcon className="w-[21px] h-[21px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    copyInviteLink();
                  }}
                  className={
                    uiTheme === 'pop' && !copiedLink
                      ? `${
                          isWideDesktop ? 'w-[46px] h-[46px]' : 'w-[42px] h-[42px]'
                        } bg-transparent flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95`
                      : `${
                          isWideDesktop ? 'w-[42px] h-[42px]' : 'w-[38px] h-[38px]'
                        } flex items-center justify-center cursor-pointer ${
                          copiedLink ? 'anime-top-btn-active' : 'anime-top-btn'
                        }`
                  }
                  title="复制房间邀请链接"
                  aria-label="邀请好友"
                >
                  {copiedLink ? (
                    <Check className="w-5 h-5 stroke-[2.8] text-[#15803D]" />
                  ) : uiTheme === 'pop' ? (
                    <PopStickerIcon name="shareCircle" className="w-[92%] h-[92%]" />
                  ) : (
                    <ComicShareIcon className="w-[21px] h-[21px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openOrToggleSheet('settings')}
                  className={
                    uiTheme === 'pop'
                      ? `relative ${
                          isWideDesktop ? 'w-[46px] h-[46px]' : 'w-[42px] h-[42px]'
                        } bg-transparent flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
                          activeSheet === 'settings' ? 'scale-105 drop-shadow-[0_0_8px_rgba(255,212,38,0.85)]' : ''
                        }`
                      : `relative ${
                          isWideDesktop ? 'w-[42px] h-[42px]' : 'w-[38px] h-[38px]'
                        } flex items-center justify-center cursor-pointer ${
                          activeSheet === 'settings' ? 'anime-top-btn-active' : 'anime-top-btn'
                        }`
                  }
                  title="游戏设置"
                  aria-label="游戏设置"
                >
                  {uiTheme === 'pop' ? (
                    <PopStickerIcon name="badgeGear" className="w-full h-full" />
                  ) : (
                    <>
                      <ComicGearIcon className="w-[22px] h-[22px]" />
                      {activeSheet !== 'settings' && (
                        <span
                          className="pointer-events-none absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FF4A5C] border-[1.8px] border-white shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </button>
              </div>
            </header>
          )}

          {hasEnteredRoom && !isTheaterFocused && uiTheme === 'classic' && (
            <header
              className={`absolute z-30 pointer-events-none flex items-center justify-between gap-2 ${
                isWideDesktop ? 'top-3 inset-x-4' : 'top-2.5 inset-x-2.5'
              }`}
            >
              {/* Classic Left: Translucent Frosted Room & Player Capsule */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('room')}
                className={`pointer-events-auto classic-top-pill h-[48px] pl-2 pr-3 rounded-full flex items-center gap-2 cursor-pointer text-left hover:brightness-[1.02] transition-transform active:scale-[0.98] focus:outline-none ${
                  isWideDesktop ? 'max-w-[260px]' : 'max-w-[54%]'
                }`}
                title={`${currentMapTheme.name} · ${Math.max(1, players.length)}人在线（点击查看房间成员）`}
                aria-label={`${playerName} Lv.${socialLevel} ${currentMapTheme.name} ${Math.max(1, players.length)}人在线`}
              >
                <ChatAvatarBadge
                  size="md"
                  avatar={avatar}
                  name={playerName}
                  isMe
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display text-[12.5px] font-extrabold text-[#1E47A3] leading-none truncate">
                      {playerName}
                    </span>
                    <span className="px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#5B7BFF] to-[#8458FA] text-white text-[9.5px] font-extrabold leading-none tabular-nums shrink-0">
                      Lv.{socialLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-1 text-[10px] font-semibold text-[#5E7BB8] leading-none min-w-0">
                    <span className="truncate">{currentMapTheme.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 tabular-nums">
                      {manuallyDisconnected ? '已离线' : `${Math.max(1, players.length)}人在线`}
                    </span>
                  </div>
                </div>
              </button>

              {/* Classic Right: Unified Frosted White Pill Action Group */}
              <div className="pointer-events-auto classic-top-pill h-[42px] px-1.5 rounded-full flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    handleToggleUiTheme();
                  }}
                  className="h-8 px-2 rounded-full text-[#3C66CC] hover:bg-[#EDF4FF] flex items-center gap-1 text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap focus:outline-none"
                  title="切换为「波普漫绘」界面风格"
                  aria-label="切换界面风格"
                >
                  <Palette className="w-4 h-4 stroke-[2.3] shrink-0" />
                  {isWideDesktop && <span>漫绘风</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    setIsWideDesktop((v) => !v);
                  }}
                  className={`${
                    isWideDesktop ? 'flex px-2 gap-1' : 'hidden min-[540px]:flex w-8 justify-center'
                  } h-8 rounded-full text-[#3C66CC] hover:bg-[#EDF4FF] items-center text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap focus:outline-none`}
                  title={isWideDesktop ? '切换回竖屏模式' : '切换为宽屏模式'}
                  aria-label={isWideDesktop ? '切换回竖屏模式' : '切换为宽屏模式'}
                >
                  {isWideDesktop ? (
                    <>
                      <Smartphone className="w-3.5 h-3.5 stroke-[2.3]" />
                      <span>竖屏</span>
                    </>
                  ) : (
                    <Maximize2 className="w-4 h-4 stroke-[2.3]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playActionSfx();
                    copyInviteLink();
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors focus:outline-none ${
                    copiedLink
                      ? 'bg-[#E3FBF3] text-[#12966D]'
                      : 'text-[#3C66CC] hover:bg-[#EDF4FF]'
                  }`}
                  title="复制房间邀请链接"
                  aria-label="邀请好友"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 stroke-[2.6]" />
                  ) : (
                    <Share2 className="w-4 h-4 stroke-[2.3]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openOrToggleSheet('settings')}
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors focus:outline-none ${
                    activeSheet === 'settings'
                      ? 'bg-gradient-to-r from-[#4B7BFF] to-[#7C5CFF] text-white'
                      : 'text-[#3C66CC] hover:bg-[#EDF4FF]'
                  }`}
                  title="游戏设置"
                  aria-label="游戏设置"
                >
                  <Settings className="w-4 h-4 stroke-[2.3]" />
                </button>
              </div>
            </header>
          )}

          {/* =================================================================
              ZONE 2: Draggable Floating Tool Dock (Comic Tiles vs Frosted Glass Rail)
             ================================================================= */}
          {hasEnteredRoom && !isTheaterFocused && !isEditingScene && (
            <DraggableToolDock
              uiTheme={uiTheme}
              collapsed={rightRailCollapsed}
              onToggleCollapse={() => {
                playTapSfx();
                setRightRailCollapsed((v) => !v);
              }}
              isSitting={hudContext.isSitting}
              isPixelOpen={activeSheet === 'pixel'}
              isMiniPlayer={isMiniPlayer || isSystemPipActive}
              isDocsOpen={activeSheet === 'docs'}
              onFindSeat={handleAutoFindSeat}
              onTogglePixel={() => openOrToggleSheet('pixel')}
              onToggleMini={() => {
                playTapSfx();
                handleToggleMini();
              }}
              onToggleDocs={() => openOrToggleSheet('docs')}
            />
          )}

          {/* Scene Edit Floating Strip */}
          {hasEnteredRoom && isEditingScene && (
            <div className="absolute bottom-[80px] left-1/2 -translate-x-1/2 z-30 max-w-[92%] px-3.5 py-2 rounded-full candy-dock text-[#1E47A3] text-xs font-bold flex items-center gap-2 whitespace-nowrap">
              <span className="truncate">
                画笔: {selectedBrush === 'erase' ? '移除' : selectedBrush}
              </span>
              <button
                type="button"
                onClick={() => openOrToggleSheet('scene')}
                className="h-8 px-2.5 rounded-full candy-btn-soft text-[11px] font-bold cursor-pointer shrink-0"
              >
                换家具
              </button>
              <button
                type="button"
                onClick={() => {
                  playActionSfx();
                  setIsEditingScene(false);
                }}
                className="h-8 px-3 rounded-full candy-btn-start text-[11px] font-extrabold cursor-pointer shrink-0"
              >
                完成
              </button>
            </div>
          )}

          {/* =================================================================
              ZONE 3A: Bottom-Left Multi-Channel Frosted Chat Box (内部 / 全体 / 私信)
             ================================================================= */}
          {hasEnteredRoom && !isTheaterFocused && !isEditingScene && showChatTicker && (
            <BottomLeftChatBox
              uiTheme={uiTheme}
              messages={chatHistory}
              players={players}
              localPlayerId={localPlayerId}
              localAvatar={avatar}
              activeChannel={activeChatChannel}
              onChangeChannel={setActiveChatChannel}
              unreadByChannel={unreadByChannel}
              dmRecipients={dmRecipients}
              selectedDmTargetId={selectedDmTargetId}
              onSelectDmTarget={setSelectedDmTargetId}
              onSendMessage={handleSendChatText}
              onOpenFullChat={() => openOrToggleSheet('chat')}
              isWideDesktop={isWideDesktop}
              showJoystick={showJoystick}
            />
          )}

          {/* =================================================================
              ZONE 3B: Lower-Left Virtual Thumbstick (Touch + Mouse Unified)
             ================================================================= */}
          {hasEnteredRoom && showJoystick && !isTheaterFocused && !isEditingScene && (
            <div
              className={`absolute z-30 ${
                isWideDesktop
                  ? 'left-5 bottom-5'
                  : uiTheme === 'pop'
                    ? 'left-3 bottom-[112px]'
                    : 'left-3 bottom-[86px]'
              }`}
            >
              <MobileJoystick
                uiTheme={uiTheme}
                onVectorChange={setJoystickVec}
                isAutoWalking={hudContext.isAutoWalking}
                onTapToMove={(clientX, clientY) =>
                  canvasControlRef.current?.tapAtClientPoint(clientX, clientY)
                }
                onInterruptWalk={() => canvasControlRef.current?.cancelWalk()}
              />
            </div>
          )}

          {/* =================================================================
              ZONE 3C: Lower-Right Portrait Mobile Game Action Cluster
             ================================================================= */}
          {hasEnteredRoom && !isTheaterFocused && !isEditingScene && (
            <div
              className={`absolute z-30 flex items-end gap-2.5 ${
                isWideDesktop
                  ? 'right-5 bottom-5'
                  : uiTheme === 'pop'
                    ? 'right-3 bottom-[142px]'
                    : 'right-3 bottom-[86px]'
              }`}
            >
              {/* Quiet Frosted Secondary Mini-Orbs (Emoji + Spatial Mic) */}
              <div className="flex flex-col items-center gap-2 pb-1">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      setShowEmojiMenu((v) => !v);
                    }}
                    className={
                      uiTheme === 'pop'
                        ? `w-11 h-11 bg-transparent flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
                            showEmojiMenu ? 'scale-105 drop-shadow-[0_0_8px_rgba(76,224,244,0.85)]' : ''
                          }`
                        : `w-10 h-10 cursor-pointer ${
                            showEmojiMenu ? 'hud-sub-orb-indigo' : 'hud-sub-orb'
                          }`
                    }
                    title="快捷表情互动"
                    aria-label="快捷表情互动"
                  >
                    {uiTheme === 'pop' ? (
                      <PopStickerIcon name="emojiBtn" className="w-full h-full" />
                    ) : (
                      <Smile className="w-[18px] h-[18px] stroke-[2.2]" />
                    )}
                  </button>

                  {showEmojiMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowEmojiMenu(false)}
                      />
                      <div className="absolute bottom-12 right-0 z-40 w-64 p-2.5 rounded-3xl candy-popover grid grid-cols-4 gap-1.5">
                        {activeReactions.map((r) => (
                          <button
                            key={`${r.emoji}-${r.label}`}
                            type="button"
                            onClick={() => {
                              playCheerSfx(1);
                              sendReaction(r.emoji, r.label);
                            }}
                            className="p-2 rounded-2xl candy-card flex flex-col items-center gap-0.5 active:scale-90 cursor-pointer"
                          >
                            <span className="text-xl leading-none">{r.emoji}</span>
                            <span className="text-[10px] font-bold text-[#3D67BE] truncate max-w-full mt-0.5">
                              {r.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    void toggleMic();
                  }}
                  className={
                    uiTheme === 'pop'
                      ? `w-11 h-11 bg-transparent flex items-center justify-center cursor-pointer relative transition-transform hover:scale-105 active:scale-95 ${
                          isMicOn
                            ? 'drop-shadow-[0_0_8px_rgba(43,203,164,0.85)] opacity-100'
                            : 'opacity-90'
                        }`
                      : `w-10 h-10 cursor-pointer relative ${
                          isMicOn ? 'hud-sub-orb-mint' : 'hud-sub-orb'
                        }`
                  }
                  title={isMicOn ? '关闭麦克风' : '开启空间语音'}
                  aria-label={isMicOn ? '关闭麦克风' : '开启空间语音'}
                >
                  {uiTheme === 'pop' ? (
                    <>
                      <PopStickerIcon name="micBtn" className="w-full h-full" />
                      {!isMicOn && (
                        <span
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                          aria-hidden="true"
                        >
                          <span className="w-7 h-[2.5px] bg-[#FF4A5C] border border-white rounded-full -rotate-45 shadow-xs" />
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      {isMicOn ? (
                        <Mic className="w-[18px] h-[18px] stroke-[2.4]" />
                      ) : (
                        <MicOff className="w-[18px] h-[18px] stroke-[2.2]" />
                      )}
                      {isBroadcasting && (
                        <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#F97A42] border border-white flex items-center justify-center">
                          <Megaphone className="w-2.5 h-2.5 text-white" />
                        </span>
                      )}
                    </>
                  )}
                </button>
              </div>

              {/* Primary Hero Context Action Orb (62x62 Gradient + Ambient Glow Focal Point) */}
              <div className="relative">
                {cheerBadgeText && contextAction.id === 'cheer' && (
                  <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full hud-hero-orb-warm text-[11px] font-extrabold tabular-nums whitespace-nowrap text-white">
                    {cheerBadgeText}
                  </span>
                )}
                {uiTheme === 'pop' ? (
                  <button
                    type="button"
                    onClick={handlePrimaryActionOrb}
                    className="relative w-[84px] h-[68px] bg-transparent flex flex-col items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
                    title={contextAction.label}
                    aria-label={contextAction.label}
                  >
                    <PopStickerIcon name="megaphone" className="w-full h-full" />
                    {contextAction.id !== 'cheer' && (
                      <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-[1px] rounded-full bg-[#141928] text-[#FFD426] text-[9.5px] font-black border border-white whitespace-nowrap">
                        {contextAction.shortLabel}
                      </span>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePrimaryActionOrb}
                    className={`w-[62px] h-[62px] hud-hero-orb ${contextActionBtnClass} cursor-pointer`}
                    title={contextAction.label}
                    aria-label={contextAction.label}
                  >
                    {renderContextActionIcon()}
                    <span className="text-[10px] font-extrabold leading-none mt-0.5">
                      {contextAction.shortLabel}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              ZONE 4: Bottom Dock (Neo-Pop Dark-Slate vs Classic Cloud-Candy Frosted Capsule)
             ================================================================= */}
          {hasEnteredRoom && !isTheaterFocused && uiTheme === 'pop' && (
            <nav
              aria-label="主功能导航"
              className={
                isWideDesktop
                  ? 'pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 w-[min(480px,calc(100%-240px))] min-w-[330px] z-30 px-2 grid grid-cols-5 items-end justify-items-center gap-1'
                  : 'pointer-events-none absolute bottom-5 inset-x-1.5 z-30 px-1 grid grid-cols-5 items-end justify-items-center gap-0.5'
              }
            >
              {(
                [
                  {
                    id: 'scene' as const,
                    label: '地图',
                    ariaLabel: '地图',
                    icon: 'navMap' as const,
                    isHero: false,
                    iconClass: 'w-[46px] h-[46px] min-[400px]:w-[50px] min-[400px]:h-[50px]',
                    iconOffset: '',
                    accent: '#00E5FF',
                    ribbonAccent: '#FF9A18',
                    callout: null as string | null,
                  },
                  {
                    id: 'avatar' as const,
                    label: '换装',
                    ariaLabel: '换装',
                    icon: 'navWardrobe' as const,
                    isHero: false,
                    iconClass: 'w-[46px] h-[46px] min-[400px]:w-[50px] min-[400px]:h-[50px]',
                    iconOffset: '',
                    accent: '#FF9119',
                    ribbonAccent: '#FF9119',
                    callout: null as string | null,
                  },
                  {
                    id: 'queue' as const,
                    label: '点播',
                    ariaLabel: '点播与 AI 点播',
                    icon: 'navCinema' as const,
                    isHero: true,
                    iconClass: 'w-[66px] h-[62px] min-[400px]:w-[74px] min-[400px]:h-[70px]',
                    iconOffset: 'translate-x-[3.5px]',
                    accent: '#78F21D',
                    ribbonAccent: '#78F21D',
                    callout:
                      videoState.queue.length > 0 && activeSheet !== 'queue'
                        ? `待播 ${videoState.queue.length}`
                        : null,
                  },
                  {
                    id: 'chat' as const,
                    label: '聊天',
                    ariaLabel: '聊天',
                    icon: 'navChat' as const,
                    isHero: false,
                    iconClass: 'w-[46px] h-[46px] min-[400px]:w-[50px] min-[400px]:h-[50px]',
                    iconOffset: 'translate-x-[2.5px]',
                    accent: '#FF248C',
                    ribbonAccent: '#FF248C',
                    callout:
                      unreadChatCount > 0 && activeSheet !== 'chat'
                        ? `新 ${unreadChatCount > 9 ? '9+' : unreadChatCount}`
                        : null,
                  },
                  {
                    id: 'shop' as const,
                    label: '商店',
                    ariaLabel: '商店',
                    icon: 'navShop' as const,
                    isHero: false,
                    iconClass: 'w-[46px] h-[46px] min-[400px]:w-[50px] min-[400px]:h-[50px]',
                    iconOffset: 'translate-x-[2.5px]',
                    accent: '#00E5FF',
                    ribbonAccent: '#22D3EE',
                    callout:
                      hasDailyShopReward && activeSheet !== 'shop' ? '有福利' : null,
                  },
                ] as const
              ).map((tab) => {
                const isActive = activeSheet === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => openOrToggleSheet(tab.id)}
                    className={`pointer-events-auto group relative flex flex-col items-center cursor-pointer focus:outline-none select-none ${
                      tab.isHero ? 'z-20' : 'z-10'
                    }`}
                    aria-label={tab.ariaLabel}
                    aria-pressed={isActive}
                  >
                    {/* Optional speech-bubble callout floating above icon */}
                    {tab.callout && (
                      <span
                        className={`pop-nav-callout absolute left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded-[9px] text-[9.5px] font-black leading-tight whitespace-nowrap pointer-events-none ${
                          tab.isHero ? '-top-6' : '-top-5'
                        }`}
                        style={{ '--callout-accent': tab.accent } as React.CSSProperties}
                      >
                        {tab.callout}
                      </span>
                    )}

                    {/* Floating Transparent Sticker Icon (sits in front of ribbon top edge) */}
                    <span
                      className={`relative z-20 flex items-end justify-center transition-transform duration-150 ${
                        isActive
                          ? '-translate-y-1.5 scale-[1.08] drop-shadow-[0_0_10px_rgba(255,212,38,0.85)]'
                          : tab.isHero
                            ? 'drop-shadow-[0_0_10px_rgba(255,214,41,0.6)] group-hover:-translate-y-1.5 group-hover:scale-[1.07] group-active:scale-95'
                            : 'group-hover:-translate-y-1 group-hover:scale-[1.06] group-active:scale-95'
                      }`}
                    >
                      <PopStickerIcon
                        name={tab.icon}
                        className={`${tab.iconClass} ${tab.iconOffset} object-bottom drop-shadow-[0_3px_5px_rgba(14,17,24,0.34)]`}
                      />
                    </span>

                    {/* Misaligned Dual-Layer Ribbon Label (all 5 flush on same bottom baseline, zero overlap on text) */}
                    <span
                      className={`relative z-10 font-black leading-[1.15] ${
                        tab.isHero
                          ? `-mt-[5.5px] px-[13.5px] min-[400px]:px-[16px] pt-[6px] pb-[6.5px] text-[15px] min-[400px]:text-[16.5px] ${
                              isActive
                                ? 'pop-nav-ribbon pop-nav-ribbon-active -translate-y-0.5 scale-[1.04]'
                                : 'pop-nav-ribbon group-hover:-translate-y-0.5'
                            }`
                          : `-mt-[4.5px] px-[11px] min-[400px]:px-[13px] pt-[5.5px] pb-[6.5px] text-[13px] min-[400px]:text-[14px] ${
                              isActive
                                ? 'pop-nav-ribbon pop-nav-ribbon-active -translate-y-0.5'
                                : 'pop-nav-ribbon group-hover:-translate-y-0.5'
                            }`
                      }`}
                      style={
                        {
                          '--ribbon-accent': isActive ? tab.accent : tab.ribbonAccent,
                        } as React.CSSProperties
                      }
                    >
                      <span
                        className={`pop-nav-ribbon-text whitespace-nowrap ${
                          tab.isHero
                            ? 'tracking-[0.14em] pl-[0.14em]'
                            : 'tracking-[0.12em] pl-[0.12em]'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          )}

          {hasEnteredRoom && !isTheaterFocused && uiTheme === 'anime' && (
            <nav
              aria-label="主功能导航"
              className={
                isWideDesktop
                  ? 'absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(476px,calc(100%-240px))] min-w-[330px] z-30 anime-bottom-dock rounded-[22px] px-2 pt-1.5 pb-1.5 grid grid-cols-5 items-end gap-1.5'
                  : 'absolute bottom-2 inset-x-2 z-30 anime-bottom-dock rounded-[22px] px-2 pt-1.5 pb-1.5 grid grid-cols-5 items-end gap-1.5'
              }
            >
              {/* Tab 1: 地图 (Scene / Maps) */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('scene')}
                className="group flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="地图"
              >
                <span
                  className={`w-full h-[38px] -mt-2 flex items-center justify-center ${
                    activeSheet === 'scene' ? 'anime-nav-card-active' : 'anime-nav-card'
                  }`}
                >
                  <ComicMapIcon className="w-[34px] h-[30px] -mt-1.5" />
                </span>
                <span
                  className={`mt-1 text-[10.5px] font-extrabold leading-none tracking-tight ${
                    activeSheet === 'scene' ? 'text-[#FFD83B]' : 'text-white'
                  }`}
                >
                  地图
                </span>
              </button>

              {/* Tab 2: 换装 (Avatar / Wardrobe) */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('avatar')}
                className="group flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="换装"
              >
                <span
                  className={`relative w-full h-[38px] -mt-2 flex items-center justify-center ${
                    activeSheet === 'avatar' ? 'anime-nav-card-active' : 'anime-nav-card'
                  }`}
                >
                  <ComicWardrobeIcon className="w-[34px] h-[30px] -mt-1" />
                </span>
                <span
                  className={`mt-1 text-[10.5px] font-extrabold leading-none tracking-tight ${
                    activeSheet === 'avatar' ? 'text-[#FFD83B]' : 'text-white'
                  }`}
                >
                  换装
                </span>
              </button>

              {/* Tab 3: 点播 (Video Queue & AI Director) */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('queue')}
                className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="点播与 AI 点播"
              >
                <span
                  className={`relative w-full h-[38px] -mt-2 flex items-center justify-center ${
                    activeSheet === 'queue' ? 'anime-nav-card-active' : 'anime-nav-card'
                  }`}
                >
                  <ComicClapperboardIcon className="w-[34px] h-[30px] -mt-0.5" />
                  {videoState.queue.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF4A5C] text-white text-[9px] font-extrabold tabular-nums border-[2px] border-white flex items-center justify-center shadow-xs">
                      {videoState.queue.length}
                    </span>
                  )}
                </span>
                <span
                  className={`mt-1 text-[10.5px] font-extrabold leading-none tracking-tight ${
                    activeSheet === 'queue' ? 'text-[#FFD83B]' : 'text-white'
                  }`}
                >
                  点播
                </span>
              </button>

              {/* Tab 4: 聊天 (Chat) */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('chat')}
                className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="聊天"
              >
                <span
                  className={`relative w-full h-[38px] -mt-2 flex items-center justify-center ${
                    activeSheet === 'chat' ? 'anime-nav-card-active' : 'anime-nav-card'
                  }`}
                >
                  <ComicChatBubbleIcon className="w-[34px] h-[30px]" />
                  {unreadChatCount > 0 ? (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF4A5C] text-white text-[9px] font-extrabold tabular-nums border-[2px] border-white flex items-center justify-center shadow-xs">
                      {unreadChatCount > 9 ? '9+' : unreadChatCount}
                    </span>
                  ) : (
                    <span
                      className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FF4A5C] border-[1.8px] border-white shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span
                  className={`mt-1 text-[10.5px] font-extrabold leading-none tracking-tight ${
                    activeSheet === 'chat' ? 'text-[#FFD83B]' : 'text-white'
                  }`}
                >
                  聊天
                </span>
              </button>

              {/* Tab 5: 商店 (Shop) */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('shop')}
                className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
                aria-label="商店"
              >
                <span
                  className={`relative w-full h-[38px] -mt-2 flex items-center justify-center ${
                    activeSheet === 'shop' ? 'anime-nav-card-active' : 'anime-nav-card'
                  }`}
                >
                  <ComicShopIcon className="w-[34px] h-[30px]" />
                  {hasDailyShopReward && activeSheet !== 'shop' && (
                    <span
                      className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FF4A5C] border-[1.8px] border-white shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span
                  className={`mt-1 text-[10.5px] font-extrabold leading-none tracking-tight ${
                    activeSheet === 'shop' ? 'text-[#FFD83B]' : 'text-white'
                  }`}
                >
                  商店
                </span>
              </button>
            </nav>
          )}

          {hasEnteredRoom && !isTheaterFocused && uiTheme === 'classic' && (
            <nav
              aria-label="主功能导航"
              className={
                isWideDesktop
                  ? 'absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(450px,calc(100%-240px))] min-w-[320px] z-30 rounded-[26px] px-2 pt-1.5 pb-1.5 grid grid-cols-5 items-end gap-1'
                  : 'absolute bottom-2 inset-x-2.5 z-30 rounded-[26px] px-2 pt-1.5 pb-1.5 grid grid-cols-5 items-end gap-1'
              }
            >
              {/* Left & right frosted wings cut out cleanly around the 72px center 点播 card so the white bar never bleeds through it */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 right-[calc(50%+36px)] z-0 rounded-l-[26px] classic-bottom-dock-wing classic-bottom-dock-wing-left"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-[calc(50%+36px)] right-0 z-0 rounded-r-[26px] classic-bottom-dock-wing classic-bottom-dock-wing-right"
              />

              {/* Classic Tab 1: 空间 */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('scene')}
                className={`relative z-10 h-[44px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  activeSheet === 'scene'
                    ? 'bg-[#EAF2FF] text-[#2F6BFF]'
                    : 'text-[#5A75B0] hover:bg-[#F3F7FF]'
                }`}
                aria-label="空间"
              >
                <MapIcon className="w-[19px] h-[19px] stroke-[2.1]" />
                <span className="text-[10px] font-bold leading-none">空间</span>
              </button>

              {/* Classic Tab 2: 商店 */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('shop')}
                className={`relative z-10 h-[44px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  activeSheet === 'shop'
                    ? 'bg-[#EAF2FF] text-[#2F6BFF]'
                    : 'text-[#5A75B0] hover:bg-[#F3F7FF]'
                }`}
                aria-label="商店"
              >
                <ShoppingBag className="w-[19px] h-[19px] stroke-[2.1]" />
                <span className="text-[10px] font-bold leading-none">商店</span>
                {hasDailyShopReward && activeSheet !== 'shop' && (
                  <span
                    className="absolute top-1.5 right-3.5 w-2.5 h-2.5 rounded-full bg-[#FF7A42] border-[1.5px] border-white"
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Classic Tab 3: 点播（顶部圆角方形、底部直角平齐底栏 + 通透渐变紫玻璃与渐变描边） */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('queue')}
                className="group relative h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer text-white focus:outline-none"
                aria-label="点播与 AI 点播"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -top-[16px] -bottom-[6px] w-[72px] rounded-t-[18px] rounded-b-none overflow-hidden group-hover:brightness-105 transition-[filter] duration-150 ${
                    activeSheet === 'queue' ? 'classic-vod-glass-active' : 'classic-vod-glass'
                  }`}
                >
                  <svg
                    viewBox="0 0 72 66"
                    aria-hidden="true"
                    className="w-full h-full"
                  >
                    <defs>
                      <linearGradient id="classicVodStrokeIdle" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#D6D0FF" stopOpacity="0.45" />
                        <stop offset="52%" stopColor="#9082F4" stopOpacity="0.62" />
                        <stop offset="100%" stopColor="#5848DC" stopOpacity="0.78" />
                      </linearGradient>
                      <linearGradient id="classicVodStrokeActive" x1="0%" y1="100%" x2="0%" y2="0%">
                        <stop offset="0%" stopColor="#C8C0FF" stopOpacity="0.56" />
                        <stop offset="52%" stopColor="#7F6FE8" stopOpacity="0.72" />
                        <stop offset="100%" stopColor="#4A3AD2" stopOpacity="0.88" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 0.75 66 L 0.75 18 A 17.25 17.25 0 0 1 18 0.75 L 54 0.75 A 17.25 17.25 0 0 1 71.25 18 L 71.25 66"
                      fill="none"
                      stroke={
                        activeSheet === 'queue'
                          ? 'url(#classicVodStrokeActive)'
                          : 'url(#classicVodStrokeIdle)'
                      }
                      strokeWidth={activeSheet === 'queue' ? '1.5' : '1.2'}
                    />
                  </svg>
                </div>
                <ListVideo className="relative z-10 w-[26px] h-[26px] -mt-2 stroke-[2.1] drop-shadow-[0_1px_2px_rgba(52,40,145,0.42)] transition-transform duration-150 group-hover:scale-105" />
                <span className="relative z-10 text-[10.5px] font-bold leading-none mt-0.5 drop-shadow-[0_1px_2px_rgba(52,40,145,0.42)]">
                  点播
                </span>
                {videoState.queue.length > 0 && (
                  <span className="absolute z-20 -top-[20px] right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF9A3C] text-white text-[9px] font-extrabold tabular-nums border-[1.5px] border-white flex items-center justify-center shadow-xs">
                    {videoState.queue.length}
                  </span>
                )}
              </button>

              {/* Classic Tab 4: 聊天 */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('chat')}
                className={`relative z-10 h-[44px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  activeSheet === 'chat'
                    ? 'bg-[#EAF2FF] text-[#2F6BFF]'
                    : 'text-[#5A75B0] hover:bg-[#F3F7FF]'
                }`}
                aria-label="聊天"
              >
                <MessageCircle className="w-[19px] h-[19px] stroke-[2.1]" />
                <span className="text-[10px] font-bold leading-none">聊天</span>
                {unreadChatCount > 0 && (
                  <span className="absolute top-0.5 right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#F47249] text-white text-[9px] font-extrabold tabular-nums border-[1.5px] border-white flex items-center justify-center">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </button>

              {/* Classic Tab 5: 换装 */}
              <button
                type="button"
                onClick={() => openOrToggleSheet('avatar')}
                className={`relative z-10 h-[44px] rounded-[18px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                  activeSheet === 'avatar'
                    ? 'bg-[#EAF2FF] text-[#2F6BFF]'
                    : 'text-[#5A75B0] hover:bg-[#F3F7FF]'
                }`}
                aria-label="换装"
              >
                <UserCog className="w-[19px] h-[19px] stroke-[2.1]" />
                <span className="text-[10px] font-bold leading-none">换装</span>
                <span
                  className="absolute bottom-4 right-3.5 w-2.5 h-2.5 rounded-full bg-[#FFD83B] border-[1.5px] border-white"
                  aria-hidden="true"
                />
              </button>
            </nav>
          )}

          {/* =================================================================
              In-Stage Toast Notification (Subtle Translucent Gray Pill)
             ================================================================= */}
          {toastMsg && (
            <div
              role="status"
              aria-live="polite"
              data-testid="hud-toast"
              className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-50 max-w-[84%] px-3.5 py-1.5 rounded-full hud-toast-pill text-[11px] font-medium tracking-[0.01em] text-center truncate"
            >
              {toastMsg}
            </div>
          )}

          {/* =================================================================
              Portrait Mobile Bottom Sheets (Single Active Sheet Discipline)
             ================================================================= */}

          {/* Chat Bottom Sheet */}
          {hasEnteredRoom && activeSheet === 'chat' && (
            <MobileChatSheet
              messages={activeChannelMessages}
              players={players}
              localPlayerId={localPlayerId}
              localAvatar={avatar}
              activeChannel={activeChatChannel}
              onChangeChannel={setActiveChatChannel}
              unreadByChannel={unreadByChannel}
              dmRecipients={dmRecipients}
              activeDmRecipient={activeDmRecipient}
              onSelectDmTarget={setSelectedDmTargetId}
              chatInput={chatInput}
              onChangeChatInput={setChatInput}
              onSubmitChat={sendChatMessage}
              onSendQuickPhrase={(phrase) => handleSendChatText(phrase, activeChatChannel)}
              quickPhrases={QUICK_CHAT_PRESETS}
              chatEnqueueing={chatEnqueueing}
              chatVideoLink={chatVideoLink}
              onClose={closeActiveSheet}
            />
          )}

          {/* Room & Connection Bottom Sheet */}
          {hasEnteredRoom && activeSheet === 'room' && (
            <MobileBottomSheet
              title={`房间 #${roomId}`}
              subtitle={`${currentMapTheme.name} · 在线 ${Math.max(1, players.length)} 人 · ${connectionLabel}`}
              icon={<Radio className="w-4.5 h-4.5 text-white" />}
              height="compact"
              onClose={closeActiveSheet}
              footer={
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playActionSfx();
                      copyInviteLink();
                    }}
                    className="h-11 rounded-full candy-btn-start text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                    <span>{copiedLink ? '已复制链接' : '邀请好友'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      closeActiveSheet();
                      handleToggleConnection();
                    }}
                    className={`h-11 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      manuallyDisconnected ? 'candy-btn-mint' : 'candy-btn-warm'
                    }`}
                  >
                    {manuallyDisconnected ? (
                      <RefreshCw className="w-4 h-4" />
                    ) : (
                      <Power className="w-4 h-4" />
                    )}
                    <span>{manuallyDisconnected ? '重新连接' : '断开连接'}</span>
                  </button>
                </div>
              }
            >
              <div className="p-4 space-y-3">
                <div className="p-3 rounded-2xl candy-surface flex items-center justify-between text-xs">
                  <span className="font-bold hud-ink-muted">空间语音状态</span>
                  <span className={isBroadcasting ? 'text-[#E8662B] font-extrabold' : 'hud-ink-strong font-bold'}>
                    {isBroadcasting
                      ? '舞台全员广播中'
                      : inStageZone
                        ? '舞台区 · 可一键广播'
                        : `附近声场 ${nearbyCount} 人`}
                  </span>
                </div>

                {/* Online Partners Roster */}
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold hud-ink-strong px-1">
                    房间在线伙伴 ({Math.max(1, players.length)})
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {(players.length > 0
                      ? players
                      : [
                          {
                            id: localPlayerId || 'self',
                            name: playerName,
                            x: currentMapTheme.spawnPoint.x,
                            y: currentMapTheme.spawnPoint.y,
                            avatar,
                            isSitting: hudContext.isSitting,
                          },
                        ]
                    ).map((p) => {
                      const isMe = p.id === localPlayerId || p.id === 'self';
                      return (
                        <div
                          key={p.id}
                          className="px-3 py-2 rounded-2xl candy-card flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-7 h-7 rounded-full hud-avatar-ring shadow-xs shrink-0 flex items-center justify-center text-white text-[11px] font-extrabold"
                              style={{ backgroundColor: p.avatar?.hairColor || '#4B82F6' }}
                            >
                              {p.name.slice(0, 1)}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold hud-ink-strong truncate">
                                {p.name} {isMe ? '(我)' : ''}
                              </div>
                              <div className="text-[10px] font-semibold hud-ink-muted">
                                {p.isSitting ? '正在沙发观影' : '空间漫步中'}
                              </div>
                            </div>
                          </div>
                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => {
                                playActionSfx();
                                canvasControlRef.current?.walkTo(p.x, p.y + 36);
                                closeActiveSheet();
                                showToast(`正在走向「${p.name}」…`);
                              }}
                              className="h-7 px-2.5 rounded-full candy-btn-soft text-[10px] font-extrabold shrink-0 cursor-pointer"
                            >
                              走近TA
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold hud-ink-strong px-1">联机传输模式</div>
                  {(
                    [
                      {
                        id: 'direct' as const,
                        title: '直连（P2P）',
                        desc: '房主直连低延迟，失败自动回落云端',
                      },
                      {
                        id: 'cloud' as const,
                        title: '云端中继',
                        desc: '统一走云端服务器，稳定不受网络限制',
                      },
                    ]
                  ).map((opt) => {
                    const active =
                      !manuallyDisconnected &&
                      (opt.id === 'direct'
                        ? linkMode === 'direct' || linkMode === 'connecting'
                        : linkMode === 'cloud' || linkMode === 'off');
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isRoomHost || manuallyDisconnected}
                        onClick={() => {
                          if (!isRoomHost || manuallyDisconnected) return;
                          playTapSfx();
                          closeActiveSheet();
                          linkSwitchRef.current?.(opt.id);
                        }}
                        className={`flex w-full items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-left ${
                          active
                            ? 'candy-card-active'
                            : isRoomHost && !manuallyDisconnected
                              ? 'candy-card cursor-pointer'
                              : 'candy-card opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <span
                          className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                            active ? 'hud-radio-active-ring' : 'hud-radio-inactive-ring'
                          }`}
                        >
                          {active && <span className="w-1.5 h-1.5 rounded-full hud-radio-active-dot" />}
                        </span>
                        <span className="min-w-0">
                          <span className={`block text-xs font-extrabold ${active ? 'text-white' : 'hud-ink-strong'}`}>
                            {opt.title}
                          </span>
                          <span className={`block text-[11px] mt-0.5 ${active ? 'text-white/90' : 'hud-ink-muted'}`}>
                            {opt.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}

                  {!isRoomHost && !manuallyDisconnected && linkMode === 'cloud' && p2pHostRef.current && (
                    <button
                      type="button"
                      onClick={() => {
                        closeActiveSheet();
                        p2pRetryRef.current?.();
                      }}
                      className="w-full h-10 rounded-full candy-btn-soft text-xs font-extrabold cursor-pointer"
                    >
                      重试直连房主
                    </button>
                  )}
                </div>
              </div>
            </MobileBottomSheet>
          )}

          {/* Settings Bottom Sheet */}
          {hasEnteredRoom && activeSheet === 'settings' && (
            <MobileSettingsSheet
              uiTheme={uiTheme}
              onChangeUiTheme={handleSelectUiTheme}
              sfxEnabled={sfxEnabledState}
              onToggleSfx={(next) => {
                setSfxEnabled(next);
                setSfxEnabledState(next);
              }}
              showJoystick={showJoystick}
              onToggleJoystick={(next) => {
                setShowJoystick(next);
                localStorage.setItem('koko_show_joystick', next ? '1' : '0');
              }}
              showChatTicker={showChatTicker}
              onToggleChatTicker={(next) => {
                setShowChatTicker(next);
                localStorage.setItem('koko_show_chat_ticker', next ? '1' : '0');
              }}
              isBroadcasting={isBroadcasting}
              inStageZone={inStageZone}
              onToggleBroadcast={() => void toggleBroadcast()}
              zoom={hudContext.zoom}
              onZoomIn={() => canvasControlRef.current?.zoomIn()}
              onZoomOut={() => canvasControlRef.current?.zoomOut()}
              onZoomReset={() => canvasControlRef.current?.resetZoom()}
              isWideDesktop={isWideDesktop}
              onToggleWideDesktop={() => setIsWideDesktop((v) => !v)}
              onClose={closeActiveSheet}
            />
          )}

          {/* Feature Bottom Sheets & Initial Title/Character Studio */}
          <PixelArtStudio
            open={activeSheet === 'pixel'}
            onClose={closeActiveSheet}
            onHang={handleHangArt}
          />

          <ShopModal
            isOpen={activeSheet === 'shop'}
            shopState={shopState}
            currentAvatar={avatar}
            onClaimDaily={handleClaimDailyCoins}
            onBuyItem={handleBuyShopItem}
            onEquipOutfit={handleEquipShopOutfit}
            onUseReaction={handleUseShopReaction}
            onPlaceFurniture={handlePlaceShopFurniture}
            onClose={closeActiveSheet}
          />

          <AvatarEditorModal
            isOpen={showAvatarModal || activeSheet === 'avatar'}
            isInitialLobby={!hasEnteredRoom}
            name={playerName}
            avatar={avatar}
            roomId={roomId}
            pluginParts={activeAvatarParts}
            onChangeName={setPlayerName}
            onChangeRoomId={setRoomId}
            onChangeAvatar={setAvatar}
            onSaveAndEnter={handleSaveAvatarAndEnter}
            onClose={() => {
              setShowAvatarModal(false);
              setActiveSheet(null);
            }}
          />

          <VideoQueueDrawer
            isOpen={activeSheet === 'queue' || activeSheet === 'ai'}
            initialTab={activeSheet === 'ai' ? 'ai' : 'queue'}
            videoState={videoState}
            canSkip={canSkipVideo}
            skipStepSec={skipStepSec}
            autoSkipOutroSec={autoSkipOutroSec}
            history={watchHistory}
            onChangeSkipStepSec={handleChangeSkipStepSec}
            onChangeAutoSkipOutroSec={handleChangeAutoSkipOutroSec}
            onSkipCurrent={handleSkipNext}
            onJumpToItem={handleJumpToItem}
            onVideoControl={handleVideoControl}
            onClose={closeActiveSheet}
            onEnqueueUrl={handleEnqueueUrl}
            onRemoveFromQueue={handleRemoveFromQueue}
            onReplayHistory={(item) => handleEnqueueUrl(item.url, item.title, item)}
            onRemoveHistory={handleRemoveHistory}
            onClearHistory={handleClearHistory}
            showToast={showToast}
          />

          <SceneEditorModal
            isOpen={activeSheet === 'scene'}
            maps={allMaps}
            currentMapId={mapId}
            savedScenes={savedScenes}
            isEditingOnCanvas={isEditingScene}
            selectedBrush={selectedBrush}
            onClose={closeActiveSheet}
            onSelectMap={handleSelectMap}
            onToggleCanvasEditMode={setIsEditingScene}
            onSelectBrush={setSelectedBrush}
            onResetFurniture={handleResetFurniture}
            onSaveSceneLocal={handleSaveSceneLocal}
            onLoadLocalScene={handleLoadLocalScene}
            onDeleteLocalScene={handleDeleteLocalScene}
            onOpenPixelStudio={() => setActiveSheet('pixel')}
          />

          <DeveloperDocsModal
            isOpen={activeSheet === 'docs'}
            plugins={allPlugins}
            onTogglePlugin={(pid) => pluginRegistry.toggle(pid)}
            onClose={closeActiveSheet}
          />

          {showPopSvgPreview && (
            <div
              className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowPopSvgPreview(false)}
            >
              <div
                className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-100 sticky top-0 bg-white z-10">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900">贴纸 SVG / PNG 图标对比</h2>
                    <p className="text-[11px] text-slate-500">共 4 组 18 个高保真矢量 SVG（原 PNG 已完整保留）</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPopSvgPreview(false)}
                    aria-label="关闭预览"
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <PopStickerShowcase className="!p-2" />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

