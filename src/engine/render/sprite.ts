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

const SUN_PALADIN_BASE: readonly string[] = [
  '................................',
  '......OO..........OO............',
  '.....OyyO..OOOO..OyyO...........',
  '.....OgGyOOgGGgOOyGgO...........',
  '.....OgGGgG3443GgGGgO...........',
  '......OggG343322GggO...OOOO.....',
  '.......OO34322211OO...OmMMmO....',
  '........O33222211O....OMwwMO....',
  '........OgGGGGGGgO....OmMMmO....',
  '.......Og23333221gO.OOgGGGGgOO..',
  '.......O32OEOOEO21OOgG344332GgO.',
  '.......O322gOOg221OOgG332221GgO.',
  '........OO2gGGg21OO.OOgGGGGgOO..',
  '.....OOOO343gG343OOO...OOBOO....',
  '...OOrAAO3432234321O....ObO.....',
  '..OrAAaO332gGGg2211OO...OBO.....',
  '..OrAaO3322gAAg22211OO..ObO.....',
  '.OrAAOOGGGg2AA22221122O.OBO.....',
  '.OrAaOGmMMGgAA22332112OOObOO....',
  '.OrAaOGMwwMGgG22332112O342BO....',
  '.OrAaOGmMMGggGGGGg2111O32gBO....',
  '..OaAOgGGGg22gGGg2211OO21OBO....',
  '..OaAOgG3Gg22gAAg2211O...ObO....',
  '...OAO.OGgO22gAAg211O....OBO....',
  '...OO...OO.O2gAAg21O.....ObO....',
  '..........O32gAAg21O.....ObO....',
  '.........O321OAAO11O.....OO.....',
  '.........O21OOgGO11O............',
  '.........O32O...O21O............',
  '........Og32O...Og21O...........',
  '........OOOO.....OOOO...........',
  EMPTY_ROW,
];

const SUN_PALADIN_HIT: readonly string[] = [
  '................................',
  '....OO..........OO.......k......',
  '...OyyO..OOOO..OyyO.............',
  '...OgGyOOgGGgOOyGgO.............',
  '...OgGGgG3443GgGGgO.............',
  '....OggG343322GggO....OOOO......',
  '.....OO34322211OO....OmMMmO.....',
  '......O33222211O.....OMwwMO.....',
  '......OgGGGGGGgO.....OmMMmO.....',
  '.....Og23333221gO..OOgGGGGgOO...',
  '.....O32OwOOwO221OOgG344332GgO..',
  '.....O322gOOg2211OOgG332221GgO..',
  '......OO2gGGg21OO..OOgGGGGgOO...',
  '...OOOO343gG343OOO....OOBOO.....',
  '.OOrAAO3432234321O.....ObO......',
  '.OrAAOOGGGg2GG2211O....OBO..k...',
  '.OrAaOGmMMGgAA22211OO..ObO......',
  '.OrAaOGMwwMGAA2233212OOOBOO.....',
  '.OrAaOGmMMGgGG22332112O342BO....',
  '..OaAOgGGGg2gGGGGg2111O32gBO....',
  '..OaAOgG3Gg22gGGg2211OO21OBO....',
  '...OAO.OGgO22gAAg211O....ObO....',
  '...OO...OO.O2gAAg21O.....OBO....',
  '..........O32gAAg21O.....ObO....',
  '.........O321OAAO11O.....ObO....',
  '........O21OO.OO.O11O....OO.....',
  '.......O32O.......O21O..........',
  '......Og32O.......Og21O.........',
  '......OOOO.........OOOO.........',
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
];

const SHADOW_ROGUE_BASE: readonly string[] = [
  '................................',
  '.............OOOOO..............',
  '...........OO34432OO............',
  '..........O344332211O...........',
  '.........O34322221111O..........',
  '........O343222111111O..........',
  '.......O34322111111111O.........',
  '.......O332211OOOOO111O.........',
  '......O33221O111111O11O....OO...',
  '......O3221O1mM11mM1O1O...OsCO..',
  '......O2211O1Mw11Mw1O1O..OsCcO..',
  '.....OO2211O11111111O1O..OsCO...',
  '...OOAAa211OOddDDddOO1O.OsCcO...',
  '..OAAaaAO111OdDDddDO11O.OsCO....',
  '.OAAaO..O2211OddddO211OOmMMmO...',
  '.OAaO..OO33221OOOO2211OOMwwMO...',
  '..OO..O3432222gGGg2211OOmMMmO...',
  '.....O34322122bBBb2211OOdDOO....',
  '.....O33221122bggb22122OddO.....',
  '....O332211222bBBb22122O11O.....',
  '...O3221O11222211222111O21O.....',
  '..OsCcO.O22211222211122O.OO.....',
  '.OsCcO..O21112211221111O........',
  '.OsCO...O11122111122111O........',
  '..OO.....OO211O..O211OO.........',
  '..........O211O..O211O..........',
  '.........O3211O..O211O..........',
  '.........ObB1O....ObB1O.........',
  '........ObBBbO....ObBBbO........',
  '........OOOOO......OOOOO........',
  EMPTY_ROW,
  EMPTY_ROW,
];

