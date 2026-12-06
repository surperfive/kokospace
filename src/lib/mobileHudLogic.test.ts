import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePortraitZoom,
  computeSocialLevel,
  computeUnreadChatCount,
  findNearestAvailableSeat,
  getVisibleChatTicker,
  nextCheerStreak,
  resolveContextAction,
  toggleSheet,
} from './mobileHudLogic.ts';

describe('mobileHudLogic', () => {
  it('toggles bottom sheets cleanly with single-active-sheet discipline', () => {
    assert.equal(toggleSheet(null, 'queue'), 'queue');
    assert.equal(toggleSheet('queue', 'queue'), null);
    assert.equal(toggleSheet('queue', 'scene'), 'scene');
    assert.equal(toggleSheet('settings', 'chat'), 'chat');
  });

  it('resolves right-thumb context actions in strict ergonomic priority', () => {
    // 1. Being held always wins so the player can escape
    const held = resolveContextAction({
      carryHint: { kind: 'held', name: '旅人01' },
      nearbySeatLabel: '沙发',
      isSitting: true,
    });
    assert.equal(held.id, 'escape');
    assert.equal(held.shortLabel, '下来');
    assert.equal(held.variant, 'warm');

    // 2. Holding something takes priority over sitting
    const holding = resolveContextAction({
      carryHint: { kind: 'holding', name: '巨幕' },
      nearbySeatLabel: '沙发',
      isSitting: false,
    });
    assert.equal(holding.id, 'drop');
    assert.equal(holding.label, '放下巨幕');

    // 3. Sitting beats nearby seat / carry
    const sitting = resolveContextAction({
      carryHint: { kind: 'npc', name: '见习修女' },
      nearbySeatLabel: '懒人沙发',
      isSitting: true,
    });
    assert.equal(sitting.id, 'stand');
    assert.equal(sitting.shortLabel, '起身');

    // 4. Nearby seat beats picking up nearby object
    const sit = resolveContextAction({
      carryHint: { kind: 'npc', name: '见习修女' },
      nearbySeatLabel: '森林长椅',
      isSitting: false,
    });
    assert.equal(sit.id, 'sit');
    assert.equal(sit.label, '坐上 森林长椅');

    // 5. Carry target when not near seat
    const liftNpc = resolveContextAction({
      carryHint: { kind: 'npc', name: '见习修女' },
      nearbySeatLabel: null,
      isSitting: false,
    });
    assert.equal(liftNpc.id, 'carry');
    assert.equal(liftNpc.shortLabel, '举起');

    // 6. Idle fallback is Cheer
    const cheer = resolveContextAction({
      carryHint: null,
      nearbySeatLabel: null,
      isSitting: false,
    });
    assert.equal(cheer.id, 'cheer');
    assert.equal(cheer.shortLabel, '欢呼');
  });

  it('computes sensible portrait vs wide zoom values for illustrated and vector maps', () => {
    const portraitIllustrated = computePortraitZoom(390, 844, true);
    assert.ok(portraitIllustrated >= 0.36 && portraitIllustrated <= 0.48);

    const portraitVector = computePortraitZoom(390, 844, false);
    assert.ok(portraitVector >= 0.58 && portraitVector <= 0.76);

    const wideTabletIllustrated = computePortraitZoom(1140, 772, true);
    assert.ok(wideTabletIllustrated >= 0.72 && wideTabletIllustrated <= 0.88);
    assert.ok(wideTabletIllustrated * 1600 >= 1140);
    assert.ok(wideTabletIllustrated > portraitIllustrated);

    const wideDesktopIllustrated = computePortraitZoom(1440, 900, true);
    assert.ok(wideDesktopIllustrated >= 0.72 && wideDesktopIllustrated <= 0.88);
    assert.ok(wideDesktopIllustrated > portraitIllustrated);
  });

  it('tracks rapid cheer combo streaks and resets after timeout window', () => {
    const first = nextCheerStreak({ count: 0, lastAtMs: 0 }, 1000);
    assert.equal(first.next.count, 1);
    assert.equal(first.badgeText, null);

    const second = nextCheerStreak(first.next, 1800);
    assert.equal(second.next.count, 2);
    assert.equal(second.badgeText, '×2');
    assert.match(second.label, /×2/);

    const third = nextCheerStreak(second.next, 2900);
    assert.equal(third.next.count, 3);
    assert.equal(third.badgeText, '×3');

    // Expired window resets streak back to 1
    const reset = nextCheerStreak(third.next, 7000);
    assert.equal(reset.next.count, 1);
    assert.equal(reset.badgeText, null);
  });

  it('computes unread chat badge and slices compact chat ticker', () => {
    assert.equal(computeUnreadChatCount(10, 7, false), 3);
    assert.equal(computeUnreadChatCount(10, 7, true), 0);
    assert.equal(computeUnreadChatCount(2, 5, false), 0);

    const msgs = [
      { id: '1', text: 'a' },
      { id: '2', text: 'b' },
      { id: '3', text: 'c' },
      { id: '4', text: 'd' },
    ];
    assert.deepEqual(
      getVisibleChatTicker(msgs, 3).map((m) => m.id),
      ['2', '3', '4']
    );
    assert.deepEqual(getVisibleChatTicker([], 3), []);
  });

  it('finds the nearest unoccupied sittable furniture for one-tap auto-sit', () => {
    const items = [
      { id: 'rug', x: 100, y: 100, sittable: false },
      { id: 'sofa_taken', x: 110, y: 100, sittable: true },
      { id: 'sofa_far', x: 420, y: 420, sittable: true },
      { id: 'cushion_near', x: 150, y: 140, sittable: true },
    ];
    const best = findNearestAvailableSeat(100, 100, items, new Set(['sofa_taken']));
    assert.equal(best?.id, 'cushion_near');
    assert.equal(
      findNearestAvailableSeat(100, 100, items, new Set(['sofa_taken', 'sofa_far', 'cushion_near'])),
      null
    );
  });

  it('computes live social level smoothly from room activity and caps at Lv.99', () => {
    assert.equal(computeSocialLevel(0, 0), 1);
    assert.equal(computeSocialLevel(4, 2), 3);
    assert.equal(computeSocialLevel(500, 500), 99);
  });
});
