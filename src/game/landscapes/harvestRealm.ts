import type { BiomeDefinition, PixelSpriteDefinition } from '../../engine/core/types';
import { makeCircularLandmark } from './landmarkHelper';

// ============================================================================
// STAGE 1: MILLSTONE HAMLET SPRITES (inspired by fullgarden.png & FaeFocus)
// ============================================================================

const HAMLET_APPLE_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#234f1e',
    g: '#3b7d2c',
    l: '#6db540',
    h: '#a6de5b',
    r: '#c92a2a',
    R: '#ff5247',
    w: '#ffccd0',
    b: '#4d2b16',
    t: '#7d4a26',
    k: '#a86b3a',
  },
  grid: [
    '....OOOOOOOO....',
    '..OOllhhhhllOO..',
    '.OllhRwhgllhhlO.',
    '.OlhgRRgglRwhlO.',
    'OdgllrrlllRRgldO',
    'OdRwlggllgrrgddO',
    'OdRRgglRwlggdddO',
    'OdrrddgRRgdddddO',
    '.OddddgrrdddgdO.',
    '..OOddOObdOOdO..',
    '....OObttkOO....',
    '.....ObtkbO.....',
    '.....ObtkbO.....',
    '....OObttbOO....',
    '...OggbbbbggO...',
    '...OOOOOOOOOO...',
  ],
};

const HAMLET_TIMBER_BARN: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    r: '#8c2d19',
    R: '#c94c2c',
    p: '#eb7b4b',
    w: '#d9c096',
    W: '#f5e4c1',
    b: '#4f2c17',
    t: '#854e29',
    k: '#b87642',
    y: '#ffe066',
    h: '#d99e30',
  },
  grid: [
    '......OOOO......',
    '.....ORpRRO.....',
    '....ORpRRRrO....',
    '...ORpRRRRRrO...',
    '..ORpRRrRRrRrO..',
    '.ORpRrRRrRRrRrO.',
    'ORprrRRrrRRrrRrO',
    'OOrrOOOOOOOOrrOO',
    '.OObWWOyyOWWbOO.',
    '.ObWWWOyyOWWWbO.',
    '.ObbbbOOOObbbbO.',
    '.ObWWOktktOWWbO.',
    '.ObWWOtkktOWWbO.',
    '.OhyhOktktOhyhO.',
    '.OhhhOtkktOhhhO.',
    '.OOOOOOOOOOOOOO.',
  ],
};

const HAMLET_PUMPKIN_FENCE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    s: '#5c341a',
    w: '#8f552b',
    W: '#c48147',
    h: '#c78c28',
    H: '#f5ca56',
    y: '#fff099',
    d: '#a63e14',
    p: '#e86f1c',
    P: '#ff9d3b',
    g: '#3f822b',
    l: '#72ba45',
  },
  grid: [
    '..OOO......OOO..',
    '.OWwWO....OWwWO.',
    'OOWwsOOOOOOswWOO',
    'OWWWWwWWWWwWWWWO',
    'OwwwwsssssswwwwO',
    '.OWwsOhyyHOswWO.',
    '.OWwsOHHHhOswWO.',
    'OOWwsOhHHhOswWOO',
    'OWWWwOOlgOOwWWWO',
    'OsssOOpPPpOOsssO',
    '.OglOpPpPpPOlgO.',
    'OpPPpOpPpPpOpPPO',
    'OpPpPOpPpPpOpPpO',
    'OdpPPOdpPpPOdpdO',
    '.OdddOOddddOdddO',
    '.OOOOOOOOOOOOOO.',
  ],
};

// ============================================================================
// STAGE 2: GOLDEN ABBEY SPRITES
// ============================================================================