const SHADOW_ROGUE_HIT: readonly string[] = [
  '................................',
  '...........OOOOO.........k......',
  '.........OO34432OO..............',
  '........O344332211O.............',
  '.......O34322221111O............',
  '......O343222111111O....k.......',
  '.....O34322111111111O...........',
  '.....O332211OOOOO111O.....OO....',
  '....O33221O111111O11O....OsCO...',
  '....O3221O1wM11wM1O1O...OsCcO...',
  '...OO2211O1Mw11Mw1O1O...OsCO....',
  '.OOAAa211O11111111O1O..OsCcO....',
  '.OAAaaAO11OOddDDddOO1O.OsCO.....',
  '.OAAaO..O221OdDDddDO11OOmMMmO...',
  '..OO...OO3322OddddO211OOMwwMO...',
  '......O3432221OOOO2211OOmMMmO...',
  '.....O34322122gGGg2211OOdDOO....',
  '....O332211222bBBb22122OddO.....',
  '...OsCcO112222bggb22122O11O.....',
  '..OsCcO.O22211bBBb22111O21O.....',
  '..OsCO..O21112211221111O.OO.....',
  '...OO....O111221122111O.........',
  '..........OO211OO211OO..........',
  '.........O211O....O211O.........',
  '........O3211O....O211O.........',
  '.......ObB1O........ObB1O.......',
  '......ObBBbO........ObBBbO......',
  '......OOOOO..........OOOOO......',
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
];

const PYRO_BERSERKER_BASE: readonly string[] = [
  '................................',
  '....OO..............OO..........',
  '...OwCO............OCwO....OO...',
  '...OCcO...OOOOOO...OcCO...O23O..',
  '...OcCO.OO344332OO.OCcO..O2m3O..',
  '....OcCO3433222211OCcO...O2M3O..',
  '.....OO343221122111OO...O2mM3O..',
  '......O332221122211O....O2mM2O..',
  '......O221111111111O...O2mMm2O..',
  '.....OAO221gGGg122OAO..O2mMm2O..',
  '....OAAOfFOEOOEOFFOAAO.O2mMm2O..',
  '....OgAOfFFffffFFfOAgO.O2mM2O...',
  '...OAgAOAAgGGGGgAAOAgAO2mMm2O...',
  '...OgAAOAAgGAAgGAAOAAgO2mM2O....',
  '..OOrRROAAAgAAgAAAOrrROmMMmO....',
  '.OrRRRrOOAAgGGgAAOOrrROMwwMO....',
  '.OrRRrO343gAAAAg343OrrOmMMmO....',
  '.OrrRO34322bBBb22211OrOObOO.....',
  '..OOO.O3322bGGb2211122OfFbO.....',
  '......O2221bBBb2111122OfFBbO....',
  '......O2211rRRr2111121OOffO.....',
  '.....O22111rRRr111111O..OO......',
  '.....O1111gGGGGg11111O..........',
  '......OO11gGrrGg111OO...........',
  '.......O211OrRO112O.............',
  '.......O21O.OO.O21O.............',
  '......O321O....O211O............',
  '......ObBbO....ObBbO............',
  '.....O1bBbO....O1bBbO...........',
  '.....OOOOO......OOOOO...........',
  EMPTY_ROW,
  EMPTY_ROW,
];

const PYRO_BERSERKER_HIT: readonly string[] = [
  '................................',
  '..OO..............OO......k.....',
  '.OwCO............OCwO.....OO....',
  '.OCcO...OOOOOO...OcCO....O23O...',
  '.OcCO.OO344332OO.OCcO...O2m3O...',
  '..OcCO3433222211OCcO....O2M3O...',
  '...OO343221122111OO....O2mM3O...',
  '....O332221122211O.....O2mM2O...',
  '....O221111111111O....O2mMm2O...',
  '...OAO221gGGg122OAO...O2mMm2O...',
  '..OAAOfFOwOOwOFFOAAO..O2mMm2O...',
  '..OgAOfFFfOOfFFfOAgO..O2mM2O....',
  '.OAgAOAAgGOGGgAAOAgAO.O2mM2O....',
  '.OgAAOAAgGAAgGAAOAAgO.OmMMmO....',
  '.OrRROOAAAgAAgAAAOOrrROMwwMO..k.',
  '.OrRRrO343gGGg343OrrROOmMMmO....',
  '..OrrRO3432bBBb2211OrOObOO......',
  '...OOO.O332bGGb211122OfFbO......',
  '.......O221bBBb211122OfFBbO.....',
  '......O2211rRRr111121OOffO......',
  '.....O1111gGGGGg1111O..OO.......',
  '......OO11gGrrGg11OO............',
  '......O211O.OO.O112O............',
  '.....O321O......O211O...........',
  '.....ObBbO......ObBbO...........',
  '....O1bBbO......O1bBbO..........',
  '....OOOOO........OOOOO..........',
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
  EMPTY_ROW,
];

