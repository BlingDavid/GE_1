import type { AdventurerSkin, PixelSpriteDefinition } from '../core/types';
import { compilePixelSprite } from './pixelCompiler';

export type AdventurerFrameKey = 'run0' | 'run1' | 'run2' | 'run3' | 'hit';

/**
 * Shared 32x32 32-bit pixel-art chibi Wizard animation grids inspired by the attached
 * cozy-fantasy RPG sprites (bold dark outlines, multi-tone cluster shading, pointed hat,
 * ornate band, expressive chibi face, flowing mage cloak, and glowing arcane staff).
 *
 * Palette tokens:
 *  O = dark outline
 *  1 = hat/robe deepest shadow
 *  2 = hat/robe base midtone
 *  3 = hat/robe lit surface
 *  4 = hat/robe bright highlight
 *  a = hatband / accent primary
 *  A = hatband / accent bright highlight
 *  g = gold trim / buckle dark
 *  G = gold trim / buckle bright
 *  h = hair shadow
 *  H = hair bright
 *  f = skin base
 *  F = skin highlight
 *  s = skin shadow / blush
 *  e = eye iris dark
 *  E = eye iris light
 *  w = eye shine / white highlight
 *  c = inner tunic / collar light
 *  C = inner tunic / collar shadow
 *  b = staff wood dark / boots
 *  B = staff wood highlight
 *  m = magic orb / gem outer glow
 *  M = magic orb / gem bright core
 *  k = floating magic sparkle
 */

const WIZARD_RUN_0: readonly string[] = [
  '.................OOOOO..........',
  '...............OO34432OO........',
  '..............O34433221O........',
  '.............O34332211OO........',
  '............O34322211O..........',
  '...........O343222111O..........',
  '..........O3432222111O..........',
  '.........O343222221111O.........',
  '........O3432222221111O...OOOO..',
  '.......O343gggggggg111O..OmMMmO.',
  '......O343gAaaGaaAg111O..OMwwMO.',
  '....OO3432gAaAGAaAg211OO.OmMMmO.',
  '..OO3433222gggggggg2211OO.OGGO..',
  '.O3433222222222222221111O..OBO..',
  '..OOOO22211111111111OOOO...ObO..',
  '.....OOhHffFFFFffHhhO......OBO..',
  '.....OhHffFFFFFFffHhO......ObO..',
  '....OhHhfwEfffffwEhHhO.....OBO..',
  '....OhHhfeeffsfeeffHhO..k..ObO..',
  '.....OhhffFFFFFFffhhO.....OObOO.',
  '......OOhsFFFFFFshOO.....OfFBbO.',
  '.....OO23GccGGccG32OO...OfffBO..',
  '....O3432GccCCccG221OO.OOfsOBO..',
  '...O343222gGGGGg22211OOO22OObO..',
  '...O3322222343222211123211OOBO..',
  '..O3322212234322122111211O..ObO.',
  '..O222111223322211211111O...OBO.',
  '...OO11112222222111111OO....ObO.',
  '.....OOOOggGggGggOOOOO......ObO.',
  '........ObbO...ObbO.........OO..',
  '.......OBbbO...OBbbO............',
  '.......OOOO.....OOOO............',
];

