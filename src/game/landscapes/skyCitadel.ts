import type { BiomeDefinition } from '../../engine/core/types';
import {
  D_COBBLE, D_FLOWER, D_SPARKLE, D_TILE,
  G_BANNER_WALL, G_BLOSSOM_TREE, G_BRAZIER_WALL, G_CRYSTAL_SPIRE,
  G_GATEHOUSE, G_HYDRANGEA_WALL, G_TEMPLE_ARCH, G_TOWER,
  P_FLAME, P_PILLAR,
  makeCircularLandmark, makeStage, spr,
} from './sprites';

const CLOUD_HYDRANGEA = spr(G_HYDRANGEA_WALL, { O: '#21222e', b: '#2b78c7', B: '#5cb3ff', w: '#d4f2ff', g: '#2c6b32', G: '#55a649', s: '#948d75', S: '#d4ccb0', L: '#faf3da' });
const CLOUD_ARCH = spr(G_TEMPLE_ARCH, { O: '#242533', s: '#948d75', S: '#d6ceb3', L: '#fff8e3', g: '#c98e2a', G: '#ffe073', c: '#38b6ff', C: '#a8ecff', v: '#4c8f3b' });
const CLOUD_TOWER = spr(G_TOWER, { O: '#242533', s: '#948d75', S: '#d6ceb3', L: '#fff8e3', d: '#666050', g: '#cf9229', G: '#ffe073', b: '#2b8cd6', B: '#78e0ff' });
const ACRO_BRAZIER = spr(G_BRAZIER_WALL, { O: '#24232e', d: '#7d7660', s: '#b0a88c', S: '#e3dbc0', r: '#1f88c7', o: '#4dd4ff', y: '#c2f5ff', w: '#ffffff' });
const ACRO_BANNER = spr(G_BANNER_WALL, { O: '#24232e', s: '#999178', S: '#d6ceb2', L: '#fff7de', r: '#1f64b8', R: '#4da6ff', g: '#ffe066', d: '#6b6452' });
const SKY_BLOSSOM = spr(G_BLOSSOM_TREE, { O: '#1f2636', d: '#2466a8', p: '#4fa8f0', l: '#99dfff', w: '#f0fbff', b: '#8c8369', t: '#c9c0a3', h: '#f5edd0', g: '#4b9446' });
const GARDEN_ARCH = spr(G_TEMPLE_ARCH, { O: '#212633', s: '#87836c', S: '#c7c1a5', L: '#f5efd5', g: '#c78f28', G: '#ffe066', c: '#29b8e6', C: '#a3f2ff', v: '#3d8f3b' });
const STORM_PYLON = spr(G_CRYSTAL_SPIRE, { O: '#121624', d: '#1f548c', v: '#3896e0', l: '#8ce0ff', w: '#ffffff', s: '#3e4659', S: '#6d7894', c: '#ffe366' });
const STORM_TOWER = spr(G_TOWER, { O: '#121624', s: '#4c5469', S: '#7a849e', L: '#b0bad4', d: '#2a3040', g: '#d9a42b', G: '#ffea75', b: '#2678bf', B: '#73d9ff' });
const STORM_BANNER = spr(G_BANNER_WALL, { O: '#121624', s: '#4c5469', S: '#7c86a1', L: '#b5bfdb', r: '#224f8c', R: '#4da8f0', g: '#ffe366', d: '#2a3040' });
const AETHER_TOWER = spr(G_TOWER, { O: '#0f1221', s: '#353d5c', S: '#5a6899', L: '#f2d072', d: '#1d2238', g: '#d99e26', G: '#fff08a', b: '#1c8ce0', B: '#8cf0ff' });
const AETHER_GATE = spr(G_GATEHOUSE, { O: '#0f1221', s: '#353d5c', S: '#5d6b9c', L: '#f5d478', w: '#1c4f8c', W: '#3b94e6', g: '#f2b82e', G: '#fff08a', d: '#15192b' });
const AETHER_BRAZIER = spr(G_BRAZIER_WALL, { O: '#0f1221', d: '#1f243b', s: '#3c4569', S: '#6a78b0', r: '#1c78cc', o: '#4cd4ff', y: '#ffe875', w: '#ffffff' });

const POST_MARBLE = spr(P_PILLAR, { O: '#24232e', c: '#54e0ff', w: '#ffffff', g: '#f2c652', S: '#ded5b8', s: '#9c947b' });
const POST_STORM = spr(P_FLAME, { O: '#121624', d: '#2b3142', s: '#626c85', r: '#2480cc', o: '#6be0ff', y: '#fff3a1' });
const POST_AETHER = spr(P_PILLAR, { O: '#0f1221', c: '#73ecff', w: '#ffffff', g: '#ffe066', S: '#5c6b9c', s: '#2b3352' });

const CLOUD_PUFF = spr(D_COBBLE, { O: '#7ca9cf', s: '#c7e6ff', S: '#e8f6ff', L: '#ffffff' });
const IVORY_TILE = spr(D_TILE, { O: '#596a7a', s: '#bfb697', S: '#e8dfc0', g: '#ffd966' });
const BLUE_PETAL = spr(D_FLOWER, { O: '#2e4966', p: '#5cb8ff', w: '#e0f6ff', y: '#ffe066', g: '#4b9446' });
const SPARK_RUNE = spr(D_SPARKLE, { O: '#1c2438', v: '#59c8ff', w: '#ffffff', y: '#ffe366' });
const OBSIDIAN_TILE = spr(D_TILE, { O: '#0f1221', s: '#2d3554', S: '#4f5d8f', g: '#6be6ff' });