const ABBEY_BELL_TOWER: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#755733',
    s: '#a8824c',
    S: '#d6b072',
    L: '#f5dc9f',
    g: '#c78a1e',
    G: '#ffd24c',
    w: '#fff5bf',
    k: '#2b1e14',
  },
  grid: [
    '.......OO.......',
    '......OGwO......',
    '.....OGGGgO.....',
    '....OLLSSLLO....',
    '...OSSSSSSSSO...',
    '..OLLLSOOSLLLO..',
    '..OSsSOkkOSsSO..',
    '..OSsOkGGkOsSO..',
    '..OSsOkGwGOsSO..',
    '..OSsOkggkOsSO..',
    '..OSSSSOOSSSSO..',
    '..OSssSssSssSO..',
    '.OOLLLLLLLLLLOO.',
    '.OSSSSSSSSSSSSO.',
    '.OddddddddddddO.',
    '.OOOOOOOOOOOOOO.',
  ],
};

const ABBEY_STAINED_ARCH: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#735632',
    s: '#a6804b',
    S: '#d4ae70',
    L: '#f5dba0',
    r: '#d93b3b',
    y: '#ffd94a',
    b: '#3b82d9',
    c: '#7ce0ff',
    w: '#fff8d6',
  },
  grid: [
    '..OOOOOOOOOOOO..',
    '.OLLSSSSSSSSLLO.',
    'OSSSSOOOOOOSSSSO',
    'OSssOObwwbOOssSO',
    'OSsLObryyrbOLsSO',
    'OSsLOrywwyrOLsSO',
    'OSsLObyccybOLsSO',
    'OSsLOObccOOOLsSO',
    'OSssOOrbyrOOssSO',
    'OSsLOOrbyrOOLsSO',
    'OSsLOOyccyOOLsSO',
    'OSssOOrbyrOOssSO',
    'OSSSSOOOOOOSSSSO',
    'OSSSSSSSSSSSSSSO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const ABBEY_SUNFLOWER_HEDGE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#274d1f',
    g: '#417a2e',
    l: '#72b545',
    y: '#ffcf33',
    Y: '#fff085',
    c: '#5c3114',
    s: '#9e7a46',
    S: '#d4ae70',
    L: '#f5dca2',
  },
  grid: [
    '..OOOO....OOOO..',
    '.OyYYyO..OyYYyO.',
    'OyYccYyOOyYccYyO',
    'OyyccyyllyyccyyO',
    'OglyylglgglyylgO',
    'OgddggllllggddgO',
    'OddggddggddggddO',
    '.OOdOOOOOOOOdOO.',
    'OLLLSSSSSSSSLLLO',
    'OSSSSSSSSSSSSSSO',
    'OSssSssSSssSssSO',
    'OSsSSssSSssSSsSO',
    'OSSSSSSSSSSSSSSO',
    'OssssssssssssssO',
    'OssssssssssssssO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// STAGE 3: AUTUMN BRIARWOOD SPRITES
// ============================================================================

const BRIAR_CRIMSON_MAPLE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#6e161a',
    r: '#b52824',
    R: '#eb4d34',
    o: '#ff8a47',
    y: '#ffcf66',
    b: '#422414',
    t: '#704124',
    k: '#9c5f36',
  },
  grid: [
    '.....OOOOOO.....',
    '...OOooyyooOO...',
    '..OoyRRoRRooyO..',
    '.OoRRooRRoRRooO.',
    '.ORooRRddRRoRRO.',
    'OdRRrRRooRRrRRdO',
    'OdrRRddRRddRRddO',
    'OdddrrrrrrrrdddO',
    '.OddddrrddrrddO.',
    '..OOddOObdOOdO..',
    '....OObttkOO....',
    '.....ObtkbO.....',
    '.....ObtkbO.....',
    '....OObttbOO....',
    '...OrrbbbbrrO...',
    '...OOOOOOOOOO...',
  ],
};

const BRIAR_AMBER_OAK: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#783c12',
    a: '#ba681c',
    g: '#eb9d28',
    y: '#ffd24c',
    w: '#fff2a6',
    b: '#422414',
    t: '#704124',
    k: '#9c5f36',
  },
  grid: [
    '....OOOOOOOO....',
    '..OOyywwwwyyOO..',
    '.OyywwyyggyywwO.',
    '.OywggyyayggyyO.',
    'OdggyywwyyggyydO',
    'OdgyygddgyyggddO',
    'OddgggaggyygdddO',
    'OdddggddggdddddO',
    '.OddddgddddgddO.',
    '..OOddOObdOOdO..',
    '....OObttkOO....',
    '.....ObtkbO.....',
    '.....ObtkbO.....',
    '....OObttbOO....',
    '...OaabbbbaaO...',
    '...OOOOOOOOOO...',
  ],
};

