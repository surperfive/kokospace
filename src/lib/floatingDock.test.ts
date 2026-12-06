import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampChatBoxPosition,
  clampDockPosition,
  finalizeDockPosition,
  getDefaultChatBoxPosition,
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

test('getDefaultChatBoxPosition rests cleanly in bottom-left above joystick for portrait and wide stages', () => {
  const portrait = getDefaultChatBoxPosition({
    stageWidth: 432,
    stageHeight: 772,
    boxWidth: 228,
    boxHeight: 142,
    isWideDesktop: false,
    showJoystick: true,
  });
  assert.equal(portrait.x, 12);
  assert.equal(portrait.y, 772 - 142 - 168);

  const wide = getDefaultChatBoxPosition({
    stageWidth: 1140,
    stageHeight: 772,
    boxWidth: 294,
    boxHeight: 170,
    isWideDesktop: true,
    showJoystick: true,
  });
  assert.equal(wide.x, 20);
  assert.equal(wide.y, 772 - 170 - 120);
});

test('clampChatBoxPosition keeps freely dragged chat box strictly inside safe stage margins', () => {
  const portraitBounds = {
    stageWidth: 432,
    stageHeight: 772,
    boxWidth: 228,
    boxHeight: 142,
    isWideDesktop: false,
    showJoystick: true,
  };

  const outTopLeft = clampChatBoxPosition({ x: -120, y: 10 }, portraitBounds);
  assert.equal(outTopLeft.x, 10);
  assert.equal(outTopLeft.y, 64);

  const outBottomRight = clampChatBoxPosition({ x: 600, y: 900 }, portraitBounds);
  assert.equal(outBottomRight.x, 432 - 228 - 10);
  assert.equal(outBottomRight.y, 772 - 142 - 74);

  // Free mid-stage drop is preserved without snapping away
  const freeDrop = clampChatBoxPosition({ x: 118, y: 260 }, portraitBounds);
  assert.equal(freeDrop.x, 118);
  assert.equal(freeDrop.y, 260);
});

