import type { BiomeDefinition, PixelSpriteDefinition } from '../../engine/core/types';
import { makeCircularLandmark } from './landmarkHelper';

// ============================================================================
// STAGE 1: COTTAGE VILLAGE SPRITES (inspired by fullgarden.png & FaeFocus)
// ============================================================================

const VILLAGE_COTTAGE: PixelSpriteDefinition = {
  palette: {
    O: '#1a1312',
    p: '#5a388c',
    P: '#8e5cd1',
    l: '#c49eff',
    w: '#d9c8a9',
    W: '#f5ebd3',
    s: '#9e8b6c',
    b: '#5c361d',
    t: '#965c32',
    y: '#ffe270',
    g: '#3e8530',
  },
  grid: [
    '......OOOO......',
    '.....OPlPPO.....',
    '....OPlPPPpO....',
    '...OPlPPPPPpO...',
    '..OPlPPpPPpPpO..',
    '.OPlPpPPpPPpPpO.',
    'OPlppPPppPPppPpO',
    'OOppOOOOOOOOppOO',
    '.OOWWWOyyOWWWOO.',
    '.OWWWWOyyOWWWsO.',
    '.OWwsWOOOOOWssO.',
    '.OWwsWbtbbWsssO.',
    '.OWwsWbtbbWsssO.',
    '.OggWWbttbWWggO.',
    '.OggWWbttbWWggO.',
    '.OOOOOOOOOOOOOO.',
  ],
};

const VILLAGE_CHERRY_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#1d1219',
    d: '#8f305b',
    p: '#d95b91',
    l: '#ff96c2',
    w: '#ffe0ee',
    b: '#4d2b18',
    t: '#7d4927',
    h: '#a8693b',
    g: '#386e2b',
  },
  grid: [
    '.....OOOOOO.....',
    '...OOllwwllOO...',
    '..OllwwllppllO..',
    '.OllppwwllllppO.',
    '.OplllppllwwllO.',
    'OdlpppllllpplldO',
    'OdppddllllppdddO',
    'OdddppppppdddddO',
    '.OddddppddppddO.',
    '..OOddOOddOOdO..',
    '....OObtthOO....',
    '.....ObthbO.....',
    '.....ObthbO.....',
    '....OObttbOO....',
    '...OggbbbbggO...',
    '...OOOOOOOOOO...',
  ],
};