const FROST_NECROMANCER_BASE: readonly string[] = [
  '................................',
  '............OO..................',
  '......OO...OcCO...OO............',
  '.....OcCO..OCwO..OcCO...........',
  '.....OCcO.OcCCcO.OcCO...........',
  '......OCcOO3443OOcCO....OO......',
  '.......OO34433221OO....OccO.....',
  '.......O3432222111O...OmMMmO....',
  '......O34322221111O...OMwwMO....',
  '......O33221111111O...OmMMmO....',
  '.....O33221OOOOO111O...OccO.....',
  '.....O3221OhHHHho11O...OggO.....',
  '.....O221OhHOmHOmHO1O...OBO.....',
  '.....O221OhHOMHOMHO1O...OhO.....',
  '......O211OhHHOHhHO1O...OBO.....',
  '......OO211OhOHoHO1OO...OhO.....',
  '.....OO3432OOOhOO232OO..OBO.....',
  '....O34322gGGGGGGg221OO.OhO.....',
  '...O34322gGccGGccGg211O.OBO.....',
  '...O332222gG3432Gg2211OOObOO....',
  '..O3322122223432221122OhHhbO....',
  '..O2221122223322211222OOhHO.....',
  '..O22111222gGGGGg21111O.OBO.....',
  '...O21112222343222111O..OhO.....',
  '...O11112222332222111O..OBO.....',
  '...O1111221122211211O...OhO.....',
  '...O11O11O221O221O11O...OBO.....',
  '...OO..OO.O1O.O1O..OO...OO......',
  '.......k...O...O...k............',
  '..........OcO.OcO...............',
  '...........O...O................',
  EMPTY_ROW,
];

