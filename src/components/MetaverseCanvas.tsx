import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NPC, npcPoseAt, type NpcPose } from '../lib/npc';
import type { UiTheme } from '../lib/uiTheme';
import { drawRig, getRig, poseBones } from '../lib/sipiqiRig';
import {
  AvatarConfig,
  FloatingReaction,
  FurnitureItem,
  FurnitureType,
  MapOcclusionProp,
  MapThemeDefinition,
  PlayerState,
  StageWidgetPlugin,
  VideoState,
} from '../types/metaverse';
import { drawChibiAvatar } from '../lib/avatarRenderer';
import {
  bubbleVisual,
  clampSpeechBubblePlacement,
  sortSpeechBubblesForTopmost,
} from '../lib/chatBubble';
import {
  buildDepthRenderOrder,
  isPointBlockedByObstacles,
  type DepthActor,
} from '../lib/depthOcclusion';
import {
  CARRY,
  NPC_CARRY_TARGET,
  SCREEN_CARRY_TARGET,
  distanceToScreen,
  getMapBounds,
} from '../lib/roomCore';
import { PROXIMITY_RADIUS } from '../lib/spatialAudio';
import {
  computeScreenWorldRect,
  getNpcWorldScale,
  getPlayerWorldScale,
  isScreenEmbeddedInCutout,
} from '../lib/screenLayout';
import { CentralCinemaScreen, type CinemaPipControl } from './CentralCinemaScreen';
import type { SystemPipResult } from '../lib/mobilePip';
import { computePortraitZoom, type ContextCarryHint } from '../lib/mobileHudLogic';
import { resolveFrameMovement } from '../lib/movementControl';
import { playActionSfx } from '../lib/mobileGameSfx';

export interface MetaverseCanvasControl {
  toggleSit: () => void;
  toggleCarry: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  walkTo: (x: number, y: number, seatId?: string | null) => void;
  cancelWalk: () => void;
  tapAtClientPoint: (clientX: number, clientY: number) => void;
  toggleSystemPip: () => Promise<SystemPipResult>;
  exitSystemPip: () => Promise<void>;
}

export interface MetaverseHudContext {
  carryHint: ContextCarryHint;
  nearbySeatLabel: string | null;
  isSitting: boolean;
  isAutoWalking: boolean;
  zoom: number;
}

function defaultZoomFor(
  viewportWidth: number,
  viewportHeight: number,
  hasEmbeddedScreen = false
): number {
  return computePortraitZoom(viewportWidth, viewportHeight, hasEmbeddedScreen);
}

function clampCameraToTheme(
  x: number,
  y: number,
  viewportW: number,
  viewportH: number,
  zoom: number,
  theme: MapThemeDefinition
): { x: number; y: number } {
  if (!theme.mapSvg) return { x, y };
  const safeZoom = Math.max(0.2, zoom);
  const halfW = viewportW / (2 * safeZoom);
  const halfH = viewportH / (2 * safeZoom);
  const clampedY =
    theme.worldHeight > halfH * 2
      ? Math.max(halfH, Math.min(theme.worldHeight - halfH, y))
      : theme.worldHeight / 2;
  const clampedX =
    theme.worldWidth > halfW * 2
      ? Math.max(halfW, Math.min(theme.worldWidth - halfW, x))
      : theme.worldWidth / 2;
  return { x: clampedX, y: clampedY };
}

/** 靠近可搬运目标 / 正在搬运时的操作提示 */
type CarryHint =
  | { kind: 'screen' }
  | { kind: 'npc' }
  | { kind: 'player'; id: string; name: string }
  | { kind: 'holding'; name: string }
  | { kind: 'held'; name: string };

interface MetaverseCanvasProps {
  mapTheme: MapThemeDefinition;
  players: PlayerState[];
  localPlayerId: string;
  localFallback?: { name: string; avatar: AvatarConfig };
  furniture: FurnitureItem[];
  videoState: VideoState;
  serverTimeOffsetMs: number;
  reactions: FloatingReaction[];
  chatBubbles: Map<string, { text: string; expiresAt: number }>;
  joystickVector: { dx: number; dy: number };
  isEditingScene: boolean;
  selectedBrush: FurnitureType | 'erase';
  isTheaterFocused: boolean;
  /** 小窗模式：巨幕缩成可拖动的浮窗 */
  isMini?: boolean;
  onToggleMini?: () => void;
  /** 小窗里飘过的聊天气泡 */
  miniChat?: { id: string; name: string; text: string }[];
  onOpenChat?: () => void;
  /** 小窗窗内聊天 / 点播 */
  miniMessages?: { id: string; playerName: string; text: string; isSystem?: boolean }[];
  onSendMiniChat?: (text: string) => void;
  onEnqueueMini?: (url: string) => Promise<void> | void;
  activeWidgets: StageWidgetPlugin[];
  onMoveLocalPlayer: (next: {
    x: number;
    y: number;
    dir: 'down' | 'up' | 'left' | 'right';
    isMoving: boolean;
    isSitting: boolean;
    seatId: string | null;
  }) => void;
  /** 扛起 / 放下：`@screen` 扛巨幕、玩家 id 背人、null 放下 */
  onCarry: (target: string | null) => void;
  /** 巨幕底边中心的世界坐标；null = 还没人搬过，用地图默认位置 */
  screenAnchor?: { x: number; y: number } | null;
  onPlaceOrRemoveFurniture: (worldX: number, worldY: number) => void;
  onToggleTheaterFocus: () => void;
  onOpenQueue: () => void;
  onVideoControl: (action: 'play' | 'pause' | 'seek', currentTime?: number) => void;
  /** 点播人 mp4 真实播放位置回传 */
  onPlaybackTime?: (time: number) => void;
  /** 当前这一部播完了，交给上层推进队列 */
  onMediaEnded?: () => void;
  /** 队列里还有下一部 */
  hasNext?: boolean;
  onSkipNext?: () => void;
  onJumpToItem?: (itemId: string) => void;
  onSendMiniReaction?: (emoji: string, label?: string) => void;
  externalMuted?: boolean;
  onExternalMutedChange?: (muted: boolean) => void;
  /** 当前用户是否是点播人（不是就只能看） */
  canControlProgress?: boolean;
  canSkip?: boolean;
  /** 独立悬浮窗（Document PiP）的挂载点：非空时小窗搬进那个 document */
  pipContainer?: HTMLElement | null;
  onTogglePip?: () => void;
  pipSupported?: boolean;
  /** 是否支持手机/浏览器系统级视频画中画（跨应用小窗） */
  canUseSystemPip?: boolean;
  /** 系统级视频画中画进入/退出回调 */
  onSystemPipChange?: (active: boolean) => void;
  /** 递增信号：点「小窗」时主屏在用户手势里把声音打开 */
  unmuteSignal?: number;
  skipStepSec?: number;
  autoSkipOutroSec?: number;
  onProximityUpdate?: (nearbyCount: number, inStageZone: boolean) => void;
  canvasControlRef?: React.MutableRefObject<MetaverseCanvasControl | null>;
  onHudContextChange?: (ctx: MetaverseHudContext) => void;
  hideLegacyControls?: boolean;
  uiTheme?: UiTheme;
}

