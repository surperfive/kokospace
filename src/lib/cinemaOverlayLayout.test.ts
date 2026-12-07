import test from 'node:test';
import assert from 'node:assert/strict';
import { computeEmbeddedBarLayout } from './cinemaOverlayLayout';

test('wide desktop places top bar completely above video and bottom bar completely below video', () => {
  const layout = computeEmbeddedBarLayout({
    screenLeft: 160,
    screenTop: 110,
    screenWidth: 783,
    viewportWidth: 1140,
    isCompactHeader: false,
    topSideInsetPct: 18,
    bottomSideInsetPct: 9.5,
  });

  assert.equal(layout.topBar.bottomCss, 'calc(100% + 5px)');
  assert.equal(layout.topBar.topPx, undefined);
  assert.equal(layout.topBar.leftPx, Math.round(783 * 0.18));
  assert.equal(layout.topBar.rightPx, Math.round(783 * 0.18));

  assert.equal(layout.bottomBar.topCss, 'calc(100% + 6px)');
  assert.equal(layout.bottomBar.leftPx, Math.round(783 * 0.095));
  assert.equal(layout.bottomBar.rightPx, Math.round(783 * 0.095));
});

test('portrait mode clamps horizontal edges inside viewport and prevents top HUD collision', () => {
  const layout = computeEmbeddedBarLayout({
    screenLeft: -37,
    screenTop: 83,
    screenWidth: 476,
    viewportWidth: 432,
    isCompactHeader: true,
    topSideInsetPct: 18,
    bottomSideInsetPct: 9.5,
  });

  // Left edge in stage coords must be >= 12px (no left clipping)
  assert.ok(-37 + layout.topBar.leftPx >= 12);
  assert.ok(-37 + layout.bottomBar.leftPx >= 12);

  // Right edge in stage coords must be <= 420px (no right clipping)
  assert.ok(-37 + 476 - layout.topBar.rightPx <= 420);
  assert.ok(-37 + 476 - layout.bottomBar.rightPx <= 420);

  // Top bar must clear topHudSafeY (64px) in stage coords
  assert.equal(layout.topBar.bottomCss, undefined);
  assert.equal(83 + (layout.topBar.topPx ?? 0), 64);

  // Bottom bar remains strictly below video
  assert.equal(layout.bottomBar.topCss, 'calc(100% + 6px)');
});