const VILLAGE_GARDEN_HEDGE: PixelSpriteDefinition = {
  palette: {
    O: '#171f13',
    d: '#235420',
    g: '#3e8530',
    l: '#76c449',
    f: '#ff9ec7',
    y: '#ffe36e',
    w: '#a66b38',
    W: '#d49557',
    s: '#663d1e',
  },
  grid: [
    '..OOOO....OOOO..',
    '.OlllfO..OlllyO.',
    'OllggllOOllggllO',
    'OggfgglgglggyggO',
    'OgddggllllggddgO',
    'OddggddggddggddO',
    '.OOdOOOOOOOOdOO.',
    '.OWwWOggggOWwWO.',
    'OOWwsOggggOswWOO',
    'OWWWWwWWWWwWWWWO',
    'OwwwwsssssswwwwO',
    '.OWwsOggggOswWO.',
    'OOWwsOddddOswWOO',
    'OWWWWwWWWWwWWWWO',
    'OssssssssssssssO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// STAGE 2: ROYAL KEEP & CASTLE SPRITES
// ============================================================================

const ROYAL_CASTLE_TOWER: PixelSpriteDefinition = {
  palette: {
    O: '#1a1a24',
    s: '#6e7280',
    S: '#a6acb8',
    L: '#dfe4ed',
    d: '#3e4252',
    g: '#d99e2b',
    G: '#ffe066',
    b: '#2b6cb0',
    B: '#59a6f0',
  },
  grid: [
    '..OO...OO...OO..',
    '.OLLOOOLLOOOLLO.',
    '.OSSSSSSSSSSSSO.',
    '.OssssssssssssO.',
    '..OLLLLLLLLLLO..',
    '..OLSSOOOOSSLO..',
    '..OSssObbOssSO..',
    '..OSsLObbOLsSO..',
    '..OSsLOBBOLsSO..',
    '..OSssOGGOssSO..',
    '..OSSSSOOSSSSO..',
    '..OSssSssSssSO..',
    '.OOLLLLLLLLLLOO.',
    '.OSSSSSSSSSSSSO.',
    '.OddddddddddddO.',
    '.OOOOOOOOOOOOOO.',
  ],
};

const ROYAL_GATEHOUSE: PixelSpriteDefinition = {
  palette: {
    O: '#1a1922',
    s: '#6a6e7d',
    S: '#a3a8b8',
    L: '#dce0eb',
    w: '#59361d',
    W: '#8c5830',
    g: '#f5c749',
    G: '#ffe885',
    d: '#282533',
  },
  grid: [
    'OOO..OOOOOO..OOO',
    'OLSOOLLSSLLOOLLO',
    'OSSOSSSSSSSSOSSO',
    'OssssssssssssssO',
    'OLLLSSSSSSSSLLLO',
    'OSssSOOOOOOSssSO',
    'OSsLOdwdwdwOLsSO',
    'OSsLOwWwWwWOLsSO',
    'OSsLOdwdwdwOLsSO',
    'OSsLOwWgGgWOLsSO',
    'OSsLOdwdwdwOLsSO',
    'OSssOwWwWwWOssSO',
    'OSSSOdwdwdwOSSSO',
    'OsssOwwwwwwOsssO',
    'OdddOddddddOdddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const ROYAL_BANNER_WALL: PixelSpriteDefinition = {
  palette: {
    O: '#1b1a24',
    s: '#6c707d',
    S: '#a5abb8',
    L: '#dfe3ed',
    r: '#26734d',
    R: '#42ab6e',
    g: '#f5c84c',
    d: '#3d404f',
  },
  grid: [
    'OO...OOOOOO...OO',
    'OLO.OLLSSLLO.OLO',
    'OSSOSSSSSSSSOSSO',
    'OssssssssssssssO',
    'OLLLSSggggSSLLLO',
    'OSssSOrrrrOSssSO',
    'OSsLSOrrgrOSLsSO',
    'OSsLSOrRgrOSLsSO',
    'OSsLSOrRgrOSLsSO',
    'OSsLSOrrgrOSLsSO',
    'OSssSOrrrrOSssSO',
    'OSSSSOOrROOSSSSO',
    'OSssSSSOOSSSssSO',
    'OSSSSSSSSSSSSSSO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// STAGE 3: SUNLIT BLOSSOM FOREST SPRITES
// ============================================================================

const WISTERIA_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#181024',
    d: '#4d2985',
    v: '#7d49c7',
    l: '#b785ff',
    w: '#e8d4ff',
    g: '#2e662b',
    G: '#559e40',
    b: '#4a2a19',
    t: '#784628',
  },
  grid: [
    '....OOOOOOOO....',
    '..OOggGGGGggOO..',
    '.OgGllwwllGGggO.',
    '.OllwwvvllwwllO.',
    'OdvvllvvllvvllvO',
    'OdvllvddvllvddvO',
    'OdvllvddvllvddvO',
    '.OdvlvddvllvddO.',
    '.OdvdvddvdvvddO.',
    '..OdvOObtdOdvO..',
    '..Odv.ObtO.OdO..',
    '...O..ObtO..O...',
    '.....ObttbO.....',
    '....OObttbOO....',
    '...OggbbbbggO...',
    '...OOOOOOOOOO...',
  ],
};

const EMERALD_OAK_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#141e12',
    d: '#1f4d20',
    g: '#357a2e',
    l: '#63b342',
    h: '#a2e060',
    f: '#ff9ec7',
    y: '#ffe36e',
    b: '#4a2b17',
    t: '#7a4a28',
  },
  grid: [
    '....OOOOOOOO....',
    '..OOllhhhhllOO..',
    '.OllhhllgglhhlO.',
    '.OlhggllflggllO.',
    'OdggllhhllgglldO',
    'OdgllgddgllggddO',
    'OddgggyggllgdddO',
    'OdddggddggdddddO',
    '.OddddgddddgddO.',
    '..OOddOObdOOdO..',
    '....OObtthOO....',
    '.....ObttbO.....',
    '.....ObttbO.....',
    '....OObttbOO....',
    '...OddbbbbddO...',
    '...OOOOOOOOOO...',
  ],
};

// ============================================================================
// STAGE 4: WHISPERING DARK FOREST SPRITES
// ============================================================================

const DARK_PINE_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#0b0e14',
    d: '#122926',
    g: '#1d453d',
    l: '#326b5c',
    c: '#6be3c3',
    b: '#291c18',
    t: '#473028',
  },
  grid: [
    '.......OO.......',
    '......OllO......',
    '.....OlgglO.....',
    '....OlgddglO....',
    '...OllgddgllO...',
    '..OlggddddgglO..',
    '...OggddddggO...',
    '..OllggddggllO..',
    '.Olgcddddddcglo.'.replace('o', 'O'),
    '..OggddddddggO..',
    '.OllggddddggllO.',
    'OlggddddddddgglO',
    '.OOddddbbddddOO.',
    '....OObtthOO....'.replace('h', 'b'),
    '....ObbttbbO....',
    '....OOOOOOOO....',
  ],
};

