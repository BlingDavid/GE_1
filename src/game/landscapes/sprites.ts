import type { BiomePalette, PixelSpriteDefinition, StageDefinition } from '../../engine/core/types';

export function spr(grid: readonly string[], palette: Readonly<Record<string, string>>): PixelSpriteDefinition {
  return { grid, palette };
}

/** Animated 2-frame 20x20 circular sanctuary centerpiece (fountain, well, crest, brazier, altar). */
export function makeCircularLandmark(
  L: string, S: string, s: string, b: string, B: string, c: string, w: string,
): readonly [PixelSpriteDefinition, PixelSpriteDefinition] {
  const palette = { O: '#15121c', L, S, s, b, B, c, w };
  const top = [
    '......OOOOOOOO......', '....OOLLLLLLLLOO....', '...OLSSSSSSSSSSLO...',
    '..OLSSbbbbbbbbSSLO..', '.OLSbbBBBBBBBBbbSLO.',
  ];
  const bot = [
    '.OLSbbBBBBBBBBbbSLO.', '..OLSSbbbbbbbbSSLO..', '...OSSSSSSSSSSSSO...',
    '....OOssssssssOO....', '......OOOOOOOO......',
  ];
  const mid0 = [
    '.OSbBBccccccccBBbSO.', 'OLSbBccBwwwwBccBbSLO', 'OSsbBcwBccccBwcBbssO',
    'OSsbBcBBwccwBBcBbssO', 'OSsbBccwcwwcwccBbssO', 'OSsbBccwcwwcwccBbssO',
    'OSsbBcBBwccwBBcBbssO', 'OSsbBcwBccccBwcBbssO', 'OLSbBccBwwwwBccBbSLO',
    '.OSbBBccccccccBBbSO.',
  ];
  const mid1 = [
    '.OSbBBccwwwwccBBbSO.', 'OLSbBcBBccccBBcBbSLO', 'OSsbBccwBccBwccBbssO',
    'OSsbBcwBwwwwBwcBbssO', 'OSsbBccBwcwBcccBbssO', 'OSsbBcccBwcwBccBbssO',
    'OSsbBcwBwwwwBwcBbssO', 'OSsbBccwBccBwccBbssO', 'OLSbBcBBccccBBcBbSLO',
    '.OSbBBccwwwwccBBbSO.',
  ];
  return [
    { palette, grid: [...top, ...mid0, ...bot] },
    { palette, grid: [...top, ...mid1, ...bot] },
  ];
}

// ============================================================================
// SHARED 16x16 MEDIEVAL ARCHITECTURE & FLORA ARCHETYPES
// ============================================================================

export const G_COTTAGE = [
  '......OOOO......', '.....OPlPPO.....', '....OPlPPPpO....', '...OPlPPPPPpO...',
  '..OPlPPpPPpPpO..', '.OPlPpPPpPPpPpO.', 'OPlppPPppPPppPpO', 'OOppOOOOOOOOppOO',
  '.OOWWWOyyOWWWOO.', '.OWWWWOyyOWWWsO.', '.OWwsWOOOOOWssO.', '.OWwsWbtbbWsssO.',
  '.OWwsWbtbbWsssO.', '.OggWWbttbWWggO.', '.OggWWbttbWWggO.', '.OOOOOOOOOOOOOO.',
];

export const G_BLOSSOM_TREE = [
  '.....OOOOOO.....', '...OOllwwllOO...', '..OllwwllppllO..', '.OllppwwllllppO.',
  '.OplllppllwwllO.', 'OdlpppllllpplldO', 'OdppddllllppdddO', 'OdddppppppdddddO',
  '.OddddppddppddO.', '..OOddOOddOOdO..', '....OObtthOO....', '.....ObthbO.....',
  '.....ObthbO.....', '....OObttbOO....', '...OggbbbbggO...', '...OOOOOOOOOO...',
];

export const G_WEEPING_TREE = [
  '....OOOOOOOO....', '..OOggGGGGggOO..', '.OgGllwwllGGggO.', '.OllwwvvllwwllO.',
  'OdvvllvvllvvllvO', 'OdvllvddvllvddvO', 'OdvllvddvllvddvO', '.OdvlvddvllvddO.',
  '.OdvdvddvdvvddO.', '..OdvOObtdOdvO..', '..Odv.ObtO.OdO..', '...O..ObtO..O...',
  '.....ObttbO.....', '....OObttbOO....', '...OggbbbbggO...', '...OOOOOOOOOO...',
];

export const G_OAK_TREE = [
  '....OOOOOOOO....', '..OOllhhhhllOO..', '.OllhhllgglhhlO.', '.OlhggllflggllO.',
  'OdggllhhllgglldO', 'OdgllgddgllggddO', 'OddgggyggllgdddO', 'OdddggddggdddddO',
  '.OddddgddddgddO.', '..OOddOObdOOdO..', '....OObttbOO....', '.....ObttbO.....',
  '.....ObttbO.....', '....OObttbOO....', '...OddbbbbddO...', '...OOOOOOOOOO...',
];

