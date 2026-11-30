import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_MAPS } from '../data/maps';
import {
  buildDepthRenderOrder,
  evalPropBaselineY,
  isActorBehindProp,
  isPointBlockedByObstacles,
} from './depthOcclusion';
import { npcPoseAt } from './npc';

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

test('forest-cinema registers background, screen frame overlay, and all 7 occlusion prop PNGs on disk', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'forest-cinema');
  assert.ok(map, 'forest-cinema map should exist');
  assert.equal(map.name, '森林露天影院');
  assert.ok(map.screenFrameOverlay?.src);
  assert.ok(map.occlusionProps && map.occlusionProps.length === 7);

  const publicDir = path.resolve(process.cwd(), 'public');
  const bgPath = path.join(publicDir, map.mapSvg!.replace(/^\//, ''));
  const framePath = path.join(publicDir, map.screenFrameOverlay!.src.replace(/^\//, ''));
  assert.ok(fs.existsSync(bgPath), `Missing map bg: ${bgPath}`);
  assert.ok(fs.existsSync(framePath), `Missing screen frame overlay: ${framePath}`);

  for (const prop of map.occlusionProps) {
    const diskPath = path.join(publicDir, prop.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing forest occlusion prop PNG: ${diskPath}`);
    assert.ok(prop.width > 180 && prop.height > 90);
  }
});

test('forest-cinema pairs ground-footprint collision with 2.5D depth occlusion for sofas, table, and cushions', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'forest-cinema')!;
  const sofaLeft = map.occlusionProps!.find((p) => p.id === 'sofa_left')!;
  const sofaRight = map.occlusionProps!.find((p) => p.id === 'sofa_right')!;
  const table = map.occlusionProps!.find((p) => p.id === 'coffee_table')!;
  const cushionTl = map.occlusionProps!.find((p) => p.id === 'cushion_tl')!;

  // Spawn point must be completely clear of obstacles
  assert.equal(isPointBlockedByObstacles(map.spawnPoint.x, map.spawnPoint.y, map), false);

  // Left angled sofa: blocked inside base, clear & deeply occluded behind backrest, clear & revealed in front
  assert.equal(isPointBlockedByObstacles(355, 1410, map), true);
  assert.equal(isPointBlockedByObstacles(355, 1358, map), false);
  assert.equal(isPointBlockedByObstacles(355, 1476, map), false);
  const behindSofaL = { id: 'p_sl_back', x: 355, footY: 1358 + 16 };
  const frontSofaL = { id: 'p_sl_front', x: 355, footY: 1476 + 16 };
  assert.equal(isActorBehindProp(behindSofaL, sofaLeft), true);
  assert.equal(isActorBehindProp(frontSofaL, sofaLeft), false);

  // Right angled sofa: mirrored occlusion & collision
  assert.equal(isPointBlockedByObstacles(1245, 1410, map), true);
  assert.equal(isPointBlockedByObstacles(1245, 1358, map), false);
  assert.equal(isPointBlockedByObstacles(1245, 1476, map), false);
  assert.equal(isActorBehindProp({ id: 'p_sr_back', x: 1245, footY: 1358 + 16 }, sofaRight), true);
  assert.equal(isActorBehindProp({ id: 'p_sr_front', x: 1245, footY: 1476 + 16 }, sofaRight), false);

  // Central coffee table + glowing lantern: blocked on tabletop/legs, clear & occluded behind lantern, clear & in front below
  assert.equal(isPointBlockedByObstacles(800, 1510, map), true);
  assert.equal(isPointBlockedByObstacles(800, 1440, map), false);
  assert.equal(isPointBlockedByObstacles(800, 1595, map), false);
  const behindTable = { id: 'p_tbl_back', x: 800, footY: 1440 + 16 };
  const frontTable = { id: 'p_tbl_front', x: 800, footY: 1595 + 16 };
  const order = buildDepthRenderOrder([frontTable, behindTable], map.occlusionProps!);
  const ids = order.map((e) => e.id);
  assert.ok(ids.indexOf('p_tbl_back') < ids.indexOf('coffee_table'));
  assert.ok(ids.indexOf('coffee_table') < ids.indexOf('p_tbl_front'));

  // Floor cushion: core blocked, behind occluded, in front revealed, seated renders on top
  assert.equal(isPointBlockedByObstacles(446, 1580, map), true);
  assert.equal(isPointBlockedByObstacles(446, 1540, map), false);
  assert.equal(isPointBlockedByObstacles(446, 1630, map), false);
  assert.equal(isActorBehindProp({ id: 'p_c_back', x: 446, footY: 1540 + 16 }, cushionTl), true);
  assert.equal(isActorBehindProp({ id: 'p_c_front', x: 446, footY: 1630 + 16 }, cushionTl), false);
  assert.equal(
    isActorBehindProp({ id: 'p_c_sit', x: 446, footY: 1575 + 16, isSitting: true, seatId: 'f5' }, cushionTl),
    false
  );
});

test('forest-cinema has continuous walkable aisles from stage spawn to front rug and boardwalk', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'forest-cinema')!;
  const step = 20;
  const cols = Math.ceil(map.worldWidth / step);
  const rows = Math.ceil(map.worldHeight / step);
  const startC = Math.round(map.spawnPoint.x / step);
  const startR = Math.round(map.spawnPoint.y / step);
  const targetC = Math.round(800 / step);
  const targetR = Math.round(1950 / step);

  const visited = new Uint8Array(cols * rows);
  const queue: number[] = [startR * cols + startC];
  visited[startR * cols + startC] = 1;
  let reached = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const c = cur % cols;
    const r = (cur / cols) | 0;
    if (c === targetC && r === targetR) {
      reached = true;
      break;
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const idx = nr * cols + nc;
      if (visited[idx]) continue;
      if (isPointBlockedByObstacles(nc * step, nr * step, map)) continue;
      visited[idx] = 1;
      queue.push(idx);
    }
  }
  assert.equal(reached, true, 'Player must be able to walk from stage spawn to front boardwalk');
});

test('forest-cinema NPC patrol route stays on walkable stage and behind-seating deck without hitting obstacles', () => {
  const map = BUILTIN_MAPS.find((m) => m.id === 'forest-cinema')!;
  for (let t = 0; t < 45_000; t += 1000) {
    const pose = npcPoseAt(t, 'forest-cinema');
    assert.equal(
      isPointBlockedByObstacles(pose.x, pose.y, map),
      false,
      `NPC hit obstacle at t=${t}ms (${pose.x.toFixed(1)}, ${pose.y.toFixed(1)})`
    );
  }
});