const BRIAR_PUMPKIN_HEDGE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#632415',
    r: '#a84220',
    o: '#de7326',
    y: '#ffba42',
    p: '#e86a17',
    P: '#ff9d3b',
    s: '#943510',
    g: '#487028',
  },
  grid: [
    '..OOOO....OOOO..',
    '.OooyyO..OyyooO.',
    'OoorroOOOOorrooO',
    'OrroooroooroorrO',
    'OrddrooyyoorrddO',
    'OddrrodrroorrddO',
    'OdrddOOggOOddrdO',
    'OdddOOpPPpOOdddO',
    'OrdOOpPpPpPOOdO.',
    'OggOpPpPpPpPOggO',
    'OpPPpOpPpPpOpPPO',
    'OpPpPOpPpPpOpPpO',
    'OspPPOspPpPOspsO',
    'OssssOssssOssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// STAGE 4: BRAMBLE HOLLOW SPRITES
// ============================================================================

const HOLLOW_BRIAR_THICKET: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#26291d',
    g: '#3f4a2e',
    l: '#677848',
    b: '#4a3228',
    t: '#755240',
    a: '#e68422',
    y: '#ffd257',
  },
  grid: [
    '.OO...OOOO...OO.',
    'OllO.OlgyO..OllO',
    'OgdlOlgayglOldgO',
    'OddlgglgglgglddO',
    'OtbgddllllggdbtO',
    'ObtggddddddggtbO',
    'OddtgglgglggtddO',
    'OtbggddayddggbtO',
    'OdggddbddbddggdO',
    'OggdbddddbdggddO',
    'ObtddddttddddtbO',
    'OddbddddddddbddO',
    'OtbggddddddggbtO',
    'OddddddddddddddO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const HOLLOW_RUINED_SHRINE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#36322b',
    s: '#5c5549',
    S: '#8c8372',
    L: '#b8ae9a',
    m: '#3a592b',
    M: '#668f42',
    a: '#e6721e',
    y: '#ffcf4d',
    w: '#fff7c2',
  },
  grid: [
    '..OOO..OOOO.....',
    '.OMmLOOLLLLOO...',
    'OMmmLSSSSSSSSO..',
    'OmmSSOOOOOOSSSO.',
    'OSssOOddddOOssSO',
    'OSsLOOdyydOOLsSO',
    'OSsLOOywyyOOLsSO',
    'OSsLOOaaayOOLsSO',
    'OSssOOddddOOssSO',
    'OmSSOOddddOOSmSO',
    'OmmSssddddssSMmO',
    'OmmSSsddddsSSmmO',
    'OSSSSddddddSSSSO',
    'OmmssssssssssmmO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const HOLLOW_LANTERN_TREE: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#2e211b',
    b: '#4d372c',
    t: '#735442',
    m: '#38472b',
    g: '#5c6e3e',
    a: '#e87c1e',
    y: '#ffd857',
    w: '#fff8c7',
  },
  grid: [
    '..OO......OO....',
    '.ObtO....OtbO...',
    '..ObtO..OtbO....',
    '...ObtOOtbO.OO..',
    '....ObttbO.OaO..',
    '..OO.ObbO.OywO..',
    '.ObtOObbO.OayO..',
    '..ObbbttbO.OO...',
    '....ObbtbO......',
    '....OdbtbO......',
    '....OdbbbO......',
    '...OdbbtbbO.....',
    '..OmdbbtbbmO....',
    '.OgmddbbbddgO...',
    '.OmmddddddmmO...',
    '.OOOOOOOOOOOO...',
  ],
};

// ============================================================================
// STAGE 5: CINDER KEEP SPRITES
// ============================================================================

