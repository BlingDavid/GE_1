import type { PixelSpriteDefinition } from '../../engine/core/types';

/**
 * Generates an animated 2-frame 20x20 circular pixel-art sanctuary centerpiece
 * (fountains, wells, royal crests, glowing braziers, or obsidian altars).
 */
export function makeCircularLandmark(
  rimLight: string,
  rimMid: string,
  rimDark: string,
  coreDark: string,
  coreMid: string,
  coreGlow: string,
  sparkle: string,
): readonly [PixelSpriteDefinition, PixelSpriteDefinition] {
  const palette: Record<string, string> = {
    O: '#15121c',
    L: rimLight,
    S: rimMid,
    s: rimDark,
    b: coreDark,
    B: coreMid,
    c: coreGlow,
    w: sparkle,
  };

  const grid0 = [
    '......OOOOOOOO......',
    '....OOLLLLLLLLOO....',
    '...OLSSSSSSSSSSLO...',
    '..OLSSbbbbbbbbSSLO..',
    '.OLSbbBBBBBBBBbbSLO.',
    '.OSbBBccccccccBBbSO.',
    'OLSbBccBwwwwBccBbSLO',
    'OSsbBcwBccccBwcBbssO',
    'OSsbBcBBwccwBBcBbssO',
    'OSsbBccwcwwcwccBbssO',
    'OSsbBccwcwwcwccBbssO',
    'OSsbBcBBwccwBBcBbssO',
    'OSsbBcwBccccBwcBbssO',
    'OLSbBccBwwwwBccBbSLO',
    '.OSbBBccccccccBBbSO.',
    '.OLSbbBBBBBBBBbbSLO.',
    '..OLSSbbbbbbbbSSLO..',
    '...OSSSSSSSSSSSSO...',
    '....OOssssssssOO....',
    '......OOOOOOOO......',
  ];

  const grid1 = [
    '......OOOOOOOO......',
    '....OOLLLLLLLLOO....',
    '...OLSSSSSSSSSSLO...',
    '..OLSSbbbbbbbbSSLO..',
    '.OLSbbBBBBBBBBbbSLO.',
    '.OSbBBccwwwwccBBbSO.',
    'OLSbBcBBccccBBcBbSLO',
    'OSsbBccwBccBwccBbssO',
    'OSsbBcwBwwwwBwcBbssO',
    'OSsbBccBwcwBcccBbssO',
    'OSsbBcccBwcwBccBbssO',
    'OSsbBcwBwwwwBwcBbssO',
    'OSsbBccwBccBwccBbssO',
    'OLSbBcBBccccBBcBbSLO',
    '.OSbBBccwwwwccBBbSO.',
    '.OLSbbBBBBBBBBbbSLO.',
    '..OLSSbbbbbbbbSSLO..',
    '...OSSSSSSSSSSSSO...',
    '....OOssssssssOO....',
    '......OOOOOOOO......',
  ];

  return [
    { palette, grid: grid0 },
    { palette, grid: grid1 },
  ];
}
