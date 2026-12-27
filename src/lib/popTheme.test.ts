import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPopHeaderCrestGeometry, getPopTabSkewPolygon } from './popTheme';

test('buildPopHeaderCrestGeometry clamps narrow widths and keeps valid closed SVG paths', () => {
  const narrow = buildPopHeaderCrestGeometry(220);
  assert.equal(narrow.width, 280);
  assert.ok(narrow.strokePath.startsWith('M '));
  assert.ok(narrow.fillPath.endsWith('Z'));
  assert.ok(narrow.shelfY > 0 && narrow.shelfY < narrow.height);

  const normal = buildPopHeaderCrestGeometry(432);
  assert.equal(normal.width, 432);
  assert.ok(normal.strokePath.includes(`L ${normal.width - normal.strokeWidth / 2} ${normal.height}`));
  assert.ok(normal.crestClipPath.endsWith('Z'));
});

test('getPopTabSkewPolygon produces matching edge shapes across first, middle, last, and single tabs', () => {
  assert.equal(getPopTabSkewPolygon(0, 1).kind, 'single');
  assert.equal(getPopTabSkewPolygon(0, 4).kind, 'first');
  assert.equal(getPopTabSkewPolygon(1, 4).kind, 'middle');
  assert.equal(getPopTabSkewPolygon(2, 4).kind, 'middle');
  assert.equal(getPopTabSkewPolygon(3, 4).kind, 'last');

  // Out-of-bounds indices clamp cleanly
  assert.equal(getPopTabSkewPolygon(-2, 4).kind, 'first');
  assert.equal(getPopTabSkewPolygon(99, 4).kind, 'last');

  // Slanted edges use 11px diagonal skew
  assert.ok(getPopTabSkewPolygon(0, 4).clipPath.includes('11px'));
  assert.ok(getPopTabSkewPolygon(1, 4).clipPath.includes('11px'));
  assert.ok(getPopTabSkewPolygon(3, 4).clipPath.includes('11px'));
});