const WIZARD_RUN_1: readonly string[] = [
  '................................',
  '................OOOOO...........',
  '..............OO34432OO.........',
  '.............O34433221O.........',
  '............O34332211OO.........',
  '...........O34322211O...........',
  '..........O343222111O...........',
  '.........O3432222111O...........',
  '........O343222221111O....OOOO..',
  '.......O343gggggggg11O...OkMMkO.',
  '......O343gAaaGaaAg11O...OMwwMO.',
  '....OO3432gAaAGAaAg21OO..OmMMmO.',
  '..OO3433222gggggggg221OO..OGGO..',
  '.O343322222222222222111O...OBO..',
  '..OOOO2221111111111OOOO....ObO..',
  '.....OOhHffFFFFffHhhO......OBO..',
  '.....OhHffFFFFFFffHhO...k..ObO..',
  '....OhHhfwEfffffwEhHhO.....OBO..',
  '....OhHhfeeffsfeeffHhO.....ObO..',
  '.....OhhffFFFFFFffhhO.....OObOO.',
  '......OOhsFFFFFFshOO.....OfFBbO.',
  '....OOO23GccGGccG32OO...OfffBO..',
  '...O34322GccCCccG221OO.OOfsOBO..',
  '..O3432222gGGGGg22211OOO22OObO..',
  '..O33222222343222211123211OOBO..',
  '..O2222112234322122111211O..ObO.',
  '...O22111223322211211111O...OBO.',
  '....OO1112222222111111OO....ObO.',
  '......OOOggGggGggOOOOO......ObO.',
  '.........ObbO.ObbO..........OO..',
  '........OBbbO..OBbbO............',
  '........OOOO....OOOO............',
];

const WIZARD_RUN_2: readonly string[] = [
  '..................OOOOO.........',
  '................OO34432OO.......',
  '...............O34433221O.......',
  '..............O34332211OO.......',
  '.............O34322211O.........',
  '............O343222111O.........',
  '...........O3432222111O.........',
  '..........O343222221111O..OOOO..',
  '........OO3432222221111O.OmMMmO.',
  '.......O343gggggggg1111O.OMwwMO.',
  '......O343gAaaGaaAg1111O.OmMMmO.',
  '....OO3432gAaAGAaAg211OO..OGGO..',
  '..OO3433222gggggggg2211OO..OBO..',
  '.O3433222222222222221111O..ObO..',
  '..OOOO22211111111111OOOO...OBO..',
  '.....OOhHffFFFFffHhhO......ObO..',
  '.....OhHffFFFFFFffHhO......OBO..',
  '....OhHhfwEfffffwEhHhO.....ObO..',
  '....OhHhfeeffsfeeffHhO....OObOO.',
  '.....OhhffFFFFFFffhhO....OfFBbO.',
  '......OOhsFFFFFFshOO....OfffBO..',
  '.....OO23GccGGccG32OO..OOfsOBO..',
  '...OO3432GccCCccG221OOO222OObO..',
  '..O3432222gGGGGg2221112321OOBO..',
  '..O3322222234322221111211O..ObO.',
  '.O3322211223432212211111O...OBO.',
  '..O22211122332221121111O....ObO.',
  '...OO1111222222211111OO..k..ObO.',
  '.....OOOOggGggGggOOOO.......OO..',
  '.......ObbO.....ObbO............',
  '......OBbbO.....OBbbO...........',
  '......OOOO.......OOOO...........',
];

const WIZARD_RUN_3: readonly string[] = [
  '................................',
  '.................OOOOO..........',
  '...............OO34432OO........',
  '..............O34433221O........',
  '.............O34332211OO........',
  '............O34322211O..........',
  '...........O343222111O..........',
  '..........O3432222111O....k.....',
  '.........O343222221111O...OOOO..',
  '........O343gggggggg11O..OmMMmO.',
  '.......O343gAaaGaaAg11O..OMwwMO.',
  '.....OO3432gAaAGAaAg21OO.OkMMkO.',
  '...OO3433222gggggggg221OO.OGGO..',
  '..O343322222222222222111O..OBO..',
  '...OOOO2221111111111OOOO...ObO..',
  '......OOhHffFFFFffHhhO.....OBO..',
  '......OhHffFFFFFFffHhO.....ObO..',
  '.....OhHhfwEfffffwEhHhO....OBO..',
  '.....OhHhfeeffsfeeffHhO....ObO..',
  '......OhhffFFFFFFffhhO....OObOO.',
  '.......OOhsFFFFFFshOO....OfFBbO.',
  '.....OO23GccGGccG32OO...OfffBO..',
  '....O3432GccCCccG221OO.OOfsOBO..',
  '...O343222gGGGGg22211OOO22OObO..',
  '...O3322222343222211123211OOBO..',
  '...O222212234322122111211O..ObO.',
  '....O2211223322211211111O...OBO.',
  '.....OO112222222111111OO....ObO.',
  '.......OOggGggGggOOOOO......ObO.',
  '........ObbO..ObbO..........OO..',
  '.......OBbbO..OBbbO.............',
  '.......OOOO....OOOO.............',
];

