import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSlidingIndicatorGeometry } from './slidingTabs';

test('computeSlidingIndicatorGeometry calculates exact width and GPU translate3d offsets', () => {
  const first = computeSlidingIndicatorGeometry(0, 4, 4);
  assert.equal(first.clampedIndex, 0);
  assert.equal(first.widthCss, 'calc((100% - 8px) / 4)');
  assert.equal(first.transformCss, 'translate3d(0%, 0, 0)');
  assert.equal(first.insetPx, 4);

  const third = computeSlidingIndicatorGeometry(2, 4, 4);
  assert.equal(third.clampedIndex, 2);
  assert.equal(third.transformCss, 'translate3d(200%, 0, 0)');

  const compact = computeSlidingIndicatorGeometry(1, 3, 2);
  assert.equal(compact.widthCss, 'calc((100% - 4px) / 3)');
  assert.equal(compact.transformCss, 'translate3d(100%, 0, 0)');
});

test('computeSlidingIndicatorGeometry safely clamps out-of-range indices and counts', () => {
  const low = computeSlidingIndicatorGeometry(-3, 4, 4);
  assert.equal(low.clampedIndex, 0);
  assert.equal(low.transformCss, 'translate3d(0%, 0, 0)');

  const high = computeSlidingIndicatorGeometry(99, 3, 4);
  assert.equal(high.clampedIndex, 2);
  assert.equal(high.transformCss, 'translate3d(200%, 0, 0)');

  const zeroPad = computeSlidingIndicatorGeometry(0, 0, 0);
  assert.equal(zeroPad.widthCss, 'calc(100% / 1)');
  assert.equal(zeroPad.clampedIndex, 0);
});
