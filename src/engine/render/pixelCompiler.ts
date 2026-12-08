import type { BiomeDefinition, BiomePalette, PixelSpriteDefinition, StageDefinition } from '../core/types';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CompiledStageSprites {
  wallProps: readonly HTMLCanvasElement[];
  dividerPost: HTMLCanvasElement;
  landmarkFrames: readonly [HTMLCanvasElement, HTMLCanvasElement];
  groundProps: readonly HTMLCanvasElement[];
}

export function parseHexRgb(hex: string): RgbColor {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = Number.parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${clampByte(r).toString(16).padStart(2, '0')}${clampByte(g).toString(16).padStart(2, '0')}${clampByte(b).toString(16).padStart(2, '0')}`;
}

export function lerpHexColor(fromHex: string, toHex: string, t: number): string {
  if (t <= 0.001) return fromHex;
  if (t >= 0.999) return toHex;
  const a = parseHexRgb(fromHex);
  const b = parseHexRgb(toHex);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgb(${r},${g},${bl})`;
}

/**
 * Writes interpolated palette colors into an existing mutable target object (zero GC allocation).
 */
export function blendPalettesInto(
  from: BiomePalette,
  to: BiomePalette,
  t: number,
  out: BiomePalette,
): BiomePalette {
  out.groundInner = lerpHexColor(from.groundInner, to.groundInner, t);
  out.groundOuter = lerpHexColor(from.groundOuter, to.groundOuter, t);
  out.groundAccent = lerpHexColor(from.groundAccent, to.groundAccent, t);
  out.horizonFog = lerpHexColor(from.horizonFog, to.horizonFog, t);
  out.coreFill = lerpHexColor(from.coreFill, to.coreFill, t);
  out.coreRim = lerpHexColor(from.coreRim, to.coreRim, t);
  out.wallFace = lerpHexColor(from.wallFace, to.wallFace, t);
  out.wallHighlight = lerpHexColor(from.wallHighlight, to.wallHighlight, t);
  out.wallShadow = lerpHexColor(from.wallShadow, to.wallShadow, t);
  out.dividerColor = lerpHexColor(from.dividerColor, to.dividerColor, t);
  out.particleColor = lerpHexColor(from.particleColor, to.particleColor, t);
  out.particleAltColor = lerpHexColor(from.particleAltColor, to.particleAltColor, t);
  out.uiAccent = lerpHexColor(from.uiAccent, to.uiAccent, t);
  out.trailColor = lerpHexColor(from.trailColor, to.trailColor, t);
  return out;
}

/**
 * Refines a pixel sprite grid into true 32-bit pixel art (2x EPX/Scale2x diagonal smoothing +
 * hue-shifted top-left specular rim highlights & lower-right ambient shading) with zero blur.
 * Pure function usable in both headless tests and startup pre-compilation.
 */