const WIZARD_HIT: readonly string[] = [
  '.............OOOOO..............',
  '...........OO34432OO......k.....',
  '..........O34433221O............',
  '.........O34332211OO............',
  '........O34322211O..............',
  '.......O343222111O..............',
  '......O3432222111O....k.........',
  '.....O343222221111O.............',
  '....O343gggggggg111O.....OOOO...',
  '...O343gAaaGaaAg1111O...OmMMmO..',
  '..O3432gAaAGAaAg2111O...OMwwMO..',
  '.O343322gggggggg22111O..OmMMmO..',
  '.O3322222222222222111O...OGGO...',
  '..OOOOO2211111111OOOO.....OBO...',
  '....OOhHffFFFFffHhhO......ObO...',
  '....OhHffFFFFFFffHhO......OBO...',
  '...OhHhfOOffffOOfhHhO.....ObO...',
  '...OhHhfOwffffwOfhHhO....OObOO..',
  '....OhhffFFOOFFffhhO....OfFBbO..',
  '.....OOhsFFFFFFshOO....OfffBO...',
  '...OO233GccGGccG332OO.OOfsOBO...',
  '..O34322GccCCccG2221OOO22OObO...',
  '.O3432222gGGGGg2221112321OOBO...',
  '.O3322212234322212111121O..ObO..',
  '..O22211223432221121111O...OBO..',
  '...OO1112233222111111OO....ObO..',
  '.....OOOggGggGggOOOOO......ObO..',
  '......ObbO.....ObbO........OO...',
  '.....OBbbO.....OBbbO............',
  '.....OOOO.......OOOO............',
  '................................',
  '................................',
];

/**
 * Moon Wizard uses a bespoke crescent-moon staff topper on its 32x32 frames
 * directly honoring `moon_fairy.png` and `moon_crystal_garden.png`.
 */
function withCrescentStaff(grid: readonly string[]): readonly string[] {
  return grid.map((row, y) => {
    if (y === 8) return row.replace('..OOOO..', '.OOGGO..');
    if (y === 9) return row.replace('.OmMMmO.', 'OGGwwO..');
    if (y === 10) return row.replace('.OMwwMO.', 'OGg..O..');
    if (y === 11) return row.replace('.OmMMmO.', 'OGGwwO..');
    if (y === 12) return row.replace('..OGGO..', '.OOGGO..');
    return row;
  });
}

const VERDANT_WIZARD_PALETTE: Record<string, string> = {
  O: '#151914',
  '1': '#1d4d24',
  '2': '#317a33',
  '3': '#5ab046',
  '4': '#98e067',
  a: '#ff9ec7', // Spring blossom band
  A: '#fff0f7',
  g: '#c78c28',
  G: '#ffe066',
  h: '#2a6627',
  H: '#57ab42',
  f: '#ffcf9e',
  F: '#ffe5c4',
  s: '#e39b78',
  e: '#165224',
  E: '#43b85a',
  w: '#ffffff',
  c: '#f0ead6',
  C: '#c2b99b',
  b: '#5c361d',
  B: '#995e34',
  m: '#42e09c',
  M: '#a8ffda',
  k: '#ffe875',
};

const MOON_WIZARD_PALETTE: Record<string, string> = {
  O: '#0e0b21',
  '1': '#191f59',
  '2': '#2d3a96',
  '3': '#4d61cc',
  '4': '#859bff',
  a: '#915eff', // Amethyst starlight band
  A: '#e3c7ff',
  g: '#d99826',
  G: '#ffea75',
  h: '#1b2061',
  H: '#4458c2',
  f: '#ffcf9e',
  F: '#ffe5c4',
  s: '#de9678',
  e: '#261869',
  E: '#6952e0',
  w: '#ffffff',
  c: '#d9f2ff',
  C: '#8abbe0',
  b: '#3b2442',
  B: '#6e457a',
  m: '#4ddbff',
  M: '#ccf7ff',
  k: '#ffe66d',
};

