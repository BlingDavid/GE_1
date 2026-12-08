import type { BiomeDefinition } from '../../engine/core/types';
import {
  D_COBBLE, D_FLOWER, D_SHROOM, D_TILE,
  G_BANNER_WALL, G_BLOSSOM_TREE, G_BRAZIER_WALL, G_COTTAGE, G_GARDEN_HEDGE,
  G_GATEHOUSE, G_OAK_TREE, G_PINE_TREE, G_TOWER, G_WEEPING_TREE,
  P_FLAME, P_LANTERN, P_PILLAR,
  makeCircularLandmark, makeStage, spr,
} from './sprites';

const VILLAGE_COTTAGE = spr(G_COTTAGE, { O: '#1a1312', p: '#5a388c', P: '#8e5cd1', l: '#c49eff', w: '#d9c8a9', W: '#f5ebd3', s: '#9e8b6c', b: '#5c361d', t: '#965c32', y: '#ffe270', g: '#3e8530' });
const CHERRY_TREE = spr(G_BLOSSOM_TREE, { O: '#1d1219', d: '#8f305b', p: '#d95b91', l: '#ff96c2', w: '#ffe0ee', b: '#4d2b18', t: '#7d4927', h: '#a8693b', g: '#386e2b' });
const VILLAGE_HEDGE = spr(G_GARDEN_HEDGE, { O: '#171f13', d: '#235420', g: '#3e8530', l: '#76c449', f: '#ff9ec7', y: '#ffe36e', w: '#a66b38', W: '#d49557', s: '#663d1e' });
const ROYAL_TOWER = spr(G_TOWER, { O: '#1a1a24', s: '#6e7280', S: '#a6acb8', L: '#dfe4ed', d: '#3e4252', g: '#d99e2b', G: '#ffe066', b: '#2b6cb0', B: '#59a6f0' });
const ROYAL_GATE = spr(G_GATEHOUSE, { O: '#1a1922', s: '#6a6e7d', S: '#a3a8b8', L: '#dce0eb', w: '#59361d', W: '#8c5830', g: '#f5c749', G: '#ffe885', d: '#282533' });
const ROYAL_BANNER = spr(G_BANNER_WALL, { O: '#1b1a24', s: '#6c707d', S: '#a5abb8', L: '#dfe3ed', r: '#26734d', R: '#42ab6e', g: '#f5c84c', d: '#3d404f' });
const WISTERIA = spr(G_WEEPING_TREE, { O: '#181024', d: '#4d2985', v: '#7d49c7', l: '#b785ff', w: '#e8d4ff', g: '#2e662b', G: '#559e40', b: '#4a2a19', t: '#784628' });
const EMERALD_OAK = spr(G_OAK_TREE, { O: '#141e12', d: '#1f4d20', g: '#357a2e', l: '#63b342', h: '#a2e060', f: '#ff9ec7', y: '#ffe36e', b: '#4a2b17', t: '#7a4a28' });
const DARK_PINE = spr(G_PINE_TREE, { O: '#0b0e14', d: '#122926', g: '#1d453d', l: '#326b5c', L: '#4d9c86', c: '#6be3c3', b: '#291c18', t: '#473028' });
const TWILIGHT_OAK = spr(G_OAK_TREE, { O: '#0c0b12', d: '#172926', g: '#23423d', l: '#38635a', h: '#5a8f82', f: '#7cf5d0', y: '#e0fff6', b: '#241c29', t: '#47364f' });
const SHADOW_HEDGE = spr(G_GARDEN_HEDGE, { O: '#0b0d14', d: '#142422', g: '#21403b', l: '#396960', f: '#6ef2cc', y: '#d9fff3', w: '#3b2c3d', W: '#5c465e', s: '#211824' });
const DARK_TOWER = spr(G_TOWER, { O: '#0a070d', s: '#362e42', S: '#574c66', L: '#7a6c8c', d: '#1d1824', g: '#d9782b', G: '#ffbe47', b: '#9e1c22', B: '#ff5247' });
const DARK_BANNER = spr(G_BANNER_WALL, { O: '#0a070d', s: '#3a3245', S: '#5c516b', L: '#827494', r: '#9e1924', R: '#eb3b44', g: '#f5b83d', d: '#1e1924' });
const DARK_BRAZIER = spr(G_BRAZIER_WALL, { O: '#0a070d', d: '#1c1724', s: '#383042', S: '#594e69', r: '#c92e24', o: '#ff7b29', y: '#ffe366', w: '#fff9d6' });

const POST_VILLAGE = spr(P_LANTERN, { O: '#1c120d', w: '#8a522a', W: '#bd7c44', y: '#ffe36e', g: '#4b8f38' });
const POST_CASTLE = spr(P_PILLAR, { O: '#181822', c: '#ff9638', w: '#fff0a6', g: '#f2c752', S: '#b2b8c7', s: '#6d7282' });
const POST_DARK = spr(P_PILLAR, { O: '#0a0c12', c: '#6cf0cc', w: '#e3fff7', g: '#3d5e59', S: '#445259', s: '#222b30' });
const POST_FORT = spr(P_FLAME, { O: '#0a070d', d: '#251e2e', s: '#4c4159', r: '#d62b2b', o: '#ff8426', y: '#ffe366' });

const FLOWER_PINK = spr(D_FLOWER, { O: '#1c2b17', p: '#ff9ec7', w: '#fff0f7', y: '#ffe066', g: '#4b8f38' });
const COBBLE = spr(D_COBBLE, { O: '#263820', s: '#7d7863', S: '#b5ae94', L: '#d9d2b8' });
const CASTLE_TILE = spr(D_TILE, { O: '#232630', s: '#6e7382', S: '#aeb4c4', g: '#f2c752' });
const DARK_SHROOM = spr(D_SHROOM, { O: '#0c1017', c: '#54e0ba', w: '#d9fff4', s: '#3d4d4a' });
const EMBER_TILE = spr(D_TILE, { O: '#0e0a12', s: '#2c2433', S: '#4c3e57', g: '#ff6a33' });

