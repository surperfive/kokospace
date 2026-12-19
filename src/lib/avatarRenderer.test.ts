import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_AVATAR as MAPS_DEFAULT_AVATAR } from '../data/maps';
import { DEFAULT_AVATAR as ROOM_DEFAULT_AVATAR } from './roomCore';
import { INK_COLOR, deriveChibiPalette, solveAvatarPose } from './avatarPose';
import {
  HAIRCAP_LAYOUT,
  PAPER_DOLL_ACCESSORY_IDS,
  PAPER_DOLL_EYE_IDS,
  PAPER_DOLL_HAIR_IDS,
  PAPER_DOLL_OUTFIT_IDS,
  getBodyPoseOffsetX,
  getHeadOffsetX,
  normalizeAccessoryId,
  normalizeHairId,
  recolorPixelByRegion,
  resolvePaperDollParts,
} from './avatarPaperDoll';

test('DEFAULT_AVATAR matches across maps.ts and roomCore.ts with exact urban character defaults', () => {
  assert.deepEqual(MAPS_DEFAULT_AVATAR, ROOM_DEFAULT_AVATAR);
  assert.equal(MAPS_DEFAULT_AVATAR.skinColor, '#FCE2D4');
  assert.equal(MAPS_DEFAULT_AVATAR.hairStyle, 'urban');
  assert.equal(MAPS_DEFAULT_AVATAR.hairColor, '#4B5066');
  assert.equal(MAPS_DEFAULT_AVATAR.eyeStyle, 'urban');
  assert.equal(MAPS_DEFAULT_AVATAR.outfitStyle, 'urban');
  assert.equal(MAPS_DEFAULT_AVATAR.outfitColor, '#24358E');
  assert.equal(MAPS_DEFAULT_AVATAR.accessory, 'cap');
});

test('deriveChibiPalette produces exact reference colors for classic avatar and harmonizes custom colors', () => {
  const defPal = deriveChibiPalette({
    ...MAPS_DEFAULT_AVATAR,
    hairStyle: 'bob',
    hairColor: '#FFE338',
    eyeStyle: 'rainbow',
    outfitStyle: 'pleated',
    outfitColor: '#4589E8',
  });
  assert.equal(defPal.ink, INK_COLOR);
  assert.equal(defPal.hairBase, '#FFE338');
  assert.equal(defPal.topBase, '#4589E8');
  assert.equal(defPal.skirtBase, '#9AD8FA');
  assert.equal(defPal.capFront, '#FFFFFF');
  assert.equal(defPal.capSide, '#366AD1');
});

test('solveAvatarPose keeps arms naturally downward in idle/walk and raises only when carrying', () => {
  const frontIdle = solveAvatarPose('down', 0, 0, 0, 0, false);
  assert.ok(frontIdle.leftArmRot > 0.3 && frontIdle.leftArmRot < 0.8);
  assert.ok(frontIdle.rightArmRot > 0.3 && frontIdle.rightArmRot < 0.8);

  const sideWalk = solveAvatarPose('left', 500, Math.PI * 0.5, 1, 0, false);
  assert.ok(sideWalk.sideNearLegRot > 0.4);
  assert.ok(sideWalk.sideFarLegRot < -0.4);
});

