import type {
  AmbientParticleKind,
  BiomePalette,
  EngineConfig,
  RadialDivider,
  SimulationSnapshot,
  StageDefinition,
  WallSegment,
} from '../core/types';
import { TWO_PI, getSectorArc } from '../math/polar';
import { StageSpriteAtlas, blendPalettesInto, parseHexRgb } from './pixelCompiler';
import { AdventurerSpriteBank, type AdventurerFrameKey } from './sprite';

interface AmbientParticle {
  angle: number;
  distance: number;
  speedMul: number;
  size: number;
  drift: number;
  useAltColor: boolean;
}

interface GroundProp {
  angle: number;
  distance: number;
  variant: number;
  scale: number;
}

const PARTICLE_COUNT = 34;
const GROUND_PROP_COUNT = 28;
const VIRTUAL_PIXEL_HEIGHT = 440;

/**
 * Ultra-fast 144fps+ circular 32-bit pixel-buffer Canvas 2D renderer.
 * Key performance optimizations:
 * 1. Renders directly to the display canvas at crisp 32-bit virtual pixel resolution (~780x440) and lets the
 *    GPU compositor upscale crisp nearest-neighbor via CSS `image-rendering: pixelated`.
 * 2. Eliminates per-frame `ctx.clip()` circular mask overhead by compositing a pre-baked opaque circular medieval compass bezel.
 * 3. Pre-compiles every landscape & stage into 32-bit refined pixel sprites (32x32 walls, 40x40 landmarks) once at startup.
 */
