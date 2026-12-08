import type { BiomeDefinition } from '../../engine/core/types';
import {
  D_COBBLE, D_FLOWER, D_SHROOM, D_TILE,
  G_BLOSSOM_TREE, G_BRAZIER_WALL, G_COTTAGE, G_GARDEN_HEDGE, G_GATEHOUSE,
  G_OAK_TREE, G_PINE_TREE, G_TEMPLE_ARCH, G_TOWER,
  P_FLAME, P_LANTERN, P_PILLAR,
  makeCircularLandmark, makeStage, spr,
} from './sprites';

const APPLE_TREE = spr(G_OAK_TREE, { O: '#1b1410', d: '#24521f', g: '#3c802d', l: '#6db844', h: '#a6de5b', f: '#e02f2b', y: '#ff7a6b', b: '#4d2b16', t: '#7d4a26' });
const HARVEST_BARN = spr(G_COTTAGE, { O: '#1b1410', p: '#8c2b23', P: '#c94538', l: '#ff7c66', w: '#d9b984', W: '#f5dfb0', s: '#9e7844', b: '#5c3419', t: '#8f552b', y: '#ffe678', g: '#4b852b' });
const PUMPKIN_HEDGE = spr(G_GARDEN_HEDGE, { O: '#1b1410', d: '#2c541f', g: '#49822d', l: '#7db543', f: '#ff8a24', y: '#ffc454', w: '#9c6234', W: '#cc8c4e', s: '#633a1b' });
const ABBEY_TOWER = spr(G_TOWER, { O: '#1b1410', s: '#9c7f52', S: '#cfb17a', L: '#f7e1b0', d: '#5c4628', g: '#d99824', G: '#ffe366', b: '#c95a2b', B: '#ffad47' });
const ABBEY_ARCH = spr(G_TEMPLE_ARCH, { O: '#1b1410', s: '#967a4e', S: '#cca972', L: '#f5deb0', g: '#cf8e23', G: '#ffe066', c: '#e6582e', C: '#ffbf52', v: '#4d822c' });
const SUNFLOWER_HEDGE = spr(G_GARDEN_HEDGE, { O: '#1b1410', d: '#2a571f', g: '#45852e', l: '#78ba47', f: '#f2b829', y: '#fff06e', w: '#946134', W: '#c4894d', s: '#5c3719' });
const CRIMSON_MAPLE = spr(G_BLOSSOM_TREE, { O: '#1b1410', d: '#781f1c', p: '#bf3b26', l: '#f06e2e', w: '#ffba52', b: '#472615', t: '#734124', h: '#9e5e36', g: '#5c4521' });
const AMBER_OAK = spr(G_OAK_TREE, { O: '#1b1410', d: '#783c17', g: '#b86323', l: '#e89635', h: '#ffd15c', f: '#e03b2b', y: '#fff078', b: '#4a2815', t: '#754323' });
const BRIAR_PINE = spr(G_PINE_TREE, { O: '#171210', d: '#292b1a', g: '#424727', l: '#636b38', L: '#8a914b', c: '#ffbe47', b: '#332017', t: '#543524' });
const HOLLOW_SHRINE = spr(G_TEMPLE_ARCH, { O: '#171210', s: '#4f463a', S: '#7d705c', L: '#ada087', g: '#b87226', G: '#ffbe47', c: '#3d7d38', C: '#87d457', v: '#3d702c' });
const BRIAR_HEDGE = spr(G_GARDEN_HEDGE, { O: '#171210', d: '#243018', g: '#3d4f25', l: '#627a38', f: '#e88b2e', y: '#ffd466', w: '#4f3524', W: '#755036', s: '#2e1d13' });
const CINDER_TOWER = spr(G_TOWER, { O: '#140c0a', s: '#47312c', S: '#6e4c44', L: '#9c7062', d: '#241614', g: '#d96b1c', G: '#ffd24d', b: '#b8251c', B: '#ff6a29' });
const CINDER_GATE = spr(G_GATEHOUSE, { O: '#140c0a', s: '#45302b', S: '#6b4940', L: '#996c5e', w: '#2e2221', W: '#54403e', g: '#ff8a24', G: '#ffe366', d: '#1c1211' });
const CINDER_BRAZIER = spr(G_BRAZIER_WALL, { O: '#140c0a', d: '#241614', s: '#47312c', S: '#704d44', r: '#cc291d', o: '#ff7b24', y: '#ffe354', w: '#fff8d6' });

const POST_HAMLET = spr(P_LANTERN, { O: '#1b1410', w: '#8a5229', W: '#bd7c42', y: '#ffd95e', g: '#548c32' });
const POST_ABBEY = spr(P_PILLAR, { O: '#1b1410', c: '#ffbd47', w: '#fff5bf', g: '#e6a82e', S: '#d9be8b', s: '#967c50' });
const POST_HOLLOW = spr(P_PILLAR, { O: '#171210', c: '#ff9e38', w: '#ffe899', g: '#5c4b32', S: '#594a3b', s: '#33281f' });
const POST_CINDER = spr(P_FLAME, { O: '#140c0a', d: '#291a17', s: '#593d35', r: '#d6291c', o: '#ff7b24', y: '#ffe354' });

const SUNFLOWER = spr(D_FLOWER, { O: '#1b1410', p: '#f2b829', w: '#fff06e', y: '#5c2e14', g: '#4d852c' });
const COBBLE_WARM = spr(D_COBBLE, { O: '#261b12', s: '#8f7d5e', S: '#c2ae88', L: '#e6d5b3' });
const ABBEY_TILE = spr(D_TILE, { O: '#261c12', s: '#9c8054', S: '#cfb380', g: '#ffe066' });
const AMBER_SHROOM = spr(D_SHROOM, { O: '#171210', c: '#ff9633', w: '#ffe699', s: '#594432' });
const CINDER_TILE = spr(D_TILE, { O: '#140c0a', s: '#3b2824', S: '#61423b', g: '#ff7b24' });

