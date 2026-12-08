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
 * Compiles a string-grid pixel sprite into a crisp offscreen HTMLCanvasElement.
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
 * Pre-compiles and caches all stage pixel-art atlases by stageId for zero-allocation 144fps+ rendering.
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
        wallProps: stage.art.wallProps.map(compilePixelSprite),
        dividerPost: compilePixelSprite(stage.art.dividerPost),
        landmarkFrames: [
          compilePixelSprite(stage.art.landmarkFrames[0]),
          compilePixelSprite(stage.art.landmarkFrames[1]),
        ],
        groundProps: stage.art.groundProps.map(compilePixelSprite),
      };
      this.cache.set(stage.id, compiled);
    }
    return compiled;
  }
}
