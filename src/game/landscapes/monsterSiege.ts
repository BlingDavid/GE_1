import type { BiomeDefinition } from '../../engine/core/types';
import {
  D_COBBLE, D_SHROOM, D_TILE,
  G_BANNER_WALL, G_BRAZIER_WALL, G_GATEHOUSE, G_PINE_TREE, G_TOWER,
  P_FLAME, P_LANTERN, P_PILLAR,
  makeCircularLandmark, makeStage, spr,
} from './sprites';

const OUTPOST_PINE = spr(G_PINE_TREE, { O: '#121510', d: '#1e3824', g: '#2f5932', l: '#4f8a48', L: '#80ba63', c: '#d4eb88', b: '#402618', t: '#6b4027' });
const OUTPOST_GATE = spr(G_GATEHOUSE, { O: '#171314', s: '#5c5861', S: '#8f8996', L: '#c7c1cf', w: '#52301b', W: '#854e2c', g: '#e8aa3c', G: '#ffe073', d: '#211c24' });
const OUTPOST_BRAZIER = spr(G_BRAZIER_WALL, { O: '#140e12', d: '#261e29', s: '#4c4154', S: '#746680', r: '#c93424', o: '#ff852e', y: '#ffe666', w: '#fffbe0' });
const CRYPT_TOWER = spr(G_TOWER, { O: '#11121a', s: '#4b5263', S: '#7d879e', L: '#bec9de', d: '#222633', g: '#54e0c8', G: '#b8fff3', b: '#2b596b', B: '#59c7d9' });
const CRYPT_BANNER = spr(G_BANNER_WALL, { O: '#11121a', s: '#4a5163', S: '#7c869c', L: '#bac5db', r: '#286b66', R: '#49b8aa', g: '#b8fff3', d: '#232836' });
const WAR_SPIRE = spr(G_BANNER_WALL, { O: '#120d10', s: '#4f3840', S: '#7d5963', L: '#b8949e', r: '#9e261c', R: '#f05a28', g: '#ffd266', d: '#2b1e24' });
const OBSIDIAN_TOWER = spr(G_TOWER, { O: '#0a070d', s: '#2e273d', S: '#4e4466', L: '#796d94', d: '#171321', g: '#d92b3a', G: '#ff6e52', b: '#7a1220', B: '#e63946' });
const DRAGON_BRAZIER = spr(G_BRAZIER_WALL, { O: '#0c0608', d: '#211217', s: '#45232b', S: '#733b44', r: '#d9261c', o: '#ff7a24', y: '#ffe354', w: '#fffbe0' });

const POST_TORCH = spr(P_FLAME, { O: '#120c0e', d: '#2e2226', s: '#59444a', r: '#d63224', o: '#ff8529', y: '#ffe366' });
const POST_CRYPT = spr(P_PILLAR, { O: '#10141c', c: '#59ffe6', w: '#e0fff9', g: '#5c7280', S: '#7a8ea1', s: '#3e4d5c' });
const POST_CAMP = spr(P_LANTERN, { O: '#17100c', w: '#6e3f20', W: '#a66232', y: '#ffad42', g: '#593420' });

const BATTLE_COBBLE = spr(D_COBBLE, { O: '#1d1b18', s: '#5e564a', S: '#8c8170', L: '#b8ab96' });
const BONE_SHARD = spr(D_TILE, { O: '#151821', s: '#465061', S: '#8591a6', g: '#e6e2cf' });
const BLOOD_SHROOM = spr(D_SHROOM, { O: '#170d12', c: '#e04f3e', w: '#ffc9a6', s: '#4a2e33' });
const CALDERA_TILE = spr(D_TILE, { O: '#12090c', s: '#361f24', S: '#5c333b', g: '#ff7333' });