export const MetaverseCanvas: React.FC<MetaverseCanvasProps> = ({
  mapTheme,
  players,
  localPlayerId,
  localFallback,
  furniture,
  videoState,
  serverTimeOffsetMs,
  reactions,
  chatBubbles,
  joystickVector,
  isEditingScene,
  selectedBrush,
  isTheaterFocused,
  isMini = false,
  onToggleMini,
  miniChat,
  onOpenChat,
  miniMessages,
  onSendMiniChat,
  onEnqueueMini,
  activeWidgets,
  onMoveLocalPlayer,
  onCarry,
  screenAnchor = null,
  onPlaceOrRemoveFurniture,
  onToggleTheaterFocus,
  onOpenQueue,
  onVideoControl,
  onPlaybackTime,
  onMediaEnded,
  hasNext = false,
  onSkipNext,
  onJumpToItem,
  onSendMiniReaction,
  externalMuted,
  onExternalMutedChange,
  canControlProgress = true,
  canSkip = canControlProgress,
  pipContainer = null,
  onTogglePip,
  pipSupported = false,
  canUseSystemPip = false,
  onSystemPipChange,
  unmuteSignal = 0,
  skipStepSec = 30,
  autoSkipOutroSec = 0,
  onProximityUpdate,
  canvasControlRef,
  onHudContextChange,
  hideLegacyControls = true,
  uiTheme = 'classic',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const systemPipControlRef = useRef<CinemaPipControl | null>(null);
  const bubbleItemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const bubbleTailRefs = useRef<Map<string, SVGSVGElement>>(new Map());
  const [viewport, setViewport] = useState(() => ({
    width: Math.min(window.innerWidth, 432),
    height: window.innerHeight,
  }));
  const [zoom, setZoom] = useState(() =>
    defaultZoomFor(Math.min(window.innerWidth, 432), window.innerHeight, Boolean(mapTheme.screenFrameOverlay))
  );
  const prevStagePortraitRef = useRef<boolean | null>(null);
  const [camera, setCamera] = useState(() => {
    const initialZoom = defaultZoomFor(viewport.width, viewport.height, Boolean(mapTheme.screenFrameOverlay));
    const desiredY = Math.max(360, mapTheme.spawnPoint.y - (mapTheme.screenFrameOverlay ? 370 : 260));
    return clampCameraToTheme(
      mapTheme.spawnPoint.x,
      desiredY,
      viewport.width,
      viewport.height,
      initialZoom,
      mapTheme
    );
  });
  const pendingCamSnapRef = useRef<{ x: number; y: number } | null>(null);
  const [nearbySeat, setNearbySeat] = useState<FurnitureItem | null>(null);
  const [carryHint, setCarryHint] = useState<CarryHint | null>(null);
  const carryHintRef = useRef<CarryHint | null>(null);
  const carryHintKeyRef = useRef('');
  carryHintRef.current = carryHint;
  /** NPC 当前在世界里的视觉位置（供靠近检测与点击命中判断使用） */
  const npcWorldPosRef = useRef<{ x: number; y: number }>({ x: NPC.x0, y: NPC.y });
  /** NPC 被举起 / 放下时的本地平滑过渡状态（放下后小跑回巡逻路径，不瞬移） */
  const npcLiftStateRef = useRef<{
    carrierId: string | null;
    lastX: number;
    lastY: number;
    lastFacing: 1 | -1;
    dropFrom: { x: number; y: number; at: number } | null;
  }>({
    carrierId: null,
    lastX: NPC.x0,
    lastY: NPC.y,
    lastFacing: 1,
    dropFrom: null,
  });
  /** 触屏设备不显示快捷键（手机上按不了 F） */
  const showCarryKey =
    typeof window !== 'undefined' && !window.matchMedia('(pointer: coarse)').matches;

  /**
   * 巨幕尺寸自适应。
   *
   * 原来所有设备都是同一块 680×340 的世界屏幕：手机竖屏（390 宽）按默认 0.62 缩放
   * 会渲染成 421px，直接顶出屏幕右边、控制条被裁；而 PC 1440 宽时只占 43%，显得小气。
   *
   * 做法是按「默认缩放下屏幕该占视口宽度的比例」反推世界尺寸：
   *   手机 86%、PC 50%（宽屏再往上靠一点）
   * 注意用的是**参考缩放**（该设备的默认 zoom）而不是实时 zoom，
   * 否则放大时屏幕世界尺寸会同步缩小，等于抵消掉缩放，手感就死了。
   * 现在的行为是：默认缩放下正好占目标比例，放大缩小时照常等比变化。
   */
  /** 谁正在扛着巨幕（同一时间只会有一个人） */
  const screenCarrierId = useMemo(
    () => players.find((p) => p.carryTarget === SCREEN_CARRY_TARGET)?.id ?? null,
    [players]
  );

  const screenLayout = useMemo(
    () => computeScreenWorldRect(mapTheme, viewport, screenAnchor, screenCarrierId),
    [
      mapTheme.screenRect.x,
      mapTheme.screenRect.y,
      mapTheme.screenRect.width,
      mapTheme.screenRect.height,
      mapTheme.screenFrameOverlay,
      viewport.width,
      viewport.height,
      screenAnchor?.x,
      screenAnchor?.y,
      screenCarrierId,
    ]
  );

  const isEmbeddedInCutout = isScreenEmbeddedInCutout(
    mapTheme,
    screenAnchor,
    screenCarrierId
  );

  /**
   * 给渲染层和 DOM 层共用的主题副本：
   * 屏幕矩形换成自适应后的，同时把「与巨幕完全重合」的碰撞障碍一起改，
   * 否则放大后会出现「人走进屏幕里」或者屏幕外一圈走不进去的透明墙。
   *
   * 巨幕被扛起来的时候整块障碍要拿掉：屏幕跟着人走，留着的话扛的人立刻被自己卡死。
   */
  const renderTheme = useMemo(() => {
    const base = mapTheme.screenRect;
    const isScreenObstacle = (o: { x: number; y: number; width: number; height: number }) =>
      o.x === base.x && o.y === base.y && o.width === base.width && o.height === base.height;
    const obstacles = mapTheme.obstacles
      .filter((o) => !(screenCarrierId && isScreenObstacle(o)))
      .map((o) => (isScreenObstacle(o) ? { ...o, ...screenLayout } : o));
    return { ...mapTheme, screenRect: screenLayout, obstacles };
  }, [mapTheme, screenLayout, screenCarrierId]);

  const keysRef = useRef<Set<string>>(new Set());
  const clickTargetRef = useRef<{
    x: number;
    y: number;
    createdAt: number;
    seatId?: string | null;
  } | null>(null);
  const [isAutoWalking, setIsAutoWalking] = useState(false);
  const setClickTarget = (
    next: { x: number; y: number; createdAt: number; seatId?: string | null } | null
  ) => {
    const hadTarget = clickTargetRef.current !== null;
    clickTargetRef.current = next;
    const hasTarget = next !== null;
    if (hadTarget !== hasTarget) {
      setIsAutoWalking(hasTarget);
    }
  };
  // 远端玩家的渲染坐标（插值用）：服务端每 50ms 才来一次坐标，
  // 直接画会一跳一跳，这里每帧朝目标缓动，看起来才顺。
  const remotePosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const localPosRef = useRef<{
    x: number;
    y: number;
    dir: 'down' | 'up' | 'left' | 'right';
    isSitting: boolean;
    seatId: string | null;
  }>({
    x: mapTheme.spawnPoint.x,
    y: mapTheme.spawnPoint.y,
    dir: 'up',
    isSitting: false,
    seatId: null,
  });

  const latestPropsRef = useRef({
    mapTheme: renderTheme,
    baseScreenRect: mapTheme.screenRect,
    screenLayout,
    screenAnchor,
    viewport,
    players,
    localPlayerId,
    localFallback,
    furniture,
    chatBubbles,
    joystickVector,
    zoom,
    isEditingScene,
    serverTimeOffsetMs,
    onMoveLocalPlayer,
    onCarry,
    onProximityUpdate,
  });
  latestPropsRef.current = {
    mapTheme: renderTheme,
    baseScreenRect: mapTheme.screenRect,
    screenLayout,
    screenAnchor,
    viewport,
    players,
    localPlayerId,
    localFallback,
    furniture,
    chatBubbles,
    joystickVector,
    zoom,
    isEditingScene,
    serverTimeOffsetMs,
    onMoveLocalPlayer,
    onCarry,
    onProximityUpdate,
  };

  // Sync local ref when server first assigns player position
  const initializedRef = useRef(false);
  const prevMapIdRef = useRef(mapTheme.id);
  useEffect(() => {
    if (prevMapIdRef.current !== mapTheme.id) {
      prevMapIdRef.current = mapTheme.id;
      localPosRef.current = {
        x: mapTheme.spawnPoint.x,
        y: mapTheme.spawnPoint.y,
        dir: 'up',
        isSitting: false,
        seatId: null,
      };
      setClickTarget(null);
      const nextZoom = defaultZoomFor(viewport.width, viewport.height, Boolean(mapTheme.screenFrameOverlay));
      const snapY = Math.max(
        360,
        mapTheme.spawnPoint.y - (mapTheme.screenFrameOverlay ? 370 : 260)
      );
      const clampedSnap = clampCameraToTheme(
        mapTheme.spawnPoint.x,
        snapY,
        viewport.width,
        viewport.height,
        nextZoom,
        mapTheme
      );
      pendingCamSnapRef.current = clampedSnap;
      setCamera(clampedSnap);
      setZoom(nextZoom);
    }
  }, [mapTheme, viewport.width, viewport.height]);

  useEffect(() => {
    const me = players.find((p) => p.id === localPlayerId);
    if (me && !initializedRef.current) {
      localPosRef.current = {
        x: me.x,
        y: me.y,
        dir: me.dir,
        isSitting: me.isSitting,
        seatId: me.seatId || null,
      };
      // 首帧就直接落到「能看见巨幕顶边与拱门」且贴合插画边界的位置，消除竖屏顶部留白
      const topMargin = mapTheme.screenFrameOverlay ? 142 : 72;
      const maxLift = mapTheme.screenFrameOverlay ? 375 : 340;
      const rawCamY = Math.max(
        360,
        Math.min(
          me.y - 110,
          Math.max(screenLayout.y + (topMargin - viewport.height / 2) / zoom, me.y - maxLift)
        )
      );
      const safeCam = clampCameraToTheme(
        me.x,
        rawCamY,
        viewport.width,
        viewport.height,
        zoom,
        mapTheme
      );
      pendingCamSnapRef.current = safeCam;
      setCamera(safeCam);
      initializedRef.current = true;
    }
  }, [players, localPlayerId]);

  /**
   * 服务端偶尔会强制挪动本地玩家（例如扛起巨幕时先退一步，给头顶让出放屏幕的空间）。
   * 自己的移动是本地先算再上报的，服务端不会回传，所以收到「自己的位置」基本只有这种情况。
   * 阈值 30：正常上报延迟最多差十几像素，不会误触发。
   */
  useEffect(() => {
    if (!initializedRef.current) return;
    const me = players.find((p) => p.id === localPlayerId);
    if (!me) return;
    const lp = localPosRef.current;
    if (Math.hypot(me.x - lp.x, me.y - lp.y) > 30) {
      lp.x = me.x;
      lp.y = me.y;
    }
  }, [players, localPlayerId]);

  // Viewport ResizeObserver: tracks actual stage container size (portrait phone frame or wide mode)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;
      setViewport((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }));
      const isPortrait = nextW <= 540;
      let nextZoom = latestPropsRef.current.zoom;
      if (prevStagePortraitRef.current === null || prevStagePortraitRef.current !== isPortrait) {
        prevStagePortraitRef.current = isPortrait;
        nextZoom = defaultZoomFor(nextW, nextH, Boolean(mapTheme.screenFrameOverlay));
        setZoom(nextZoom);
      }
      const lp = localPosRef.current;
      const snapped = clampCameraToTheme(
        lp.x,
        Math.max(360, lp.y - (mapTheme.screenFrameOverlay ? 370 : 180)),
        nextW,
        nextH,
        nextZoom,
        mapTheme
      );
      pendingCamSnapRef.current = snapped;
      setCamera(snapped);
    };
    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [mapTheme]);

  // Keyboard movement + 'E' to sit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
        keysRef.current.add(k);
        setClickTarget(null);
      }
      if (k === 'e') {
        if (!e.repeat) toggleSitNearest();
      }
      if (k === 'f') {
        // 长按 F 会触发系统按键重复，不加这个守卫会疯狂「扛起/放下」
        if (!e.repeat) toggleCarryNearest();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const toggleSitNearest = () => {
    const lp = localPosRef.current;
    const me = latestPropsRef.current.players.find(
      (p) => p.id === latestPropsRef.current.localPlayerId
    );
    // 扛着东西 / 被人扛着时不能坐
    if (me?.carryTarget || me?.carriedBy) return;
    if (lp.isSitting) {
      lp.isSitting = false;
      lp.seatId = null;
      const theme = latestPropsRef.current.mapTheme;
      let standY = lp.y + 18;
      for (let dy = 18; dy <= 114; dy += 12) {
        if (!isPointBlockedByObstacles(lp.x, lp.y + dy, theme)) {
          standY = lp.y + dy;
          break;
        }
      }
      latestPropsRef.current.onMoveLocalPlayer({
        x: lp.x,
        y: standY,
        dir: 'down',
        isMoving: false,
        isSitting: false,
        seatId: null,
      });
      lp.y = standY;
      return;
    }
    const seat = findNearestSeat(lp.x, lp.y, latestPropsRef.current.furniture);
    if (seat) {
      lp.x = seat.x;
      lp.y = seat.y - 6;
      lp.dir = 'up';
      lp.isSitting = true;
      lp.seatId = seat.id;
      setClickTarget(null);
      latestPropsRef.current.onMoveLocalPlayer({
        x: lp.x,
        y: lp.y,
        dir: 'up',
        isMoving: false,
        isSitting: true,
        seatId: seat.id,
      });
    }
  };

  /** F 键 / 提示按钮：按当前提示决定是扛起巨幕、举起修女、背人还是放下 */
  const toggleCarryNearest = () => {
    const hint = carryHintRef.current;
    if (!hint) return;
    if (hint.kind === 'screen') {
      localPosRef.current.isSitting = false;
      localPosRef.current.seatId = null;
      latestPropsRef.current.onCarry(SCREEN_CARRY_TARGET);
    } else if (hint.kind === 'npc') {
      localPosRef.current.isSitting = false;
      localPosRef.current.seatId = null;
      latestPropsRef.current.onCarry(NPC_CARRY_TARGET);
    } else if (hint.kind === 'player') {
      localPosRef.current.isSitting = false;
      localPosRef.current.seatId = null;
      latestPropsRef.current.onCarry(hint.id);
    } else {
      latestPropsRef.current.onCarry(null);
    }
  };

  // Main 60fps simulation & Canvas rendering loop
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();
    let lastEmitTs = 0;
    let lastUiCheckTs = 0;
    let camX = camera.x;
    let camY = camera.y;
    let lastCommittedCamX = camX;
    let lastCommittedCamY = camY;
    let wasMoving = false;

    const isBlocked = (nx: number, ny: number, theme: MapThemeDefinition) =>
      isPointBlockedByObstacles(nx, ny, theme);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const {
        mapTheme: theme,
        baseScreenRect,
        screenLayout: screenRectNow,
        screenAnchor: anchorNow,
        viewport: viewportNow,
        players: currentPlayers,
        localPlayerId: meId,
        localFallback: fallbackIdentity,
        furniture: items,
        chatBubbles: bubbles,
        joystickVector: joy,
        zoom: currentZoom,
        isEditingScene: isEditingNow,
        serverTimeOffsetMs: clockOffsetMs,
        onMoveLocalPlayer: emitMove,
        onProximityUpdate: emitProx,
      } = latestPropsRef.current;

      if (pendingCamSnapRef.current) {
        const snapped = clampCameraToTheme(
          pendingCamSnapRef.current.x,
          pendingCamSnapRef.current.y,
          viewportNow.width,
          viewportNow.height,
          currentZoom,
          theme
        );
        camX = snapped.x;
        camY = snapped.y;
        lastCommittedCamX = camX;
        lastCommittedCamY = camY;
        pendingCamSnapRef.current = null;
      }

      const lp = localPosRef.current;

      // 远端玩家位置插值。放在输入之前算：被扛的人要读「扛他的人」的平滑坐标，
      // 否则自己会被 20Hz 的原始坐标拽得一顿一顿。
      const remotePos = remotePosRef.current;
      const aliveIds = new Set<string>();
      for (const p of currentPlayers) {
        if (p.id === meId) continue;
        aliveIds.add(p.id);
        const cur = remotePos.get(p.id);
        if (!cur) {
          remotePos.set(p.id, { x: p.x, y: p.y });
          continue;
        }
        const k = Math.min(1, dt * 16); // 约 60ms 内贴合，卡顿时也不会拖尾太久
        cur.x += (p.x - cur.x) * k;
        cur.y += (p.y - cur.y) * k;
      }
      for (const id of Array.from(remotePos.keys())) {
        if (!aliveIds.has(id)) remotePos.delete(id);
      }

      const meState = currentPlayers.find((p) => p.id === meId);
      const carriedBy = meState?.carriedBy || null;
      const myCarry = meState?.carryTarget || null;
      const carryingScreen = myCarry === SCREEN_CARRY_TARGET;
      const carryingNpc = myCarry === NPC_CARRY_TARGET;
      const screenIsCarried = currentPlayers.some((p) => p.carryTarget === SCREEN_CARRY_TARGET);
      const npcIsCarried = currentPlayers.some((p) => p.carryTarget === NPC_CARRY_TARGET);

      // 被扛着：位置完全交给扛人的人，自己不能走也不能坐
      if (carriedBy) {
        const carrier = currentPlayers.find((p) => p.id === carriedBy);
        if (carrier) {
          const cp = remotePos.get(carrier.id) ?? { x: carrier.x, y: carrier.y };
          lp.x = cp.x;
          lp.y = cp.y;
          lp.dir = carrier.dir;
          lp.isSitting = false;
          lp.seatId = null;
        }
      }

      // Arbitrate manual input (joystick + keyboard) vs click-to-move:
      // any manual steering immediately and permanently interrupts active click-to-move.
      const keys = keysRef.current;
      let keyX = 0;
      let keyY = 0;
      if (!carriedBy) {
        if (keys.has('w') || keys.has('arrowup')) keyY -= 1;
        if (keys.has('s') || keys.has('arrowdown')) keyY += 1;
        if (keys.has('a') || keys.has('arrowleft')) keyX -= 1;
        if (keys.has('d') || keys.has('arrowright')) keyX += 1;
      }

      const moveDecision = resolveFrameMovement({
        carriedBy: Boolean(carriedBy),
        joy,
        keyVec: { dx: keyX, dy: keyY },
        clickTarget: clickTargetRef.current,
        playerPos: lp,
      });

      if (moveDecision.shouldClearClickTarget) {
        setClickTarget(null);
      }

      const vx = moveDecision.vx;
      const vy = moveDecision.vy;

      if (moveDecision.arrivedAtTarget && moveDecision.seatIdToSit && !myCarry) {
        const seat = items.find((f) => f.id === moveDecision.seatIdToSit && f.sittable);
        if (seat) {
          lp.x = seat.x;
          lp.y = seat.y;
          lp.isSitting = true;
          lp.seatId = seat.id;
          lp.dir = 'up';
          emitMove({
            x: seat.x,
            y: seat.y,
            dir: 'up',
            isMoving: false,
            isSitting: true,
            seatId: seat.id,
          });
        }
      }

      const len = Math.hypot(vx, vy);
      const isMoving = len > 0.05;
      // 扛着东西走不快：巨幕最沉，背人次之，举修女最轻快
      const carrySlow = carryingScreen ? 0.55 : carryingNpc ? 0.85 : myCarry ? 0.74 : 1;
      const speed = (keys.has('shift') ? 310 : 210) * carrySlow;

      if (isMoving) {
        if (lp.isSitting) {
          lp.isSitting = false;
          lp.seatId = null;
        }
        const nx = vx / len;
        const ny = vy / len;
        let nextX = lp.x + nx * speed * dt;
        let nextY = lp.y + ny * speed * dt;
        if (carryingScreen) {
          // 扛着巨幕：走动范围收窄，保证屏幕不会拖出地板（和服务端用同一套边界）。
          const bounds = getMapBounds(theme.id);
          nextX = Math.max(bounds.screenMinX, Math.min(bounds.screenMaxX, nextX));
          nextY = Math.max(bounds.screenMinY, Math.min(bounds.screenMaxY, nextY));
        }

        // 已经卡在障碍里（比如别人把巨幕放你头上）就放行，先让人走出来再恢复正常碰撞，
        // 否则四个方向全被挡住，人就永远钉在原地了。
        const stuck = isBlocked(lp.x, lp.y, theme);
        if (stuck || !isBlocked(nextX, lp.y, theme)) lp.x = nextX;
        if (stuck || !isBlocked(lp.x, nextY, theme)) lp.y = nextY;

        const myOutfitStyle = meState?.avatar.outfitStyle ?? fallbackIdentity?.avatar.outfitStyle;
        const isSideWalkOnly =
          myOutfitStyle === 'urban' || myOutfitStyle === 'girl' || myOutfitStyle === 'aoi';
        if (isSideWalkOnly) {
          if (Math.abs(nx) > 0.12) {
            lp.dir = nx < 0 ? 'left' : 'right';
          } else if (lp.dir !== 'left' && lp.dir !== 'right') {
            lp.dir = 'right';
          }
        } else if (Math.abs(nx) > Math.abs(ny)) {
          lp.dir = nx < 0 ? 'left' : 'right';
        } else {
          lp.dir = ny < 0 ? 'up' : 'down';
        }
      }

      if (!carriedBy && (isMoving || wasMoving) && now - lastEmitTs > 50) {
        lastEmitTs = now;
        try {
          emitMove({
            x: lp.x,
            y: lp.y,
            dir: lp.dir,
            isMoving,
            isSitting: lp.isSitting,
            seatId: lp.seatId,
          });
        } catch (err) {
          console.warn('[canvas] emitMove failed:', err);
        }
      }
      wasMoving = isMoving;

      // Smooth camera follow centered slightly above player so giant screen stays visible
      const halfStageW = viewportNow.width / (2 * currentZoom);
      const halfStageH = viewportNow.height / (2 * currentZoom);
      let targetCamX = lp.x;
      const desiredCamY = lp.y - 110;
      // 留出顶部轻浮动栏与拱门灯具高度的呼吸边距，保证巨幕与拱门完整露出不被遮挡
      const screenTopMargin = theme.screenFrameOverlay ? 142 : 72;
      const maxCameraLift = theme.screenFrameOverlay ? 375 : 340;
      const screenSafeCamY =
        screenRectNow.y + (screenTopMargin - viewportNow.height / 2) / currentZoom;
      // 巨幕被人扛走时不再拿它的顶边约束相机——那块屏跟着人跑，约束会把镜头拽走
      let targetCamY = screenIsCarried
        ? Math.max(360, lp.y - 110)
        : Math.max(360, Math.min(desiredCamY, Math.max(screenSafeCamY, lp.y - maxCameraLift)));

      // 插画底图世界按视口边界夹紧相机，消除竖屏顶部和两侧留白，让房间画面满屏呈现
      const clampedTarget = clampCameraToTheme(
        targetCamX,
        targetCamY,
        viewportNow.width,
        viewportNow.height,
        currentZoom,
        theme
      );
      targetCamX = clampedTarget.x;
      targetCamY = clampedTarget.y;

      camX += (targetCamX - camX) * Math.min(1, dt * 6);
      camY += (targetCamY - camY) * Math.min(1, dt * 6);
      // 同步钳制实时相机，避免缩放或视口切换瞬间露出顶部空白边界
      const clampedNow = clampCameraToTheme(
        camX,
        camY,
        viewportNow.width,
        viewportNow.height,
        currentZoom,
        theme
      );
      camX = clampedNow.x;
      camY = clampedNow.y;
      if (Math.abs(camX - lastCommittedCamX) > 0.25 || Math.abs(camY - lastCommittedCamY) > 0.25) {
        lastCommittedCamX = camX;
        lastCommittedCamY = camY;
        setCamera({ x: camX, y: camY });
      }

      // Periodic UI proximity & seat check (~6Hz)
      if (now - lastUiCheckTs > 160) {
        lastUiCheckTs = now;
        const seat = lp.isSitting || myCarry || carriedBy ? null : findNearestSeat(lp.x, lp.y, items);
        setNearbySeat((prev) => (prev?.id === seat?.id ? prev : seat));

        // 搬运提示：手里有东西 > 被人扛着 > 附近的人 / 修女（按距离取最近） > 附近有巨幕
        let nextHint: CarryHint | null = null;
        if (carriedBy) {
          const carrier = currentPlayers.find((p) => p.id === carriedBy);
          nextHint = { kind: 'held', name: carrier?.name || '队友' };
        } else if (myCarry === SCREEN_CARRY_TARGET) {
          nextHint = { kind: 'holding', name: '巨幕' };
        } else if (myCarry === NPC_CARRY_TARGET) {
          nextHint = { kind: 'holding', name: NPC.name };
        } else if (myCarry) {
          const held = currentPlayers.find((p) => p.id === myCarry);
          nextHint = { kind: 'holding', name: held?.name || '队友' };
        } else {
          let bestDist: number = CARRY.playerReach;
          let bestPlayer: PlayerState | null = null;
          for (const p of currentPlayers) {
            if (p.id === meId || p.carriedBy || p.carryTarget) continue;
            const d = Math.hypot(p.x - lp.x, p.y - lp.y);
            if (d <= bestDist) {
              bestDist = d;
              bestPlayer = p;
            }
          }
          const npcPos = npcWorldPosRef.current;
          const npcDist = !npcIsCarried ? Math.hypot(npcPos.x - lp.x, npcPos.y - lp.y) : Infinity;

          if (npcDist <= CARRY.npcReach && (!bestPlayer || npcDist < bestDist)) {
            nextHint = { kind: 'npc' };
          } else if (bestPlayer) {
            nextHint = { kind: 'player', id: bestPlayer.id, name: bestPlayer.name };
          } else if (
            !screenIsCarried &&
            // 只能从屏幕正面（下方）抓：站在屏幕背后抓会把屏幕举到人身前，反而被整块盖住
            (() => {
              const anchor = anchorNow ?? getMapBounds(theme.id).defaultScreenAnchor;
              return lp.y > anchor.y && distanceToScreen(lp.x, lp.y, anchor) <= CARRY.screenReach;
            })()
          ) {
            nextHint = { kind: 'screen' };
          }
        }
        const hintKey = nextHint
          ? `${nextHint.kind}:${
              nextHint.kind === 'player'
                ? nextHint.id
                : nextHint.kind === 'screen' || nextHint.kind === 'npc'
                ? ''
                : nextHint.name
            }`
          : '';
        if (hintKey !== carryHintKeyRef.current) {
          carryHintKeyRef.current = hintKey;
          setCarryHint(nextHint);
        }

        const nearbyCount = currentPlayers.filter(
          (p) => p.id !== meId && Math.hypot(p.x - lp.x, p.y - lp.y) <= PROXIMITY_RADIUS
        ).length;
        const stageZone = theme.zones.find((z) => z.type === 'stage');
        const inStageZone = Boolean(
          stageZone &&
            lp.x >= stageZone.x &&
            lp.x <= stageZone.x + stageZone.width &&
            lp.y >= stageZone.y &&
            lp.y <= stageZone.y + stageZone.height
        );
        emitProx?.(nearbyCount, inStageZone);
      }

      // Draw Canvas (skip rendering when tab is in background to save power)
      const canvas = canvasRef.current;
      if (canvas && !document.hidden) {
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
          canvas.width = Math.floor(cw * dpr);
          canvas.height = Math.floor(ch * dpr);
        }

        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = theme.palette.groundAccent;
          ctx.fillRect(0, 0, cw, ch);

          // World transform
          ctx.translate(cw / 2, ch / 2);
          ctx.scale(currentZoom, currentZoom);
          ctx.translate(-camX, -camY);

          const halfViewW = cw / (2 * currentZoom) + 32;
          const halfViewH = ch / (2 * currentZoom) + 32;
          const viewBounds = {
            minX: camX - halfViewW,
            minY: camY - halfViewH,
            maxX: camX + halfViewW,
            maxY: camY + halfViewH,
          };
          drawFlatVectorMap(
            ctx,
            theme,
            items,
            isEditingNow,
            viewBounds,
            baseScreenRect
          );

          // Draw local player proximity audio ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(lp.x, lp.y, PROXIMITY_RADIUS, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(24, 24, 27, 0.07)';
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();

          // Draw click-to-walk target indicator
          if (clickTargetRef.current) {
            const age = (Date.now() - clickTargetRef.current.createdAt) / 1000;
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(
              clickTargetRef.current.x,
              clickTargetRef.current.y,
              14 + Math.sin(age * 8) * 3,
              7 + Math.sin(age * 8) * 1.5,
              0,
              0,
              Math.PI * 2
            );
            ctx.strokeStyle = theme.palette.accent;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          // 关闭底层地图画布变换；所有人物、NPC 与 2.5D 前景摆件绘制在显示屏上方的透明前景层，确保人物可以自然盖住视频画面
          ctx.restore();

          const actorCanvas = actorCanvasRef.current;
          let actorCtx: CanvasRenderingContext2D | null = null;
          if (actorCanvas) {
            const acw = actorCanvas.clientWidth || cw;
            const ach = actorCanvas.clientHeight || ch;
            const targetW = Math.floor(acw * dpr);
            const targetH = Math.floor(ach * dpr);
            if (actorCanvas.width !== targetW || actorCanvas.height !== targetH) {
              actorCanvas.width = targetW;
              actorCanvas.height = targetH;
            }
            actorCtx = actorCanvas.getContext('2d');
            if (actorCtx) {
              actorCtx.setTransform(1, 0, 0, 1, 0, 0);
              actorCtx.clearRect(0, 0, actorCanvas.width, actorCanvas.height);
              actorCtx.save();
              actorCtx.scale(dpr, dpr);
              actorCtx.translate(acw / 2, ach / 2);
              actorCtx.scale(currentZoom, currentZoom);
              actorCtx.translate(-camX, -camY);
            }
          }
          const fgCtx = actorCtx ?? ctx;
          if (!actorCtx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.translate(cw / 2, ch / 2);
            ctx.scale(currentZoom, currentZoom);
            ctx.translate(-camX, -camY);
          }

          // Y-Sort all players (override local player with high-frequency ref)
          // 远端玩家的位置插值已经在每帧开头做完了，这里直接用结果
          const hasMeInList = Boolean(meId && currentPlayers.some((p) => p.id === meId));
          const renderList: PlayerState[] = currentPlayers.map((p) =>
            p.id === meId
              ? {
                  ...p,
                  x: lp.x,
                  y: lp.y,
                  dir: lp.dir,
                  isMoving,
                  isSitting: lp.isSitting,
                  seatId: lp.seatId,
                }
              : {
                  ...p,
                  x: remotePos.get(p.id)?.x ?? p.x,
                  y: remotePos.get(p.id)?.y ?? p.y,
                }
          );
          // Even before room:init arrives (or if WS is reconnecting), always draw the local character
          if (!hasMeInList && fallbackIdentity) {
            renderList.push({
              id: meId || '__local_preview__',
              name: fallbackIdentity.name,
              avatar: fallbackIdentity.avatar,
              x: lp.x,
              y: lp.y,
              dir: lp.dir,
              isMoving,
              isSitting: lp.isSitting,
              seatId: lp.seatId,
              isMicOn: false,
              isBroadcasting: false,
              isHost: false,
            });
          }
          renderList.sort((a, b) => a.y - b.y);

          const nowMs = Date.now();
          const playerScale = getPlayerWorldScale(theme);
          const npcScale = getNpcWorldScale(theme);
          const pendingBubbles: Array<{
            id: string;
            x: number;
            y: number;
            worldScale: number;
            hairStyle: AvatarConfig['hairStyle'];
            isMe: boolean;
            alpha: number;
            rise: number;
            scale: number;
            blurPx: number;
            extraLiftPx: number;
          }> = [];
          const drawPlayer = (
            p: PlayerState,
            atX?: number,
            atY?: number,
            scale = 1,
            piggyback = false
          ) => {
            const bubble = bubbles.get(p.id);
            const bubbleView = bubble ? bubbleVisual(bubble.text, bubble.expiresAt, nowMs) : null;
            const px = atX ?? p.x;
            const py = atY ?? p.y;
            const effectiveScale = playerScale * scale;
            const isMe = p.id === meId;
            drawChibiAvatar(fgCtx, {
              avatar: p.avatar,
              x: px,
              y: py,
              dir: p.dir,
              isMoving: p.isMoving,
              isSitting: p.carriedBy ? false : p.isSitting,
              isMicOn: p.isMicOn,
              isBroadcasting: p.isBroadcasting,
              isHost: p.isHost,
              isMe,
              name: p.name,
              timeMs: now,
              speakingLevel: p.speakingLevel,
              chatBubble: bubbleView?.text,
              chatBubbleAlpha: bubbleView?.alpha,
              chatBubbleRise: bubbleView?.rise,
              hideShadow: piggyback,
              hideName: piggyback,
              isCarrying: !piggyback && Boolean(p.carryTarget),
              rigKey: p.id,
              worldScale: effectiveScale,
              skipSpeechBubble: true,
            });
            if (bubbleView && bubbleView.alpha > 0.01) {
              const carryingRider =
                !piggyback && Boolean(p.carryTarget) && p.carryTarget !== SCREEN_CARRY_TARGET;
              pendingBubbles.push({
                id: p.id,
                x: px,
                y: py,
                worldScale: effectiveScale,
                hairStyle: p.avatar.hairStyle,
                isMe,
                alpha: bubbleView.alpha,
                rise: bubbleView.rise,
                scale: bubbleView.scale,
                blurPx: bubbleView.blurPx,
                extraLiftPx: carryingRider ? 46 * effectiveScale : 0,
              });
            }
          };

          // 房间共识时间：所有人算出来的 NPC 位置与动作一致
          const npcElapsedMs = Date.now() - (Number(clockOffsetMs) || 0);
          const baseNpcPose = npcPoseAt(npcElapsedMs, theme.id);
          const npcCarrier = renderList.find((p) => p.carryTarget === NPC_CARRY_TARGET) ?? null;
          const liftState = npcLiftStateRef.current;

          let groundNpcPose: NpcPose = baseNpcPose;
          if (npcCarrier) {
            liftState.carrierId = npcCarrier.id;
            liftState.lastX = npcCarrier.x;
            liftState.lastY = npcCarrier.y;
            if (npcCarrier.dir === 'left') liftState.lastFacing = -1;
            else if (npcCarrier.dir === 'right') liftState.lastFacing = 1;
            liftState.dropFrom = null;
            npcWorldPosRef.current = { x: npcCarrier.x, y: npcCarrier.y };
          } else {
            if (liftState.carrierId) {
              // 刚被放下：从玩家身旁平滑蹦回巡逻路线，不瞬移
              const bounds = getMapBounds(theme.id);
              liftState.dropFrom = {
                x: Math.max(bounds.minX, Math.min(bounds.maxX, liftState.lastX + liftState.lastFacing * 28)),
                y: Math.max(bounds.minY, Math.min(bounds.maxY, liftState.lastY + 6)),
                at: now,
              };
              liftState.carrierId = null;
            }
            if (liftState.dropFrom) {
              const u = Math.min(1, (now - liftState.dropFrom.at) / 720);
              const e = 1 - Math.pow(1 - u, 3);
              const rx = liftState.dropFrom.x + (baseNpcPose.x - liftState.dropFrom.x) * e;
              const ry = liftState.dropFrom.y + (baseNpcPose.y - liftState.dropFrom.y) * e;
              const remDx = baseNpcPose.x - rx;
              const remDist = Math.hypot(remDx, baseNpcPose.y - ry);
              if (u >= 1 || remDist < 2) {
                liftState.dropFrom = null;
              } else {
                groundNpcPose = {
                  ...baseNpcPose,
                  x: rx,
                  y: ry,
                  state: remDist > 18 ? 'hop' : baseNpcPose.state,
                  facing: Math.abs(remDx) > 4 ? (remDx >= 0 ? 1 : -1) : baseNpcPose.facing,
                  theta: npcElapsedMs * 0.0075,
                  dust: remDist > 24 ? 0.55 : 0,
                };
              }
            }
            npcWorldPosRef.current = { x: groundNpcPose.x, y: groundNpcPose.y };
          }

          // 2.5D 深度遮挡排序：把所有地面玩家、巡逻 NPC 与地图独立摆件按脚底与斜向基准线统一排序
          const groundPlayerMap = new Map<string, PlayerState>();
          const ridersByCarrier = new Map<string, PlayerState[]>();
          const orphanRiders: PlayerState[] = [];
          for (const p of renderList) {
            if (!p.carriedBy) {
              groundPlayerMap.set(p.id, p);
            }
          }
          for (const p of renderList) {
            if (!p.carriedBy) continue;
            if (groundPlayerMap.has(p.carriedBy)) {
              const list = ridersByCarrier.get(p.carriedBy) ?? [];
              list.push(p);
              ridersByCarrier.set(p.carriedBy, list);
            } else {
              orphanRiders.push(p);
            }
          }

          const depthActors: DepthActor[] = [];
          for (const p of groundPlayerMap.values()) {
            depthActors.push({
              id: p.id,
              x: p.x,
              footY: p.y + 16,
              isSitting: p.isSitting,
              seatId: p.seatId,
            });
          }
          if (!npcCarrier) {
            depthActors.push({
              id: '__npc__',
              x: groundNpcPose.x,
              footY: groundNpcPose.y + 2,
            });
          }

          const occlusionProps: MapOcclusionProp[] = theme.occlusionProps ?? [];
          const depthOrder = buildDepthRenderOrder(depthActors, occlusionProps);

          for (const entry of depthOrder) {
            if (entry.kind === 'prop') {
              const prop = entry.prop;
              const propImg = getOcclusionPropImage(prop.src);
              if (
                !propImg ||
                prop.x + prop.width < viewBounds.minX ||
                prop.x > viewBounds.maxX ||
                prop.y + prop.height < viewBounds.minY ||
                prop.y > viewBounds.maxY
              ) {
                continue;
              }
              fgCtx.drawImage(propImg, prop.x, prop.y, prop.width, prop.height);
              continue;
            }

            if (entry.id === '__npc__') {
              drawNpc(fgCtx, groundNpcPose, npcElapsedMs, { scale: npcScale });
              continue;
            }

            const p = groundPlayerMap.get(entry.id);
            if (!p) continue;
            drawPlayer(p);

            // 被举在头顶的见习修女紧跟举人者同一深度层绘制，既稳稳压在头顶又服从前景摆件遮挡
            if (npcCarrier && npcCarrier.id === p.id) {
              const bob = p.isMoving ? Math.sin(now / 120) * 2.5 : Math.sin(now / 360) * 1.2;
              const liftedPose: NpcPose = {
                state: 'lifted',
                row: 2,
                frame: Math.floor((npcElapsedMs / 1000) * 14) % NPC.cols,
                x: p.x,
                y: p.y - 60 * playerScale + bob,
                facing: liftState.lastFacing,
                theta: npcElapsedMs * 0.0082,
                blink: baseNpcPose.blink,
                dust: 0,
              };
              drawNpc(fgCtx, liftedPose, npcElapsedMs, {
                scale: 0.86 * npcScale,
                hideShadow: true,
                lifted: true,
              });
            }

            // 骑在肩上的玩家同样紧跟扛人者同一深度层绘制
            const riders = ridersByCarrier.get(p.id);
            if (riders) {
              const bob = p.isMoving ? Math.sin(now / 120) * 2.5 : 0;
              for (const rider of riders) {
                drawPlayer(rider, p.x, p.y - 62 * playerScale + bob, 0.78, true);
              }
            }
          }

          for (const orphan of orphanRiders) {
            drawPlayer(orphan);
          }

          fgCtx.restore();

          // 60fps 同步置顶磨砂玻璃气泡 DOM 位置与透明度（零 React 重渲染开销，真实 backdrop-filter 毛玻璃 + 渐变边框）
          const orderedBubbles = sortSpeechBubblesForTopmost(pendingBubbles);
          const activeBubbleMap = new Map<string, { item: (typeof orderedBubbles)[number]; rank: number }>();
          orderedBubbles.forEach((item, rank) => {
            activeBubbleMap.set(item.id, { item, rank });
          });

          const screenBounds = { minX: 0, minY: 0, maxX: cw, maxY: ch };
          const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          bubbleItemRefs.current.forEach((el, playerId) => {
            const match = activeBubbleMap.get(playerId);
            if (!match || match.item.alpha <= 0.01) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              el.style.filter = '';
              return;
            }
            const { item, rank } = match;
            const headHeight = item.hairStyle === 'wuxia' ? 86 : 78;
            const anchorHeadTopWorldY =
              item.y + 10 - headHeight * item.worldScale - item.extraLiftPx;
            const screenX = cw / 2 + (item.x - camX) * currentZoom;
            const screenRise = prefersReducedMotion ? 0 : item.rise;
            const screenHeadTopY = ch / 2 + (anchorHeadTopWorldY - camY) * currentZoom - screenRise;
            const bw = el.offsetWidth || 140;
            const bh = el.offsetHeight || 44;

            const { left, top, tailX } = clampSpeechBubblePlacement(
              screenX,
              screenHeadTopY,
              {
                width: bw,
                height: bh,
                metrics: { borderRadius: 18, tailHeight: 10, tailHalfWidth: 9 },
              },
              screenBounds,
              10
            );

            const tailOffsetX = Math.round(tailX - left);
            const effectiveScale = prefersReducedMotion ? 1 : item.scale;
            const effectiveBlur = prefersReducedMotion ? 0 : item.blurPx;

            el.style.visibility = 'visible';
            el.style.opacity = item.alpha.toFixed(3);
            el.style.zIndex = String(item.isMe ? 100 + rank : 10 + rank);
            // 以底部指向尖角为缩放原点，让气泡真正从角色头顶弹性弹出并缓慢上浮消散
            el.style.transformOrigin = `${tailOffsetX}px 100%`;
            el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0) scale(${effectiveScale.toFixed(4)})`;
            el.style.filter = effectiveBlur > 0.05 ? `blur(${effectiveBlur.toFixed(2)}px)` : '';

            const tailEl = bubbleTailRefs.current.get(playerId);
            if (tailEl) {
              tailEl.style.left = `${tailOffsetX}px`;
            }
          });
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleWorldTapAtClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // 被人扛着时点地面没有意义：走不动
    if (players.find((p) => p.id === localPlayerId)?.carriedBy) return;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    const worldX = camera.x + (sx - rect.width / 2) / zoom;
    const worldY = camera.y + (sy - rect.height / 2) / zoom;

    if (isEditingScene) {
      onPlaceOrRemoveFurniture(worldX, worldY);
      return;
    }

    // 点到附近的见习修女：直接举起（与按 F / 点下方提示按钮等价）
    const meNow = players.find((p) => p.id === localPlayerId);
    const npcCarriedByAny = players.some((p) => p.carryTarget === NPC_CARRY_TARGET);
    if (!npcCarriedByAny && !meNow?.carryTarget && !meNow?.carriedBy) {
      const npcPos = npcWorldPosRef.current;
      const npcScaleNow = getNpcWorldScale(mapTheme);
      const hitNpc =
        Math.hypot(npcPos.x - worldX, npcPos.y - 34 * npcScaleNow - worldY) <
        42 * npcScaleNow;
      const nearNpc =
        Math.hypot(npcPos.x - localPosRef.current.x, npcPos.y - localPosRef.current.y) <= CARRY.npcReach;
      if (hitNpc && nearNpc) {
        localPosRef.current.isSitting = false;
        localPosRef.current.seatId = null;
        onCarry(NPC_CARRY_TARGET);
        return;
      }
    }

    // Check if user tapped directly on a nearby sittable chair
    const clickedSeat = furniture.find(
      (f) => f.sittable && Math.hypot(f.x - worldX, f.y - worldY) < 28
    );
    if (clickedSeat && Math.hypot(clickedSeat.x - localPosRef.current.x, clickedSeat.y - localPosRef.current.y) < 110) {
      localPosRef.current.x = clickedSeat.x;
      localPosRef.current.y = clickedSeat.y - 6;
      localPosRef.current.dir = 'up';
      localPosRef.current.isSitting = true;
      localPosRef.current.seatId = clickedSeat.id;
      setClickTarget(null);
      onMoveLocalPlayer({
        x: localPosRef.current.x,
        y: localPosRef.current.y,
        dir: 'up',
        isMoving: false,
        isSitting: true,
        seatId: clickedSeat.id,
      });
      return;
    }

    setClickTarget({ x: worldX, y: worldY, createdAt: Date.now() });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handleWorldTapAtClientPoint(e.clientX, e.clientY);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    setZoom((z) => Math.max(0.34, Math.min(1.45, z - e.deltaY * 0.0007)));
  };

  const localMe = players.find((p) => p.id === localPlayerId);

  // Expose imperative actions + zoom controls to the Portrait Mobile Game HUD & Settings Sheet
  useEffect(() => {
    if (!canvasControlRef) return;
    canvasControlRef.current = {
      toggleSit: () => {
        playActionSfx();
        toggleSitNearest();
      },
      toggleCarry: () => {
        playActionSfx();
        toggleCarryNearest();
      },
      zoomIn: () => setZoom((z) => Math.min(1.45, Number((z + 0.1).toFixed(2)))),
      zoomOut: () => setZoom((z) => Math.max(0.34, Number((z - 0.1).toFixed(2)))),
      resetZoom: () =>
        setZoom(defaultZoomFor(viewport.width, viewport.height, Boolean(mapTheme.screenFrameOverlay))),
      walkTo: (x: number, y: number, seatId?: string | null) => {
        setClickTarget({ x, y, seatId: seatId ?? null, createdAt: Date.now() });
      },
      cancelWalk: () => {
        setClickTarget(null);
      },
      tapAtClientPoint: (clientX: number, clientY: number) => {
        handleWorldTapAtClientPoint(clientX, clientY);
      },
      toggleSystemPip: async () => {
        if (!systemPipControlRef.current) {
          return { ok: false, active: false, reason: 'not-ready' };
        }
        return systemPipControlRef.current.toggleSystemPip();
      },
      exitSystemPip: async () => {
        await systemPipControlRef.current?.exitSystemPip();
      },
    };
    return () => {
      canvasControlRef.current = null;
    };
  });

  // Push live context state (carry/seat/sitting/autowalk/zoom) to the Portrait Mobile Game HUD
  const onHudContextChangeRef = useRef(onHudContextChange);
  onHudContextChangeRef.current = onHudContextChange;
  useEffect(() => {
    const cb = onHudContextChangeRef.current;
    if (!cb) return;
    const normalizedCarry: ContextCarryHint = carryHint
      ? carryHint.kind === 'screen'
        ? { kind: 'screen', name: '巨幕' }
        : carryHint.kind === 'npc'
        ? { kind: 'npc', name: NPC.name }
        : carryHint.kind === 'player'
        ? { kind: 'player', name: carryHint.name }
        : carryHint.kind === 'holding'
        ? { kind: 'holding', name: carryHint.name }
        : { kind: 'held', name: carryHint.name }
      : null;
    cb({
      carryHint: normalizedCarry,
      nearbySeatLabel: nearbySeat?.label || null,
      isSitting: Boolean(localMe?.isSitting),
      isAutoWalking,
      zoom,
    });
  }, [carryHint, nearbySeat?.id, nearbySeat?.label, localMe?.isSitting, isAutoWalking, zoom]);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="absolute inset-0 overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        style={{ touchAction: 'none' }}
        className={`w-full h-full block ${
          isEditingScene
            ? selectedBrush === 'erase'
              ? 'cursor-not-allowed'
              : 'cursor-crosshair'
            : 'cursor-pointer'
        }`}
      />

      {/* World-Synchronized Giant Central Cinema Screen（房间里的大屏，开小窗也一直在） */}
      <CentralCinemaScreen
        videoState={videoState}
        serverTimeOffsetMs={serverTimeOffsetMs}
        screenWorldRect={screenLayout}
        camera={{ x: camera.x, y: camera.y, zoom }}
        viewport={viewport}
        accentColor={mapTheme.palette.accent}
        frameColor={mapTheme.palette.screenFrame}
        frameOverlay={isEmbeddedInCutout ? mapTheme.screenFrameOverlay : undefined}
        isTheaterFocused={isTheaterFocused}
        deferMedia={isMini}
        unmuteSignal={unmuteSignal}
        miniChat={miniChat}
        reactions={reactions}
        roomName={mapTheme.name}
        viewerCount={Math.max(1, players.length)}
        externalMuted={externalMuted}
        onExternalMutedChange={onExternalMutedChange}
        systemPipControlRef={systemPipControlRef}
        onSystemPipChange={onSystemPipChange}
        onToggleTheaterFocus={onToggleTheaterFocus}
        onOpenQueue={onOpenQueue}
        onVideoControl={onVideoControl}
        onPlaybackTime={onPlaybackTime}
        onMediaEnded={onMediaEnded}
        hasNext={hasNext}
        onSkipNext={onSkipNext}
        canControlProgress={canControlProgress}
        canSkip={canSkip}
        skipStepSec={skipStepSec}
        autoSkipOutroSec={autoSkipOutroSec}
        activeWidgets={activeWidgets}
        uiTheme={uiTheme}
      />

      {/* 透明前景画布（z-15，位于巨幕视频 z-12 上方、浮动表情 z-20 与 HUD z-30 下方）：人物、NPC 与 2.5D 遮挡摆件均在此绘制，可自然盖住视频 */}
      <canvas
        ref={actorCanvasRef}
        data-testid="actor-overlay-canvas"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[15] w-full h-full block"
      />

      {/* 专属置顶磨砂玻璃说话气泡层（z-[35]，位于人物、摆件、视频、悬浮工具栏与顶底栏之上，面板弹窗 z-40 之下）：真实毛玻璃 + 蓝紫渐变边框 */}
      <div
        data-testid="speech-bubble-overlay"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[35] overflow-hidden"
      >
        {Array.from(chatBubbles.entries()).map(([playerId, entry], idx) => {
          const isMe = playerId === localPlayerId;
          const gradId = `speech-tail-grad-${isMe ? 'me' : 'peer'}-${idx}`;
          return (
            <div
              key={playerId}
              ref={(node) => {
                if (node) bubbleItemRefs.current.set(playerId, node);
                else bubbleItemRefs.current.delete(playerId);
              }}
              data-testid="speech-bubble-item"
              data-speaker-me={isMe ? 'true' : 'false'}
              style={{ opacity: 0, visibility: 'hidden', willChange: 'transform, opacity' }}
              className="pointer-events-none absolute top-0 left-0"
            >
              <div
                className={`hud-speech-bubble ${
                  isMe ? 'hud-speech-bubble-me' : 'hud-speech-bubble-peer'
                } px-4 py-2.5 min-w-[92px] max-w-[260px] text-center text-[15px] leading-[1.42] font-semibold tracking-[0.01em]`}
              >
                <span className="block line-clamp-3">{entry.text}</span>
              </div>
              <svg
                ref={(node) => {
                  if (node) bubbleTailRefs.current.set(playerId, node);
                  else bubbleTailRefs.current.delete(playerId);
                }}
                width="18"
                height="10"
                viewBox="0 0 18 10"
                className="pointer-events-none absolute -bottom-[8px] -translate-x-1/2 drop-shadow-[0_3px_6px_rgba(34,56,134,0.18)]"
                style={{ left: '50%' }}
              >
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    {isMe ? (
                      <>
                        <stop offset="0%" stopColor="#4B7BFF" />
                        <stop offset="52%" stopColor="#735DF9" />
                        <stop offset="100%" stopColor="#A855F7" />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="rgba(75, 123, 255, 0.88)" />
                        <stop offset="55%" stopColor="rgba(129, 140, 248, 0.82)" />
                        <stop offset="100%" stopColor="rgba(255, 255, 255, 0.96)" />
                      </>
                    )}
                  </linearGradient>
                </defs>
                <path
                  d="M1 0 L9 8.5 L17 0 Z"
                  fill={isMe ? 'rgba(238, 243, 255, 0.88)' : 'rgba(241, 246, 255, 0.84)'}
                />
                <path
                  d="M1 0.5 L9 8.5 L17 0.5"
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          );
        })}
      </div>

      {/*
       * 小窗：和大屏是两个独立实例（同一个节点不可能同时在两个位置）。
       * 小窗静音、不上报播放进度、不处理播完事件，权威时间仍然只由大屏那个负责。
       */}
      {isMini &&
        (() => {
          const miniScreen = (
            <CentralCinemaScreen
              videoState={videoState}
              serverTimeOffsetMs={serverTimeOffsetMs}
              screenWorldRect={screenLayout}
              camera={{ x: camera.x, y: camera.y, zoom }}
              viewport={viewport}
              accentColor={mapTheme.palette.accent}
              frameColor={mapTheme.palette.screenFrame}
              isTheaterFocused={false}
              isMini
              silent
              pipMode={Boolean(pipContainer)}
              onTogglePip={onTogglePip}
              pipSupported={pipSupported}
              canUseSystemPip={canUseSystemPip}
              onToggleMini={onToggleMini}
              onToggleTheaterFocus={onToggleTheaterFocus}
              miniChat={miniChat}
              onOpenChat={onOpenChat}
              miniMessages={miniMessages}
              onSendMiniChat={onSendMiniChat}
              onEnqueueMini={onEnqueueMini}
              onOpenQueue={onOpenQueue}
              onVideoControl={onVideoControl}
              hasNext={hasNext}
              onSkipNext={onSkipNext}
              onJumpToItem={onJumpToItem}
              onSendMiniReaction={onSendMiniReaction}
              reactions={reactions}
              roomName={mapTheme.name}
              viewerCount={Math.max(1, players.length)}
              externalMuted={externalMuted}
              onExternalMutedChange={onExternalMutedChange}
              canControlProgress={canControlProgress}
              canSkip={canSkip}
              skipStepSec={skipStepSec}
              autoSkipOutroSec={autoSkipOutroSec}
              activeWidgets={[]}
              uiTheme={uiTheme}
            />
          );
          // 独立悬浮窗开着时，小窗整个搬进那个 document；否则照旧贴在页面右下角
          return pipContainer ? createPortal(miniScreen, pipContainer) : miniScreen;
        })()}

      {/* Floating Emoji Reactions Overlay (Scoped inside stage frame) */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {reactions.map((rx) => {
          const sx = viewport.width / 2 + (rx.x - camera.x) * zoom;
          const sy =
            viewport.height / 2 + (rx.y - 68 * getPlayerWorldScale(mapTheme) - camera.y) * zoom;
          return (
            <div
              key={rx.id}
              style={{ left: `${sx}px`, top: `${sy}px` }}
              className="absolute animate-reaction-float flex flex-col items-center"
            >
              <span className="text-3xl drop-shadow-md">{rx.emoji}</span>
              {rx.label && (
                <span className="mt-0.5 px-2.5 py-0.5 rounded-full bg-white text-[#2359C7] border-2 border-[#D4E2FF] shadow-md text-[10px] font-bold whitespace-nowrap">
                  {rx.label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Legacy desktop prompts & zoom bar (hidden when Portrait Mobile HUD drives them) */}
      {!hideLegacyControls && !isEditingScene && (carryHint || nearbySeat || localMe?.isSitting) && (
        <div className="absolute bottom-21 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5">
          {carryHint && (
            <button
              type="button"
              onClick={toggleCarryNearest}
              className={`h-10 px-4.5 rounded-full text-xs font-extrabold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                carryHint.kind === 'held' ? 'candy-btn-warm' : 'candy-btn-next'
              }`}
            >
              <span>{carryLabel(carryHint, showCarryKey)}</span>
            </button>
          )}
          {(nearbySeat || localMe?.isSitting) && (
            <button
              type="button"
              onClick={toggleSitNearest}
              className="h-10 px-4.5 rounded-full candy-btn-start text-xs font-extrabold flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>
                {localMe?.isSitting
                  ? `起身走动${showCarryKey ? ' (E)' : ''}`
                  : `坐上 ${nearbySeat?.label || '座位'}${showCarryKey ? ' (E)' : ''}`}
              </span>
            </button>
          )}
        </div>
      )}

      {!hideLegacyControls && (
        <div className="hidden md:flex absolute right-4 bottom-4 z-20 h-13 items-center gap-1 candy-dock rounded-full px-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.32, z - 0.1))}
            className="w-8.5 h-8.5 candy-icon-btn font-extrabold text-base flex items-center justify-center cursor-pointer"
            title="缩小视角"
            aria-label="缩小视角"
          >
            −
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom(defaultZoomFor(viewport.width, viewport.height, Boolean(mapTheme.screenFrameOverlay)))
            }
            className="px-2.5 h-8.5 rounded-full hover:bg-[#E7F0FF] text-[#2258C8] font-mono font-bold text-xs tabular-nums transition-colors cursor-pointer"
            title="重置缩放"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.45, z + 0.1))}
            className="w-8.5 h-8.5 candy-icon-btn font-extrabold text-base flex items-center justify-center cursor-pointer"
            title="放大视角"
            aria-label="放大视角"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
};

function carryLabel(hint: CarryHint, showKey: boolean): string {
  const k = showKey ? ' (F)' : '';
  switch (hint.kind) {
    case 'screen':
      return `扛起巨幕${k}`;
    case 'npc':
      return `举起 ${NPC.name}${k}`;
    case 'player':
      return `背起 ${hint.name}${k}`;
    case 'holding':
      return hint.name === '巨幕' ? `放下巨幕${k}` : `放下 ${hint.name}${k}`;
    case 'held':
      return showKey ? `被 ${hint.name} 扛着 · 按 F 下来` : `被 ${hint.name} 扛着 · 点这里下来`;
  }
}

function findNearestSeat(x: number, y: number, furniture: FurnitureItem[]): FurnitureItem | null {
  let best: FurnitureItem | null = null;
  let bestDist = Infinity;
  for (const item of furniture) {
    if (!item.sittable) continue;
    const reach = item.builtInOnMap ? 105 : 54;
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < reach && d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

const mapSvgImageCache = new Map<string, HTMLImageElement>();

function getMapSvgImage(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const cached = mapSvgImageCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.src = src;
  mapSvgImageCache.set(src, img);
  return null;
}

function drawFlatVectorMap(
  ctx: CanvasRenderingContext2D,
  theme: MapThemeDefinition,
  furniture: FurnitureItem[],
  isEditingScene = false,
  viewBounds?: { minX: number; minY: number; maxX: number; maxY: number },
  baseScreenRect?: { x: number; y: number; width: number; height: number }
) {
  const { worldWidth, worldHeight, palette, zones, screenRect, mapSvg } = theme;
  const cutoutBacking = baseScreenRect ?? screenRect;

  if (mapSvg) {
    // 整张高保真底图模式（按视口裁剪绘制，大幅减少高分辨率 PNG 的每帧像素开销）
    ctx.save();
    ctx.fillStyle = 'rgba(24, 34, 56, 0.14)';
    ctx.beginPath();
    ctx.roundRect(-8, -4, worldWidth + 16, worldHeight + 16, 20);
    ctx.fill();

    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, 0, worldWidth, worldHeight);

    // 镂空拱窗底图：始终在原始洞口下方铺深色影院底色，即使屏幕被扛走也不会透出亮色地面
    if (theme.screenFrameOverlay) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(
        cutoutBacking.x,
        cutoutBacking.y,
        cutoutBacking.width,
        cutoutBacking.height
      );
    }

    const svgImg = getMapSvgImage(mapSvg);
    if (svgImg) {
      if (viewBounds && svgImg.naturalWidth > 0 && svgImg.naturalHeight > 0) {
        const dx0 = Math.max(0, viewBounds.minX);
        const dy0 = Math.max(0, viewBounds.minY);
        const dx1 = Math.min(worldWidth, viewBounds.maxX);
        const dy1 = Math.min(worldHeight, viewBounds.maxY);
        if (dx1 > dx0 && dy1 > dy0) {
          const sx = (dx0 / worldWidth) * svgImg.naturalWidth;
          const sy = (dy0 / worldHeight) * svgImg.naturalHeight;
          const sw = ((dx1 - dx0) / worldWidth) * svgImg.naturalWidth;
          const sh = ((dy1 - dy0) / worldHeight) * svgImg.naturalHeight;
          ctx.drawImage(svgImg, sx, sy, sw, sh, dx0, dy0, dx1 - dx0, dy1 - dy0);
        }
      } else {
        ctx.drawImage(svgImg, 0, 0, worldWidth, worldHeight);
      }
    }
    ctx.restore();

    // 画在 SVG 底图之上的可摆放家具（跳过底图自带家具，仅在编辑模式下提示原生座位热点）
    const customFurniture = furniture.filter((f) => !f.builtInOnMap);
    for (const item of customFurniture) {
      if (item.type === 'rug_geo') drawFurnitureItem(ctx, item);
    }
    const nonRugs = customFurniture.filter((f) => f.type !== 'rug_geo').sort((a, b) => a.y - b.y);
    for (const item of nonRugs) {
      drawFurnitureItem(ctx, item);
    }

    if (isEditingScene) {
      for (const item of furniture) {
        if (!item.builtInOnMap || !item.sittable) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 137, 39, 0.72)';
        ctx.fillStyle = 'rgba(255, 250, 240, 0.36)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(item.x, item.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    return;
  }

  // Outer floor base
  ctx.fillStyle = palette.ground;
  ctx.beginPath();
  ctx.roundRect(40, 60, worldWidth - 80, worldHeight - 100, 28);
  ctx.fill();

  // Subtle architectural tile grid
  ctx.strokeStyle = palette.gridLine;
  ctx.lineWidth = 1;
  const tile = 64;
  for (let gx = 40; gx <= worldWidth - 40; gx += tile) {
    ctx.beginPath();
    ctx.moveTo(gx, 60);
    ctx.lineTo(gx, worldHeight - 40);
    ctx.stroke();
  }
  for (let gy = 60; gy <= worldHeight - 40; gy += tile) {
    ctx.beginPath();
    ctx.moveTo(40, gy);
    ctx.lineTo(worldWidth - 40, gy);
    ctx.stroke();
  }

  // Architectural outer wall border
  ctx.strokeStyle = palette.wall;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(40, 60, worldWidth - 80, worldHeight - 100, 28);
  ctx.stroke();

  ctx.strokeStyle = palette.wallTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(48, 68, worldWidth - 96, worldHeight - 116, 22);
  ctx.stroke();

  // Zones (Stage, Seating, Lounge)
  for (const zone of zones) {
    ctx.save();
    if (zone.type === 'stage') {
      ctx.fillStyle = palette.stageFloor;
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.width, zone.height, 14);
      ctx.fill();
      ctx.strokeStyle = palette.stageBorder;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
    } else {
      ctx.fillStyle = zone.type === 'seating' ? palette.seatingZone : palette.loungeZone;
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.width, zone.height, 20);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(24, 24, 27, 0.45)';
    ctx.font = '600 11px "Plus Jakarta Sans", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(zone.label, zone.x + 14, zone.y + 20);
  }

  // Screen pedestal shadow
  ctx.fillStyle = 'rgba(24, 24, 27, 0.14)';
  ctx.beginPath();
  ctx.roundRect(screenRect.x + 16, screenRect.y + screenRect.height - 6, screenRect.width - 32, 22, 10);
  ctx.fill();

  // Draw Rugs first (underneath other furniture)
  for (const item of furniture) {
    if (item.type === 'rug_geo') {
      drawFurnitureItem(ctx, item);
    }
  }
  // Draw remaining furniture sorted by Y
  const nonRugs = furniture.filter((f) => f.type !== 'rug_geo').sort((a, b) => a.y - b.y);
  for (const item of nonRugs) {
    drawFurnitureItem(ctx, item);
  }
}

/**
 * 像素画框的图片缓存：dataURL 本身就在 furniture 里，按 URL 建一张离屏图，
 * 加载完成后主循环（每帧重绘）下一帧就能画出来，不用额外的重渲染。
 */
const artImageCache = new Map<string, HTMLImageElement>();

function getArtImage(src: string): HTMLImageElement | null {
  const cached = artImageCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.src = src;
  artImageCache.set(src, img);
  return null;
}

/** 地图前景遮挡摆件的透明 PNG 缓存 */
const occlusionPropCache = new Map<string, HTMLImageElement>();

function getOcclusionPropImage(src: string): HTMLImageElement | null {
  const cached = occlusionPropCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  occlusionPropCache.set(src, img);
  return null;
}

/**
 * 固定 NPC 的精灵表：模块级只加载一次。
 * 帧序列由 `npcFrameFor()` 用房间共识时间算，所以所有人看到的是同一拍。
 */
let npcImage: HTMLImageElement | null = null;
let npcImageReady = false;
function getNpcImage(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!npcImage) {
    npcImage = new Image();
    npcImage.onload = () => {
      npcImageReady = true;
    };
    npcImage.src = NPC.sheet;
  }
  return npcImageReady ? npcImage : null;
}

/**
 * 真骨骼驱动：几何与配色在构建期就编译好了（npm run rig:bake），
 * 运行时只按骨骼变换重画。雪碧图仍然保留，作为万一拿不到 Path2D 时的兜底。
 */
let rigLogged = false;
function useRig() {
  try {
    const rig = getRig();
    if (!rigLogged) {
      rigLogged = true;
      // 便于排查：编译了多少个图元（0 = 没编译成功，会退回雪碧图）
      document.body.dataset.npcRig = String(rig.parts.length);
    }
    return rig;
  } catch {
    return null;
  }
}

function drawNpc(
  ctx: CanvasRenderingContext2D,
  pose: NpcPose,
  elapsedMs: number,
  opts?: { scale?: number; hideShadow?: boolean; lifted?: boolean }
): NpcPose {
  const scale = opts?.scale ?? 1;
  const w = NPC.size * scale;
  const h = NPC.size * scale;
  const px = pose.x;
  const py = pose.y;

  const rig = useRig();
  const bones = rig ? poseBones(pose.state, pose.theta, pose.facing, pose.blink) : null;
  const rigScale = rig ? w / rig.viewBox.w : 1;

  // 地面软阴影：跟着骨骼起伏/蹦跳自动缩放与压扁（被举起在半空时不画）
  if (!opts?.hideShadow) {
    ctx.save();
    const shadowScale = bones ? bones.shadowScale : 1;
    const shadowSquash = bones ? bones.shadowSquash : 1;
    const baseRy = pose.state === 'idle' || pose.state === 'look' ? 0.09 : 0.075;
    ctx.fillStyle = `rgba(24, 24, 27, ${(0.13 * Math.min(1, shadowScale)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(px, py + 2, w * 0.3 * shadowScale, w * baseRy * shadowScale * shadowSquash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 加速狂爬 / 兔跳落地时的轻柔小烟尘
  if (!opts?.lifted && pose.dust > 0.05) {
    ctx.save();
    const backDir = -pose.facing;
    for (let i = 0; i < 3; i++) {
      const cycle = ((elapsedMs * 0.0042 + i * 0.33) % 1);
      const dx = backDir * (14 + cycle * 26);
      const dy = -2 - cycle * 9 + Math.sin(i * 2.1) * 3;
      const radius = (3.4 + i * 0.9) * (1 - cycle * 0.55);
      const alpha = (1 - cycle) * 0.34 * pose.dust;
      ctx.fillStyle = `rgba(255, 252, 245, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px + dx, py + dy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (rig && bones) {
    drawRig(ctx, rig, bones, px, py, rigScale);
  } else {
    const img = getNpcImage();
    if (img) {
      ctx.save();
      // 朝左时绕自己的脚底中心镜像，位置不跳
      if (pose.facing === -1) {
        ctx.translate(px, 0);
        ctx.scale(-1, 1);
        ctx.translate(-px, 0);
      }
      ctx.drawImage(
        img,
        pose.frame * NPC.framePx,
        pose.row * NPC.framePx,
        NPC.framePx,
        NPC.framePx,
        px - w / 2,
        py - h + h * 0.05,
        w,
        h
      );
      ctx.restore();
    }
  }

  // 名字：比玩家淡一档，蹦跳或被举起时轻轻跟着浮动
  ctx.save();
  const npcLabelPx = scale > 1.35 ? 12 : 10;
  ctx.font = `600 ${npcLabelPx}px "Plus Jakarta Sans", "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const jumpLiftPx = bones ? bones.liftY * rigScale * 0.75 : 0;
  const labelY = py - h * 0.78 - jumpLiftPx;
  const tw = ctx.measureText(NPC.name).width;
  const lh = scale > 1.35 ? 19 : 14;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
  ctx.beginPath();
  ctx.roundRect(px - tw / 2 - 6, labelY - lh / 2, tw + 12, lh, lh / 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(24, 24, 27, 0.74)';
  ctx.fillText(NPC.name, px, labelY + 0.5);
  ctx.restore();

  return pose;
}

function drawFurnitureItem(ctx: CanvasRenderingContext2D, item: FurnitureItem) {
  ctx.save();
  ctx.translate(item.x, item.y);

  switch (item.type) {
    /**
     * 墙面像素画：画框底边压在 (x, y) 上，往上长 56px。
     * 画本身按最近邻放大，保持像素颗粒感。
     */
    case 'art_frame': {
      // 画本身是 32×32，按 64 画（正好 2 倍）保持像素颗粒干净
      const w = 72;
      const h = 72;
      const left = -w / 2;
      const top = -h - 10;

      // 挂绳
      ctx.strokeStyle = 'rgba(24,24,27,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(left + 16, top);
      ctx.lineTo(0, top - 9);
      ctx.lineTo(left + w - 16, top);
      ctx.stroke();

      // 阴影
      ctx.fillStyle = 'rgba(24, 24, 27, 0.14)';
      ctx.beginPath();
      ctx.roundRect(left + 3, top + 4, w, h, 4);
      ctx.fill();

      // 木框
      ctx.fillStyle = '#8B5E3C';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(left, top, w, h, 4);
      ctx.fill();
      ctx.stroke();

      // 内白卡纸
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(left + 2, top + 2, w - 4, h - 4);

      const img = item.art ? getArtImage(item.art) : null;
      if (img) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, left + 4, top + 4, 64, 64);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(24,24,27,0.08)';
        ctx.fillRect(left + 4, top + 4, 64, 64);
      }
      break;
    }
    case 'rug_geo': {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle = 'rgba(24, 24, 27, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-230, -100, 460, 210, 26);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 90, 54, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-210, -82, 420, 174, 18);
      ctx.stroke();
      break;
    }
    case 'sofa_coral':
    case 'sofa_slate': {
      const color = item.type === 'sofa_coral' ? '#FF785A' : '#475569';
      const dark = item.type === 'sofa_coral' ? '#E05336' : '#334155';
      // Shadow
      ctx.fillStyle = 'rgba(24, 24, 27, 0.12)';
      ctx.beginPath();
      ctx.roundRect(-42, -14, 84, 34, 10);
      ctx.fill();
      // Cushion base
      ctx.fillStyle = color;
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-40, -18, 80, 30, 9);
      ctx.fill();
      ctx.stroke();
      // Backrest
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.roundRect(-42, 4, 84, 12, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'beanbag_coral':
    case 'beanbag_cream': {
      const fill = item.type === 'beanbag_coral' ? '#FF8A70' : '#FAF7F2';
      ctx.fillStyle = 'rgba(24, 24, 27, 0.11)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = fill;
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(-5, -4, 7, 4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'plant_olive':
    case 'plant_fern': {
      // Pot
      ctx.fillStyle = '#D97757';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Leaves
      const leafColor = item.type === 'plant_olive' ? '#4D7C5D' : '#10B981';
      ctx.fillStyle = leafColor;
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * 11, -8 + Math.sin(ang) * 8, 9, 5.5, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'lamp_warm': {
      // Warm ambient light pool
      const grad = ctx.createRadialGradient(0, -10, 4, 0, -10, 58);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -10, 58, 0, Math.PI * 2);
      ctx.fill();

      // Stand
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, 6, 9, 0, Math.PI * 2);
      ctx.fill();
      // Shade
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'table_round': {
      ctx.fillStyle = 'rgba(24, 24, 27, 0.12)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 26, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E5D3B3';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little coffee cup prop
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-6, -2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
