import type { AdventurerSkin, PixelSpriteDefinition } from '../core/types';
import { compileRefined32BitSprite } from './pixelCompiler';

export type AdventurerFrameKey = 'run0' | 'run1' | 'run2' | 'run3' | 'hit';

const EMPTY_ROW = '................................';

const MASTER_WIZARD_BASE: readonly string[] = [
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
  EMPTY_ROW,
  EMPTY_ROW,
];

const ELDER_WITCH_BASE: readonly string[] = [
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
  EMPTY_ROW,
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
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
];

/** Derives 4 crisp 32x32 stride/bob frames from a base sprite without duplicating 100+ rows. */
function shiftFrame(grid: readonly string[], dx: number, dy: number, pulseOrb: boolean): readonly string[] {
  return grid.map((_, y) => {
    const srcY = y - dy;
    if (srcY < 0 || srcY >= grid.length) return EMPTY_ROW;
    let row = grid[srcY]!;
    if (dx > 0) row = '.'.repeat(dx) + row.slice(0, 32 - dx);
    else if (dx < 0) row = row.slice(-dx) + '.'.repeat(-dx);
    if (pulseOrb) row = row.replace('OmMMmO', 'OkMMkO');
    return row;
  });
}

function buildRunCycle(base: readonly string[], hit: readonly string[]): Record<AdventurerFrameKey, readonly string[]> {
  return {
    run0: base,
    run1: shiftFrame(base, 0, 1, true),
    run2: shiftFrame(base, 1, 0, false),
    run3: shiftFrame(base, -1, 1, true),
    hit,
  };
}

const MASTER_WIZARD_PALETTE: Record<string, string> = {
  O: '#111021', '1': '#1a2766', '2': '#2b479e', '3': '#4772d4', '4': '#85b3ff',
  a: '#b8252a', A: '#ff6e66', g: '#c78c24', G: '#ffe366', h: '#9aa4b8', H: '#eef3fc',
  f: '#ffcf9e', F: '#ffe5c4', s: '#e09877', e: '#1d3680', E: '#5496ff', w: '#ffffff',
  c: '#f5ebd3', C: '#c9b795', b: '#57311b', B: '#945730', m: '#ff5224', M: '#ffe052', k: '#ff9642',
};

const ELDER_WITCH_PALETTE: Record<string, string> = {
  O: '#120a1c', '1': '#24143d', '2': '#3d2266', '3': '#64389e', '4': '#9c68db',
  a: '#1f8a42', A: '#6ef27e', g: '#c99228', G: '#ffe46e', h: '#8b7fa6', H: '#ded6f2',
  f: '#f5cfa8', F: '#ffe6cc', s: '#d69480', e: '#126334', E: '#54f07a', w: '#ffffff',
  c: '#d4f7dc', C: '#7eb893', b: '#3b2436', B: '#6e4564', m: '#2be04f', M: '#d9ff8c', k: '#7dff75',
};

const SKIN_DEFINITIONS: Record<
  AdventurerSkin,
  { palette: Record<string, string>; frames: Record<AdventurerFrameKey, readonly string[]> }
> = {
  master_wizard: { palette: MASTER_WIZARD_PALETTE, frames: buildRunCycle(MASTER_WIZARD_BASE, MASTER_WIZARD_HIT) },
  elder_witch: { palette: ELDER_WITCH_PALETTE, frames: buildRunCycle(ELDER_WITCH_BASE, ELDER_WITCH_HIT) },
};

const FRAME_KEYS: readonly AdventurerFrameKey[] = ['run0', 'run1', 'run2', 'run3', 'hit'];

export class AdventurerSpriteBank {
  private readonly cache = new Map<AdventurerSkin, Record<AdventurerFrameKey, HTMLCanvasElement>>();

  public getFrame(frameKey: AdventurerFrameKey, skin: AdventurerSkin): HTMLCanvasElement {
    let sheet = this.cache.get(skin);
    if (!sheet) {
      const def = SKIN_DEFINITIONS[skin];
      sheet = {} as Record<AdventurerFrameKey, HTMLCanvasElement>;
      for (const key of FRAME_KEYS) {
        sheet[key] = compileRefined32BitSprite({ grid: def.frames[key], palette: def.palette });
      }
      this.cache.set(skin, sheet);
    }
    return sheet[frameKey];
  }
}

export function getAllCharacterSpriteDefinitions(): Record<string, PixelSpriteDefinition> {
  const out: Record<string, PixelSpriteDefinition> = {};
  for (const skin of ['master_wizard', 'elder_witch'] as const) {
    for (const key of FRAME_KEYS) {
      out[`${skin}_${key}`] = {
        grid: SKIN_DEFINITIONS[skin].frames[key],
        palette: SKIN_DEFINITIONS[skin].palette,
      };
    }
  }
  return out;
}
