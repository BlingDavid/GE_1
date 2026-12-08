import type { BiomeDefinition } from '../../engine/core/types';
import {
  D_COBBLE, D_SHROOM, D_SPARKLE, D_TILE,
  G_BANNER_WALL, G_BLOSSOM_TREE, G_BRAZIER_WALL, G_CRYSTAL_SPIRE,
  G_OAK_TREE, G_SHROOM_WALL, G_TEMPLE_ARCH, G_TOWER, G_WEEPING_TREE,
  P_FLAME, P_PILLAR,
  makeCircularLandmark, makeStage, spr,
} from './sprites';

const GLADE_SHROOM = spr(G_SHROOM_WALL, { O: '#0e0b1c', s: '#2d2a47', S: '#56517d', L: '#8a82ba', c: '#1ea6d6', C: '#6cf0ff', w: '#e0fdff', v: '#9b59ff', V: '#dfbaff' });
const MOON_BLOSSOM = spr(G_BLOSSOM_TREE, { O: '#0f0a1f', d: '#3d2278', p: '#7b48cc', l: '#c28aff', w: '#f2e0ff', b: '#2b1e38', t: '#4f3863', h: '#785a94', g: '#1d4d54' });
const GLADE_ARCH = spr(G_TEMPLE_ARCH, { O: '#0f0b1f', s: '#333054', S: '#5e598c', L: '#9c95cc', g: '#7d52c9', G: '#d4a6ff', c: '#2ec8eb', C: '#9ef5ff', v: '#2a7873' });
const MOON_ARCH = spr(G_TEMPLE_ARCH, { O: '#0e0a1f', s: '#362e5c', S: '#655999', L: '#a89ce0', g: '#9c52e0', G: '#ebd1ff', c: '#54e3ff', C: '#d4fbff', v: '#593b94' });
const MOON_BRAZIER = spr(G_BRAZIER_WALL, { O: '#0e0a1f', d: '#231d3d', s: '#453c70', S: '#786cb0', r: '#6e2ec9', o: '#b366ff', y: '#f0c7ff', w: '#ffffff' });
const MOON_TOWER = spr(G_TOWER, { O: '#0e0a1f', s: '#3a335e', S: '#6c629e', L: '#b0a6e3', d: '#211c38', g: '#b88ae6', G: '#fff0a6', b: '#2498c9', B: '#78f2ff' });
const TWILIGHT_WEEP = spr(G_WEEPING_TREE, { O: '#0d091a', d: '#331c61', v: '#6432a8', l: '#a55eff', w: '#ebbdff', g: '#243c66', G: '#4b78b8', b: '#2b1e33', t: '#4d375c' });
const CRYSTAL_OAK = spr(G_OAK_TREE, { O: '#0d091a', d: '#2b1a59', g: '#542d99', l: '#8c54db', h: '#cf9cff', f: '#54e8ff', y: '#ffe680', b: '#2a1c36', t: '#4f3563' });
const AMETHYST_SPIRE = spr(G_CRYSTAL_SPIRE, { O: '#0f0a1f', d: '#4b2482', v: '#8446db', l: '#c98aff', w: '#f7e6ff', s: '#2e2b4a', S: '#534f7d', c: '#40e0ff' });
const CYAN_RIFT_SPIRE = spr(G_CRYSTAL_SPIRE, { O: '#0b0e1f', d: '#164d78', v: '#2694c9', l: '#6cf0ff', w: '#f0feff', s: '#2a2b4a', S: '#525582', c: '#c480ff' });
const ECLIPSE_TOWER = spr(G_TOWER, { O: '#090614', s: '#2b2242', S: '#4e3f73', L: '#9c82d4', d: '#171126', g: '#c9942b', G: '#ffe878', b: '#6b29b8', B: '#d48aff' });
const ECLIPSE_BANNER = spr(G_BANNER_WALL, { O: '#090614', s: '#2c2345', S: '#524278', L: '#9c82d4', r: '#591e94', R: '#a852ff', g: '#ffe066', d: '#181229' });
const ECLIPSE_BRAZIER = spr(G_BRAZIER_WALL, { O: '#090614', d: '#1b142e', s: '#382c57', S: '#624f8f', r: '#7d29d6', o: '#cf75ff', y: '#ffe880', w: '#ffffff' });

const POST_SHROOM = spr(P_PILLAR, { O: '#0e0b1c', c: '#54e8ff', w: '#e0fdff', g: '#8a52e0', S: '#56517d', s: '#2d2a47' });
const POST_MOON = spr(P_FLAME, { O: '#0e0a1f', d: '#251e42', s: '#52487d', r: '#7833cc', o: '#c478ff', y: '#f5deff' });
const POST_ECLIPSE = spr(P_FLAME, { O: '#090614', d: '#1e1633', s: '#48396e', r: '#8c2ee6', o: '#df85ff', y: '#ffe878' });

const CYAN_SHROOM = spr(D_SHROOM, { O: '#0e1129', c: '#3ad9ff', w: '#d4fcff', s: '#4c5985' });
const STARLIGHT = spr(D_SPARKLE, { O: '#0f0c24', v: '#b36eff', w: '#f5e0ff', y: '#ffd966' });
const MOON_PEBBLE = spr(D_COBBLE, { O: '#10152e', s: '#3d4573', S: '#6873ad', L: '#9ea8e0' });
const RUNE_TILE = spr(D_TILE, { O: '#101229', s: '#363a66', S: '#5e649e', g: '#54e8ff' });
const ECLIPSE_TILE = spr(D_TILE, { O: '#090614', s: '#251e3d', S: '#493c70', g: '#ffe066' });