const CINDER_CITADEL_TOWER: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#29201e',
    s: '#4a3b37',
    S: '#735e57',
    L: '#9c837a',
    r: '#bd2b1a',
    o: '#ff6d24',
    y: '#ffd24c',
    w: '#fff7c2',
  },
  grid: [
    '.O....OOOO....O.',
    'OSO..OLLLLO..OSO',
    'OsSO.OSssSO.OSsO',
    'OsSOOOssssOOOsSO',
    'OLLSSSSSSSSSSLLO',
    'OssssssssssssssO',
    'OSddSOOOOOOSddSO',
    'OSdSOoywwyoOSdSO',
    'OSdSOrooyorOSdSO',
    'OSdSOrrrrrrOSdSO',
    'OSddSOOOOOOSddSO',
    'OSssSddrdddSssSO',
    'OSSSSddodddSSSSO',
    'OssssssrsssssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const CINDER_IRON_PORTCULLIS: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#2b2220',
    s: '#4d3e3a',
    S: '#78635c',
    L: '#a1897f',
    i: '#333036',
    I: '#635e69',
    r: '#c72e1a',
    o: '#ff7324',
    y: '#ffd84d',
  },
  grid: [
    'OOO..OOOOOO..OOO',
    'OLSOOLLSSLLOOLLO',
    'OSSOSSSSSSSSOSSO',
    'OssssssssssssssO',
    'OLLLSSSSSSSSLLLO',
    'OSssSOOOOOOSssSO',
    'OSsLOiIiIiIOLsSO',
    'OSsLOiyoyoiOLsSO',
    'OSsLOiIiIiIOLsSO',
    'OSsLOiororiOLsSO',
    'OSsLOiIiIiIOLsSO',
    'OSssOirrrriOssSO',
    'OSSSOiIiIiIOSSSO',
    'OsssOiiiiiiOsssO',
    'OdddOddddddOdddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

const CINDER_EMBER_RAMPART: PixelSpriteDefinition = {
  palette: {
    O: '#1b1410',
    d: '#29201e',
    s: '#4a3c38',
    S: '#756059',
    r: '#c92e1a',
    o: '#ff7324',
    y: '#ffdb54',
    w: '#fff8cc',
  },
  grid: [
    '.......OO.......',
    '......OyoO......',
    '.....OywyrO.....',
    '....OoywyyoO....',
    '....OrooooyO....',
    '...OOrroorrOO...',
    '..OSSSSSSSSSSO..',
    '..OssssssssssO..',
    '.OOSSSddddSSSOO.',
    'OSSSSddddddSSSSO',
    'OSssSddrdddSssSO',
    'OSsSSddodddSSsSO',
    'OSssSddrdddSssSO',
    'OssssssssssssssO',
    'OddddddddddddddO',
    'OOOOOOOOOOOOOOOO',
  ],
};

// ============================================================================
// DIVIDER POSTS (10x10)
// ============================================================================

const HAMLET_LANTERN_POST: PixelSpriteDefinition = {
  palette: { O: '#1b1410', w: '#854e27', W: '#bd7942', o: '#ff9d3b', y: '#ffe878', g: '#4b8a32' },
  grid: [
    '...OOOO...',
    '..OoyyoO..',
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

const ABBEY_CANDLE_PILLAR: PixelSpriteDefinition = {
  palette: { O: '#1b1410', s: '#9e7a46', S: '#d6b072', L: '#f7e1a8', w: '#fff9e6', o: '#ff9d33', y: '#ffe666' },
  grid: [
    '....OO....',
    '...OyoO...',
    '...OwwO...',
    '..OOwwOO..',
    '..OLLLLO..',
    '..OSssSO..',
    '..OSssSO..',
    '..OSSSSO..',
    '.OssssssO.',
    '.OOOOOOOO.',
  ],
};

const BRIAR_AUTUMN_POST: PixelSpriteDefinition = {
  palette: { O: '#1b1410', w: '#6e3c20', W: '#a35d31', r: '#d94826', o: '#ff9436', y: '#ffe066' },
  grid: [
    '...OOOO...',
    '..OoyyoO..',
    '..OoyyoO..',
    '..OOOOOO..',
    '..OWWWwO..',
    '.OrWwwWrO.',
    '.OrWwwWrO.',
    '..OwwwwO..',
    '..OrrrrO..',
    '..OOOOOO..',
  ],
};

const HOLLOW_IRON_POST: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#2c2624', s: '#524945', a: '#e67e22', y: '#ffd657', w: '#fff8c7' },
  grid: [
    '...OOOO...',
    '..OaywaO..',
    '..OayyaO..',
    '..OOOOOO..',
    '...OdsO...',
    '...OdsO...',
    '...OdsO...',
    '..OddssO..',
    '..OddddO..',
    '..OOOOOO..',
  ],
};

const CINDER_BRAZIER_PILLAR: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#29201e', s: '#594742', r: '#d62e1a', o: '#ff7d24', y: '#ffe057' },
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

// ============================================================================
// GROUND SCATTER PROPS (7x7)
// ============================================================================

const GROUND_SUNFLOWER: PixelSpriteDefinition = {
  palette: { O: '#1b1410', y: '#ffd233', Y: '#fff085', c: '#5c3114', g: '#4b8a32' },
  grid: ['..OyO..', '.OYcYO.', 'OycYcYO', '.OYcYO.', '..OgO..', '.OgggO.', '..OOO..'],
};

const GROUND_HARVEST_COBBLE: PixelSpriteDefinition = {
  palette: { O: '#1b1410', s: '#8f7754', S: '#c2a77c', L: '#e6cf9e' },
  grid: ['.OOOOO.', 'OLLSSSO', 'OLSSSSO', 'OSSSSsO', 'OsssssO', '.OOOOO.', '.......'],
};

const GROUND_MINI_PUMPKIN: PixelSpriteDefinition = {
  palette: { O: '#1b1410', g: '#4c8c30', d: '#b34414', p: '#eb721c', P: '#ffa640' },
  grid: ['...O...', '..OgO..', '.OpPPp.', 'OpPpPpO', 'OdpPpPO', '.OdddO.', '..OOO..'],
};

const GROUND_SANDSTONE_TILE: PixelSpriteDefinition = {
  palette: { O: '#1b1410', s: '#8f6d3f', S: '#cca66a', L: '#f2d99b' },
  grid: ['.OOOOO.', 'OLLSSSO', 'OSSSSSO', 'OsssssO', '.OOOOO.', '.......', '.......'],
};

const GROUND_GOLD_CREST: PixelSpriteDefinition = {
  palette: { O: '#1b1410', g: '#b87d1a', G: '#ffd24c', w: '#fff7c2' },
  grid: ['..OOO..', '.OGwGO.', 'OGwwwGO', 'OGGGGGO', '.OgggO.', '..OOO..', '.......'],
};

const GROUND_MAPLE_LEAF: PixelSpriteDefinition = {
  palette: { O: '#1b1410', r: '#b8291e', R: '#f05530', y: '#ffb845' },
  grid: ['...O...', '.O.R.O.', 'ORRyRRO', '.ORyRO.', '..OrO..', '...O...', '.......'],
};

const GROUND_BRIAR_TUFT: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#2e3622', g: '#546638', a: '#e68a2e' },
  grid: ['..O.O..', '.OgOgO.', 'OgadagO', '.OgggO.', '..OOO..', '.......', '.......'],
};

const GROUND_MOSSY_STONE: PixelSpriteDefinition = {
  palette: { O: '#1b1410', s: '#5c5549', S: '#8c8372', m: '#4f7336' },
  grid: ['.OOOOO.', 'OmSSSmO', 'OSSSSSO', 'OsssssO', '.OOOOO.', '.......', '.......'],
};

const GROUND_GLOWING_SHROOM: PixelSpriteDefinition = {
  palette: { O: '#1b1410', a: '#e68422', y: '#ffd857', w: '#fff7c2', s: '#5c4e42' },
  grid: ['.OOOOO.', 'OawwwaO', 'OayyyaO', '..OsO..', '..OsO..', '..OOO..', '.......'],
};

const GROUND_EMBER_ROCK: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#362926', r: '#d9381e', y: '#ffbe47' },
  grid: ['.OOOOO.', 'OddrddO', 'OdrrydO', 'OdddddO', '.OOOOO.', '.......', '.......'],
};

