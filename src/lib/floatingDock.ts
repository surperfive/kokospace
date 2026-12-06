export interface DockPosition {
  x: number;
  y: number;
}

export interface DockBoundsInput {
  stageWidth: number;
  stageHeight: number;
  dockWidth: number;
  dockHeight: number;
  padX?: number;
  padTop?: number;
  padBottom?: number;
}

export const DOCK_DRAG_THRESHOLD_PX = 6;
export const DOCK_EDGE_SNAP_PX = 24;
export const DOCK_STORAGE_KEY = 'koko_tool_dock_pos_v1';

/**
 * Computes the default resting position on the mid-right side of the game stage.
 */
export function getDefaultDockPosition(bounds: DockBoundsInput): DockPosition {
  const padX = bounds.padX ?? 10;
  const x = Math.max(padX, bounds.stageWidth - bounds.dockWidth - padX);
  const y = Math.round(bounds.stageHeight * 0.44);
  return clampDockPosition({ x, y }, bounds);
}

/**
 * Clamps a floating dock's top-left (x, y) strictly inside safe stage margins
 * so it never overlaps the top info bar or bottom navigation bar.
 */
export function clampDockPosition(pos: DockPosition, bounds: DockBoundsInput): DockPosition {
  const padX = bounds.padX ?? 10;
  const padTop = bounds.padTop ?? 66;
  const padBottom = bounds.padBottom ?? 152;

  const minX = padX;
  const maxX = Math.max(minX, bounds.stageWidth - bounds.dockWidth - padX);
  const minY = padTop;
  const maxY = Math.max(minY, bounds.stageHeight - bounds.dockHeight - padBottom);

  return {
    x: Math.round(Math.max(minX, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(minY, Math.min(maxY, pos.y))),
  };
}

/**
 * Applies gentle magnetic edge-snapping when released near the left or right stage margin,
 * while still allowing free placement anywhere inside the safe stage bounds.
 */
export function finalizeDockPosition(
  pos: DockPosition,
  bounds: DockBoundsInput,
  snapThresholdPx = DOCK_EDGE_SNAP_PX
): DockPosition {
  const clamped = clampDockPosition(pos, bounds);
  const padX = bounds.padX ?? 10;
  const maxX = Math.max(padX, bounds.stageWidth - bounds.dockWidth - padX);

  let snappedX = clamped.x;
  if (clamped.x - padX <= snapThresholdPx) {
    snappedX = padX;
  } else if (maxX - clamped.x <= snapThresholdPx) {
    snappedX = maxX;
  }

  return { x: snappedX, y: clamped.y };
}

/**
 * Returns true if the dock center currently sits on the left half of the stage.
 */
export function isDockOnLeftSide(
  pos: DockPosition,
  dockWidth: number,
  stageWidth: number
): boolean {
  return pos.x + dockWidth / 2 < stageWidth / 2;
}

export function loadSavedDockPosition(): DockPosition | null {
  try {
    const raw = localStorage.getItem(DOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DockPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDockPosition(pos: DockPosition): void {
  try {
    localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    /* ignore storage quota errors */
  }
}

export const CHAT_BOX_STORAGE_KEY = 'koko_chat_box_pos_v1';

export interface ChatBoxBoundsInput {
  stageWidth: number;
  stageHeight: number;
  boxWidth: number;
  boxHeight: number;
  isWideDesktop: boolean;
  showJoystick: boolean;
}

/**
 * Computes the default bottom-left resting position for the multi-channel chat box,
 * tucked cleanly above the virtual joystick (or bottom dock) in both Portrait and Wide modes.
 */
export function getDefaultChatBoxPosition(bounds: ChatBoxBoundsInput): DockPosition {
  const padX = bounds.isWideDesktop ? 20 : 12;
  const bottomOffset = bounds.isWideDesktop
    ? bounds.showJoystick
      ? 120
      : 16
    : bounds.showJoystick
      ? 168
      : 78;
  const rawY = bounds.stageHeight - bounds.boxHeight - bottomOffset;
  return clampChatBoxPosition({ x: padX, y: rawY }, bounds);
}

/**
 * Clamps a freely dragged chat box strictly inside safe stage margins so it never
 * clips outside the cabinet or overlaps the top glass info bar or portrait bottom nav.
 */
export function clampChatBoxPosition(
  pos: DockPosition,
  bounds: ChatBoxBoundsInput
): DockPosition {
  const padX = 10;
  const padTop = 64;
  const padBottom = bounds.isWideDesktop ? 16 : 74;

  const minX = padX;
  const maxX = Math.max(minX, bounds.stageWidth - bounds.boxWidth - padX);
  const minY = padTop;
  const maxY = Math.max(minY, bounds.stageHeight - bounds.boxHeight - padBottom);

  return {
    x: Math.round(Math.max(minX, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(minY, Math.min(maxY, pos.y))),
  };
}

export function loadSavedChatBoxPosition(): DockPosition | null {
  try {
    const raw = localStorage.getItem(CHAT_BOX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DockPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveChatBoxPosition(pos: DockPosition): void {
  try {
    localStorage.setItem(CHAT_BOX_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    /* ignore storage quota errors */
  }
}