export const EMERALD_KINGDOM: BiomeDefinition = {
  id: 'emerald_kingdom',
  name: 'Emerald Kingdom',
  subtitle: 'Village → Castle → Forest → Dark Forest → Fortress',
  difficultyRank: 1,
  difficultyLabel: 'Apprentice',
  sectors: 6,
  baseWallSpeed: 178,
  maxWallSpeed: 285,
  baseRotationSpeed: 0.62,
  ringSpacingScale: 1.04,
  reverseIntervalScale: 1.0,
  bpm: 124,
  unlockTimeSec: 0,
  stages: [
    makeStage('ek_village', 'Cottage Village', 'Stage 1 · Meadow Hamlet', 0, 1.0, 0.92, 1, 'petal',
      { groundInner: '#367031', groundOuter: '#275726', groundAccent: '#639e45', horizonFog: '#1c3b20', coreFill: '#244024', coreRim: '#e0c689', wallFace: '#3d6e2e', wallHighlight: '#9ad660', wallShadow: '#162916', dividerColor: '#915c33', particleColor: '#ff9ec7', particleAltColor: '#ffe278', uiAccent: '#94db63', trailColor: '#b7f584' },
      [VILLAGE_COTTAGE, CHERRY_TREE, VILLAGE_HEDGE], POST_VILLAGE,
      makeCircularLandmark('#ded4b4', '#9c9278', '#615a48', '#1b5f96', '#339ce6', '#7ce0ff', '#ffffff'),
      [FLOWER_PINK, COBBLE, FLOWER_PINK]),
    makeStage('ek_castle', 'Royal Keep', 'Stage 2 · Stone Courtyard', 10, 1.08, 1.02, 2, 'leaf',
      { groundInner: '#47505c', groundOuter: '#353c47', groundAccent: '#7d8594', horizonFog: '#232833', coreFill: '#2e333d', coreRim: '#f0cf73', wallFace: '#7a808f', wallHighlight: '#d9dfe8', wallShadow: '#1c1f29', dividerColor: '#8a8f9e', particleColor: '#f5d273', particleAltColor: '#78d195', uiAccent: '#f2cf6d', trailColor: '#ffe68a' },
      [ROYAL_TOWER, ROYAL_GATE, ROYAL_BANNER], POST_CASTLE,
      makeCircularLandmark('#f5e5b8', '#c7a454', '#7a6128', '#1e548f', '#3c8be0', '#87d1ff', '#fff9d6'),
      [CASTLE_TILE, COBBLE, CASTLE_TILE]),
    makeStage('ek_forest', 'Blossom Forest', 'Stage 3 · Enchanted Canopy', 22, 1.15, 1.12, 2, 'petal',
      { groundInner: '#24592c', groundOuter: '#194022', groundAccent: '#488747', horizonFog: '#122e1c', coreFill: '#1a3622', coreRim: '#c9e6a8', wallFace: '#27592a', wallHighlight: '#80cc62', wallShadow: '#102414', dividerColor: '#754b2a', particleColor: '#ff96c2', particleAltColor: '#c28fff', uiAccent: '#7be088', trailColor: '#a8f59d' },
      [CHERRY_TREE, EMERALD_OAK, WISTERIA], POST_VILLAGE,
      makeCircularLandmark('#c9d4b4', '#859472', '#4c593e', '#1a6661', '#2ea89c', '#7ef2df', '#ffffff'),
      [FLOWER_PINK, COBBLE, FLOWER_PINK]),
    makeStage('ek_dark_forest', 'Whispering Dark Forest', 'Stage 4 · Lantern Thicket', 35, 1.24, 1.22, 3, 'mist',
      { groundInner: '#182b2c', groundOuter: '#101d21', groundAccent: '#2f5452', horizonFog: '#091117', coreFill: '#101c21', coreRim: '#75dec2', wallFace: '#1c3b38', wallHighlight: '#67ccb0', wallShadow: '#080e12', dividerColor: '#3c3647', particleColor: '#7ef2d4', particleAltColor: '#487a78', uiAccent: '#69dec0', trailColor: '#88fae0' },
      [DARK_PINE, TWILIGHT_OAK, SHADOW_HEDGE], POST_DARK,
      makeCircularLandmark('#758c8a', '#445959', '#223033', '#12594a', '#28a88c', '#78ffe0', '#e8fff9'),
      [DARK_SHROOM, COBBLE, DARK_SHROOM]),
    makeStage('ek_enemy_castle', "Dark Lord's Fortress", 'Stage 5 · Obsidian Siege', 48, 1.34, 1.32, 4, 'ember',
      { groundInner: '#281f29', groundOuter: '#1b141f', groundAccent: '#54384a', horizonFog: '#120a12', coreFill: '#1a121c', coreRim: '#ff7052', wallFace: '#3d3047', wallHighlight: '#ff7552', wallShadow: '#0a070d', dividerColor: '#59333d', particleColor: '#ff7738', particleAltColor: '#ffcf54', uiAccent: '#ff7152', trailColor: '#ff9654' },
      [DARK_TOWER, DARK_BANNER, DARK_BRAZIER], POST_FORT,
      makeCircularLandmark('#7a6c85', '#4c4157', '#261f2e', '#8c1a1a', '#e34922', '#ffb73b', '#fff5cc'),
      [EMBER_TILE, CASTLE_TILE, EMBER_TILE]),
  ],
};