const EMBER_WIZARD_PALETTE: Record<string, string> = {
  O: '#1a0f12',
  '1': '#591620',
  '2': '#942430',
  '3': '#cf4246',
  '4': '#ff8270',
  a: '#f2a529', // Gilded archmage sash
  A: '#fff099',
  g: '#c78624',
  G: '#ffe36e',
  h: '#9ca3b5', // Silver-ivory archmage hair
  H: '#e6ebf5',
  f: '#ffcf9e',
  F: '#ffe5c4',
  s: '#e09877',
  e: '#592014',
  E: '#e66c2e',
  w: '#ffffff',
  c: '#f5ebd3',
  C: '#c9b795',
  b: '#522c19',
  B: '#8f522d',
  m: '#ff6f29',
  M: '#ffe875',
  k: '#ffbe47',
};

const BASE_WIZARD_FRAMES: Record<AdventurerFrameKey, readonly string[]> = {
  run0: WIZARD_RUN_0,
  run1: WIZARD_RUN_1,
  run2: WIZARD_RUN_2,
  run3: WIZARD_RUN_3,
  hit: WIZARD_HIT,
};

const MOON_WIZARD_FRAMES: Record<AdventurerFrameKey, readonly string[]> = {
  run0: withCrescentStaff(WIZARD_RUN_0),
  run1: withCrescentStaff(WIZARD_RUN_1),
  run2: withCrescentStaff(WIZARD_RUN_2),
  run3: withCrescentStaff(WIZARD_RUN_3),
  hit: WIZARD_HIT,
};

const SKIN_DEFINITIONS: Record<
  AdventurerSkin,
  { palette: Record<string, string>; frames: Record<AdventurerFrameKey, readonly string[]> }
> = {
  verdant_wizard: { palette: VERDANT_WIZARD_PALETTE, frames: BASE_WIZARD_FRAMES },
  moon_wizard: { palette: MOON_WIZARD_PALETTE, frames: MOON_WIZARD_FRAMES },
  ember_wizard: { palette: EMBER_WIZARD_PALETTE, frames: BASE_WIZARD_FRAMES },
};

export class AdventurerSpriteBank {
  private readonly cache = new Map<AdventurerSkin, Record<AdventurerFrameKey, HTMLCanvasElement>>();

  public getFrame(frameKey: AdventurerFrameKey, skin: AdventurerSkin): HTMLCanvasElement {
    let sheet = this.cache.get(skin);
    if (!sheet) {
      sheet = this.buildSheet(skin);
      this.cache.set(skin, sheet);
    }
    return sheet[frameKey];
  }

  private buildSheet(skin: AdventurerSkin): Record<AdventurerFrameKey, HTMLCanvasElement> {
    const def = SKIN_DEFINITIONS[skin];
    const result = {} as Record<AdventurerFrameKey, HTMLCanvasElement>;
    const keys: AdventurerFrameKey[] = ['run0', 'run1', 'run2', 'run3', 'hit'];
    for (const key of keys) {
      const spriteDef: PixelSpriteDefinition = {
        grid: def.frames[key],
        palette: def.palette,
      };
      result[key] = compilePixelSprite(spriteDef);
    }
    return result;
  }
}

export function getAllCharacterSpriteDefinitions(): Record<string, PixelSpriteDefinition> {
  const out: Record<string, PixelSpriteDefinition> = {};
  const skins: AdventurerSkin[] = ['verdant_wizard', 'moon_wizard', 'ember_wizard'];
  const keys: AdventurerFrameKey[] = ['run0', 'run1', 'run2', 'run3', 'hit'];
  for (const skin of skins) {
    for (const key of keys) {
      out[`${skin}_${key}`] = {
        grid: SKIN_DEFINITIONS[skin].frames[key],
        palette: SKIN_DEFINITIONS[skin].palette,
      };
    }
  }
  return out;
}
