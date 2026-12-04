import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDockPosition,
  finalizeDockPosition,
  getDefaultDockPosition,
  isDockOnLeftSide,
} from './floatingDock.ts';

const PORTRAIT_BOUNDS = {
  stageWidth: 390,
  stageHeight: 844,
  dockWidth: 50,
  dockHeight: 204,
};

test('getDefaultDockPosition anchors cleanly on the mid-right safe area', () => {
  const pos = getDefaultDockPosition(PORTRAIT_BOUNDS);
  assert.equal(pos.x, 330);
  assert.ok(pos.y >= 340 && pos.y <= 400);
  assert.equal(isDockOnLeftSide(pos, PORTRAIT_BOUNDS.dockWidth, PORTRAIT_BOUNDS.stageWidth), false);
});

test('clampDockPosition keeps the dock safely clear of top bar and bottom navigation bar', () => {
  const tooHighLeft = clampDockPosition({ x: -80, y: -20 }, PORTRAIT_BOUNDS);
  assert.equal(tooHighLeft.x, 10);
  assert.equal(tooHighLeft.y, 66);

  const tooLowRight = clampDockPosition({ x: 999, y: 999 }, PORTRAIT_BOUNDS);
  assert.equal(tooLowRight.x, 330);
  assert.equal(tooLowRight.y, 844 - 204 - 152);
});

test('finalizeDockPosition magnetically snaps near left/right margins and preserves free mid-stage drops', () => {
  const nearLeft = finalizeDockPosition({ x: 24, y: 240 }, PORTRAIT_BOUNDS);
  assert.equal(nearLeft.x, 10);
  assert.equal(nearLeft.y, 240);
  assert.equal(isDockOnLeftSide(nearLeft, PORTRAIT_BOUNDS.dockWidth, PORTRAIT_BOUNDS.stageWidth), true);

  const nearRight = finalizeDockPosition({ x: 318, y: 260 }, PORTRAIT_BOUNDS);
  assert.equal(nearRight.x, 330);

  const midStage = finalizeDockPosition({ x: 180, y: 300 }, PORTRAIT_BOUNDS);
  assert.equal(midStage.x, 180);
  assert.equal(midStage.y, 300);
});