test('default urban avatar and classic user-layer avatar resolve cleanly across all 4 directions and walk frames', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const dirs = ['down', 'left', 'right', 'up'] as const;

  for (const dir of dirs) {
    for (const beat of [0, 140, 280, 420]) {
      const pIdle = resolvePaperDollParts(MAPS_DEFAULT_AVATAR, dir, false, false, false, beat);
      const pWalk = resolvePaperDollParts(MAPS_DEFAULT_AVATAR, dir, true, false, false, beat);
      assert.equal(pIdle.useUserBody, true);
      assert.equal(pIdle.useUserHairCap, true);
      assert.equal(pIdle.eyeOverlayUrl, null);
      assert.ok(pIdle.bodyUrl.includes('/packs/urban/body/'));
      assert.ok(pIdle.headUrl.includes('/packs/urban/head/'));
      assert.ok(pIdle.hairUrl.includes('/packs/urban/haircap/'));

      const classicCfg = { ...MAPS_DEFAULT_AVATAR, hairStyle: 'bob', eyeStyle: 'rainbow', outfitStyle: 'pleated' };
      const cIdle = resolvePaperDollParts(classicCfg, dir, false, false, false, beat);
      assert.ok(cIdle.bodyUrl.includes('/user-layers/body/'));
      assert.ok(cIdle.headUrl.includes('/user-layers/head/'));
      assert.ok(cIdle.hairUrl.includes('/user-layers/haircap/'));

      for (const url of [pIdle.bodyUrl, pWalk.bodyUrl, pIdle.headUrl, pIdle.hairUrl]) {
        const diskPath = path.join(publicDir, url.replace(/^\//, ''));
        assert.ok(fs.existsSync(diskPath), `Missing urban-layer PNG: ${diskPath}`);
      }
    }
  }

  for (const pack of ['urban', 'girl', 'aoi'] as const) {
    for (let i = 0; i < 4; i++) {
      assert.equal(
        fs.existsSync(path.join(publicDir, `assets/avatar-parts/packs/${pack}/body/back_walk_${i}.png`)),
        false,
        `Unexpected ${pack} back_walk_${i}.png`
      );
      assert.equal(
        fs.existsSync(path.join(publicDir, `assets/avatar-parts/packs/${pack}/body/front_walk_${i}.png`)),
        false,
        `Unexpected ${pack} front_walk_${i}.png`
      );
    }
    for (const dir of dirs) {
      const cfg = { ...MAPS_DEFAULT_AVATAR, hairStyle: pack, eyeStyle: pack, outfitStyle: pack };
      const pWalk = resolvePaperDollParts(cfg, dir, true, false, false, 0);
      assert.ok(
        pWalk.dir === 'left' || pWalk.dir === 'right',
        `Expected ${pack} walking dir to stay left/right, got ${pWalk.dir}`
      );
      assert.ok(!pWalk.bodyPose.startsWith('back_walk_') && !pWalk.bodyPose.startsWith('front_walk_'));
    }
  }
});

test('all swappable combinations and custom uploaded layer overrides resolve cleanly and exist on disk', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const dirs = ['down', 'left', 'right', 'up'] as const;

  for (const hairStyle of PAPER_DOLL_HAIR_IDS) {
    for (const eyeStyle of PAPER_DOLL_EYE_IDS) {
      for (const outfitStyle of PAPER_DOLL_OUTFIT_IDS) {
        for (const accessory of PAPER_DOLL_ACCESSORY_IDS) {
          const cfg = { ...MAPS_DEFAULT_AVATAR, hairStyle, eyeStyle, outfitStyle, accessory };
          for (const dir of dirs) {
            for (const isMoving of [false, true]) {
              const p = resolvePaperDollParts(cfg, dir, isMoving, false, false, 140);
              const urls = p.backHairUrl
                ? [p.bodyUrl, p.headUrl, p.hairUrl, p.backHairUrl]
                : [p.bodyUrl, p.headUrl, p.hairUrl];
              for (const url of urls) {
                const diskPath = path.join(publicDir, url.replace(/^\//, ''));
                assert.ok(fs.existsSync(diskPath), `Missing swappable PNG asset: ${diskPath}`);
              }
            }
          }
        }
      }
    }
  }

  // Custom uploaded PNG layer override takes priority cleanly
  const custom = resolvePaperDollParts(
    {
      ...MAPS_DEFAULT_AVATAR,
      customLayers: {
        body: 'data:image/png;base64,AAA',
        head: 'data:image/png;base64,BBB',
        hairCap: 'data:image/png;base64,CCC',
      },
    },
    'down',
    false,
    false,
    false,
    0
  );
  assert.equal(custom.hasCustomBody, true);
  assert.equal(custom.hasCustomHead, true);
  assert.equal(custom.hasCustomHairCap, true);
  assert.equal(custom.bodyUrl, 'data:image/png;base64,AAA');
  assert.equal(custom.headUrl, 'data:image/png;base64,BBB');
  assert.equal(custom.hairUrl, 'data:image/png;base64,CCC');

  // Legacy saved avatar IDs normalize cleanly to the new unified packs
  assert.equal(normalizeHairId('short'), 'punk');
  assert.equal(normalizeHairId('bun'), 'sailor');
  assert.equal(normalizeHairId('sidepart'), 'explorer');
  assert.equal(normalizeAccessoryId('glasses'), 'none');
});

test('selective pixel recoloring preserves dark outlines and white highlights while shifting hair, cap, skin, and outfit independently', () => {
  // Dark ink outline untouched
  assert.deepEqual(recolorPixelByRegion(35, 30, 41, 'haircap', '#FF7688', '#3EC495', 'bob'), [35, 30, 41]);
  // White cap front untouched
  assert.deepEqual(recolorPixelByRegion(252, 252, 252, 'haircap', '#FF7688', '#3EC495', 'bob'), [252, 252, 252]);
  // Yellow hair shifts to pink while blue cap shifts to emerald green on the SAME haircap layer
  const [hr, hg, hb] = recolorPixelByRegion(255, 227, 56, 'haircap', '#FF7688', '#3EC495', 'bob');
  assert.ok(hr > hg && hb > hg, `Expected pink hair rgb, got (${hr},${hg},${hb})`);
  const [cr, cg, cb] = recolorPixelByRegion(69, 137, 232, 'haircap', '#FF7688', '#3EC495', 'bob');
  assert.ok(cg > cr && cg > cb, `Expected green cap rgb, got (${cr},${cg},${cb})`);
  // Explorer orange hair shifts to blue while beige hat stays protected when outfitColor is default
  const [er, eg, eb] = recolorPixelByRegion(235, 118, 52, 'haircap', '#5894EE', '#4589E8', 'explorer');
  assert.ok(eb > er, `Expected blue-tinted explorer hair, got (${er},${eg},${eb})`);
  // Sakura pink hair shifts to sky blue while checkered bow gold squares stay protected
  const [sr, sg, sb] = recolorPixelByRegion(252, 195, 206, 'haircap', '#5894EE', '#4589E8', 'sakura');
  assert.ok(sb > sr, `Expected blue-tinted sakura hair, got (${sr},${sg},${sb})`);
  assert.deepEqual(recolorPixelByRegion(240, 160, 100, 'haircap', '#5894EE', '#4589E8', 'sakura'), [240, 160, 100]);
  // Sakura burgundy dress shifts to emerald green while pale blue-white socks stay untouched
  const [dr, dg, db] = recolorPixelByRegion(120, 62, 66, 'body', '#FCE2D4', '#3EC495', 'sakura');
  assert.ok(dg > dr && dg > db, `Expected green-tinted sakura dress, got (${dr},${dg},${db})`);

  // Girl lavender hair shifts to sky blue while neon-pink headset & hairclip accents stay protected
  const [ghr, ghg, ghb] = recolorPixelByRegion(235, 212, 242, 'haircap', '#5894EE', '#CFAAE6', 'girl');
  assert.ok(ghb > ghr, `Expected blue-tinted girl hair, got (${ghr},${ghg},${ghb})`);
  assert.deepEqual(recolorPixelByRegion(255, 127, 177, 'haircap', '#5894EE', '#CFAAE6', 'girl'), [255, 127, 177]);

  // Girl bright peach skin shifts to tan while rosy blush & purple eyes stay protected
  const [gsr, gsg, gsb] = recolorPixelByRegion(255, 232, 224, 'head', '#BA7B59', undefined, 'girl');
  assert.ok(gsr < 220 && gsr > gsg && gsg > gsb, `Expected tanned girl skin, got (${gsr},${gsg},${gsb})`);
  assert.deepEqual(recolorPixelByRegion(255, 208, 208, 'head', '#BA7B59', undefined, 'girl'), [255, 208, 208]);
  assert.deepEqual(recolorPixelByRegion(208, 144, 248, 'head', '#BA7B59', undefined, 'girl'), [208, 144, 248]);

  // Girl lavender romper/socks shift to emerald green while dark charcoal hoodie stays protected
  const [gor, gog, gob] = recolorPixelByRegion(207, 170, 230, 'body', '#FCE2D4', '#3EC495', 'girl');
  assert.ok(gog > gor && gog > gob, `Expected green-tinted girl outfit, got (${gor},${gog},${gob})`);
  assert.deepEqual(recolorPixelByRegion(70, 54, 72, 'body', '#FCE2D4', '#3EC495', 'girl'), [70, 54, 72]);

  // Aoi back hair layer resolves for front/left/right and clears on back view
  const aoiFront = resolvePaperDollParts(
    { ...MAPS_DEFAULT_AVATAR, hairStyle: 'aoi', eyeStyle: 'aoi', outfitStyle: 'aoi' },
    'down',
    false,
    false,
    false,
    0
  );
  assert.equal(aoiFront.backHairUrl, '/assets/avatar-parts/packs/aoi/haircap/front_back.png');
  const aoiLeft = resolvePaperDollParts(
    { ...MAPS_DEFAULT_AVATAR, hairStyle: 'aoi', eyeStyle: 'aoi', outfitStyle: 'aoi' },
    'left',
    false,
    false,
    false,
    0
  );
  assert.equal(aoiLeft.backHairUrl, '/assets/avatar-parts/packs/aoi/haircap/left_back.png');
  const aoiBack = resolvePaperDollParts(
    { ...MAPS_DEFAULT_AVATAR, hairStyle: 'aoi', eyeStyle: 'aoi', outfitStyle: 'aoi' },
    'up',
    false,
    false,
    false,
    0
  );
  assert.equal(aoiBack.backHairUrl, null);

  // Aoi ice-blue hair shifts to pink while pink ribbon and dark outline stay protected
  const [ahr, ahg, ahb] = recolorPixelByRegion(203, 224, 248, 'haircap', '#FF7688', '#7286FA', 'aoi');
  assert.ok(ahr > ahg && ahr > ahb, `Expected pink-tinted aoi hair, got (${ahr},${ahg},${ahb})`);
  assert.deepEqual(recolorPixelByRegion(222, 110, 162, 'haircap', '#5894EE', '#7286FA', 'aoi'), [222, 110, 162]);
  assert.deepEqual(recolorPixelByRegion(81, 97, 124, 'haircap', '#FF7688', '#7286FA', 'aoi'), [81, 97, 124]);

  // Aoi bright peach skin shifts to tan while crimson eyes & rosy blush stay protected
  const [asr, asg, asb] = recolorPixelByRegion(255, 236, 227, 'head', '#BA7B59', undefined, 'aoi');
  assert.ok(asr < 220 && asr > asg && asg > asb, `Expected tanned aoi skin, got (${asr},${asg},${asb})`);
  assert.deepEqual(recolorPixelByRegion(163, 55, 92, 'head', '#BA7B59', undefined, 'aoi'), [163, 55, 92]);
  assert.deepEqual(recolorPixelByRegion(255, 208, 204, 'head', '#BA7B59', undefined, 'aoi'), [255, 208, 204]);

  // Aoi cobalt bow & periwinkle shoes shift to emerald green while pure white sleeve highlights stay protected
  const [aor, aog, aob] = recolorPixelByRegion(114, 134, 250, 'body', '#FCE2D4', '#3EC495', 'aoi');
  assert.ok(aog > aor && aog > aob, `Expected green-tinted aoi bow, got (${aor},${aog},${aob})`);
  assert.deepEqual(recolorPixelByRegion(252, 252, 255, 'body', '#FCE2D4', '#3EC495', 'aoi'), [252, 252, 255]);
});

test('head, haircap, and body per-pose offsets lock all outfits and hairstyles onto the vertical centerline', () => {
  // Left/right haircap placements are exact horizontal mirrors for all hairstyles
  for (const hairId of PAPER_DOLL_HAIR_IDS) {
    assert.equal(
      HAIRCAP_LAYOUT[hairId].left.cx,
      -HAIRCAP_LAYOUT[hairId].right.cx,
      `Expected mirror symmetry for ${hairId} left/right cx`
    );
  }
  assert.equal(HAIRCAP_LAYOUT.urban.back.cx, 0);
  // Asymmetric back haircaps are compensated back to x = 0 (no ear/ribbon drift)
  assert.equal(HAIRCAP_LAYOUT.wuxia.back.cx, 6);
  assert.equal(HAIRCAP_LAYOUT.bob.back.cx, 6);
  assert.equal(HAIRCAP_LAYOUT.punk.back.cx, -6);
  assert.equal(HAIRCAP_LAYOUT.punkBandana.back.cx, -6);
  assert.equal(HAIRCAP_LAYOUT.sakura.back.cx, -2);

  // Asymmetric arm-swing walk frames receive opposite neck-center compensation
  assert.ok(getBodyPoseOffsetX('explorer', 'back_walk_2', 'up', true, false) < -4);
  assert.ok(getBodyPoseOffsetX('pleated', 'back_walk_1', 'up', true, false) > 4);
  assert.ok(getBodyPoseOffsetX('pleated', 'back_walk_2', 'up', true, false) < -4);
  assert.ok(getBodyPoseOffsetX('sakura', 'back_walk_2', 'up', true, false) < -4);
  assert.ok(getBodyPoseOffsetX('sakura', 'front_walk_3', 'down', true, false) > 4);
  assert.equal(getBodyPoseOffsetX('explorer', 'back_idle_0', 'up', false, false), 0.5);

  // Head view offsets keep front/back/side centered cleanly
  assert.equal(getHeadOffsetX('down'), 0);
  assert.equal(getHeadOffsetX('up'), 0.6);
  assert.ok(getHeadOffsetX('right') > 0 && getHeadOffsetX('left') < 0);
});

