import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultSwatchKindForTab,
  getNextPreviewPose,
  getPreviewPoseLabel,
  WARDROBE_DPAD_ARROWS,
} from './wardrobeStudio';

test('getDefaultSwatchKindForTab picks skin for preset/eyes, hair for hair, outfit for outfit', () => {
  assert.equal(getDefaultSwatchKindForTab('preset'), 'skin');
  assert.equal(getDefaultSwatchKindForTab('eyes'), 'skin');
  assert.equal(getDefaultSwatchKindForTab('hair'), 'hair');
  assert.equal(getDefaultSwatchKindForTab('outfit'), 'outfit');
});

test('getNextPreviewPose cycles cleanly through idle -> walk -> carry -> idle', () => {
  assert.equal(getNextPreviewPose('idle'), 'walk');
  assert.equal(getNextPreviewPose('walk'), 'carry');
  assert.equal(getNextPreviewPose('carry'), 'idle');
  assert.equal(getPreviewPoseLabel('idle'), '待机');
  assert.equal(getPreviewPoseLabel('walk'), '行走');
  assert.equal(getPreviewPoseLabel('carry'), '举起');
});

test('WARDROBE_DPAD_ARROWS defines all four distinct directions cleanly', () => {
  assert.deepEqual(
    WARDROBE_DPAD_ARROWS.map((a) => a.dir),
    ['up', 'down', 'left', 'right']
  );
  for (const arrow of WARDROBE_DPAD_ARROWS) {
    assert.ok(arrow.label.startsWith('朝向：'));
    assert.ok(arrow.trianglePoints.length > 0);
  }
});