export class CanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bezelCanvas: HTMLCanvasElement;
  private readonly bezelCtx: CanvasRenderingContext2D;

  private readonly config: EngineConfig;
  private readonly spriteBank = new AdventurerSpriteBank();
  private readonly stageAtlas = new StageSpriteAtlas();
  private readonly particles: AmbientParticle[] = [];
  private readonly groundProps: GroundProp[] = [];

  /** Reusable scratch array for zero-GC depth sorting */
  private readonly sortedWallsScratch: WallSegment[] = [];
  /** Reusable mutable palette for zero-GC stage cross-fading */
  private readonly activePalette: BiomePalette;

  private virtualWidth = 604;
  private virtualHeight = VIRTUAL_PIXEL_HEIGHT;
  private centerX = 302;
  private centerY = 178;
  private portalRadiusPx = 148;
  private worldScale = 0.36;

  private groundScrollOffset = 0;
  private animClock = 0;
  private lastBezelFogColor = '';

  constructor(canvas: HTMLCanvasElement, config: EngineConfig) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context for GE_1');
    }
    this.ctx = ctx;

    this.bezelCanvas = document.createElement('canvas');
    const bezelCtx = this.bezelCanvas.getContext('2d');
    if (!bezelCtx) {
      throw new Error('Failed to acquire bezel cache context for GE_1');
    }
    this.bezelCtx = bezelCtx;

    this.config = config;
    const firstStage = config.biomes[0]!.stages[0]!;
    this.activePalette = { ...firstStage.palette };

    this.stageAtlas.precompileBiomes(config.biomes);
    this.initParticles();
    this.initGroundProps();
    this.resize();
  }

  private initParticles(): void {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        angle: (i / PARTICLE_COUNT) * TWO_PI + ((i * 73) % 100) * 0.01,
        distance: this.config.coreRadius + ((i * 37) % 100) * 0.01 * this.config.spawnRadius,
        speedMul: 0.42 + ((i * 29) % 100) * 0.007,
        size: 1.5 + ((i * 19) % 3),
        drift: (((i * 13) % 100) / 100 - 0.5) * 0.55,
        useAltColor: i % 3 === 0,
      });
    }
  }

  private initGroundProps(): void {
    for (let i = 0; i < GROUND_PROP_COUNT; i++) {
      this.groundProps.push({
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        distance: this.config.coreRadius + 28 + ((i * 53) % 100) * 0.01 * this.config.spawnRadius,
        variant: i % 3,
        scale: 0.9 + ((i * 17) % 4) * 0.08,
      });
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const cssH = Math.max(240, Math.floor(rect.height || window.innerHeight));

    const aspect = cssW / cssH;
    this.virtualHeight = VIRTUAL_PIXEL_HEIGHT;
    this.virtualWidth = Math.max(280, Math.round(VIRTUAL_PIXEL_HEIGHT * aspect));

    // Render directly at crisp 16-bit virtual pixel resolution — GPU CSS pixelated scaling handles full-screen display!
    this.canvas.width = this.virtualWidth;
    this.canvas.height = this.virtualHeight;
    this.bezelCanvas.width = this.virtualWidth;
    this.bezelCanvas.height = this.virtualHeight;

    const minDim = Math.min(this.virtualWidth, this.virtualHeight);
    // Slight vertical offset gives breathing room above the North compass jewel for the HUD timer
    this.portalRadiusPx = Math.floor(minDim * 0.415);
    this.centerX = Math.round(this.virtualWidth * 0.5);
    this.centerY = Math.round(this.virtualHeight * 0.535);
    this.worldScale = this.portalRadiusPx / (this.config.spawnRadius * 0.96);

    this.lastBezelFogColor = '';
    this.bakeCircularBezel(this.activePalette.horizonFog);
  }

  private bakeCircularBezel(fogColorHex: string): void {
    const bctx = this.bezelCtx;
    const w = this.virtualWidth;
    const h = this.virtualHeight;
    const cx = this.centerX;
    const cy = this.centerY;
    const r = this.portalRadiusPx;

    bctx.clearRect(0, 0, w, h);

    // 1. Atmospheric depth mist inside outer 24% of the circular world
    const fogRgb = parseHexRgb(fogColorHex.startsWith('#') ? fogColorHex : '#14191e');
    const fogGrad = bctx.createRadialGradient(cx, cy, r * 0.64, cx, cy, r);
    fogGrad.addColorStop(0, `rgba(${fogRgb.r},${fogRgb.g},${fogRgb.b},0)`);
    fogGrad.addColorStop(0.76, `rgba(${fogRgb.r},${fogRgb.g},${fogRgb.b},0.28)`);
    fogGrad.addColorStop(1, `rgba(${fogRgb.r},${fogRgb.g},${fogRgb.b},0.78)`);
    bctx.fillStyle = fogGrad;
    bctx.beginPath();
    bctx.arc(cx, cy, r + 1, 0, TWO_PI);
    bctx.fill();

    // 2. Opaque dark medieval backdrop masking everything outside the circular world (no per-frame ctx.clip needed!)
    bctx.save();
    bctx.beginPath();
    bctx.rect(0, 0, w, h);
    bctx.arc(cx, cy, r, 0, TWO_PI, true);
    bctx.closePath();
    bctx.fillStyle = '#0d0b10';
    bctx.fill();

    bctx.fillStyle = 'rgba(220, 195, 145, 0.045)';
    for (let y = 8; y < h; y += 16) {
      for (let x = 8; x < w; x += 16) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > (r + 12) * (r + 12)) {
          bctx.fillRect(x, y, 2, 2);
        }
      }
    }
    bctx.restore();

    // 3. Ornate 16-bit carved wood & antique gold circular compass bezel
    bctx.save();
    bctx.beginPath();
    bctx.arc(cx, cy, r + 6, 0, TWO_PI);
    bctx.lineWidth = 4;
    bctx.strokeStyle = '#08060a';
    bctx.stroke();

    bctx.beginPath();
    bctx.arc(cx, cy, r + 3, 0, TWO_PI);
    bctx.lineWidth = 6;
    bctx.strokeStyle = '#3b291c';
    bctx.stroke();

    bctx.beginPath();
    bctx.arc(cx, cy, r + 6, 0, TWO_PI);
    bctx.lineWidth = 1.5;
    bctx.strokeStyle = '#a67d44';
    bctx.stroke();

    bctx.beginPath();
    bctx.arc(cx, cy, r, 0, TWO_PI);
    bctx.lineWidth = 2;
    bctx.strokeStyle = '#e0bc75';
    bctx.stroke();

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI;
      const px = Math.round(cx + Math.cos(a) * (r + 3));
      const py = Math.round(cy + Math.sin(a) * (r + 3));
      if (i % 4 === 0) {
        bctx.fillStyle = '#17110c';
        bctx.fillRect(px - 4, py - 4, 8, 8);
        bctx.fillStyle = '#f5d27a';
        bctx.fillRect(px - 3, py - 3, 6, 6);
        bctx.fillStyle = '#fff9de';
        bctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        bctx.fillStyle = '#c49a52';
        bctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }
    bctx.restore();

    this.lastBezelFogColor = fogColorHex;
  }

  public render(snapshot: SimulationSnapshot, frameDt: number): void {
    const safeDt = Math.min(Math.max(frameDt, 0), 0.05);
    this.animClock += safeDt;

    const pal = blendPalettesInto(
      snapshot.previousStage.palette,
      snapshot.stage.palette,
      snapshot.stageBlend,
      this.activePalette,
    );

    if (snapshot.stageBlend >= 0.99 && snapshot.stage.palette.horizonFog !== this.lastBezelFogColor) {
      this.bakeCircularBezel(snapshot.stage.palette.horizonFog);
    }

    const ctx = this.ctx;
    const scrollSpeed = snapshot.phase === 'playing' ? snapshot.wallSpeed : 55;
    this.groundScrollOffset = (this.groundScrollOffset + scrollSpeed * safeDt) % 58;
    this.updateParticles(safeDt, scrollSpeed);
    this.updateGroundProps(safeDt, scrollSpeed);

    const cx = this.centerX;
    const cy = this.centerY;
    const beatScale = 1 + snapshot.beatPulse * 0.022;

    const shakeMag = snapshot.screenShake * 5;
    const shakeX = shakeMag > 0 ? Math.round(Math.sin(snapshot.elapsedSec * 90) * shakeMag) : 0;
    const shakeY = shakeMag > 0 ? Math.round(Math.cos(snapshot.elapsedSec * 110) * shakeMag) : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx + shakeX, cy + shakeY);
    ctx.scale(this.worldScale * beatScale, this.worldScale * beatScale);
    ctx.rotate(snapshot.worldAngle);

    const horizonWorldR = this.config.spawnRadius * 1.02;

    // 1. Circular concentric terrain bands & soft lane guide markings
    this.drawCircularLandscape(ctx, snapshot.biome.sectors, pal, horizonWorldR);

    // 2. Smooth rushing concentric circular terrain rings
    this.drawRushingCircularContours(ctx, pal, horizonWorldR);

    // 3. Rushing pixel ground scatter props (unrotated fast blits)
    this.drawGroundScatterProps(ctx, snapshot.stage);

    // 4. Radial corridor dividers
    for (let i = 0; i < snapshot.dividers.length; i++) {
      this.drawRadialDivider(ctx, snapshot.dividers[i]!, pal);
    }

    // 5. Sort walls outer-to-inner with zero-GC scratch array & insertion sort
    const walls = snapshot.walls;
    const wallCount = walls.length;
    this.sortedWallsScratch.length = wallCount;
    for (let i = 0; i < wallCount; i++) {
      this.sortedWallsScratch[i] = walls[i]!;
    }
    for (let i = 1; i < wallCount; i++) {
      const current = this.sortedWallsScratch[i]!;
      let j = i - 1;
      while (j >= 0 && this.sortedWallsScratch[j]!.distance < current.distance) {
        this.sortedWallsScratch[j + 1] = this.sortedWallsScratch[j]!;
        j--;
      }
      this.sortedWallsScratch[j + 1] = current;
    }

    for (let i = 0; i < wallCount; i++) {
      this.drawCurvedLandscapeWall(ctx, this.sortedWallsScratch[i]!, pal, snapshot.stage);
    }

    // 6. Circular Central Sanctuary Medallion + animated 2-frame pixel landmark
    this.drawCircularCentralHub(ctx, snapshot.stage, pal, snapshot.beatPulse);

    // 7. Cobblestone orbit ring
    this.drawOrbitTrack(ctx, pal);

    // 8. Animated 20x20 Pixel Fairy / Adventurer + visibility aura & stardust trail
    this.drawAdventurer(ctx, snapshot, pal);

    // 9. Lightweight ambient particles (no per-particle matrix save/restore!)
    this.drawAmbientParticles(ctx, snapshot.stage.ambientParticle, pal.particleColor, pal.particleAltColor);

    ctx.restore();

    // 10. Composite pre-baked circular medieval compass bezel + horizon mist (masks circle cleanly in 1 fast blit!)
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.bezelCanvas, 0, 0);

    // 11. Brief impact flash on hit
    if (snapshot.hitFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 246, 224, ${snapshot.hitFlash * 0.45})`;
      ctx.beginPath();
      ctx.arc(cx, cy, this.portalRadiusPx, 0, TWO_PI);
      ctx.fill();
    }
  }

  private updateParticles(dt: number, scrollSpeed: number): void {
    const maxR = this.config.spawnRadius * 1.02;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      p.distance -= scrollSpeed * p.speedMul * dt;
      p.angle += p.drift * dt;
      if (p.distance < this.config.coreRadius * 0.9) {
        p.distance = maxR;
        p.angle = (p.angle + 2.1) % TWO_PI;
      }
    }
  }

  private updateGroundProps(dt: number, scrollSpeed: number): void {
    const maxR = this.config.spawnRadius * 1.02;
    for (let i = 0; i < this.groundProps.length; i++) {
      const gp = this.groundProps[i]!;
      gp.distance -= scrollSpeed * dt;
      if (gp.distance < this.config.coreRadius + 10) {
        gp.distance = maxR;
        gp.angle = (gp.angle + 1.37) % TWO_PI;
      }
    }
  }

  private drawCircularLandscape(
    ctx: CanvasRenderingContext2D,
    sectors: number,
    pal: BiomePalette,
    horizonR: number,
  ): void {
    ctx.beginPath();
    ctx.arc(0, 0, horizonR, 0, TWO_PI);
    ctx.fillStyle = pal.groundOuter;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, horizonR * 0.72, 0, TWO_PI);
    ctx.fillStyle = pal.groundInner;
    ctx.fill();

    const span = TWO_PI / sectors;
    ctx.fillStyle = pal.groundAccent;
    ctx.globalAlpha = 0.13;
    for (let s = 0; s < sectors; s += 2) {
      const a0 = s * span;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, horizonR, a0, a0 + span);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = pal.groundAccent;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    for (let s = 0; s < sectors; s++) {
      const angle = s * span;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      ctx.beginPath();
      ctx.moveTo(cosA * (this.config.coreRadius + 6), sinA * (this.config.coreRadius + 6));
      ctx.lineTo(cosA * horizonR, sinA * horizonR);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  private drawRushingCircularContours(
    ctx: CanvasRenderingContext2D,
    pal: BiomePalette,
    horizonR: number,
  ): void {
    const step = 58;
    ctx.strokeStyle = pal.groundAccent;
    ctx.lineWidth = 1.8;

    for (let r = this.config.coreRadius + (step - this.groundScrollOffset); r < horizonR; r += step) {
      const alpha = Math.max(0.06, Math.min(0.28, (r - this.config.coreRadius) / 260));
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawGroundScatterProps(ctx: CanvasRenderingContext2D, stage: StageDefinition): void {
    const sprites = this.stageAtlas.getStageSprites(stage).groundProps;
    if (sprites.length === 0) return;

    for (let i = 0; i < this.groundProps.length; i++) {
      const gp = this.groundProps[i]!;
      const sprite = sprites[gp.variant % sprites.length]!;
      const px = Math.cos(gp.angle) * gp.distance;
      const py = Math.sin(gp.angle) * gp.distance;
      const depthScale = Math.max(0.6, Math.min(1.38, gp.distance / 220)) * gp.scale;
      const size = 13 * depthScale;
      ctx.drawImage(sprite, px - size * 0.5, py - size * 0.5, size, size);
    }
  }

  private drawCurvedLandscapeWall(
    ctx: CanvasRenderingContext2D,
    wall: WallSegment,
    pal: BiomePalette,
    fallbackStage: StageDefinition,
  ): void {
    const innerR = Math.max(this.config.coreRadius * 0.48, wall.distance);
    const outerR = wall.distance + wall.thickness;
    if (outerR <= innerR || innerR > this.config.spawnRadius * 1.03) return;

    const { start, end } = getSectorArc(wall.sector, wall.sectorCount);
    const a0 = start;
    const a1 = end;

    // 1. Grounded outer shadow behind the wall (never protrudes inward past the collision edge innerR!)
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 6, a0, a1);
    ctx.arc(0, 0, innerR, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = pal.wallShadow;
    ctx.fill();

    // 2. Curved circular rampart / hedgerow base matching exact collision bounds [innerR, outerR]
    ctx.beginPath();
    ctx.arc(0, 0, outerR, a0, a1);
    ctx.arc(0, 0, innerR, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = pal.wallFace;
    ctx.fill();

    // 3. Crisp sunlit leading-edge curved highlight right at innerR for instant WYSIWYG hitbox clarity
    const bevelR = Math.min(outerR, innerR + Math.max(5, wall.thickness * 0.24));
    ctx.beginPath();
    ctx.arc(0, 0, bevelR, a0, a1);
    ctx.arc(0, 0, innerR, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = pal.wallHighlight;
    ctx.fill();

    // Bold dark leading outline strictly on innerR
    ctx.beginPath();
    ctx.arc(0, 0, innerR, a0, a1);
    ctx.strokeStyle = pal.wallShadow;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 4. Stamp 32-bit medieval structures/trees flush on innerR, rising radially OUTWARD into [innerR, outerR]!
    //    Local +Y points radially inward, local -Y points radially outward, so drawing y = -propSize..0
    //    places the sprite base cleanly on innerR with ZERO overhang into the player's safe space.
    const stageSprites =
      this.stageAtlas.getByStageId(wall.stageId) ?? this.stageAtlas.getStageSprites(fallbackStage);
    const propSprites = stageSprites.wallProps;
    if (propSprites.length === 0) return;

    const arcSpan = end - start;
    const midR = innerR + wall.thickness * 0.5;
    const propSize = Math.max(20, Math.min(35, wall.thickness * 1.12 + midR * 0.028));

    // Keep outermost props inset inside [start, end] so foliage/roof eaves do not spill into open gaps
    const edgeInsetRad = Math.min(arcSpan * 0.22, (propSize * 0.44) / Math.max(40, innerR));
    const usableSpan = Math.max(0.01, arcSpan - edgeInsetRad * 2);
    const usableArcLen = midR * usableSpan;
    const slotCount = Math.max(2, Math.min(6, Math.round(usableArcLen / (propSize * 0.84)) + 1));

    for (let i = 0; i < slotCount; i++) {
      const t = slotCount === 1 ? 0.5 : i / (slotCount - 1);
      const slotAngle = start + edgeInsetRad + t * usableSpan;
      const px = Math.cos(slotAngle) * innerR;
      const py = Math.sin(slotAngle) * innerR;

      const hash = Math.abs((wall.id * 31 + i * 17 + wall.sector * 7) % propSprites.length);
      const sprite = propSprites[hash]!;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(slotAngle + Math.PI * 0.5);
      // Base of tree/cottage/tower sits flush on innerR (y=0); canopy/roof rises radially outward (y=-propSize)
      ctx.drawImage(sprite, -propSize * 0.5, -propSize * 0.96, propSize, propSize);
      ctx.restore();
    }
  }

  private drawRadialDivider(
    ctx: CanvasRenderingContext2D,
    divider: RadialDivider,
    pal: BiomePalette,
  ): void {
    const innerR = Math.max(this.config.coreRadius * 0.52, divider.innerDistance);
    const outerR = Math.min(this.config.spawnRadius * 1.02, divider.outerDistance);
    if (outerR <= innerR) return;

    const angle = (divider.boundaryIndex * TWO_PI) / divider.sectorCount;
    const a0 = angle - divider.halfWidthRad;
    const a1 = angle + divider.halfWidthRad;

    const cos0 = Math.cos(a0);
    const sin0 = Math.sin(a0);
    const cos1 = Math.cos(a1);
    const sin1 = Math.sin(a1);

    ctx.beginPath();
    ctx.moveTo(cos0 * innerR, sin0 * innerR);
    ctx.lineTo(cos1 * innerR, sin1 * innerR);
    ctx.lineTo(cos1 * outerR, sin1 * outerR);
    ctx.lineTo(cos0 * outerR, sin0 * outerR);
    ctx.closePath();
    ctx.fillStyle = pal.dividerColor;
    ctx.fill();
    ctx.strokeStyle = pal.wallShadow;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const postSprites = this.stageAtlas.getByStageId(divider.stageId);
    if (!postSprites) return;
    const postSprite = postSprites.dividerPost;

    const radialSpan = outerR - innerR;
    const count = Math.max(1, Math.min(4, Math.floor(radialSpan / 42)));
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let i = 0; i <= count; i++) {
      const r = innerR + (i / Math.max(1, count)) * radialSpan;
      if (r < this.config.coreRadius * 0.85) continue;
      const postSize = Math.max(14, Math.min(24, 14 + r * 0.026));

      ctx.save();
      ctx.translate(cosA * r, sinA * r);
      ctx.rotate(angle + Math.PI * 0.5);
      ctx.drawImage(postSprite, -postSize * 0.5, -postSize * 0.5, postSize, postSize);
      ctx.restore();
    }
  }

  private drawCircularCentralHub(
    ctx: CanvasRenderingContext2D,
    stage: StageDefinition,
    pal: BiomePalette,
    beatPulse: number,
  ): void {
    const r = this.config.coreRadius * (1 + beatPulse * 0.05);

    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, TWO_PI);
    ctx.fillStyle = pal.wallShadow;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fillStyle = pal.coreFill;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = pal.coreRim;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TWO_PI);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = pal.wallShadow;
    ctx.stroke();

    const landmarkFrames = this.stageAtlas.getStageSprites(stage).landmarkFrames;
    const frameIdx = Math.floor(this.animClock * 4) % 2;
    const landmark = landmarkFrames[frameIdx as 0 | 1];
    const landmarkSize = r * 1.32;
    ctx.drawImage(landmark, -landmarkSize * 0.5, -landmarkSize * 0.5, landmarkSize, landmarkSize);
  }

  private drawOrbitTrack(ctx: CanvasRenderingContext2D, pal: BiomePalette): void {
    ctx.beginPath();
    ctx.arc(0, 0, this.config.playerOrbitRadius, 0, TWO_PI);
    ctx.strokeStyle = pal.coreRim;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  private drawAdventurer(
    ctx: CanvasRenderingContext2D,
    snapshot: SimulationSnapshot,
    pal: BiomePalette,
  ): void {
    const { player } = snapshot;
    const orbitR = this.config.playerOrbitRadius;

    const trailLen = player.trail.length;
    if (trailLen > 1) {
      for (let i = 1; i < trailLen; i++) {
        const currA = player.trail[i]!;
        const px = Math.cos(currA) * orbitR;
        const py = Math.sin(currA) * orbitR;
        const t = 1 - i / trailLen;
        const size = Math.max(2.5, t * 6.5);

        ctx.fillStyle = i % 2 === 0 ? pal.trailColor : pal.particleColor;
        ctx.globalAlpha = t * 0.74;
        ctx.fillRect(px - size * 0.5, py - size * 0.5, size, size);
      }
      ctx.globalAlpha = 1;
    }

    const px = Math.cos(player.angle) * orbitR;
    const py = Math.sin(player.angle) * orbitR;
    const frameIndex = Math.floor(player.animTime) % 4;
    const frameKey: AdventurerFrameKey = !player.alive
      ? 'hit'
      : (`run${frameIndex}` as AdventurerFrameKey);

    const spriteCanvas = this.spriteBank.getFrame(frameKey, player.skin);
    // 30 world units matches playerRadialHalfSize (10) & playerAngularHalfSize (0.112 rad ≈ ±8.3u) cleanly
    const spriteSize = 30;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(player.angle + Math.PI * 0.5);

    // Compact grounded shadow + crisp subtle glow under the wizard's boots (matches real footprint)
    ctx.beginPath();
    ctx.arc(0, 1, 11.5, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 250, 224, 0.16)';
    ctx.fill();

    ctx.fillStyle = 'rgba(12, 10, 18, 0.58)';
    ctx.fillRect(-8, spriteSize * 0.34, 16, 4);

    if (player.facing < 0) {
      ctx.scale(-1, 1);
    }

    ctx.drawImage(spriteCanvas, -spriteSize * 0.5, -spriteSize * 0.5, spriteSize, spriteSize);
    ctx.restore();
  }

  private drawAmbientParticles(
    ctx: CanvasRenderingContext2D,
    kind: AmbientParticleKind,
    primaryColor: string,
    altColor: string,
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      const px = Math.cos(p.angle) * p.distance;
      const py = Math.sin(p.angle) * p.distance;
      const fade = Math.min(1, (p.distance - this.config.coreRadius) / 68);
      ctx.globalAlpha = Math.max(0, fade * 0.85);
      ctx.fillStyle = p.useAltColor ? altColor : primaryColor;

      const s = p.size * 2.1;
      if (kind === 'petal' || kind === 'leaf') {
        ctx.fillRect(px - s, py - s * 0.5, s * 2, s);
      } else if (kind === 'cloud' || kind === 'mist') {
        ctx.fillRect(px - s * 1.4, py - s * 0.5, s * 2.8, s);
        ctx.fillRect(px - s * 0.8, py - s, s * 1.6, s * 0.5);
      } else if (kind === 'ember') {
        ctx.fillRect(px - s * 0.6, py - s * 0.6, s * 1.2, s * 1.2);
      } else {
        ctx.fillRect(px - s * 1.1, py - s * 0.3, s * 2.2, s * 0.6);
        ctx.fillRect(px - s * 0.3, py - s * 1.1, s * 0.6, s * 2.2);
      }
    }
    ctx.globalAlpha = 1;
  }
}
