import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveFrameMovement,
  resolveJoystickRelease,
  shouldEngageJoystickDrag,
} from './movementControl.ts';

test('quick tap on bottom-left movement pad prioritizes click-to-move when idle and interrupts when walking', () => {
  assert.equal(
    shouldEngageJoystickDrag({ movedPx: 3, heldMs: 80, offsetFromCenterPx: 16 }),
    false
  );
  assert.equal(
    resolveJoystickRelease({ engagedDrag: false, isAutoWalking: false }),
    'tap_to_move'
  );
  assert.equal(
    resolveJoystickRelease({ engagedDrag: false, isAutoWalking: true }),
    'interrupt_walk'
  );
});

test('dragging or holding on the directional rim engages continuous joystick steering', () => {
  assert.equal(
    shouldEngageJoystickDrag({ movedPx: 10, heldMs: 40, offsetFromCenterPx: 12 }),
    true
  );
  assert.equal(
    shouldEngageJoystickDrag({ movedPx: 2, heldMs: 180, offsetFromCenterPx: 18 }),
    true
  );
  assert.equal(
    shouldEngageJoystickDrag({ movedPx: 2, heldMs: 180, offsetFromCenterPx: 4 }),
    false
  );
  assert.equal(
    resolveJoystickRelease({ engagedDrag: true, isAutoWalking: true }),
    'drag_end'
  );
});

test('manual joystick input permanently interrupts click-to-move so releasing does not resume old target', () => {
  const target = { x: 400, y: 300, createdAt: 1000 };
  const activeDrag = resolveFrameMovement({
    carriedBy: false,
    joy: { dx: -0.8, dy: 0 },
    keyVec: { dx: 0, dy: 0 },
    clickTarget: target,
    playerPos: { x: 100, y: 100 },
  });
  assert.equal(activeDrag.shouldClearClickTarget, true);
  assert.equal(activeDrag.vx, -0.8);
  assert.equal(activeDrag.vy, 0);

  // After clearing clickTarget on interrupt, releasing joystick stays stopped
  const afterRelease = resolveFrameMovement({
    carriedBy: false,
    joy: { dx: 0, dy: 0 },
    keyVec: { dx: 0, dy: 0 },
    clickTarget: null,
    playerPos: { x: 80, y: 100 },
  });
  assert.equal(afterRelease.vx, 0);
  assert.equal(afterRelease.vy, 0);
});

test('click-to-move walks smoothly toward target when manual input is idle and arrives cleanly', () => {
  const walking = resolveFrameMovement({
    carriedBy: false,
    joy: { dx: 0, dy: 0 },
    keyVec: { dx: 0, dy: 0 },
    clickTarget: { x: 200, y: 100, createdAt: 1000 },
    playerPos: { x: 100, y: 100 },
  });
  assert.equal(walking.shouldClearClickTarget, false);
  assert.equal(walking.vx, 1);
  assert.equal(walking.vy, 0);

  const arrived = resolveFrameMovement({
    carriedBy: false,
    joy: { dx: 0, dy: 0 },
    keyVec: { dx: 0, dy: 0 },
    clickTarget: { x: 200, y: 100, seatId: 'sofa_1', createdAt: 1000 },
    playerPos: { x: 185, y: 100 },
  });
  assert.equal(arrived.arrivedAtTarget, true);
  assert.equal(arrived.shouldClearClickTarget, true);
  assert.equal(arrived.seatIdToSit, 'sofa_1');
});