export const MONSTER_SIEGE: BiomeDefinition = {
  id: 'monster_siege',
  name: 'Monster Siege',
  subtitle: 'Goblins → Skeletons → Orcs → Dark Knights → Dragons',
  difficultyRank: 5,
  difficultyLabel: 'Siege',
  mode: 'creatures',
  sectors: 8,
  baseWallSpeed: 130,
  maxWallSpeed: 222,
  baseRotationSpeed: 0.28,
  ringSpacingScale: 1.15,
  reverseIntervalScale: 1.25,
  bpm: 138,
  unlockTimeSec: 248,
  stages: [
    makeStage('ms_goblins', 'Goblin Raid', 'Wave 1 · Citadel Courtyard', 0, 1.0, 0.85, 1, 'leaf',
      { groundInner: '#36302a', groundOuter: '#24201d', groundAccent: '#5e5144', horizonFog: '#171413', coreFill: '#241f1c', coreRim: '#e0b863', wallFace: '#3d592c', wallHighlight: '#8cc752', wallShadow: '#141210', dividerColor: '#7a512e', particleColor: '#ffb35c', particleAltColor: '#9ee05c', uiAccent: '#e6b85c', trailColor: '#ffd278' },
      [OUTPOST_PINE, OUTPOST_GATE, OUTPOST_BRAZIER], POST_CAMP,
      makeCircularLandmark('#c9bfa3', '#877d66', '#4d4638', '#386e33', '#61ba4e', '#b0f578', '#f5ffd9'),
      [BATTLE_COBBLE, BLOOD_SHROOM, BATTLE_COBBLE]),
    makeStage('ms_skeletons', 'Skeleton Horde', 'Wave 2 · Moonlit Crypt', 10, 1.1, 0.95, 2, 'mist',
      { groundInner: '#292f3b', groundOuter: '#1a1f29', groundAccent: '#4a556b', horizonFog: '#11141c', coreFill: '#1a1f29', coreRim: '#78f0dc', wallFace: '#485469', wallHighlight: '#b8d4e8', wallShadow: '#10141c', dividerColor: '#56647a', particleColor: '#78f5e0', particleAltColor: '#d9e3f0', uiAccent: '#75ebd8', trailColor: '#a8fff0' },
      [CRYPT_TOWER, CRYPT_BANNER, OUTPOST_GATE], POST_CRYPT,
      makeCircularLandmark('#cfd8e6', '#8593ab', '#465166', '#165e59', '#2eb8ad', '#85fff2', '#f0fffc'),
      [BONE_SHARD, BATTLE_COBBLE, BONE_SHARD]),
    makeStage('ms_orcs', 'Orc & Shadow Pack', 'Wave 3 · Torchlit Warcamp', 22, 1.2, 1.05, 2, 'ember',
      { groundInner: '#3b2b24', groundOuter: '#261b17', groundAccent: '#694a3c', horizonFog: '#1a110e', coreFill: '#261a16', coreRim: '#f09e48', wallFace: '#5e3c2e', wallHighlight: '#e08b4c', wallShadow: '#170d0a', dividerColor: '#75462c', particleColor: '#ff9242', particleAltColor: '#b56bff', uiAccent: '#f59c42', trailColor: '#ffbe66' },
      [WAR_SPIRE, OUTPOST_BRAZIER, OUTPOST_GATE], POST_TORCH,
      makeCircularLandmark('#d4baa1', '#91745c', '#4f3b2c', '#7a2b18', '#cf5825', '#ffab47', '#fff2cc'),
      [BATTLE_COBBLE, CALDERA_TILE, BLOOD_SHROOM]),
    makeStage('ms_dark_knights', 'Dark Knight Crusade', 'Wave 4 · Obsidian Bridge', 35, 1.32, 1.18, 3, 'ember',
      { groundInner: '#262133', groundOuter: '#171421', groundAccent: '#483f61', horizonFog: '#0e0b14', coreFill: '#181424', coreRim: '#e84858', wallFace: '#39304f', wallHighlight: '#a18ec9', wallShadow: '#0a0712', dividerColor: '#523447', particleColor: '#ff5263', particleAltColor: '#a38cff', uiAccent: '#f25767', trailColor: '#ff808d' },
      [OBSIDIAN_TOWER, WAR_SPIRE, CRYPT_BANNER], POST_TORCH,
      makeCircularLandmark('#9f96b8', '#635a7d', '#312b42', '#7d1222', '#d92b3d', '#ff7878', '#ffe8e8'),
      [CALDERA_TILE, BONE_SHARD, CALDERA_TILE]),
    makeStage('ms_dragons', "Dragon's Wrath", 'Wave 5 · Volcanic Caldera', 48, 1.44, 1.28, 4, 'ember',
      { groundInner: '#301d1f', groundOuter: '#1d1013', groundAccent: '#5e3333', horizonFog: '#14090b', coreFill: '#211114', coreRim: '#ffaa3b', wallFace: '#522024', wallHighlight: '#ff7b38', wallShadow: '#120608', dividerColor: '#782e24', particleColor: '#ff7a2e', particleAltColor: '#ffe359', uiAccent: '#ff8a36', trailColor: '#ffc252' },
      [DRAGON_BRAZIER, OBSIDIAN_TOWER, WAR_SPIRE], POST_TORCH,
      makeCircularLandmark('#b88976', '#784c3d', '#3d221b', '#a81c14', '#f25c1f', '#ffd242', '#fffbe0'),
      [CALDERA_TILE, CALDERA_TILE, BLOOD_SHROOM]),
  ],
};
