import type { CreatureKind, PixelSpriteDefinition } from '../core/types';
import { compileRefined32BitSprite } from './pixelCompiler';

const GOBLIN_PALETTE: Record<string, string> = {
  O: '#141a10',
  g: '#387d2c',
  G: '#5eb83c',
  l: '#9be85d',
  r: '#b8252a',
  R: '#f0483e',
  y: '#ffe252',
  w: '#fff8d6',
  b: '#59371e',
  t: '#8f5b30',
  s: '#8e99a8',
  S: '#dce6f2',
};

const SKELETON_PALETTE: Record<string, string> = {
  O: '#12121a',
  b: '#9c988a',
  B: '#d9d4c3',
  W: '#fffdf2',
  e: '#59ffe6',
  p: '#3b2447',
  P: '#633d75',
  s: '#6a7485',
  S: '#b8c4d6',
  L: '#eef5ff',
  r: '#8a4a24',
};

const ORC_PALETTE: Record<string, string> = {
  O: '#141710',
  d: '#2b4d22',
  g: '#477832',
  G: '#6fa646',
  w: '#f7f2dc',
  r: '#d93829',
  y: '#ffd24d',
  m: '#4a4e5c',
  M: '#82899c',
  s: '#6a7082',
  L: '#cad2e3',
  b: '#59331c',
  t: '#8c542b',
};

const SHADOW_BAT_PALETTE: Record<string, string> = {
  O: '#0b0712',
  d: '#241438',
  v: '#49256e',
  V: '#7740ab',
  p: '#a85be0',
  r: '#a31c3c',
  R: '#f23d5b',
  y: '#ffe45e',
  w: '#ffffff',
};

const DARK_KNIGHT_PALETTE: Record<string, string> = {
  O: '#0a080f',
  d: '#232030',
  s: '#46415c',
  S: '#787294',
  L: '#b8b2d4',
  r: '#8c1420',
  R: '#e62939',
  o: '#ff7338',
  y: '#ffe366',
  c: '#401220',
};

const DRAGON_PALETTE: Record<string, string> = {
  O: '#140709',
  d: '#591119',
  r: '#9e1b24',
  R: '#de3128',
  h: '#ff6738',
  o: '#ff962e',
  m: '#3d1020',
  w: '#7a1c2d',
  g: '#c78828',
  G: '#f5c749',
  y: '#ffe866',
  f: '#fffbe0',
};

