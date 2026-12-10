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

function gridToFlatPixels(def: PixelSpriteDefinition): { width: number; height: number; pixels: (string | null)[] } {
  const height = def.grid.length;
  const width = def.grid[0]?.length ?? 0;
  const pixels: (string | null)[] = new Array(width * height).fill(null);
  for (let y = 0; y < height; y++) {
    const row = def.grid[y]!;
    for (let x = 0; x < width; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      pixels[y * width + x] = def.palette[ch] ?? null;
    }
  }
  return { width, height, pixels };
}

function runEpxScale2x(
  srcW: number,
  srcH: number,
  src: (string | null)[],
): { width: number; height: number; pixels: (string | null)[] } {
  const dstW = srcW * 2;
  const dstH = srcH * 2;
  const pixels: (string | null)[] = new Array(dstW * dstH).fill(null);

  const at = (x: number, y: number): string | null => {
    if (x < 0 || y < 0 || x >= srcW || y >= srcH) return null;
    return src[y * srcW + x] ?? null;
  };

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

  return { width: dstW, height: dstH, pixels };
}

function applyCelShading(
  width: number,
  height: number,
  pixels: (string | null)[],
  rich64Bit: boolean,
): (string | null)[] {
  const shaded: (string | null)[] = new Array(width * height).fill(null);
  const isDarkOutline = (hex: string | null | undefined): boolean => {
    if (!hex) return true;
    const { r, g, b } = parseHexRgb(hex);
    return r + g + b < 95;
  };

  const hiMain = rich64Bit ? 20 : 16;
  const loMain = rich64Bit ? 18 : 16;
  const hiSide = rich64Bit ? 11 : 9;
  const loSide = rich64Bit ? 12 : 10;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = pixels[y * width + x] ?? null;
      if (!col) continue;
      if (isDarkOutline(col)) {
        shaded[y * width + x] = col;
        continue;
      }

      const up = y > 0 ? pixels[(y - 1) * width + x] : null;
      const left = x > 0 ? pixels[y * width + (x - 1)] : null;
      const down = y < height - 1 ? pixels[(y + 1) * width + x] : null;
      const right = x < width - 1 ? pixels[y * width + (x + 1)] : null;

      const rgb = parseHexRgb(col);
      if (isDarkOutline(up) && !isDarkOutline(down)) {
        // Warm sunlit specular top bevel
        shaded[y * width + x] = rgbToHex(rgb.r + hiMain, rgb.g + hiMain - 2, rgb.b + Math.round(hiMain * 0.55));
      } else if (isDarkOutline(down) && !isDarkOutline(up)) {
        // Cool hue-shifted shadow at base edge
        shaded[y * width + x] = rgbToHex(rgb.r - loMain, rgb.g - loMain + 2, rgb.b - Math.round(loMain * 0.42));
      } else if (isDarkOutline(left) && !isDarkOutline(right)) {
        shaded[y * width + x] = rgbToHex(rgb.r + hiSide, rgb.g + hiSide - 1, rgb.b + Math.round(hiSide * 0.55));
      } else if (isDarkOutline(right) && !isDarkOutline(left)) {
        shaded[y * width + x] = rgbToHex(rgb.r - loSide, rgb.g - loSide + 1, rgb.b - Math.round(loSide * 0.45));
      } else if (rich64Bit && y > 1 && isDarkOutline(pixels[(y - 2) * width + x]) && y < height * 0.55) {
        // 64-bit secondary inner rim-light falloff
        shaded[y * width + x] = rgbToHex(rgb.r + 9, rgb.g + 8, rgb.b + 5);
      } else if (rich64Bit && y < height - 2 && isDarkOutline(pixels[(y + 2) * width + x]) && y > height * 0.45) {
        // 64-bit soft ambient occlusion step above base outline
        shaded[y * width + x] = rgbToHex(rgb.r - 8, rgb.g - 7, rgb.b - 3);
      } else if (((x + y) & 1) === 0 && y < height * 0.46) {
        // Subtle upper-surface luster dither
        shaded[y * width + x] = rgbToHex(rgb.r + 5, rgb.g + 5, rgb.b + 3);
      } else {
        shaded[y * width + x] = col;
      }
    }
  }

  return shaded;
}