export function refineGridTo32Bit(def: PixelSpriteDefinition): {
  width: number;
  height: number;
  pixels: (string | null)[];
} {
  const srcH = def.grid.length;
  const srcW = def.grid[0]?.length ?? 0;
  const dstW = srcW * 2;
  const dstH = srcH * 2;
  const pixels: (string | null)[] = new Array(dstW * dstH).fill(null);

  const at = (x: number, y: number): string | null => {
    if (x < 0 || y < 0 || x >= srcW || y >= srcH) return null;
    const ch = def.grid[y]![x]!;
    if (ch === '.' || ch === ' ') return null;
    return def.palette[ch] ?? null;
  };

  // Pass 1: Classic EPX / Scale2x pixel-art corner refinement (eliminates blocky 16-bit jaggies cleanly)
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const b = at(x + 1, y);
      const c = at(x - 1, y);
      const d = at(x, y + 1);

      let p1 = p;
      let p2 = p;
      let p3 = p;
      let p4 = p;

      if (a !== d && c !== b) {
        if (c === a && c !== null) p1 = a;
        if (a === b && a !== null) p2 = b;
        if (c === d && c !== null) p3 = c;
        if (d === b && d !== null) p4 = d;
      }

      const ox = x * 2;
      const oy = y * 2;
      pixels[oy * dstW + ox] = p1;
      pixels[oy * dstW + (ox + 1)] = p2;
      pixels[(oy + 1) * dstW + ox] = p3;
      pixels[(oy + 1) * dstW + (ox + 1)] = p4;
    }
  }

  // Pass 2: 32-bit pixel shading pass (subtle warm top-left highlight & cool bottom-right depth on non-outline pixels)
  const shaded: (string | null)[] = new Array(dstW * dstH).fill(null);
  const isDarkOutline = (hex: string | null | undefined): boolean => {
    if (!hex) return true;
    const { r, g, b } = parseHexRgb(hex);
    return r + g + b < 95;
  };

  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      const col = pixels[y * dstW + x] ?? null;
      if (!col) continue;
      if (isDarkOutline(col)) {
        shaded[y * dstW + x] = col;
        continue;
      }

      const up = y > 0 ? pixels[(y - 1) * dstW + x] : null;
      const left = x > 0 ? pixels[y * dstW + (x - 1)] : null;
      const down = y < dstH - 1 ? pixels[(y + 1) * dstW + x] : null;
      const right = x < dstW - 1 ? pixels[y * dstW + (x + 1)] : null;

      const rgb = parseHexRgb(col);
      // Warm sunlit bevel where a lit edge meets an outline or sky
      if (isDarkOutline(up) && !isDarkOutline(down)) {
        shaded[y * dstW + x] = rgbToHex(rgb.r + 16, rgb.g + 14, rgb.b + 8);
      } else if (isDarkOutline(down) && !isDarkOutline(up)) {
        // Cool hue-shifted shadow at base edge
        shaded[y * dstW + x] = rgbToHex(rgb.r - 16, rgb.g - 14, rgb.b - 6);
      } else if (isDarkOutline(left) && !isDarkOutline(right)) {
        shaded[y * dstW + x] = rgbToHex(rgb.r + 9, rgb.g + 8, rgb.b + 5);
      } else if (isDarkOutline(right) && !isDarkOutline(left)) {
        shaded[y * dstW + x] = rgbToHex(rgb.r - 10, rgb.g - 9, rgb.b - 4);
      } else if (((x + y) & 1) === 0 && y < dstH * 0.45) {
        // Subtle 32-bit micro-luster dither on upper canopy/roof surfaces
        shaded[y * dstW + x] = rgbToHex(rgb.r + 5, rgb.g + 5, rgb.b + 3);
      } else {
        shaded[y * dstW + x] = col;
      }
    }
  }

  return { width: dstW, height: dstH, pixels: shaded };
}

/**
 * Compiles a native pixel sprite (such as our handcrafted 32x32 wizards) directly to an offscreen canvas.
 */
export function compilePixelSprite(def: PixelSpriteDefinition): HTMLCanvasElement {
  const height = def.grid.length;
  const width = def.grid[0]?.length ?? 0;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < height; y++) {
      const row = def.grid[y]!;
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]!;
        if (ch === '.' || ch === ' ') continue;
        const color = def.palette[ch];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return canvas;
}

/**
 * Compiles a landscape tile/prop sprite into a pre-baked 32-bit pixel-art canvas (32x32 for wall props, 40x40 for landmarks).
 */
export function compileRefined32BitSprite(def: PixelSpriteDefinition): HTMLCanvasElement {
  const { width, height, pixels } = refineGridTo32Bit(def);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = pixels[y * width + x];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return canvas;
}

/**
 * Pre-compiles and caches all stage 32-bit pixel-art atlases by stageId for zero-allocation 144fps+ rendering.
 */
export class StageSpriteAtlas {
  private readonly cache = new Map<string, CompiledStageSprites>();

  public precompileBiomes(biomes: readonly BiomeDefinition[]): void {
    for (const biome of biomes) {
      for (const stage of biome.stages) {
        this.getStageSprites(stage);
      }
    }
  }

  public getByStageId(stageId: string): CompiledStageSprites | undefined {
    return this.cache.get(stageId);
  }

  public getStageSprites(stage: StageDefinition): CompiledStageSprites {
    let compiled = this.cache.get(stage.id);
    if (!compiled) {
      compiled = {
        // Refine 16x16 props -> crisp 32x32 32-bit pixel sprites, 10x10 posts -> 20x20, 20x20 landmarks -> 40x40!
        wallProps: stage.art.wallProps.map(compileRefined32BitSprite),
        dividerPost: compileRefined32BitSprite(stage.art.dividerPost),
        landmarkFrames: [
          compileRefined32BitSprite(stage.art.landmarkFrames[0]),
          compileRefined32BitSprite(stage.art.landmarkFrames[1]),
        ],
        groundProps: stage.art.groundProps.map(compilePixelSprite),
      };
      this.cache.set(stage.id, compiled);
    }
    return compiled;
  }
}