export const MOON_DOMINION: BiomeDefinition = {
  id: 'moon_dominion',
  name: 'Moonlit Crystal Dominion',
  subtitle: 'Starlight Glade → Sanctuary → Violet Weald → Cavern → Eclipse Citadel',
  difficultyRank: 4,
  difficultyLabel: 'Sovereign',
  sectors: 8,
  baseWallSpeed: 282,
  maxWallSpeed: 420,
  baseRotationSpeed: 1.08,
  ringSpacingScale: 0.84,
  reverseIntervalScale: 0.62,
  bpm: 152,
  unlockTimeSec: 186,
  stages: [
    makeStage('md_glade', 'Starlight Glade', 'Stage 1 · Bioluminescent Turf', 0, 1.0, 1.0, 3, 'sparkle',
      { groundInner: '#182b47', groundOuter: '#101d33', groundAccent: '#365885', horizonFog: '#091121', coreFill: '#121933', coreRim: '#7ae8ff', wallFace: '#323c70', wallHighlight: '#7ae8ff', wallShadow: '#0a0d1c', dividerColor: '#5664a3', particleColor: '#54e8ff', particleAltColor: '#ffd966', uiAccent: '#75e6ff', trailColor: '#99f2ff' },
      [GLADE_SHROOM, MOON_BLOSSOM, GLADE_ARCH], POST_SHROOM,
      makeCircularLandmark('#8fd4eb', '#4d82a3', '#23425c', '#144d78', '#2eb4e6', '#8cf5ff', '#ffffff'),
      [CYAN_SHROOM, STARLIGHT, MOON_PEBBLE]),
    makeStage('md_sanctuary', 'Moonstone Sanctuary', 'Stage 2 · Crescent Courtyard', 10, 1.09, 1.09, 3, 'sparkle',
      { groundInner: '#21224d', groundOuter: '#151636', groundAccent: '#4c4d8c', horizonFog: '#0d0d24', coreFill: '#171538', coreRim: '#d2a6ff', wallFace: '#4b3b82', wallHighlight: '#d29eff', wallShadow: '#0d0a1f', dividerColor: '#755cb8', particleColor: '#ffd966', particleAltColor: '#c98aff', uiAccent: '#c48eff', trailColor: '#dbb3ff' },
      [MOON_ARCH, MOON_BRAZIER, MOON_TOWER], POST_MOON,
      makeCircularLandmark('#b8a8e6', '#7262a6', '#392e5e', '#4d1f8a', '#9647ff', '#e09eff', '#ffffff'),
      [RUNE_TILE, CYAN_SHROOM, STARLIGHT]),
    makeStage('md_weald', 'Twisted Violet Weald', 'Stage 3 · Twilight Groves', 22, 1.18, 1.18, 3, 'petal',
      { groundInner: '#211942', groundOuter: '#140f2e', groundAccent: '#523c85', horizonFog: '#0b071c', coreFill: '#181033', coreRim: '#d48eff', wallFace: '#4b2d7d', wallHighlight: '#d485ff', wallShadow: '#0b0717', dividerColor: '#7648ad', particleColor: '#cf85ff', particleAltColor: '#54e8ff', uiAccent: '#cf85ff', trailColor: '#e3adff' },
      [TWILIGHT_WEEP, CRYSTAL_OAK, GLADE_SHROOM], POST_MOON,
      makeCircularLandmark('#c49ee6', '#7a52a3', '#3e245c', '#571c87', '#a842e6', '#eba6ff', '#ffffff'),
      [STARLIGHT, CYAN_SHROOM, MOON_PEBBLE]),
    makeStage('md_cavern', 'Abyssal Crystal Cavern', 'Stage 4 · Amethyst Rift', 35, 1.28, 1.28, 4, 'sparkle',
      { groundInner: '#171c3d', groundOuter: '#0e1129', groundAccent: '#3d4a8a', horizonFog: '#07091a', coreFill: '#11142e', coreRim: '#75edff', wallFace: '#432e7d', wallHighlight: '#a38cff', wallShadow: '#09091a', dividerColor: '#694fb3', particleColor: '#54e8ff', particleAltColor: '#cf85ff', uiAccent: '#9c8cff', trailColor: '#75f0ff' },
      [AMETHYST_SPIRE, CYAN_RIFT_SPIRE, GLADE_SHROOM], POST_SHROOM,
      makeCircularLandmark('#a6b5eb', '#5b6ba8', '#2a335c', '#263899', '#5e7aff', '#b8d9ff', '#ffffff'),
      [RUNE_TILE, STARLIGHT, CYAN_SHROOM]),
    makeStage('md_eclipse_citadel', 'Eclipse Citadel', 'Stage 5 · Sovereign Moon Keep', 48, 1.38, 1.38, 4, 'ember',
      { groundInner: '#1c122e', groundOuter: '#100a1c', groundAccent: '#57367a', horizonFog: '#080412', coreFill: '#120a21', coreRim: '#ffe073', wallFace: '#3d2863', wallHighlight: '#df94ff', wallShadow: '#080512', dividerColor: '#784ca8', particleColor: '#ffe066', particleAltColor: '#d978ff', uiAccent: '#e396ff', trailColor: '#ffe885' },
      [ECLIPSE_TOWER, ECLIPSE_BANNER, ECLIPSE_BRAZIER], POST_ECLIPSE,
      makeCircularLandmark('#f2d98a', '#9c7838', '#4a3514', '#591a99', '#b84dff', '#f5b3ff', '#fffbe0'),
      [ECLIPSE_TILE, STARLIGHT, ECLIPSE_TILE]),
  ],
};
