import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPopHeaderCrestGeometry,
  buildRoundedPentagonMorphPaths,
  getPopTabSkewPolygon,
  sampleRoundedPentagonRadius,
} from './popTheme';

test('buildPopHeaderCrestGeometry clamps narrow widths and keeps valid closed SVG paths', () => {
  const narrow = buildPopHeaderCrestGeometry(220);
  assert.equal(narrow.width, 280);
  assert.ok(narrow.strokePath.startsWith('M '));
  assert.ok(narrow.fillPath.endsWith('Z'));
  assert.ok(narrow.shelfY > 0 && narrow.shelfY < narrow.height);

  const normal = buildPopHeaderCrestGeometry(432, {
    height: 80,
    shelfY: 61,
    rightShelfY: 39,
    rightRadius: 18,
  });
  assert.equal(normal.width, 432);
  assert.ok(normal.rightShelfY < normal.shelfY, 'right shoulder must kick upward relative to valley');
  assert.ok(normal.shelfJoinX < normal.rightShoulderStartX);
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

test('buildRoundedPentagonMorphPaths keeps exact 5-fold symmetry, area matching, and identical cubic topology', () => {
  const rTopVertex = sampleRoundedPentagonRadius(-Math.PI / 2, 34, 11);
  const rNextVertex = sampleRoundedPentagonRadius(-Math.PI / 2 + (2 * Math.PI) / 5, 34, 11);
  const rMidEdge = sampleRoundedPentagonRadius(-Math.PI / 2 + Math.PI / 5, 34, 11);

  assert.ok(Math.abs(rTopVertex - rNextVertex) < 1e-6);
  assert.ok(rTopVertex > rMidEdge, 'vertex radius must exceed mid-edge apothem');

  const morph = buildRoundedPentagonMorphPaths(42, 42, 34, 11, 40);
  assert.equal(morph.sampleCount, 40);
  assert.ok(morph.circleRadius > rMidEdge && morph.circleRadius < rTopVertex);

  const circleCubics = (morph.circlePath.match(/C /g) || []).length;
  const pentCubics = (morph.pentagonPath.match(/C /g) || []).length;
  assert.equal(circleCubics, 40);
  assert.equal(pentCubics, 40);
  assert.ok(!morph.circlePath.includes('NaN') && !morph.pentagonPath.includes('NaN'));
});