const LANTERN_DEAD_OAK: PixelSpriteDefinition = {
  palette: {
    O: '#0c0b12',
    d: '#241c29',
    b: '#3d3042',
    h: '#5e4c63',
    g: '#1c3b36',
    y: '#7cf5d0',
    w: '#e0fff6',
  },
  grid: [
    '..OO......OO....',
    '.ObhO....OhbO...',
    '..ObhO..OhbO....',
    '...ObhOOhbO.OO..',
    '....ObhhbO.OyO..',
    '..OO.ObbO.OywO..',
    '.ObhOObbO.OyyO..',
    '..ObbbhhbO.OO...',
    '....ObbhbO......',
    '....OdbhbO......',
    '....OdbbbO......',
    '...OdbbhbbO.....',
    '..OgdbbhbbgO....',
    '.OggddbbbddgO...',
    '.OggddddddggO...',
    '.OOOOOOOOOOOO...',
  ],
};

const SHADOW_BRIAR_WALL: PixelSpriteDefinition = {
  palette: {
    O: '#0b0d14',
    d: '#172926',
    g: '#294d45',
    l: '#467a6b',
    t: '#3b2c3d',
    c: '#6ef2cc',
    w: '#d9fff3',
  },
  grid: [
    '.OO...OOOO...OO.',
    'OllO.OlgclO.OllO',
    'OgdlOlgwwglOldgO',
    'OddlgglgglgglddO',
    'OtdgddllllggddtO',
    'OdtggddddddggtdO',
    'OddtgglgglggtddO',
    'OtdggddddddggdtO',
    'OdggddtddtddggdO',
    'OggdtddddtdggddO',
    'OdtddddttddddtdO',
    'OddtddddddddtddO',
    'OtdggddddddggdtO',
    'OddddddddddddddO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// STAGE 5: DARK LORD'S FORTRESS SPRITES
// ============================================================================

const OBSIDIAN_FORTRESS_TOWER: PixelSpriteDefinition = {
  palette: {
    O: '#0a070d',
    d: '#1d1824',
    s: '#362e42',
    S: '#574c66',
    r: '#b8252a',
    R: '#ff5247',
    y: '#ffbe47',
  },
  grid: [
    '.O....OOOO....O.',
    'OSO..OSSSSO..OSO',
    'OsSO.OSssSO.OSsO',
    'OsSOOOssssOOOsSO',
    'OSSSSSSSSSSSSSSO',
    'OssssssssssssssO',
    'OSddSOOOOOOSddSO',
    'OSdSOryyyyrOSdSO',
    'OSdSOrRyyRrOSdSO',
    'OSdSOrrrrrrOSdSO',
    'OSddSOOOOOOSddSO',
    'OSssSddddddSssSO',
    'OSSSSddddddSSSSO',
    'OssssssssssssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const CRIMSON_BANNER_RAMPART: PixelSpriteDefinition = {
  palette: {
    O: '#0a070d',
    d: '#1e1924',
    s: '#3a3245',
    S: '#5c516b',
    r: '#9e1924',
    R: '#eb3b44',
    g: '#f5b83d',
  },
  grid: [
    'OO...OOOOOO...OO',
    'OSO.OSSSSSSO.OSO',
    'OsSOOssssssOOSsO',
    'OssssssssssssssO',
    'OSSSSSggggSSSSSO',
    'OSddSOrrrrOSddSO',
    'OSdSSOrrgrOSsdSO',
    'OSdSSOrRgrOSsdSO',
    'OSdSSOrRgrOSsdSO',
    'OSdSSOrrgrOSsdSO',
    'OSddSOrrrrOSddSO',
    'OSSSSOOrROOSSSSO',
    'OssssSSOOSSssssO',
    'OssssssssssssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const FLAMING_BRAZIER_RAMPART: PixelSpriteDefinition = {
  palette: {
    O: '#0a070d',
    d: '#1c1724',
    s: '#383042',
    S: '#594e69',
    r: '#c92e24',
    o: '#ff7b29',
    y: '#ffe366',
    w: '#fff9d6',
  },
  grid: [
    '.......OO.......',
    '......OyoO......',
    '.....Oywyro.....'.replace('o', 'O'),
    '....OoywyyoO....',
    '....OrooooyO....',
    '...OOrroorrOO...',
    '..OSSSSSSSSSSO..',
    '..OssssssssssO..',
    '.OOSSSddddSSSOO.',
    'OSSSSddddddSSSSO',
    'OSssSddddddSssSO',
    'OSsSSddddddSSsSO',
    'OSssSddddddSssSO',
    'OssssssssssssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// DIVIDER POSTS & GROUND SCATTER
// ============================================================================

const VILLAGE_POST: PixelSpriteDefinition = {
  palette: { O: '#1c120d', w: '#8a522a', W: '#bd7c44', y: '#ffe36e', g: '#4b8f38' },
  grid: [
    '...OOOO...',
    '..OyyyyO..',
    '..OyyyyO..',
    '..OOOOOO..',
    '..OWWWwO..',
    '.OgWwwWgO.',
    '.OgWwwWgO.',
    '..OwwwwO..',
    '..OggggO..',
    '..OOOOOO..',
  ],
};

const CASTLE_TORCH_POST: PixelSpriteDefinition = {
  palette: { O: '#181822', s: '#6d7282', S: '#b2b8c7', o: '#ff8a2b', y: '#ffe66d' },
  grid: [
    '...OOOO...',
    '..OoyyoO..',
    '..OoyyoO..',
    '..OOOOOO..',
    '..OSSSSO..',
    '..OSssSO..',
    '..OSssSO..',
    '..OSSSSO..',
    '.OssssssO.',
    '.OOOOOOOO.',
  ],
};

const DARK_FOREST_POST: PixelSpriteDefinition = {
  palette: { O: '#0a0c12', s: '#353242', c: '#6cf0cc', w: '#e3fff7', d: '#1d2429' },
  grid: [
    '...OOOO...',
    '..OcwwcO..',
    '..OccccO..',
    '..OOOOOO..',
    '...OdsO...',
    '...OdsO...',
    '...OdsO...',
    '..OddssO..',
    '..OddddO..',
    '..OOOOOO..',
  ],
};

const FORTRESS_FLAME_POST: PixelSpriteDefinition = {
  palette: { O: '#0a070d', d: '#251e2e', s: '#4c4159', r: '#d62b2b', o: '#ff8426', y: '#ffe366' },
  grid: [
    '....OO....',
    '...OyoO...',
    '..OoyyoO..',
    '..OrrorO..',
    '.OOssssOO.',
    '..OsddsO..',
    '..OsddsO..',
    '..OssssO..',
    '.OddddddO.',
    '.OOOOOOOO.',
  ],
};

const FLOWER_PINK: PixelSpriteDefinition = {
  palette: { O: '#1c2b17', p: '#ff9ec7', w: '#fff0f7', y: '#ffe066', g: '#4b8f38' },
  grid: ['..OpO..', '.OpwpO.', 'OpwywpO', '.OpwpO.', '..OgO..', '.OgggO.', '..OOO..'],
};

const COBBLESTONE: PixelSpriteDefinition = {
  palette: { O: '#263820', s: '#7d7863', S: '#b5ae94', L: '#d9d2b8' },
  grid: ['.OOOOO.', 'OLLSSSO', 'OLSSSSO', 'OSSSSsO', 'OsssssO', '.OOOOO.', '.......'],
};

const CASTLE_TILE: PixelSpriteDefinition = {
  palette: { O: '#232630', s: '#6e7382', S: '#aeb4c4', g: '#f2c752' },
  grid: ['.OOOOO.', 'OSSSSSO', 'OSSgSSO', 'OsssssO', '.OOOOO.', '.......', '.......'],
};

const DARK_SHROOM: PixelSpriteDefinition = {
  palette: { O: '#0c1017', c: '#54e0ba', w: '#d9fff4', s: '#3d4d4a' },
  grid: ['.OOOOO.', 'OcwwwcO', 'OcccccO', '..OsO..', '..OsO..', '..OOO..', '.......'],
};

const EMBER_ROCK: PixelSpriteDefinition = {
  palette: { O: '#0e0a12', d: '#2c2433', r: '#e03b2b', y: '#ffbe47' },
  grid: ['.OOOOO.', 'OddrddO', 'OdrrydO', 'OdddddO', '.OOOOO.', '.......', '.......'],
};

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
    {
      id: 'ek_village',
      name: 'Cottage Village',
      subtitle: 'Stage 1 · Meadow Hamlet',
      startTimeSec: 0,
      speedMultiplier: 1.0,
      rotationMultiplier: 0.92,
      minMazeTier: 1,
      ambientParticle: 'petal',
      palette: {
        groundInner: '#367031',
        groundOuter: '#275726',
        groundAccent: '#639e45',
        horizonFog: '#1c3b20',
        coreFill: '#244024',
        coreRim: '#e0c689',
        wallFace: '#3d6e2e',
        wallHighlight: '#9ad660',
        wallShadow: '#162916',
        dividerColor: '#915c33',
        particleColor: '#ff9ec7',
        particleAltColor: '#ffe278',
        uiAccent: '#94db63',
        trailColor: '#b7f584',
      },
      art: {
        wallProps: [VILLAGE_COTTAGE, VILLAGE_CHERRY_TREE, VILLAGE_GARDEN_HEDGE],
        dividerPost: VILLAGE_POST,
        landmarkFrames: makeCircularLandmark('#ded4b4', '#9c9278', '#615a48', '#1b5f96', '#339ce6', '#7ce0ff', '#ffffff'),
        groundProps: [FLOWER_PINK, COBBLESTONE, FLOWER_PINK],
      },
    },
    {
      id: 'ek_castle',
      name: 'Royal Keep',
      subtitle: 'Stage 2 · Stone Courtyard',
      startTimeSec: 10,
      speedMultiplier: 1.08,
      rotationMultiplier: 1.02,
      minMazeTier: 2,
      ambientParticle: 'leaf',
      palette: {
        groundInner: '#47505c',
        groundOuter: '#353c47',
        groundAccent: '#7d8594',
        horizonFog: '#232833',
        coreFill: '#2e333d',
        coreRim: '#f0cf73',
        wallFace: '#7a808f',
        wallHighlight: '#d9dfe8',
        wallShadow: '#1c1f29',
        dividerColor: '#8a8f9e',
        particleColor: '#f5d273',
        particleAltColor: '#78d195',
        uiAccent: '#f2cf6d',
        trailColor: '#ffe68a',
      },
      art: {
        wallProps: [ROYAL_CASTLE_TOWER, ROYAL_GATEHOUSE, ROYAL_BANNER_WALL],
        dividerPost: CASTLE_TORCH_POST,
        landmarkFrames: makeCircularLandmark('#f5e5b8', '#c7a454', '#7a6128', '#1e548f', '#3c8be0', '#87d1ff', '#fff9d6'),
        groundProps: [CASTLE_TILE, COBBLESTONE, CASTLE_TILE],
      },
    },
    {
      id: 'ek_forest',
      name: 'Blossom Forest',
      subtitle: 'Stage 3 · Enchanted Canopy',
      startTimeSec: 22,
      speedMultiplier: 1.15,
      rotationMultiplier: 1.12,
      minMazeTier: 2,
      ambientParticle: 'petal',
      palette: {
        groundInner: '#24592c',
        groundOuter: '#194022',
        groundAccent: '#488747',
        horizonFog: '#122e1c',
        coreFill: '#1a3622',
        coreRim: '#c9e6a8',
        wallFace: '#27592a',
        wallHighlight: '#80cc62',
        wallShadow: '#102414',
        dividerColor: '#754b2a',
        particleColor: '#ff96c2',
        particleAltColor: '#c28fff',
        uiAccent: '#7be088',
        trailColor: '#a8f59d',
      },
      art: {
        wallProps: [VILLAGE_CHERRY_TREE, EMERALD_OAK_TREE, WISTERIA_TREE],
        dividerPost: VILLAGE_POST,
        landmarkFrames: makeCircularLandmark('#c9d4b4', '#859472', '#4c593e', '#1a6661', '#2ea89c', '#7ef2df', '#ffffff'),
        groundProps: [FLOWER_PINK, COBBLESTONE, FLOWER_PINK],
      },
    },
    {
      id: 'ek_dark_forest',
      name: 'Whispering Dark Forest',
      subtitle: 'Stage 4 · Lantern Thicket',
      startTimeSec: 35,
      speedMultiplier: 1.24,
      rotationMultiplier: 1.22,
      minMazeTier: 3,
      ambientParticle: 'mist',
      palette: {
        groundInner: '#182b2c',
        groundOuter: '#101d21',
        groundAccent: '#2f5452',
        horizonFog: '#091117',
        coreFill: '#101c21',
        coreRim: '#75dec2',
        wallFace: '#1c3b38',
        wallHighlight: '#67ccb0',
        wallShadow: '#080e12',
        dividerColor: '#3c3647',
        particleColor: '#7ef2d4',
        particleAltColor: '#487a78',
        uiAccent: '#69dec0',
        trailColor: '#88fae0',
      },
      art: {
        wallProps: [DARK_PINE_TREE, LANTERN_DEAD_OAK, SHADOW_BRIAR_WALL],
        dividerPost: DARK_FOREST_POST,
        landmarkFrames: makeCircularLandmark('#758c8a', '#445959', '#223033', '#12594a', '#28a88c', '#78ffe0', '#e8fff9'),
        groundProps: [DARK_SHROOM, COBBLESTONE, DARK_SHROOM],
      },
    },
    {
      id: 'ek_enemy_castle',
      name: "Dark Lord's Fortress",
      subtitle: 'Stage 5 · Obsidian Siege',
      startTimeSec: 48,
      speedMultiplier: 1.34,
      rotationMultiplier: 1.32,
      minMazeTier: 4,
      ambientParticle: 'ember',
      palette: {
        groundInner: '#281f29',
        groundOuter: '#1b141f',
        groundAccent: '#54384a',
        horizonFog: '#120a12',
        coreFill: '#1a121c',
        coreRim: '#ff7052',
        wallFace: '#3d3047',
        wallHighlight: '#ff7552',
        wallShadow: '#0a070d',
        dividerColor: '#59333d',
        particleColor: '#ff7738',
        particleAltColor: '#ffcf54',
        uiAccent: '#ff7152',
        trailColor: '#ff9654',
      },
      art: {
        wallProps: [OBSIDIAN_FORTRESS_TOWER, CRIMSON_BANNER_RAMPART, FLAMING_BRAZIER_RAMPART],
        dividerPost: FORTRESS_FLAME_POST,
        landmarkFrames: makeCircularLandmark('#7a6c85', '#4c4157', '#261f2e', '#8c1a1a', '#e34922', '#ffb73b', '#fff5cc'),
        groundProps: [EMBER_ROCK, CASTLE_TILE, EMBER_ROCK],
      },
    },
  ],
};