export const G_PINE_TREE = [
  '.......OO.......', '......OllO......', '.....OlgglO.....', '....OlgddglO....',
  '...OllgddgllO...', '..OlggddddgglO..', '...OggddddggO...', '..OllggddggllO..',
  '.OlgcddddddcgLO.', '..OggddddddggO..', '.OllggddddggllO.', 'OlggddddddddgglO',
  '.OOddddbbddddOO.', '....OObttbOO....', '....ObbttbbO....', '....OOOOOOOO....',
];

export const G_GARDEN_HEDGE = [
  '..OOOO....OOOO..', '.OlllfO..OlllyO.', 'OllggllOOllggllO', 'OggfgglgglggyggO',
  'OgddggllllggddgO', 'OddggddggddggddO', '.OOdOOOOOOOOdOO.', '.OWwWOggggOWwWO.',
  'OOWwsOggggOswWOO', 'OWWWWwWWWWwWWWWO', 'OwwwwsssssswwwwO', '.OWwsOggggOswWO.',
  'OOWwsOddddOswWOO', 'OWWWWwWWWWwWWWWO', 'OssssssssssssssO', 'OOOOOOOOOOOOOOOO',
];

export const G_TOWER = [
  '..OO...OO...OO..', '.OLLOOOLLOOOLLO.', '.OSSSSSSSSSSSSO.', '.OssssssssssssO.',
  '..OLLLLLLLLLLO..', '..OLSSOOOOSSLO..', '..OSssObbOssSO..', '..OSsLObbOLsSO..',
  '..OSsLOBBOLsSO..', '..OSssOGGOssSO..', '..OSSSSOOSSSSO..', '..OSssSssSssSO..',
  '.OOLLLLLLLLLLOO.', '.OSSSSSSSSSSSSO.', '.OddddddddddddO.', '.OOOOOOOOOOOOOO.',
];

export const G_GATEHOUSE = [
  'OOO..OOOOOO..OOO', 'OLSOOLLSSLLOOLLO', 'OSSOSSSSSSSSOSSO', 'OssssssssssssssO',
  'OLLLSSSSSSSSLLLO', 'OSssSOOOOOOSssSO', 'OSsLOdwdwdwOLsSO', 'OSsLOwWwWwWOLsSO',
  'OSsLOdwdwdwOLsSO', 'OSsLOwWgGgWOLsSO', 'OSsLOdwdwdwOLsSO', 'OSssOwWwWwWOssSO',
  'OSSSOdwdwdwOSSSO', 'OsssOwwwwwwOsssO', 'OdddOddddddOdddO', 'OOOOOOOOOOOOOOOO',
];

export const G_BANNER_WALL = [
  'OO...OOOOOO...OO', 'OLO.OLLSSLLO.OLO', 'OSSOSSSSSSSSOSSO', 'OssssssssssssssO',
  'OLLLSSggggSSLLLO', 'OSssSOrrrrOSssSO', 'OSsLSOrrgrOSLsSO', 'OSsLSOrRgrOSLsSO',
  'OSsLSOrRgrOSLsSO', 'OSsLSOrrgrOSLsSO', 'OSssSOrrrrOSssSO', 'OSSSSOOrROOSSSSO',
  'OSssSSSOOSSSssSO', 'OSSSSSSSSSSSSSSO', 'OddddddddddddddO', 'OOOOOOOOOOOOOOOO',
];

export const G_BRAZIER_WALL = [
  '.......OO.......', '......OyoO......', '.....OywyrO.....', '....OoywyyoO....',
  '....OrooooyO....', '...OOrroorrOO...', '..OSSSSSSSSSSO..', '..OssssssssssO..',
  '.OOSSSddddSSSOO.', 'OSSSSddddddSSSSO', 'OSssSddddddSssSO', 'OSsSSddddddSSsSO',
  'OSssSddddddSssSO', 'OssssssssssssssO', 'OddddddddddddddO', 'OOOOOOOOOOOOOOOO',
];

export const G_TEMPLE_ARCH = [
  '....OOOOOOOO....', '..OOLLLLLLLLOO..', '.OLGGGccccGGGLO.', 'OLGssSCccCSssGLO',
  'OLSssSSCCSSssSLO', 'OLSSvSSSSSSvSSLO', 'OSssvvLLLLvvssSO', 'OSsLSSGGGGSSLsSO',
  'OSsLSOggggOSLsSO', 'OSsLSOgGGgOSLsSO', 'OSsLSOgGGgOSLsSO', 'OSssSOggggOSssSO',
  'OSSSSOOOOOOSSSSO', 'OLLLSSSSSSSSLLLO', 'OssssssssssssssO', 'OOOOOOOOOOOOOOOO',
];