export const HARVEST_REALM: BiomeDefinition = {
  id: 'harvest_realm',
  name: 'Sunlit Harvest Realm',
  subtitle: 'Hamlet → Abbey → Briarwood → Hollow → Cinder Keep',
  difficultyRank: 2,
  difficultyLabel: 'Knight',
  sectors: 6,
  baseWallSpeed: 215,
  maxWallSpeed: 330,
  baseRotationSpeed: 0.78,
  ringSpacingScale: 0.95,
  reverseIntervalScale: 0.85,
  bpm: 134,
  unlockTimeSec: 62,
  stages: [
    makeStage('hr_hamlet', 'Millstone Hamlet', 'Stage 1 · Orchard Meadows', 0, 1.0, 0.95, 1, 'leaf',
      { groundInner: '#567329', groundOuter: '#3e571e', groundAccent: '#8fa349', horizonFog: '#2a3816', coreFill: '#3b2819', coreRim: '#f2c86b', wallFace: '#5e4322', wallHighlight: '#e8b34a', wallShadow: '#21150c', dividerColor: '#9c6333', particleColor: '#ffbe47', particleAltColor: '#e85648', uiAccent: '#f5be58', trailColor: '#ffe078' },
      [APPLE_TREE, HARVEST_BARN, PUMPKIN_HEDGE], POST_HAMLET,
      makeCircularLandmark('#e8cfa0', '#ad8a58', '#6b4f2b', '#1f649e', '#3ba7f0', '#8ae6ff', '#fff9d6'),
      [SUNFLOWER, COBBLE_WARM, SUNFLOWER]),
    makeStage('hr_abbey', 'Golden Abbey', 'Stage 2 · Sandstone Cloister', 10, 1.08, 1.04, 2, 'petal',
      { groundInner: '#786240', groundOuter: '#5c492e', groundAccent: '#b59765', horizonFog: '#3d2f1c', coreFill: '#473620', coreRim: '#ffe082', wallFace: '#a38352', wallHighlight: '#f7de9c', wallShadow: '#2b1e10', dividerColor: '#b89456', particleColor: '#ffe078', particleAltColor: '#f7a54a', uiAccent: '#ffd466', trailColor: '#ffea99' },
      [ABBEY_TOWER, ABBEY_ARCH, SUNFLOWER_HEDGE], POST_ABBEY,
      makeCircularLandmark('#fff0bf', '#d1aa5c', '#82632b', '#9c5216', '#e68c29', '#ffd466', '#fffbe0'),
      [ABBEY_TILE, COBBLE_WARM, SUNFLOWER]),
    makeStage('hr_briarwood', 'Autumn Briarwood', 'Stage 3 · Crimson Canopy', 22, 1.16, 1.14, 3, 'leaf',
      { groundInner: '#593d22', groundOuter: '#402a17', groundAccent: '#996436', horizonFog: '#29190d', coreFill: '#362112', coreRim: '#ffad54', wallFace: '#6e371f', wallHighlight: '#f29544', wallShadow: '#1f1009', dividerColor: '#8c4c26', particleColor: '#ff7733', particleAltColor: '#ffd24d', uiAccent: '#ff9247', trailColor: '#ffba66' },
      [CRIMSON_MAPLE, AMBER_OAK, PUMPKIN_HEDGE], POST_HAMLET,
      makeCircularLandmark('#e0b67e', '#9c7143', '#5c3f21', '#7a2b16', '#cf5c23', '#ffb047', '#fff2bd'),
      [SUNFLOWER, COBBLE_WARM, ABBEY_TILE]),
    makeStage('hr_hollow', 'Bramble Hollow', 'Stage 4 · Misty Ruin Trail', 35, 1.25, 1.24, 3, 'mist',
      { groundInner: '#363322', groundOuter: '#242217', groundAccent: '#665d3d', horizonFog: '#17150e', coreFill: '#242016', coreRim: '#e0aa5a', wallFace: '#453e29', wallHighlight: '#d9a452', wallShadow: '#12100a', dividerColor: '#5c4632', particleColor: '#f5b85d', particleAltColor: '#8fa354', uiAccent: '#e3ac56', trailColor: '#ffd280' },
      [BRIAR_PINE, HOLLOW_SHRINE, BRIAR_HEDGE], POST_HOLLOW,
      makeCircularLandmark('#a39475', '#6b5e47', '#3b3325', '#5c3e14', '#b87b23', '#ffcf66', '#fff5cc'),
      [AMBER_SHROOM, COBBLE_WARM, AMBER_SHROOM]),
    makeStage('hr_cinder_keep', 'Cinder Keep', 'Stage 5 · Scorched Citadel', 48, 1.34, 1.34, 4, 'ember',
      { groundInner: '#36211c', groundOuter: '#241411', groundAccent: '#6e3e32', horizonFog: '#170b09', coreFill: '#24120f', coreRim: '#ff8a47', wallFace: '#54332a', wallHighlight: '#ff8e47', wallShadow: '#120807', dividerColor: '#6e3b2e', particleColor: '#ff7b29', particleAltColor: '#ffe054', uiAccent: '#ff7f3b', trailColor: '#ffa852' },
      [CINDER_TOWER, CINDER_GATE, CINDER_BRAZIER], POST_CINDER,
      makeCircularLandmark('#9c7062', '#69473d', '#38221c', '#8c1a12', '#e6501e', '#ffc247', '#fff5cc'),
      [CINDER_TILE, COBBLE_WARM, CINDER_TILE]),
  ],
};