export const SKY_CITADEL: BiomeDefinition = {
  id: 'sky_citadel',
  name: 'Celestial Sky Citadel',
  subtitle: 'Cloudport → Acropolis → Sky Gardens → Stormspire → Aether Bastion',
  difficultyRank: 3,
  difficultyLabel: 'Warden',
  sectors: 7,
  baseWallSpeed: 248,
  maxWallSpeed: 372,
  baseRotationSpeed: 0.94,
  ringSpacingScale: 0.89,
  reverseIntervalScale: 0.72,
  bpm: 142,
  unlockTimeSec: 124,
  stages: [
    makeStage('sc_cloudport', 'Cloudport Terrace', 'Stage 1 · Ivory Sky Pier', 0, 1.0, 0.98, 2, 'cloud',
      { groundInner: '#6ba8db', groundOuter: '#4c88bf', groundAccent: '#ded4b1', horizonFog: '#3b6d9e', coreFill: '#b8aa84', coreRim: '#fff5d1', wallFace: '#c9bd99', wallHighlight: '#fff6d6', wallShadow: '#5e5645', dividerColor: '#d4b361', particleColor: '#ffffff', particleAltColor: '#8ae3ff', uiAccent: '#73d4ff', trailColor: '#a3ebff' },
      [CLOUD_HYDRANGEA, CLOUD_ARCH, CLOUD_TOWER], POST_MARBLE,
      makeCircularLandmark('#fff6d6', '#d6b663', '#8c6d2a', '#166bb5', '#3bc4ff', '#9ef2ff', '#ffffff'),
      [CLOUD_PUFF, IVORY_TILE, BLUE_PETAL]),
    makeStage('sc_acropolis', 'Marble Acropolis', 'Stage 2 · Golden Colonnade', 10, 1.09, 1.07, 2, 'sparkle',
      { groundInner: '#80a8cc', groundOuter: '#5982ab', groundAccent: '#ebd9a4', horizonFog: '#3c5e82', coreFill: '#c7b585', coreRim: '#ffe88a', wallFace: '#d4c69e', wallHighlight: '#fff9de', wallShadow: '#59503d', dividerColor: '#deb759', particleColor: '#ffe882', particleAltColor: '#78dfff', uiAccent: '#ffe078', trailColor: '#fff0a3' },
      [ACRO_BRAZIER, CLOUD_ARCH, ACRO_BANNER], POST_MARBLE,
      makeCircularLandmark('#fff8db', '#deb54e', '#8c681c', '#1863ad', '#38b6ff', '#a8f2ff', '#ffffff'),
      [IVORY_TILE, CLOUD_PUFF, BLUE_PETAL]),
    makeStage('sc_gardens', 'Windborne Gardens', 'Stage 3 · Hanging Sky Sanctuary', 22, 1.18, 1.16, 3, 'petal',
      { groundInner: '#4e919e', groundOuter: '#357080', groundAccent: '#a8d4b5', horizonFog: '#23505e', coreFill: '#6b9483', coreRim: '#e0f7d4', wallFace: '#a8b89c', wallHighlight: '#eef7d4', wallShadow: '#33473e', dividerColor: '#91b588', particleColor: '#8ee6ff', particleAltColor: '#b5f59d', uiAccent: '#7be8d0', trailColor: '#a3ffeb' },
      [GARDEN_ARCH, SKY_BLOSSOM, CLOUD_HYDRANGEA], POST_MARBLE,
      makeCircularLandmark('#edf7db', '#9eb88c', '#536947', '#13758c', '#33c4d6', '#a3f7ff', '#ffffff'),
      [BLUE_PETAL, CLOUD_PUFF, IVORY_TILE]),
    makeStage('sc_stormspire', 'Stormspire Causeway', 'Stage 4 · Thunder Bastion', 35, 1.27, 1.26, 4, 'mist',
      { groundInner: '#364963', groundOuter: '#243247', groundAccent: '#6b85a8', horizonFog: '#172130', coreFill: '#29354a', coreRim: '#8ce6ff', wallFace: '#576582', wallHighlight: '#a8dfff', wallShadow: '#121724', dividerColor: '#6d7c9c', particleColor: '#8ce6ff', particleAltColor: '#ffe366', uiAccent: '#73d4ff', trailColor: '#a8edff' },
      [STORM_PYLON, STORM_TOWER, STORM_BANNER], POST_STORM,
      makeCircularLandmark('#b8c7e0', '#6d7e9e', '#364159', '#164c8c', '#38a6f0', '#a8f2ff', '#fff8c2'),
      [SPARK_RUNE, CLOUD_PUFF, SPARK_RUNE]),
    makeStage('sc_aether_bastion', 'Aether Sovereign Bastion', 'Stage 5 · Gilded Sky Citadel', 48, 1.36, 1.36, 4, 'sparkle',
      { groundInner: '#212b4a', groundOuter: '#141b33', groundAccent: '#54669c', horizonFog: '#0c1021', coreFill: '#1a213d', coreRim: '#ffe073', wallFace: '#435182', wallHighlight: '#ffe378', wallShadow: '#0d101f', dividerColor: '#c7a042', particleColor: '#ffe366', particleAltColor: '#6be6ff', uiAccent: '#ffd966', trailColor: '#80ecff' },
      [AETHER_TOWER, AETHER_GATE, AETHER_BRAZIER], POST_AETHER,
      makeCircularLandmark('#fff0a8', '#d4a63b', '#755614', '#1652a8', '#38b0ff', '#a8f5ff', '#ffffff'),
      [OBSIDIAN_TILE, SPARK_RUNE, OBSIDIAN_TILE]),
  ],
};