const CREATURE_GRIDS: Record<CreatureKind, readonly [readonly string[], readonly string[]]> = {
  goblin: [
    [
      '....OO....OO....',
      '...ORRRRRRRRO...',
      '..OOrRRRRRRrOO..',
      '.OglGGGGGGGGlgO.',
      '.OgGGOyGGyOGGgO.',
      '..OOGGGGGGGGOO..',
      '...OGgOwwOgGO...',
      '..ObGggggggGbO..',
      '.ObOGGbbbbGGOsO.',
      '.O.OggbttbggOsO.',
      '...OggbbbbggOSO.',
      '...OgGO..OGgOSO.',
      '..ObOO....OOOSO.',
      '..OO........OSO.',
      '.............OO.',
      '................',
    ],
    [
      '....OO....OO....',
      '...ORRRRRRRRO...',
      '..OOrRRRRRRrOO..',
      '.OglGGGGGGGGlgO.',
      '.OgGGOyGGyOGGgO.',
      '..OOGGGGGGGGOO..',
      '...OGgOwwOgGO...',
      '..OsObggggGGOO..',
      '.OSOOGbbbbGgbO..',
      '.OSOggbttbggO.O.',
      '.OSOggbbbbggO...',
      '.OSOOgGOOGgO....',
      '..OO..OO.ObO....',
      '..........OO....',
      '................',
      '................',
    ],
  ],

  skeleton: [
    [
      '.....OOOOOO.....',
      '...OOBWWWWBOO...',
      '..OBWWWWWWWWBO..',
      '..OBWOeBBeOWBO..',
      '..OBWOBOOBOWBO..',
      '...OBBWWWWBBO...',
      '....OOBOBBOO....',
      '..OpOBWWWWBOsO..',
      '.OPpOOBbbBOOsLO.',
      '.OPpOOBWWBOOsLO.',
      '.OrrOOBbbBOOSSO.',
      '.OrBO.OBBO..OSO.',
      '..OO..OBOBO.OO..',
      '.....OBO.OBO....',
      '.....OO...OO....',
      '................',
    ],
    [
      '.....OOOOOO.....',
      '...OOBWWWWBOO...',
      '..OBWWWWWWWWBO..',
      '..OBWOeBBeOWBO..',
      '..OBWOBOOBOWBO..',
      '...OBBWWWWBBO...',
      '....OOBOBBOO....',
      '..OsOBWWWWBOpO..',
      '.OLsOOBbbBOOpPO.',
      '.OLsOOBWWBOOpPO.',
      '.OSSOOBbbBOOrrO.',
      '.OSO..OBBO.OBrO.',
      '..OO.OBOBO..OO..',
      '....OBO.OBO.....',
      '....OO...OO.....',
      '................',
    ],
  ],

  orc: [
    [
      '...OOOOOOOOOO...',
      '..OMMmGGGGmMMO..',
      '.OMMLGggggGLMMO.',
      '.OmmGOrGGrOGmmO.',
      '..OOGGGGGGGGOO..',
      '..OGwGggggGwGO..',
      '.OMMGGGGGGGGMMO.',
      'OMMLdGGbbGGdLMMO',
      'OmmddGbtbbGddmmO',
      '.OOddGbbbbGddOO.',
      '..OGddbbbbddGOsO',
      '..OGGddddddGGMLO',
      '..ObbO....ObbMLO',
      '..ObbO....ObbMO.',
      '...OO......OOO..',
      '................',
    ],
    [
      '...OOOOOOOOOO...',
      '..OMMmGGGGmMMO..',
      '.OMMLGggggGLMMO.',
      '.OmmGOrGGrOGmmO.',
      '..OOGGGGGGGGOO..',
      '..OGwGggggGwGO..',
      '.OMMGGGGGGGGMMO.',
      'OMMLdGGbbGGdLMMO',
      'OmmddGbtbbGddmmO',
      'OsOddGbbbbGddOO.',
      'OLMGddbbbbddGO..',
      'OLMGGddddddGGO..',
      '.OMbbO....ObbO..',
      '..ObbO....ObbO..',
      '...OO......OO...',
      '................',
    ],
  ],

  shadow_bat: [
    [
      '.OO..........OO.',
      'OpVO...OO...OVpO',
      'OpVVO.OvvO.OVVpO',
      'OpVVVOvVVvOVVVpO',
      'OdVVVvVddVvVVVdO',
      '.OdvvVdOOdVvvDOO'.replace('D', 'd'),
      '..OddOyddyOddO..',
      '...OOvROORvOO...',
      '....OvVwwVvO....',
      '.....OvvvvO.....',
      '.....OdOOdO.....',
      '......O..O......',
      '................',
      '................',
      '................',
      '................',
    ],
    [
      '.....OO..OO.....',
      '....OvvOOvvO....',
      '...OvvVVVVvvO...',
      '..OdVVddddVVdO..',
      '.OpVVOyddyOVVpO.',
      'OpVVVvROORvVVVpO',
      'OpVVVvVwwVvVVVpO',
      'OdVVvOvvvvOvVVdO',
      'OdvvO.OvvO.OvvdO',
      '.OddO..OO..OddO.',
      '..OO........OO..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  ],

  dark_knight: [
    [
      '..OO........OO..',
      '..OSSO....OSSO..',
      '...OsSOOOOsSO...',
      '...OsSLLLLSsO...',
      '...OsdORROdsO...',
      '...OsdORyOdsO...',
      '..OcOdssssdOcO..',
      '.OcROsSLLSsoRO..',
      '.OcRdsSddSsdsLO.',
      '.OcRdssRRssdsLO.',
      '.OcRdsSddSsdsLO.',
      '..OcdssddssdsLO.',
      '...OddO..OddOSO.',
      '...OssO..OssOO..',
      '...OOO....OOO...',
      '................',
    ],
    [
      '..OO........OO..',
      '..OSSO....OSSO..',
      '...OsSOOOOsSO...',
      '...OsSLLLLSsO...',
      '...OsdORROdsO...',
      '...OsdOyROdsO...',
      '..OcOdssssdOcO..',
      '..ORosSLLSsORcO.',
      '.OLsdsSddSsdRcO.',
      '.OLsdssRRssdRcO.',
      '.OLsdsSddSsdRcO.',
      '.OLsdssddssdcO..',
      '.OSOddO..OddO...',
      '..OOssO..OssO...',
      '...OOO....OOO...',
      '................',
    ],
  ],

  dragon: [
    [
      '........OOOO........',
      '.......OdrRdO.......',
      '.OOO....OdrO....OOO.',
      'OhRRO...OdrO...ORRhO',
      'ORwRRO..OdrO..ORRwRO',
      'ORwwRROOdrRdOORwwRRO',
      'ORmwwRRdrhRrdRRwwmRO',
      '.ORmmwRRhRRhRRwmmRO.',
      '.OdmwwRrGGGGrrwwmdO.',
      '..OdmmRrGggGrrmmdO..',
      '...OdmRrGggGrrmdO...',
      '....OORrRggRrROO....',
      '.....OrRRRRRRrO.....',
      '....OGdRRhhRRdGO....',
      '....OOrRyRRyRrOO....',
      '.....OrRhhhhRrO.....',
      '......ORoyyoRO......',
      '......OoyffyoO......',
      '.......OyyyyO.......',
      '........OOOO........',
    ],
    [
      '........OOOO........',
      '.......OdRRdO.......',
      '.......OdrRdO.......',
      '........OdrO........',
      '..OOO..OdrRdO..OOO..',
      '.OhRROOdrhhRdOORRhO.',
      'ORwwRRdrhRRhrdRRwwRO',
      'ORmwwRRRhGGhRRRwwmRO',
      'ORmmwRRrGggGrRRwmmRO',
      'OdmwwRRrGggGrRRwwmdO',
      'OdmmwRrRGggGRrRwmmDO'.replace('D', 'd'),
      '.OdmwOrRRRRRROwmdO..',
      '..OO.OGdRhhRdGO.OO..',
      '.....OOrRyRRyRrO....',
      '......OrRhhRrO......',
      '.....ORoyyyyoRO.....',
      '.....OoyffffyoO.....',
      '......OoyffyoO......',
      '.......OooooO.......',
      '........OOOO........',
    ],
  ],
};

const PALETTES: Record<CreatureKind, Record<string, string>> = {
  goblin: GOBLIN_PALETTE,
  skeleton: SKELETON_PALETTE,
  orc: ORC_PALETTE,
  shadow_bat: SHADOW_BAT_PALETTE,
  dark_knight: DARK_KNIGHT_PALETTE,
  dragon: DRAGON_PALETTE,
};

/**
 * Exposes all 12 handcrafted creature sprite definitions (6 monster archetypes x 2 animation frames)
 * for automated integrity verification.
 */
export function getAllCreatureSpriteDefinitions(): Record<string, PixelSpriteDefinition> {
  const result: Record<string, PixelSpriteDefinition> = {};
  (Object.keys(CREATURE_GRIDS) as CreatureKind[]).forEach((kind) => {
    const palette = PALETTES[kind];
    const [f0, f1] = CREATURE_GRIDS[kind];
    result[`creature_${kind}_0`] = { palette, grid: f0 };
    result[`creature_${kind}_1`] = { palette, grid: f1 };
  });
  return result;
}

/**
 * Pre-compiled 32-bit pixel-art medieval bestiary bank (32x32 creatures, 40x40 Crimson Dragon).
 */
export class CreatureSpriteBank {
  private readonly cache = new Map<CreatureKind, readonly [HTMLCanvasElement, HTMLCanvasElement]>();

  public getFrame(kind: CreatureKind, frameIdx: 0 | 1): HTMLCanvasElement {
    let pair = this.cache.get(kind);
    if (!pair) {
      const palette = PALETTES[kind];
      const [g0, g1] = CREATURE_GRIDS[kind];
      pair = [
        compileRefined32BitSprite({ palette, grid: g0 }),
        compileRefined32BitSprite({ palette, grid: g1 }),
      ];
      this.cache.set(kind, pair);
    }
    return pair[frameIdx];
  }

  public precompileAll(): void {
    (Object.keys(CREATURE_GRIDS) as CreatureKind[]).forEach((kind) => {
      this.getFrame(kind, 0);
    });
  }
}
