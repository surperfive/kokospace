import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_MAPS } from '../data/maps';
import {
  buildDepthRenderOrder,
  evalPropBaselineY,
  isActorBehindProp,
} from './depthOcclusion';

test('sunset-rooftop registers all 7 occlusion prop PNGs and every asset exists on disk', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'sunset-rooftop');
  assert.ok(map && map.occlusionProps && map.occlusionProps.length === 7);
  const publicDir = path.resolve(process.cwd(), 'public');
  for (const prop of map.occlusionProps) {
    const diskPath = path.join(publicDir, prop.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing occlusion prop PNG: ${diskPath}`);
    assert.ok(prop.width > 100 && prop.height > 80);
  }
});

test('angled sofa sortLine occludes players behind either side and reveals players in front simultaneously', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'sunset-rooftop')!;
  const sofaLeft = map.occlusionProps!.find((p) => p.id === 'sofa_left')!;
  assert.ok(sofaLeft);

  // Baseline slopes upward toward the right armrest
  assert.ok(evalPropBaselineY(sofaLeft, 150) > evalPropBaselineY(sofaLeft, 620));

  // Player A stands behind the left backrest (footY=1305 < ~1336)
  // Player B stands right in front of the right armrest (footY=1270 >= ~1255)
  const behindLeft = { id: 'p_behind', x: 180, footY: 1305 };
  const frontRight = { id: 'p_front', x: 630, footY: 1270 };

  assert.equal(isActorBehindProp(behindLeft, sofaLeft), true);
  assert.equal(isActorBehindProp(frontRight, sofaLeft), false);

  const order = buildDepthRenderOrder([behindLeft, frontRight], [sofaLeft]);
  const ids = order.map((e) => e.id);
  // Painter's order: p_behind first, then sofa_left on top of p_behind, then p_front on top of sofa_left!
  assert.ok(ids.indexOf('p_behind') < ids.indexOf('sofa_left'));
  assert.ok(ids.indexOf('sofa_left') < ids.indexOf('p_front'));
});

test('sitting on a sofa or floor cushion renders the player in front of that prop', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'sunset-rooftop')!;
  const sofaLeft = map.occlusionProps!.find((p) => p.id === 'sofa_left')!;
  const cushionTl = map.occlusionProps!.find((p) => p.id === 'cushion_tl')!;

  const seatedOnSofa = { id: 'p_sit_sofa', x: 370, footY: 1220, isSitting: true, seatId: 'm1' };
  const standingBehindSofa = { id: 'p_stand', x: 370, footY: 1220, isSitting: false, seatId: null };
  assert.equal(isActorBehindProp(seatedOnSofa, sofaLeft), false);
  assert.equal(isActorBehindProp(standingBehindSofa, sofaLeft), true);

  const seatedOnCushion = { id: 'p_sit_cush', x: 440, footY: 1406, isSitting: true, seatId: 'm5' };
  assert.equal(isActorBehindProp(seatedOnCushion, cushionTl), false);
});

test('coffee table occludes actors behind the glowing lantern and reveals actors standing in front', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'sunset-rooftop')!;
  const table = map.occlusionProps!.find((p) => p.id === 'coffee_table')!;
  assert.ok(table);

  const behindTable = { id: 'p_back', x: 800, footY: 1242 };
  const frontTable = { id: 'p_front', x: 800, footY: 1412 };

  const order = buildDepthRenderOrder([frontTable, behindTable], map.occlusionProps!);
  const ids = order.map((e) => e.id);
  assert.ok(ids.indexOf('p_back') < ids.indexOf('coffee_table'));
  assert.ok(ids.indexOf('coffee_table') < ids.indexOf('p_front'));
});
