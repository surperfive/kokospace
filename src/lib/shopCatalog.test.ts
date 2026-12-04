import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_CHECKIN_REWARD,
  DEFAULT_SHOP_STATE,
  SHOP_ITEMS,
  canClaimDailyReward,
  claimDailyReward,
  getOwnedReactionItems,
  getShopItemsByCategory,
  purchaseShopItem,
} from './shopCatalog.ts';

test('shopCatalog exposes balanced outfits, reactions, and furniture items', () => {
  assert.ok(getShopItemsByCategory('outfit').length >= 4);
  assert.ok(getShopItemsByCategory('reaction').length >= 3);
  assert.ok(getShopItemsByCategory('furniture').length >= 3);
  assert.equal(
    new Set(SHOP_ITEMS.map((i) => i.id)).size,
    SHOP_ITEMS.length,
    'shop item ids must be unique'
  );
});

test('purchaseShopItem deducts coins, records ownership, and rejects duplicates or insufficient coins', () => {
  const first = purchaseShopItem(DEFAULT_SHOP_STATE, 'outfit_sailor');
  assert.equal(first.ok, true);
  assert.equal(first.nextState.coins, DEFAULT_SHOP_STATE.coins - 180);
  assert.ok(first.nextState.ownedIds.includes('outfit_sailor'));

  const duplicate = purchaseShopItem(first.nextState, 'outfit_sailor');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.reason, 'already_owned');
  assert.equal(duplicate.nextState.coins, first.nextState.coins);

  const poorState = { ...DEFAULT_SHOP_STATE, coins: 40 };
  const cannotAfford = purchaseShopItem(poorState, 'outfit_sakura');
  assert.equal(cannotAfford.ok, false);
  assert.equal(cannotAfford.reason, 'insufficient_coins');
  assert.equal(cannotAfford.nextState.ownedIds.length, 0);
});

test('claimDailyReward grants star coins once per calendar day', () => {
  assert.equal(canClaimDailyReward(DEFAULT_SHOP_STATE, '2026-12-04'), true);
  const res1 = claimDailyReward(DEFAULT_SHOP_STATE, '2026-12-04');
  assert.equal(res1.claimed, true);
  assert.equal(res1.reward, DAILY_CHECKIN_REWARD);
  assert.equal(res1.nextState.coins, DEFAULT_SHOP_STATE.coins + DAILY_CHECKIN_REWARD);

  assert.equal(canClaimDailyReward(res1.nextState, '2026-12-04'), false);
  const res2 = claimDailyReward(res1.nextState, '2026-12-04');
  assert.equal(res2.claimed, false);
  assert.equal(res2.nextState.coins, res1.nextState.coins);

  assert.equal(canClaimDailyReward(res1.nextState, '2026-12-05'), true);
});

test('getOwnedReactionItems returns unlocked emoji reactions cleanly', () => {
  const afterBuy = purchaseShopItem(DEFAULT_SHOP_STATE, 'react_rocket').nextState;
  const unlocked = getOwnedReactionItems(afterBuy.ownedIds);
  assert.equal(unlocked.length, 1);
  assert.equal(unlocked[0].emoji, '🚀');
});
