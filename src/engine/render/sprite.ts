import type { AdventurerSkin, PixelSpriteDefinition } from '../core/types';
import { compilePixelSprite } from './pixelCompiler';

export type AdventurerFrameKey = 'run0' | 'run1' | 'run2' | 'run3' | 'hit';

/**
 * 32x32 32-bit pixel-art sprites for GE_1's two playable spellcasters:
 *  - Master Wizard (royal sapphire & gold archmage with silver beard accent & red fire-orb staff)
 *  - Elder Witch (crooked wide-brimmed twilight witch hat, gold buckle, plum-emerald cloak & green witchfire staff)
 */

const MASTER_WIZARD_RUN_0: readonly string[] = [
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
  '.....OhhHhFFFFFFhHhhO.....OObOO.',
  '......OOhHHhHHhHHhOO.....OfFBbO.',
  '.....OO23GccHHccG32OO...OfffBO..',
  '....O3432GccHHccG221OO.OOfsOBO..',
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

const MASTER_WIZARD_RUN_1: readonly string[] = [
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
  '.....OhhHhFFFFFFhHhhO.....OObOO.',
  '......OOhHHhHHhHHhOO.....OfFBbO.',
  '....OOO23GccHHccG32OO...OfffBO..',
  '...O34322GccHHccG221OO.OOfsOBO..',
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

const MASTER_WIZARD_RUN_2: readonly string[] = [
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
  '.....OhhHhFFFFFFhHhhO....OfFBbO.',
  '......OOhHHhHHhHHhOO....OfffBO..',
  '.....OO23GccHHccG32OO..OOfsOBO..',
  '...OO3432GccHHccG221OOO222OObO..',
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

const MASTER_WIZARD_RUN_3: readonly string[] = [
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
  '......OhhHhFFFFFFhHhhO....OObOO.',
  '.......OOhHHhHHhHHhOO....OfFBbO.',
  '.....OO23GccHHccG32OO...OfffBO..',
  '....O3432GccHHccG221OO.OOfsOBO..',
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

const MASTER_WIZARD_HIT: readonly string[] = [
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
  '....OhhHhFFOOFFhHhhO....OfFBbO..',
  '.....OOhHHhHHhHHhOO....OfffBO...',
  '...OO233GccHHccG332OO.OOfsOBO...',
  '..O34322GccHHccG2221OOO22OObO...',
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

// Elder Witch features a wider crooked brimmed witch hat, flowing long hair,
// golden hat buckle, layered emerald-trimmed witch cloak, and emerald witchfire orb staff!
const ELDER_WITCH_RUN_0: readonly string[] = [
  '.............OOOOO..............',
  '...........OO34432OO............',
  '..........O344332211O...........',
  '..........OO33322211O...........',
  '...........O34322211O...........',
  '..........O3432222111O..........',
  '.........O34322222111O..........',
  '........O3432222221111O...OOOO..',
  '.......O34322222221111O..OmMMmO.',
  '......O343aaaaGGaaa111O..OMwwMO.',
  '.....O3432aAAaGGAaa211O..OmMMmO.',
  '..OOO34332aaaaGGaaa221OOO.OaaO..',
  '.O3433222222222222221111O..OBO..',
  'O34322211111111111111111O..ObO..',
  '.OOOOOOOhHffFFFFffHhOOOO...OBO..',
  '.....OOhHffFFFFFFffHhO.....ObO..',
  '....OhHhfEwfffffEwfHhHO....OBO..',
  '....OhHhfeeffsfeeffHhHO.k..ObO..',
  '....OhHhhfFFFFFFffhhHHO...OObOO.',
  '...OhHhhhsFFFFFFshhhHHO..OfFBbO.',
  '...OhHhOO23GccGGccG32OO.OfffBO..',
  '...OhHO3432aAaccAa221OOOOfsOBO..',
  '...OO.O34322aAAAAa22111O22OObO..',
  '......O3322223432221112321OOBO..',
  '.....O3322122343221221112O..ObO.',
  '....O22211122332221121111O..OBO.',
  '....O2111122222222111111O...ObO.',
  '.....OOOOaaAaaAaaAaaOOOO....ObO.',
  '........ObbO...ObbO.........OO..',
  '.......OBbbO...OBbbO............',
  '.......OOOO.....OOOO............',
  '................................',
];

const ELDER_WITCH_RUN_1: readonly string[] = [
  '................................',
  '............OOOOO...............',
  '..........OO34432OO.............',
  '.........O344332211O............',
  '.........OO33322211O............',
  '..........O34322211O............',
  '.........O3432222111O...........',
  '........O34322222111O.....OOOO..',
  '.......O3432222221111O...OkMMkO.',
  '......O343aaaaGGaaa11O...OMwwMO.',
  '.....O3432aAAaGGAaa21O...OmMMmO.',
  '..OOO34332aaaaGGaaa22OOO..OaaO..',
  '.O343322222222222222111O...OBO..',
  'O3432221111111111111111O...ObO..',
  '.OOOOOOOhHffFFFFffHhOOO....OBO..',
  '.....OOhHffFFFFFFffHhO..k..ObO..',
  '....OhHhfEwfffffEwfHhHO....OBO..',
  '....OhHhfeeffsfeeffHhHO....ObO..',
  '....OhHhhfFFFFFFffhhHHO...OObOO.',
  '...OhHhhhsFFFFFFshhhHHO..OfFBbO.',
  '...OhHhOO23GccGGccG32OO.OfffBO..',
  '...OhHO3432aAaccAa221OOOOfsOBO..',
  '....O.O34322aAAAAa22111O22OObO..',
  '.....O33222223432221112321OOBO..',
  '.....O2221122343221221112O..ObO.',
  '.....O2211122332221121111O..OBO.',
  '......OO1122222222111111O...ObO.',
  '.......OOaaAaaAaaAaaOOOO....ObO.',
  '.........ObbO.ObbO..........OO..',
  '........OBbbO..OBbbO............',
  '........OOOO....OOOO............',
  '................................',
];

const ELDER_WITCH_RUN_2: readonly string[] = [
  '..............OOOOO.............',
  '............OO34432OO...........',
  '...........O344332211O..........',
  '...........OO33322211O..........',
  '............O34322211O..........',
  '...........O3432222111O.........',
  '..........O34322222111O...OOOO..',
  '........OO3432222221111O.OmMMmO.',
  '.......O343222222211111O.OMwwMO.',
  '......O343aaaaGGaaa1111O.OmMMmO.',
  '.....O3432aAAaGGAaa211OO..OaaO..',
  '..OOO34332aaaaGGaaa221OOO..OBO..',
  '.O3433222222222222221111O..ObO..',
  'O34322211111111111111111O..OBO..',
  '.OOOOOOOhHffFFFFffHhOOOO...ObO..',
  '.....OOhHffFFFFFFffHhO.....OBO..',
  '....OhHhfEwfffffEwfHhHO....ObO..',
  '....OhHhfeeffsfeeffHhHO...OObOO.',
  '....OhHhhfFFFFFFffhhHHO..OfFBbO.',
  '...OhHhhhsFFFFFFshhhHHO.OfffBO..',
  '..OhHHhOO23GccGGccG32OOOOfsOBO..',
  '..OhHHO3432aAaccAa22111O22OObO..',
  '...OO.O34322aAAAAa22112321OOBO..',
  '.....O3322222343222111121O..ObO.',
  '....O3322112234322122111O...OBO.',
  '....O222111223322211211O....ObO.',
  '.....OO111222222221111O..k..ObO.',
  '......OOOaaAaaAaaAaaOO......OO..',
  '.......ObbO.....ObbO............',
  '......OBbbO.....OBbbO...........',
  '......OOOO.......OOOO...........',
  '................................',
];

const ELDER_WITCH_RUN_3: readonly string[] = [
  '................................',
  '.............OOOOO..............',
  '...........OO34432OO............',
  '..........O344332211O...........',
  '..........OO33322211O...........',
  '...........O34322211O...........',
  '..........O3432222111O....k.....',
  '.........O34322222111O....OOOO..',
  '........O3432222221111O..OmMMmO.',
  '.......O343aaaaGGaaa11O..OMwwMO.',
  '......O3432aAAaGGAaa21O..OkMMkO.',
  '...OOO34332aaaaGGaaa22OOO.OaaO..',
  '..O343322222222222222111O..OBO..',
  '.O3432221111111111111111O..ObO..',
  '..OOOOOOOhHffFFFFffHhOOO...OBO..',
  '......OOhHffFFFFFFffHhO....ObO..',
  '.....OhHhfEwfffffEwfHhHO...OBO..',
  '.....OhHhfeeffsfeeffHhHO...ObO..',
  '.....OhHhhfFFFFFFffhhHHO..OObOO.',
  '....OhHhhhsFFFFFFshhhHHO.OfFBbO.',
  '....OhHhOO23GccGGccG32OOOfffBO..',
  '....OhHO3432aAaccAa221OOOfsOBO..',
  '.....O.O34322aAAAAa2211O22OObO..',
  '......O3322223432221112321OOBO..',
  '......O222122343221221112O..ObO.',
  '......O221122332221121111O..OBO.',
  '.......OO122222222111111O...ObO.',
  '........OaaAaaAaaAaaOOOO....ObO.',
  '........ObbO..ObbO..........OO..',
  '.......OBbbO..OBbbO.............',
  '.......OOOO....OOOO.............',
  '................................',
];

const ELDER_WITCH_HIT: readonly string[] = [
  '...........OOOOO................',
  '.........OO34432OO........k.....',
  '........O344332211O.............',
  '........OO33322211O.............',
  '.........O34322211O.............',
  '........O3432222111O............',
  '.......O34322222111O..k.........',
  '......O3432222221111O...........',
  '.....O343aaaaGGaaa111O....OOOO..',
  '....O3432aAAaGGAaa211O...OmMMmO.',
  '.OOO34332aaaaGGaaa221OO..OMwwMO.',
  'O343322222222222222111O..OmMMmO.',
  '.OOOOOO22111111111OOOO....OaaO..',
  '....OOhHffFFFFffHhO........OBO..',
  '...OhHffFFFFFFffHhHO.......ObO..',
  '...OhHhfOOffffOOfhHHO......OBO..',
  '...OhHhfOwffffwOfhHHO.....OObOO.',
  '...OhHhhfFFOOFFfhhHHO....OfFBbO.',
  '....OhHhsFFFFFFshhHHO...OfffBO..',
  '..OO233GccGGccG332OO...OOfsOBO..',
  '.O34322aAaccAa2221OOOOO22OObO...',
  '.O343222aAAAAa2211123211OOBO....',
  '.O332212234322212111121O..ObO...',
  '..O2221123432221121111O...OBO...',
  '...OO111223322211111OO....ObO...',
  '.....OOOaaAaaAaaAaaOO.....ObO...',
  '......ObbO.....ObbO.......OO....',
  '.....OBbbO.....OBbbO............',
  '.....OOOO.......OOOO............',
  '................................',
  '................................',
  '................................',
];

const MASTER_WIZARD_PALETTE: Record<string, string> = {
  O: '#111021',
  '1': '#1a2766',
  '2': '#2b479e',
  '3': '#4772d4',
  '4': '#85b3ff',
  a: '#b8252a', // Royal crimson hatband
  A: '#ff6e66',
  g: '#c78c24',
  G: '#ffe366',
  h: '#9aa4b8', // Silver archmage hair & beard
  H: '#eef3fc',
  f: '#ffcf9e',
  F: '#ffe5c4',
  s: '#e09877',
  e: '#1d3680',
  E: '#5496ff',
  w: '#ffffff',
  c: '#f5ebd3',
  C: '#c9b795',
  b: '#57311b',
  B: '#945730',
  m: '#ff5224', // Blazing red-orange fire orb
  M: '#ffe052',
  k: '#ff9642',
};

const ELDER_WITCH_PALETTE: Record<string, string> = {
  O: '#120a1c',
  '1': '#24143d',
  '2': '#3d2266',
  '3': '#64389e',
  '4': '#9c68db',
  a: '#1f8a42', // Witchfire emerald band & trim
  A: '#6ef27e',
  g: '#c99228',
  G: '#ffe46e',
  h: '#8b7fa6', // Elder silver-lavender hair
  H: '#ded6f2',
  f: '#f5cfa8',
  F: '#ffe6cc',
  s: '#d69480',
  e: '#126334',
  E: '#54f07a',
  w: '#ffffff',
  c: '#d4f7dc',
  C: '#7eb893',
  b: '#3b2436',
  B: '#6e4564',
  m: '#2be04f', // Radiant green witchfire orb
  M: '#d9ff8c',
  k: '#7dff75',
};

const SKIN_DEFINITIONS: Record<
  AdventurerSkin,
  { palette: Record<string, string>; frames: Record<AdventurerFrameKey, readonly string[]> }
> = {
  master_wizard: {
    palette: MASTER_WIZARD_PALETTE,
    frames: {
      run0: MASTER_WIZARD_RUN_0,
      run1: MASTER_WIZARD_RUN_1,
      run2: MASTER_WIZARD_RUN_2,
      run3: MASTER_WIZARD_RUN_3,
      hit: MASTER_WIZARD_HIT,
    },
  },
  elder_witch: {
    palette: ELDER_WITCH_PALETTE,
    frames: {
      run0: ELDER_WITCH_RUN_0,
      run1: ELDER_WITCH_RUN_1,
      run2: ELDER_WITCH_RUN_2,
      run3: ELDER_WITCH_RUN_3,
      hit: ELDER_WITCH_HIT,
    },
  },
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
  const skins: AdventurerSkin[] = ['master_wizard', 'elder_witch'];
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