const GROUND_SCORCHED_TILE: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#332624', s: '#5c4742', o: '#ff7b29' },
  grid: ['.OOOOO.', 'OsssssO', 'OssossO', 'OdddddO', '.OOOOO.', '.......', '.......'],
};

const GROUND_ASH_STONE: PixelSpriteDefinition = {
  palette: { O: '#1b1410', d: '#3b3330', s: '#665b56', L: '#948680' },
  grid: ['.OOOOO.', 'OLLsssO', 'OsssssO', 'OdddddO', '.OOOOO.', '.......', '.......'],
};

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
    {
      id: 'hr_hamlet',
      name: 'Millstone Hamlet',
      subtitle: 'Stage 1 · Orchard Hearth',
      startTimeSec: 0,
      speedMultiplier: 1.0,
      rotationMultiplier: 0.95,
      minMazeTier: 1,
      ambientParticle: 'leaf',
      palette: {
        groundInner: '#6d7a32',
        groundOuter: '#525e25',
        groundAccent: '#a69c46',
        horizonFog: '#383d1b',
        coreFill: '#454a22',
        coreRim: '#f2c96b',
        wallFace: '#8c582b',
        wallHighlight: '#f0b856',
        wallShadow: '#1b1410',
        dividerColor: '#a36633',
        particleColor: '#f5b841',
        particleAltColor: '#e86f3a',
        uiAccent: '#f5bd4c',
        trailColor: '#ffe07a',
      },
      art: {
        wallProps: [HAMLET_APPLE_TREE, HAMLET_TIMBER_BARN, HAMLET_PUMPKIN_FENCE],
        dividerPost: HAMLET_LANTERN_POST,
        landmarkFrames: makeCircularLandmark('#f2d699', '#bd9653', '#735629', '#206394', '#3aa0de', '#87e1ff', '#fff9d6'),
        groundProps: [GROUND_SUNFLOWER, GROUND_HARVEST_COBBLE, GROUND_MINI_PUMPKIN],
      },
    },
    {
      id: 'hr_abbey',
      name: 'Golden Abbey',
      subtitle: 'Stage 2 · Sunlit Cloister',
      startTimeSec: 10,
      speedMultiplier: 1.08,
      rotationMultiplier: 1.04,
      minMazeTier: 2,
      ambientParticle: 'sparkle',
      palette: {
        groundInner: '#7a6748',
        groundOuter: '#5e4d35',
        groundAccent: '#b89c6a',
        horizonFog: '#3d3121',
        coreFill: '#4a3c28',
        coreRim: '#ffd966',
        wallFace: '#b8945a',
        wallHighlight: '#fae09e',
        wallShadow: '#1b1410',
        dividerColor: '#9e7b47',
        particleColor: '#ffe278',
        particleAltColor: '#fff5c2',
        uiAccent: '#ffd45e',
        trailColor: '#ffea8f',
      },
      art: {
        wallProps: [ABBEY_BELL_TOWER, ABBEY_STAINED_ARCH, ABBEY_SUNFLOWER_HEDGE],
        dividerPost: ABBEY_CANDLE_PILLAR,
        landmarkFrames: makeCircularLandmark('#fae5ad', '#cfa14e', '#805c22', '#9e6b16', '#e6a82e', '#ffe066', '#fffbe0'),
        groundProps: [GROUND_SANDSTONE_TILE, GROUND_GOLD_CREST, GROUND_SUNFLOWER],
      },
    },
    {
      id: 'hr_briarwood',
      name: 'Autumn Briarwood',
      subtitle: 'Stage 3 · Crimson Canopy',
      startTimeSec: 22,
      speedMultiplier: 1.16,
      rotationMultiplier: 1.14,
      minMazeTier: 3,
      ambientParticle: 'leaf',
      palette: {
        groundInner: '#6b4328',
        groundOuter: '#4f2f1c',
        groundAccent: '#a86736',
        horizonFog: '#331c11',
        coreFill: '#3d2417',
        coreRim: '#f5a442',
        wallFace: '#9c3f24',
        wallHighlight: '#ff9c47',
        wallShadow: '#1b1410',
        dividerColor: '#7d4425',
        particleColor: '#e84a2e',
        particleAltColor: '#ffb338',
        uiAccent: '#f58438',
        trailColor: '#ffb957',
      },
      art: {
        wallProps: [BRIAR_CRIMSON_MAPLE, BRIAR_AMBER_OAK, BRIAR_PUMPKIN_HEDGE],
        dividerPost: BRIAR_AUTUMN_POST,
        landmarkFrames: makeCircularLandmark('#e3b47d', '#a66d3c', '#5e391b', '#873a12', '#d9781e', '#ffc247', '#fff5cc'),
        groundProps: [GROUND_MAPLE_LEAF, GROUND_HARVEST_COBBLE, GROUND_MINI_PUMPKIN],
      },
    },
    {
      id: 'hr_hollow',
      name: 'Bramble Hollow',
      subtitle: 'Stage 4 · Twilight Thorns',
      startTimeSec: 35,
      speedMultiplier: 1.25,
      rotationMultiplier: 1.24,
      minMazeTier: 3,
      ambientParticle: 'mist',
      palette: {
        groundInner: '#332d26',
        groundOuter: '#241f1b',
        groundAccent: '#594f3c',
        horizonFog: '#171310',
        coreFill: '#211d18',
        coreRim: '#e8a44a',
        wallFace: '#453c2e',
        wallHighlight: '#d99c4a',
        wallShadow: '#1b1410',
        dividerColor: '#4a3b34',
        particleColor: '#f5ae49',
        particleAltColor: '#7a8763',
        uiAccent: '#e69e45',
        trailColor: '#ffc366',
      },
      art: {
        wallProps: [HOLLOW_BRIAR_THICKET, HOLLOW_RUINED_SHRINE, HOLLOW_LANTERN_TREE],
        dividerPost: HOLLOW_IRON_POST,
        landmarkFrames: makeCircularLandmark('#949973', '#5c6643', '#303822', '#8c4414', '#db7a21', '#ffca52', '#fff7d1'),
        groundProps: [GROUND_BRIAR_TUFT, GROUND_MOSSY_STONE, GROUND_GLOWING_SHROOM],
      },
    },
    {
      id: 'hr_cinder_keep',
      name: 'Cinder Keep',
      subtitle: 'Stage 5 · Hearth Citadel',
      startTimeSec: 48,
      speedMultiplier: 1.34,
      rotationMultiplier: 1.34,
      minMazeTier: 4,
      ambientParticle: 'ember',
      palette: {
        groundInner: '#33211c',
        groundOuter: '#211412',
        groundAccent: '#663929',
        horizonFog: '#140b09',
        coreFill: '#241512',
        coreRim: '#ff7c36',
        wallFace: '#4a342e',
        wallHighlight: '#ff863b',
        wallShadow: '#1b1410',
        dividerColor: '#5e3426',
        particleColor: '#ff6d24',
        particleAltColor: '#ffd24c',
        uiAccent: '#ff7833',
        trailColor: '#ffad4d',
      },
      art: {
        wallProps: [CINDER_CITADEL_TOWER, CINDER_IRON_PORTCULLIS, CINDER_EMBER_RAMPART],
        dividerPost: CINDER_BRAZIER_PILLAR,
        landmarkFrames: makeCircularLandmark('#8f756b', '#594640', '#2e221e', '#991d12', '#eb531e', '#ffc23d', '#fff8d1'),
        groundProps: [GROUND_EMBER_ROCK, GROUND_SCORCHED_TILE, GROUND_ASH_STONE],
      },
    },
  ],
};