/**
 * Refines a pixel sprite grid 2x via EPX/Scale2x + cel-shading (32x32 wizards -> 64x64 64-bit art, 16x16 -> 32x32).
 */
export function refineGridTo32Bit(def: PixelSpriteDefinition): {
  width: number;
  height: number;
  pixels: (string | null)[];
} {
  const base = gridToFlatPixels(def);
  const pass1 = runEpxScale2x(base.width, base.height, base.pixels);
  return {
    width: pass1.width,
    height: pass1.height,
    pixels: applyCelShading(pass1.width, pass1.height, pass1.pixels, true),
  };
}

/**
 * Refines a 16x16 or 20x20 sprite grid 4x (two EPX/Scale2x passes + rich 64-bit rim lighting & ambient occlusion)
 * into razor-sharp 64x64 or 80x80 64-bit pixel art with zero blur.
 */
export function refineGridTo64Bit(def: PixelSpriteDefinition): {
  width: number;
  height: number;
  pixels: (string | null)[];
} {
  const base = gridToFlatPixels(def);
  const pass1 = runEpxScale2x(base.width, base.height, base.pixels);
  const pass2 = runEpxScale2x(pass1.width, pass1.height, pass1.pixels);
  return {
    width: pass2.width,
    height: pass2.height,
    pixels: applyCelShading(pass2.width, pass2.height, pass2.pixels, true),
  };
}

function renderPixelsToCanvas(width: number, height: number, pixels: (string | null)[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || width === 0 || height === 0) return canvas;

  const img = ctx.createImageData(width, height);
  const data = img.data;
  for (let i = 0; i < pixels.length; i++) {
    const hex = pixels[i];
    if (!hex) continue;
    const rgb = parseHexRgb(hex);
    const off = i * 4;
    data[off] = rgb.r;
    data[off + 1] = rgb.g;
    data[off + 2] = rgb.b;
    data[off + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Compiles a native pixel sprite directly to an offscreen canvas.
 */
export function compilePixelSprite(def: PixelSpriteDefinition): HTMLCanvasElement {
  const { width, height, pixels } = gridToFlatPixels(def);
  return renderPixelsToCanvas(width, height, pixels);
}

/**
 * Compiles a pixel sprite via 1x EPX + 64-bit cel-shading (32x32 spellcasters -> 64x64 64-bit canvases).
 */
export function compileRefined32BitSprite(def: PixelSpriteDefinition): HTMLCanvasElement {
  const { width, height, pixels } = refineGridTo32Bit(def);
  return renderPixelsToCanvas(width, height, pixels);
}

/**
 * Compiles a 16x16 or 20x20 sprite via 2x EPX + rich 64-bit cel-shading into 64x64 or 80x80 offscreen canvases.
 */
export function compileRefined64BitSprite(def: PixelSpriteDefinition): HTMLCanvasElement {
  const { width, height, pixels } = refineGridTo64Bit(def);
  return renderPixelsToCanvas(width, height, pixels);
}

/**
 * Pre-compiles and caches all stage 64-bit pixel-art atlases by stageId for zero-allocation 144fps+ rendering.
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
        // 64-bit refinement: 16x16 props -> 64x64, 10x10 posts -> 40x40, 20x20 landmarks -> 80x80, 7x7 ground -> 14x14!
        wallProps: stage.art.wallProps.map(compileRefined64BitSprite),
        dividerPost: compileRefined64BitSprite(stage.art.dividerPost),
        landmarkFrames: [
          compileRefined64BitSprite(stage.art.landmarkFrames[0]),
          compileRefined64BitSprite(stage.art.landmarkFrames[1]),
        ],
        groundProps: stage.art.groundProps.map(compileRefined32BitSprite),
      };
      this.cache.set(stage.id, compiled);
    }
    return compiled;
  }
}