export const G_HYDRANGEA_WALL = [
  '....OOOOOOOO....', '..OOBBwwBBbbOO..', '.OBBwbBBbBwwBBO.', '.OBbBBwwBBbbBBO.',
  'OGbbBBbbBBbbBBGO', 'OGgGbbBBbbBBGgGO', '.OgGGgbbbbGGggO.', '..OOggggggggOO..',
  '.OOOLLLLLLLLOOO.', 'OLLSSSSSSSSSSLLO', 'OSssSSSSSSSSssSO', 'OSsLSSssssSSLsSO',
  'OSsLSSssssSSLsSO', 'OSSSSSssssSSSSSO', 'OssssssssssssssO', 'OOOOOOOOOOOOOOOO',
];

export const G_CRYSTAL_SPIRE = [
  '.......OO.......', '......OwvO......', '.....OwlwvO.....', '....OllwvvvO....',
  '..OOlllwvvddO...', '.OwlOllwvvddOO..', '.OlvOllvvdddOwO.', 'OllvvllvvddOlvO.',
  'OlvvvllvvddlvvO.', 'OdvvvddvvddvvdO.', 'OOSvvddvvddvSOO.', '.OSSddddddddSSO.',
  'OSSsSScSScSSsSSO', 'OSsssSSSSSSsssSO', 'OssssssssssssssO', 'OOOOOOOOOOOOOOOO',
];

export const G_SHROOM_WALL = [
  '..OOOO....OOOO..', '.OCwCCO..OVvVVO.', 'OCwCCCcOOVvVVvvO', 'OCCCCccOOVVVvvvO',
  '.OOccOO..OOvvOO.', '...OcO....OvO...', 'OOLLLOOOOOOLLLOO', 'OLSSSSLLLLSSSSLO',
  'OSssSScVVcSSssSO', 'OSsLSScVVcSSLsSO', 'OSsLSSccccSSLsSO', 'OSsLSSSSSSSSLsSO',
  'OSssSSssssSSssSO', 'OSSSSSssssSSSSSO', 'OssssssssssssssO', 'OOOOOOOOOOOOOOOO',
];

// ============================================================================
// SHARED 10x10 DIVIDER POSTS & 7x7 GROUND SCATTER ARCHETYPES
// ============================================================================

export const P_LANTERN = [
  '...OOOO...', '..OyyyyO..', '..OyyyyO..', '..OOOOOO..', '..OWWWwO..',
  '.OgWwwWgO.', '.OgWwwWgO.', '..OwwwwO..', '..OggggO..', '..OOOOOO..',
];

export const P_PILLAR = [
  '...OOOO...', '..OcwwcO..', '..OccccO..', '.OOggggOO.', '..OSSSSO..',
  '..OSssSO..', '..OSssSO..', '..OSSSSO..', '.OssssssO.', '.OOOOOOOO.',
];

export const P_FLAME = [
  '....OO....', '...OyoO...', '..OoyyoO..', '..OrrorO..', '.OOssssOO.',
  '..OsddsO..', '..OsddsO..', '..OssssO..', '.OddddddO.', '.OOOOOOOO.',
];

export const D_FLOWER = ['..OpO..', '.OpwpO.', 'OpwywpO', '.OpwpO.', '..OgO..', '.OgggO.', '..OOO..'];
export const D_COBBLE = ['.OOOOO.', 'OLLSSSO', 'OLSSSSO', 'OSSSSsO', 'OsssssO', '.OOOOO.', '.......'];
export const D_TILE = ['.OOOOO.', 'OSSSSSO', 'OSSgSSO', 'OsssssO', '.OOOOO.', '.......', '.......'];
export const D_SHROOM = ['.OOOOO.', 'OcwwwcO', 'OcccccO', '..OsO..', '..OsO..', '..OOO..', '.......'];
export const D_SPARKLE = ['...y...', '..OvO..', 'yOvwvOy', '..OvO..', '...y...', '.......', '.......'];

export function makeStage(
  id: string,
  name: string,
  subtitle: string,
  startTimeSec: number,
  speedMultiplier: number,
  rotationMultiplier: number,
  minMazeTier: StageDefinition['minMazeTier'],
  ambientParticle: StageDefinition['ambientParticle'],
  palette: BiomePalette,
  wallProps: readonly PixelSpriteDefinition[],
  dividerPost: PixelSpriteDefinition,
  landmarkFrames: readonly [PixelSpriteDefinition, PixelSpriteDefinition],
  groundProps: readonly PixelSpriteDefinition[],
): StageDefinition {
  return {
    id, name, subtitle, startTimeSec, speedMultiplier, rotationMultiplier,
    minMazeTier, ambientParticle, palette,
    art: { wallProps, dividerPost, landmarkFrames, groundProps },
  };
}