const FROST_NECROMANCER_HIT: readonly string[] = [
  '................................',
  '..........OO.............k......',
  '....OO...OcCO...OO..............',
  '...OcCO..OCwO..OcCO.............',
  '...OCcO.OcCCcO.OcCO.....OO......',
  '....OCcOO3443OOcCO.....OccO.....',
  '.....OO34433221OO.....OmMMmO....',
  '.....O3432222111O.....OMwwMO....',
  '....O34322221111O.....OmMMmO....',
  '....O33221111111O......OccO.....',
  '...O33221OOOOO111O.....OggO.....',
  '...O3221OhHHHho11O......OBO.....',
  '...O221OhHOwHOwHO1O.....OhO.....',
  '...O221OhHOMHOMHO1O.....OBO.....',
  '....O211OhHHOHhHO1O.....OhO.....',
  '....OO211OhOOOoHO1OO....OBO..k..',
  '...OO3432OOOhOO232OO....OhO.....',
  '..O34322gGGGGGGg221OO..OObOO....',
  '.O34322gGccGGccGg211OOOhHhbO....',
  '.O332222gG3432Gg221122OOhHO.....',
  '.O2221222234322211111O..OBO.....',
  '..O221122gGGGGg21111O...OhO.....',
  '..O1111222343222111O....OBO.....',
  '..O111122123211211O.....OhO.....',
  '..O11O11O221O221O1O.....OBO.....',
  '..OO..OO.O1O.O1O.OO.....OO......',
  '......k...O...O...k.............',
  '.........OcO.OcO................',
  '..........O...O.................',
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

const SUN_PALADIN_PALETTE: Record<string, string> = {
  O: '#14101f', '1': '#8896b3', '2': '#c2cee3', '3': '#edf4ff', '4': '#ffffff',
  g: '#b87a14', G: '#ffd84d', y: '#fff6a8', a: '#8f1723', A: '#d92638', r: '#ff6b6b',
  E: '#ffbe2e', w: '#ffffff', b: '#5c371c', B: '#9c6234', m: '#ff9e24', M: '#fff49c', k: '#ffcf4d',
};

const SHADOW_ROGUE_PALETTE: Record<string, string> = {
  O: '#0e081a', '1': '#1a1130', '2': '#2f1e54', '3': '#4e3285', '4': '#8160c7',
  a: '#591a59', A: '#a33ed9', d: '#231d33', D: '#3e3557', g: '#907ec2', G: '#d8c7ff',
  c: '#6b7794', C: '#b8c8e6', s: '#eef6ff', b: '#2b1e2e', B: '#543c59',
  m: '#b84dff', M: '#f0c4ff', k: '#e08aff', w: '#ffffff',
};

const PYRO_BERSERKER_PALETTE: Record<string, string> = {
  O: '#170d14', '1': '#29232c', '2': '#4a4252', '3': '#7a7085', '4': '#b8b0c4',
  a: '#b82514', A: '#ff5b1f', g: '#ff9c24', G: '#ffe45e', r: '#78141c', R: '#cc242b',
  c: '#b59a7a', C: '#ebd8be', f: '#ebac7f', F: '#ffd2ad', E: '#ffbe2e', w: '#fff8eb',
  b: '#4a2518', B: '#854529', m: '#ff3b14', M: '#fff066', k: '#ff8c2b',
};

const FROST_NECROMANCER_PALETTE: Record<string, string> = {
  O: '#0b1021', '1': '#12203b', '2': '#1f3e6e', '3': '#386fa8', '4': '#7bc4ed',
  c: '#4cc3e8', C: '#a6f4ff', g: '#1b6f8a', G: '#63f0ff', h: '#90a3b5', H: '#dcebf7',
  o: '#56687a', b: '#1e2438', B: '#3d4c6b', m: '#24e0ff', M: '#c4ffff', k: '#7ef3ff', w: '#f0fdff',
};

export const ALL_ADVENTURER_SKINS: readonly AdventurerSkin[] = [
  'master_wizard',
  'elder_witch',
  'sun_paladin',
  'shadow_rogue',
  'pyro_berserker',
  'frost_necromancer',
];

const SKIN_DEFINITIONS: Record<
  AdventurerSkin,
  { palette: Record<string, string>; frames: Record<AdventurerFrameKey, readonly string[]> }
> = {
  master_wizard: { palette: MASTER_WIZARD_PALETTE, frames: buildRunCycle(MASTER_WIZARD_BASE, MASTER_WIZARD_HIT) },
  elder_witch: { palette: ELDER_WITCH_PALETTE, frames: buildRunCycle(ELDER_WITCH_BASE, ELDER_WITCH_HIT) },
  sun_paladin: { palette: SUN_PALADIN_PALETTE, frames: buildRunCycle(SUN_PALADIN_BASE, SUN_PALADIN_HIT) },
  shadow_rogue: { palette: SHADOW_ROGUE_PALETTE, frames: buildRunCycle(SHADOW_ROGUE_BASE, SHADOW_ROGUE_HIT) },
  pyro_berserker: { palette: PYRO_BERSERKER_PALETTE, frames: buildRunCycle(PYRO_BERSERKER_BASE, PYRO_BERSERKER_HIT) },
  frost_necromancer: {
    palette: FROST_NECROMANCER_PALETTE,
    frames: buildRunCycle(FROST_NECROMANCER_BASE, FROST_NECROMANCER_HIT),
  },
};

const FRAME_KEYS: readonly AdventurerFrameKey[] = ['run0', 'run1', 'run2', 'run3', 'hit'];

export class AdventurerSpriteBank {
  private readonly cache = new Map<AdventurerSkin, Record<AdventurerFrameKey, HTMLCanvasElement>>();

  public getFrame(frameKey: AdventurerFrameKey, skin: AdventurerSkin): HTMLCanvasElement {
    let sheet = this.cache.get(skin);
    if (!sheet) {
      const def = SKIN_DEFINITIONS[skin] ?? SKIN_DEFINITIONS.master_wizard;
      sheet = {} as Record<AdventurerFrameKey, HTMLCanvasElement>;
      for (const key of FRAME_KEYS) {
        sheet[key] = compileRefined32BitSprite({ grid: def.frames[key], palette: def.palette });
      }
      this.cache.set(skin, sheet);
    }
    return sheet[frameKey];
  }

  public precompileAll(): void {
    for (const skin of ALL_ADVENTURER_SKINS) {
      this.getFrame('hit', skin);
    }
  }
}

export function getAllCharacterSpriteDefinitions(): Record<string, PixelSpriteDefinition> {
  const out: Record<string, PixelSpriteDefinition> = {};
  for (const skin of ALL_ADVENTURER_SKINS) {
    for (const key of FRAME_KEYS) {
      out[`${skin}_${key}`] = {
        grid: SKIN_DEFINITIONS[skin].frames[key],
        palette: SKIN_DEFINITIONS[skin].palette,
      };
    }
  }
  return out;
}
