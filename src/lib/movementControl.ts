export interface Vec2 {
  dx: number;
  dy: number;
}

export interface WalkTarget {
  x: number;
  y: number;
  seatId?: string | null;
  createdAt: number;
}

export const JOYSTICK_DRAG_THRESHOLD_PX = 8;
export const JOYSTICK_HOLD_THRESHOLD_MS = 160;
export const JOYSTICK_EDGE_OFFSET_PX = 10;
export const JOYSTICK_MANUAL_DEADZONE = 0.05;

/**
 * Determines whether a pointer press on the bottom-left movement control has
 * transitioned from a quick tap into continuous joystick steering.
 */
export function shouldEngageJoystickDrag(input: {
  movedPx: number;
  heldMs: number;
  offsetFromCenterPx: number;
}): boolean {
  if (input.movedPx >= JOYSTICK_DRAG_THRESHOLD_PX) return true;
  if (input.heldMs >= JOYSTICK_HOLD_THRESHOLD_MS && input.offsetFromCenterPx >= JOYSTICK_EDGE_OFFSET_PX) {
    return true;
  }
  return false;
}

export type JoystickReleaseOutcome = 'drag_end' | 'interrupt_walk' | 'tap_to_move';

/**
 * Resolves what happens when the user lifts their pointer from the bottom-left
 * movement control:
 * - If continuous joystick drag was engaged -> end drag cleanly (auto-walk already cleared).
 * - If it was a quick tap while click-to-move is active -> interrupt & stop auto-walk.
 * - If it was a quick tap while idle -> prioritize click-to-move at the tapped point.
 */
export function resolveJoystickRelease(input: {
  engagedDrag: boolean;
  isAutoWalking: boolean;
}): JoystickReleaseOutcome {
  if (input.engagedDrag) return 'drag_end';
  if (input.isAutoWalking) return 'interrupt_walk';
  return 'tap_to_move';
}

export interface FrameMovementDecision {
  vx: number;
  vy: number;
  shouldClearClickTarget: boolean;
  arrivedAtTarget: boolean;
  seatIdToSit: string | null;
}

/**
 * Arbitrates per-frame movement between manual inputs (joystick / keyboard)
 * and active click-to-move destination.
 * Any manual input immediately and permanently clears the active click-to-move target
 * so releasing the joystick never snaps the player back toward an old destination.
 */
export function resolveFrameMovement(input: {
  carriedBy: boolean;
  joy: Vec2;
  keyVec: Vec2;
  clickTarget: WalkTarget | null;
  playerPos: { x: number; y: number };
}): FrameMovementDecision {
  if (input.carriedBy) {
    return {
      vx: 0,
      vy: 0,
      shouldClearClickTarget: false,
      arrivedAtTarget: false,
      seatIdToSit: null,
    };
  }

  const joyMag = Math.hypot(input.joy.dx, input.joy.dy);
  const manualX = (joyMag > JOYSTICK_MANUAL_DEADZONE ? input.joy.dx : 0) + input.keyVec.dx;
  const manualY = (joyMag > JOYSTICK_MANUAL_DEADZONE ? input.joy.dy : 0) + input.keyVec.dy;
  const manualMag = Math.hypot(manualX, manualY);

  if (manualMag > JOYSTICK_MANUAL_DEADZONE) {
    return {
      vx: manualX,
      vy: manualY,
      shouldClearClickTarget: Boolean(input.clickTarget),
      arrivedAtTarget: false,
      seatIdToSit: null,
    };
  }

  if (input.clickTarget) {
    const dx = input.clickTarget.x - input.playerPos.x;
    const dy = input.clickTarget.y - input.playerPos.y;
    const dist = Math.hypot(dx, dy);
    const arrivalRadius = input.clickTarget.seatId ? 28 : 8;
    if (dist > arrivalRadius) {
      return {
        vx: dx / dist,
        vy: dy / dist,
        shouldClearClickTarget: false,
        arrivedAtTarget: false,
        seatIdToSit: null,
      };
    }
    return {
      vx: 0,
      vy: 0,
      shouldClearClickTarget: true,
      arrivedAtTarget: true,
      seatIdToSit: input.clickTarget.seatId ?? null,
    };
  }

  return {
    vx: 0,
    vy: 0,
    shouldClearClickTarget: false,
    arrivedAtTarget: false,
    seatIdToSit: null,
  };
}
