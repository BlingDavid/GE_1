import type {
  BiomePalette,
  CreatureEntity,
  DashAfterimage,
  EnemyProjectile,
  EngineConfig,
  FireballElement,
  FireballProjectile,
  FrostNovaWave,
  LightningBolt,
  PixelSpriteDefinition,
  RadialDivider,
  SimulationSnapshot,
  StageDefinition,
  WallExplosion,
  WallSegment,
} from '../core/types';
import { TWO_PI, getSectorArc } from '../math/polar';
import { CreatureSpriteBank } from './creatures';
import { StageSpriteAtlas, blendPalettesInto, compileRefined64BitSprite, parseHexRgb } from './pixelCompiler';
import { AdventurerSpriteBank, type AdventurerFrameKey } from './sprite';

interface GroundProp {
  angle: number;
  distance: number;
  variant: number;
  scale: number;
}

interface FireVisualTheme {
  trail: readonly [string, string, string];
  flashHot: string;
  flashMid: string;
  outer: string;
  smoke: string;
  mid: string;
  coreHot: string;
  coreWarm: string;
  emberA: string;
  emberB: string;
}

const GROUND_PROP_COUNT = 28;
const VIRTUAL_PIXEL_HEIGHT = 640;

const FIRE_THEMES: Record<FireballElement, FireVisualTheme> = {
  red: {
    trail: ['#ffe66d', '#ff7b24', '#c9261c'],
    flashHot: '#fff6cc', flashMid: '#ff8c2b',
    outer: '#c9231a', smoke: '#4a211d', mid: '#ff7b1f',
    coreHot: '#fffbe0', coreWarm: '#ffe354', emberA: '#ffe66d', emberB: '#ff6a24',
  },
  green: {
    trail: ['#d9ff80', '#44e652', '#138a36'],
    flashHot: '#f2ffd9', flashMid: '#4ce65e',
    outer: '#138a36', smoke: '#183b22', mid: '#45e657',
    coreHot: '#f5ffe6', coreWarm: '#c9ff66', emberA: '#d9ff78', emberB: '#3ee058',
  },
};

const FIREBALL_PALETTES: Record<FireballElement, Record<string, string>> = {
  red: { O: '#240908', r: '#b81d18', R: '#eb4921', o: '#ff8a24', y: '#ffe052', w: '#fffbe0' },
  green: { O: '#071f0e', r: '#137a2e', R: '#24b845', o: '#54eb5e', y: '#c7ff66', w: '#f3ffe0' },
};

const FIREBALL_GRIDS: readonly [readonly string[], readonly string[]] = [
  [
    '......OOOO......', '....OORooROO....', '...ORoyyyyoRO...', '..ORoywwwwyoRO..',
    '..OoywwwwwwoRO..', '..OoywwwwwwyoO..', '..ORoyyyyyyoRO..', '...ORooyyooRO...',
    '...OrRooooRrO...', '....OrRRoRrO....', '....OrrRrrrO....', '.....OrrRrO.....',
    '.....Or.rrO.....', '......O..O......', '................', '................',
  ],
  [
    '.....OOOOOO.....', '....ORooooRO....', '...ORoyyyyoRO...', '..OoywwwwwwyoO..',
    '..OoywwwwwwyoO..', '..ORoywwwwyoRO..', '..ORooyyyooRO...', '...OrRooooRrO...',
    '...OrrRRoRrrO...', '....OrrRrrrO....', '.....OrRrrO.....', '....Or..rRO.....',
    '....O....O......', '................', '................', '................',
  ],
];

function fillArcBand(
  ctx: CanvasRenderingContext2D,
  innerR: number,
  outerR: number,
  a0: number,
  a1: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.arc(0, 0, outerR, a0, a1);
  ctx.arc(0, 0, innerR, a1, a0, true);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * High-performance (144fps+) circular 64-bit virtual pixel-buffer Canvas 2D renderer.
 */
export class CanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bezelCanvas: HTMLCanvasElement;
  private readonly bezelCtx: CanvasRenderingContext2D;
  private readonly arenaCanvas: HTMLCanvasElement;
  private readonly arenaCtx: CanvasRenderingContext2D;
  private readonly biomeBackgrounds = new Map<string, HTMLImageElement>();

  private readonly config: EngineConfig;
  private readonly spriteBank = new AdventurerSpriteBank();
  private readonly creatureSprites = new CreatureSpriteBank();
  private readonly stageAtlas = new StageSpriteAtlas();
  private readonly fireballFrames: Record<FireballElement, readonly [HTMLCanvasElement, HTMLCanvasElement]>;
  private readonly groundProps: GroundProp[] = [];
  private readonly sortedWallsScratch: WallSegment[] = [];
  private readonly sortedCreaturesScratch: CreatureEntity[] = [];
  private readonly activePalette: BiomePalette;

  private virtualWidth = 880;
  private virtualHeight = VIRTUAL_PIXEL_HEIGHT;
  private centerX = 440;
  private centerY = 342;
  private portalRadiusPx = 265;
  private worldScale = 0.62;

  private groundScrollOffset = 0;
  private animClock = 0;
  private lastBezelKey = '';
  private lastArenaKey = '';

  constructor(canvas: HTMLCanvasElement, config: EngineConfig) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Failed to acquire 2D rendering context for GE_1');
    this.ctx = ctx;

    this.bezelCanvas = document.createElement('canvas');
    const bezelCtx = this.bezelCanvas.getContext('2d');
    if (!bezelCtx) throw new Error('Failed to acquire bezel cache context for GE_1');
    this.bezelCtx = bezelCtx;

    this.arenaCanvas = document.createElement('canvas');
    this.arenaCanvas.width = 512;
    this.arenaCanvas.height = 512;
    const arenaCtx = this.arenaCanvas.getContext('2d');
    if (!arenaCtx) throw new Error('Failed to acquire arena terrain cache context for GE_1');
    this.arenaCtx = arenaCtx;

    this.config = config;
    this.activePalette = { ...config.biomes[0]!.stages[0]!.palette };
    this.stageAtlas.precompileBiomes(config.biomes);
    this.creatureSprites.precompileAll();
    this.preloadRealmBackgrounds();

    const compileFire = (el: FireballElement): readonly [HTMLCanvasElement, HTMLCanvasElement] => {
      const palette = FIREBALL_PALETTES[el];
      const def0: PixelSpriteDefinition = { palette, grid: FIREBALL_GRIDS[0] };
      const def1: PixelSpriteDefinition = { palette, grid: FIREBALL_GRIDS[1] };
      return [compileRefined64BitSprite(def0), compileRefined64BitSprite(def1)];
    };
    this.fireballFrames = { red: compileFire('red'), green: compileFire('green') };

    for (let i = 0; i < GROUND_PROP_COUNT; i++) {
      this.groundProps.push({
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        distance: config.coreRadius + 28 + ((i * 53) % 100) * 0.01 * config.spawnRadius,
        variant: i % 3,
        scale: 0.9 + ((i * 17) % 4) * 0.08,
      });
    }
    this.resize();
  }

  private preloadRealmBackgrounds(): void {
    if (typeof Image === 'undefined') return;
    for (const biome of this.config.biomes) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        // Trigger crisp re-bake of bezel panorama & arena floor as soon as art arrives
        this.lastBezelKey = '';
        this.lastArenaKey = '';
      };
      img.src = `/backgrounds/${biome.id}.jpg`;
      this.biomeBackgrounds.set(biome.id, img);
    }
  }

  private getLoadedBg(biomeId: string): HTMLImageElement | null {
    const img = this.biomeBackgrounds.get(biomeId);
    if (img && img.complete && img.naturalWidth > 0) {
      return img;
    }
    return null;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const cssH = Math.max(240, Math.floor(rect.height || window.innerHeight));

    this.virtualHeight = VIRTUAL_PIXEL_HEIGHT;
    this.virtualWidth = Math.max(280, Math.round(VIRTUAL_PIXEL_HEIGHT * (cssW / cssH)));

    this.canvas.width = this.virtualWidth;
    this.canvas.height = this.virtualHeight;
    this.bezelCanvas.width = this.virtualWidth;
    this.bezelCanvas.height = this.virtualHeight;

    const minDim = Math.min(this.virtualWidth, this.virtualHeight);
    this.portalRadiusPx = Math.floor(minDim * 0.415);
    this.centerX = Math.round(this.virtualWidth * 0.5);
    this.centerY = Math.round(this.virtualHeight * 0.535);
    this.worldScale = this.portalRadiusPx / (this.config.spawnRadius * 0.96);

    this.lastBezelKey = '';
    this.bakeCircularBezel(this.config.biomes[0]!.id, this.activePalette.horizonFog);
  }

  private bakeCircularBezel(biomeId: string, fogColorHex: string): void {
    const bctx = this.bezelCtx;
    const w = this.virtualWidth;
    const h = this.virtualHeight;
    const cx = this.centerX;
    const cy = this.centerY;
    const r = this.portalRadiusPx;

    bctx.clearRect(0, 0, w, h);

    // 1. Atmospheric depth mist inside outer 24% of the circular world
    const { r: fr, g: fg, b: fb } = parseHexRgb(fogColorHex.startsWith('#') ? fogColorHex : '#14191e');
    const fogGrad = bctx.createRadialGradient(cx, cy, r * 0.64, cx, cy, r);
    fogGrad.addColorStop(0, `rgba(${fr},${fg},${fb},0)`);
    fogGrad.addColorStop(0.76, `rgba(${fr},${fg},${fb},0.28)`);
    fogGrad.addColorStop(1, `rgba(${fr},${fg},${fb},0.78)`);
    bctx.fillStyle = fogGrad;
    bctx.beginPath();
    bctx.arc(cx, cy, r + 1, 0, TWO_PI);
    bctx.fill();

    // 2. Full-bleed 64-bit medieval diorama panorama outside the circular arena (zero per-frame clip!)
    bctx.save();
    bctx.beginPath();
    bctx.rect(0, 0, w, h);
    bctx.arc(cx, cy, r, 0, TWO_PI, true);
    bctx.closePath();
    bctx.clip();

    const bgImg = this.getLoadedBg(biomeId);
    if (bgImg) {
      const scale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * scale;
      const dh = bgImg.naturalHeight * scale;
      const dx = (w - dw) * 0.5;
      const dy = (h - dh) * 0.5;
      bctx.imageSmoothingEnabled = false;
      bctx.drawImage(bgImg, dx, dy, dw, dh);

      // Subtle atmospheric scrim + edge vignette so the panoramic diorama shines while HUD stays crystal-readable
      const vig = bctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(10, 8, 14, 0.28)');
      vig.addColorStop(0.55, 'rgba(10, 8, 14, 0.36)');
      vig.addColorStop(1, 'rgba(8, 6, 12, 0.68)');
      bctx.fillStyle = vig;
      bctx.fillRect(0, 0, w, h);
    } else {
      bctx.fillStyle = '#0d0b10';
      bctx.fillRect(0, 0, w, h);
    }
    bctx.restore();

    // 3. Soft drop shadow + carved oak & antique gold compass bezel rings
    bctx.beginPath();
    bctx.arc(cx, cy, r + 9, 0, TWO_PI);
    bctx.lineWidth = 8;
    bctx.strokeStyle = 'rgba(6, 4, 10, 0.62)';
    bctx.stroke();

    const rings: readonly [number, number, string][] = [
      [r + 7, 4.5, '#08060a'], [r + 3.5, 7, '#3b291c'], [r + 7, 1.8, '#b88e4f'], [r, 2.5, '#f0cc7a'],
    ];
    for (const [radius, lw, color] of rings) {
      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, TWO_PI);
      bctx.lineWidth = lw;
      bctx.strokeStyle = color;
      bctx.stroke();
    }

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI;
      const px = Math.round(cx + Math.cos(a) * (r + 3.5));
      const py = Math.round(cy + Math.sin(a) * (r + 3.5));
      if (i % 4 === 0) {
        bctx.fillStyle = '#17110c'; bctx.fillRect(px - 5, py - 5, 10, 10);
        bctx.fillStyle = '#f5d27a'; bctx.fillRect(px - 4, py - 4, 8, 8);
        bctx.fillStyle = '#fff9de'; bctx.fillRect(px - 1, py - 1, 2, 2);
      } else {
        bctx.fillStyle = '#c49a52'; bctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    }
    this.lastBezelKey = `${biomeId}|${fogColorHex}|${bgImg ? 1 : 0}`;
  }

  private bakeArenaFloor(biomeId: string, stageId: string, pal: BiomePalette): void {
    const actx = this.arenaCtx;
    const size = this.arenaCanvas.width;
    const half = size * 0.5;
    actx.clearRect(0, 0, size, size);

    actx.save();
    actx.beginPath();
    actx.arc(half, half, half, 0, TWO_PI);
    actx.closePath();
    actx.clip();

    // Base rich radial terrain fill harmonized to stage palette
    actx.fillStyle = pal.groundOuter;
    actx.fillRect(0, 0, size, size);
    actx.beginPath();
    actx.arc(half, half, half * 0.74, 0, TWO_PI);
    actx.fillStyle = pal.groundInner;
    actx.fill();

    // Blend overhead center crop of the realm's 64-bit diorama art into the rotating arena floor
    const bgImg = this.getLoadedBg(biomeId);
    if (bgImg) {
      const crop = Math.min(bgImg.naturalWidth, bgImg.naturalHeight) * 0.92;
      const sx = (bgImg.naturalWidth - crop) * 0.5;
      const sy = (bgImg.naturalHeight - crop) * 0.52;
      actx.imageSmoothingEnabled = false;
      actx.globalAlpha = 0.36;
      actx.drawImage(bgImg, sx, sy, crop, crop, 0, 0, size, size);
      actx.globalAlpha = 1;

      // Rich stage-tinted courtyard wash + soft recessed rim vignette so monsters pop cleanly
      const innerRgb = parseHexRgb(pal.groundInner.startsWith('#') ? pal.groundInner : '#2e2924');
      const outerRgb = parseHexRgb(pal.groundOuter.startsWith('#') ? pal.groundOuter : '#1c1917');
      const fogRgb = parseHexRgb(pal.horizonFog.startsWith('#') ? pal.horizonFog : '#141210');
      const wash = actx.createRadialGradient(half, half, size * 0.06, half, half, half);
      wash.addColorStop(0, `rgba(${innerRgb.r},${innerRgb.g},${innerRgb.b},0.68)`);
      wash.addColorStop(0.58, `rgba(${innerRgb.r},${innerRgb.g},${innerRgb.b},0.60)`);
      wash.addColorStop(0.86, `rgba(${outerRgb.r},${outerRgb.g},${outerRgb.b},0.74)`);
      wash.addColorStop(1, `rgba(${fogRgb.r},${fogRgb.g},${fogRgb.b},0.88)`);
      actx.fillStyle = wash;
      actx.fillRect(0, 0, size, size);
    }

    // Subtle 64-bit medieval cobblestone / battlefield earth texture grain baked once per stage
    actx.fillStyle = 'rgba(255, 242, 214, 0.045)';
    for (let ring = 44; ring < half - 14; ring += 34) {
      const stones = Math.floor((TWO_PI * ring) / 26);
      for (let i = 0; i < stones; i++) {
        const a = (i / stones) * TWO_PI + (ring % 2) * 0.14;
        const hash = Math.abs(Math.sin(ring * 12.9898 + i * 78.233) * 43758.5453) % 1;
        if (hash < 0.38) continue;
        const px = Math.round(half + Math.cos(a) * ring);
        const py = Math.round(half + Math.sin(a) * ring);
        const sw = hash > 0.72 ? 7 : 5;
        const sh = hash > 0.65 ? 5 : 4;
        actx.fillStyle = hash > 0.68 ? 'rgba(255, 242, 214, 0.055)' : 'rgba(8, 6, 12, 0.12)';
        actx.fillRect(px - sw * 0.5, py - sh * 0.5, sw, sh);
      }
    }

    actx.restore();
    this.lastArenaKey = `${biomeId}|${stageId}|${bgImg ? 1 : 0}`;
  }

  public render(snapshot: SimulationSnapshot, frameDt: number): void {
    const safeDt = Math.min(Math.max(frameDt, 0), 0.05);
    this.animClock += safeDt;

    const pal = blendPalettesInto(snapshot.previousStage.palette, snapshot.stage.palette, snapshot.stageBlend, this.activePalette);
    const loadedFlag = this.getLoadedBg(snapshot.biome.id) ? 1 : 0;
    const wantedBezelKey = `${snapshot.biome.id}|${snapshot.stage.palette.horizonFog}|${loadedFlag}`;
    if ((snapshot.stageBlend >= 0.99 || !this.lastBezelKey.startsWith(snapshot.biome.id)) && wantedBezelKey !== this.lastBezelKey) {
      this.bakeCircularBezel(snapshot.biome.id, snapshot.stage.palette.horizonFog);
    }

    const wantedArenaKey = `${snapshot.biome.id}|${snapshot.stage.id}|${loadedFlag}`;
    if (wantedArenaKey !== this.lastArenaKey) {
      this.bakeArenaFloor(snapshot.biome.id, snapshot.stage.id, snapshot.stage.palette);
    }

    const ctx = this.ctx;
    const isCreatureArena = snapshot.biome.mode === 'creatures';
    const scrollSpeed = snapshot.phase === 'playing' ? snapshot.wallSpeed : 55;
    this.groundScrollOffset = (this.groundScrollOffset + scrollSpeed * safeDt) % 58;
    if (!isCreatureArena) {
      this.advanceDecor(safeDt, scrollSpeed);
    }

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
    this.drawCircularLandscape(ctx, snapshot.biome.sectors, pal, horizonWorldR, isCreatureArena);
    if (!isCreatureArena) {
      this.drawGroundScatterProps(ctx, snapshot.stage);
    }

    for (let i = 0; i < snapshot.dividers.length; i++) {
      this.drawRadialDivider(ctx, snapshot.dividers[i]!, pal);
    }

    // Zero-GC outer-to-inner insertion sort for wall depth overlap
    const walls = snapshot.walls;
    const wallCount = walls.length;
    this.sortedWallsScratch.length = wallCount;
    for (let i = 0; i < wallCount; i++) this.sortedWallsScratch[i] = walls[i]!;
    for (let i = 1; i < wallCount; i++) {
      const cur = this.sortedWallsScratch[i]!;
      let j = i - 1;
      while (j >= 0 && this.sortedWallsScratch[j]!.distance < cur.distance) {
        this.sortedWallsScratch[j + 1] = this.sortedWallsScratch[j]!;
        j--;
      }
      this.sortedWallsScratch[j + 1] = cur;
    }

    for (let i = 0; i < wallCount; i++) this.drawCurvedLandscapeWall(ctx, this.sortedWallsScratch[i]!, pal, snapshot.stage);

    // Zero-GC outer-to-inner insertion sort for 360° charging creatures
    const creatures = snapshot.creatures;
    const creatureCount = creatures.length;
    this.sortedCreaturesScratch.length = creatureCount;
    for (let i = 0; i < creatureCount; i++) this.sortedCreaturesScratch[i] = creatures[i]!;
    for (let i = 1; i < creatureCount; i++) {
      const cur = this.sortedCreaturesScratch[i]!;
      let j = i - 1;
      while (j >= 0 && this.sortedCreaturesScratch[j]!.distance < cur.distance) {
        this.sortedCreaturesScratch[j + 1] = this.sortedCreaturesScratch[j]!;
        j--;
      }
      this.sortedCreaturesScratch[j + 1] = cur;
    }
    const isChilled = snapshot.abilities.frostSlowSec > 0;
    for (let i = 0; i < creatureCount; i++) {
      this.drawCreature(ctx, this.sortedCreaturesScratch[i]!, isChilled, snapshot.worldAngle);
    }

    for (let i = 0; i < snapshot.frostWaves.length; i++) this.drawFrostNova(ctx, snapshot.frostWaves[i]!);
    for (let i = 0; i < snapshot.explosions.length; i++) this.drawWallExplosion(ctx, snapshot.explosions[i]!);
    for (let i = 0; i < snapshot.enemyProjectiles.length; i++) this.drawEnemyProjectile(ctx, snapshot.enemyProjectiles[i]!);
    for (let i = 0; i < snapshot.fireballs.length; i++) this.drawFireball(ctx, snapshot.fireballs[i]!);
    for (let i = 0; i < snapshot.lightningBolts.length; i++) this.drawLightningBolt(ctx, snapshot.lightningBolts[i]!);

    this.drawCircularCentralHub(ctx, snapshot.stage, pal, snapshot.beatPulse);
    for (let i = 0; i < snapshot.dashGhosts.length; i++) {
      this.drawDashGhost(ctx, snapshot.dashGhosts[i]!, snapshot.player.skin, snapshot.worldAngle);
    }
    this.drawAdventurer(ctx, snapshot, pal);

    ctx.restore();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.bezelCanvas, 0, 0);

    if (snapshot.hitFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 246, 224, ${snapshot.hitFlash * 0.45})`;
      ctx.beginPath();
      ctx.arc(cx, cy, this.portalRadiusPx, 0, TWO_PI);
      ctx.fill();
    }
  }

  private advanceDecor(dt: number, scrollSpeed: number): void {
    const maxR = this.config.spawnRadius * 1.02;
    for (let i = 0; i < this.groundProps.length; i++) {
      const gp = this.groundProps[i]!;
      gp.distance -= scrollSpeed * dt;
      if (gp.distance < this.config.coreRadius + 10) { gp.distance = maxR; gp.angle = (gp.angle + 1.37) % TWO_PI; }
    }
  }

  private drawCircularLandscape(
    ctx: CanvasRenderingContext2D,
    sectors: number,
    pal: BiomePalette,
    horizonR: number,
    isCreatureArena: boolean,
  ): void {
    // Blit pre-baked 64-bit realm terrain disk in a single fast drawImage call!
    ctx.drawImage(this.arenaCanvas, -horizonR, -horizonR, horizonR * 2, horizonR * 2);

    const span = TWO_PI / sectors;
    ctx.fillStyle = pal.groundAccent;
    ctx.globalAlpha = isCreatureArena ? 0.045 : 0.09;
    for (let s = 0; s < sectors; s += 2) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, horizonR, s * span, (s + 1) * span); ctx.closePath(); ctx.fill();
    }

    ctx.strokeStyle = pal.groundAccent;
    ctx.globalAlpha = isCreatureArena ? 0.14 : 0.28;
    ctx.lineWidth = isCreatureArena ? 1.5 : 2;
    ctx.setLineDash([6, 12]);
    for (let s = 0; s < sectors; s++) {
      const c = Math.cos(s * span), sn = Math.sin(s * span);
      ctx.beginPath();
      ctx.moveTo(c * (this.config.coreRadius + 6), sn * (this.config.coreRadius + 6));
      ctx.lineTo(c * horizonR, sn * horizonR);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Rushing concentric circular terrain contours
    ctx.lineWidth = 1.6;
    for (let r = this.config.coreRadius + (58 - this.groundScrollOffset); r < horizonR; r += 58) {
      const baseAlpha = isCreatureArena ? 0.15 : 0.24;
      ctx.globalAlpha = Math.max(0.04, Math.min(baseAlpha, (r - this.config.coreRadius) / 280));
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawGroundScatterProps(ctx: CanvasRenderingContext2D, stage: StageDefinition): void {
    const sprites = this.stageAtlas.getStageSprites(stage).groundProps;
    if (sprites.length === 0) return;
    for (let i = 0; i < this.groundProps.length; i++) {
      const gp = this.groundProps[i]!;
      const sprite = sprites[gp.variant % sprites.length]!;
      const size = 13 * Math.max(0.6, Math.min(1.38, gp.distance / 220)) * gp.scale;
      ctx.drawImage(sprite, Math.cos(gp.angle) * gp.distance - size * 0.5, Math.sin(gp.angle) * gp.distance - size * 0.5, size, size);
    }
  }

  private drawCurvedLandscapeWall(ctx: CanvasRenderingContext2D, wall: WallSegment, pal: BiomePalette, fallbackStage: StageDefinition): void {
    const innerR = Math.max(this.config.coreRadius * 0.48, wall.distance);
    const outerR = wall.distance + wall.thickness;
    if (outerR <= innerR || innerR > this.config.spawnRadius * 1.03) return;

    const { start, end } = getSectorArc(wall.sector, wall.sectorCount);
    const bevelR = Math.min(outerR, innerR + Math.max(5, wall.thickness * 0.24));

    fillArcBand(ctx, innerR, outerR + 6, start, end, pal.wallShadow);
    fillArcBand(ctx, innerR, outerR, start, end, pal.wallFace);
    fillArcBand(ctx, innerR, bevelR, start, end, pal.wallHighlight);

    ctx.beginPath(); ctx.arc(0, 0, innerR, start, end);
    ctx.strokeStyle = pal.wallShadow; ctx.lineWidth = 2.6; ctx.stroke();

    const propSprites = (this.stageAtlas.getByStageId(wall.stageId) ?? this.stageAtlas.getStageSprites(fallbackStage)).wallProps;
    if (propSprites.length === 0) return;

    const arcSpan = end - start;
    const midR = innerR + wall.thickness * 0.5;
    const propSize = Math.max(20, Math.min(35, wall.thickness * 1.12 + midR * 0.028));
    const edgeInset = Math.min(arcSpan * 0.22, (propSize * 0.44) / Math.max(40, innerR));
    const usableSpan = Math.max(0.01, arcSpan - edgeInset * 2);
    const slotCount = Math.max(2, Math.min(6, Math.round((midR * usableSpan) / (propSize * 0.84)) + 1));

    for (let i = 0; i < slotCount; i++) {
      const slotAngle = start + edgeInset + (slotCount === 1 ? 0.5 : i / (slotCount - 1)) * usableSpan;
      const sprite = propSprites[Math.abs((wall.id * 31 + i * 17 + wall.sector * 7) % propSprites.length)]!;
      ctx.save();
      ctx.translate(Math.cos(slotAngle) * innerR, Math.sin(slotAngle) * innerR);
      ctx.rotate(slotAngle + Math.PI * 0.5);
      ctx.drawImage(sprite, -propSize * 0.5, -propSize * 0.96, propSize, propSize);
      ctx.restore();
    }
  }

  private drawRadialDivider(ctx: CanvasRenderingContext2D, divider: RadialDivider, pal: BiomePalette): void {
    const innerR = Math.max(this.config.coreRadius * 0.52, divider.innerDistance);
    const outerR = Math.min(this.config.spawnRadius * 1.02, divider.outerDistance);
    if (outerR <= innerR) return;

    const angle = (divider.boundaryIndex * TWO_PI) / divider.sectorCount;
    const a0 = angle - divider.halfWidthRad;
    const a1 = angle + divider.halfWidthRad;

    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a0) * outerR, Math.sin(a0) * outerR);
    ctx.closePath();
    ctx.fillStyle = pal.dividerColor; ctx.fill();
    ctx.strokeStyle = pal.wallShadow; ctx.lineWidth = 2.4; ctx.stroke();

    const postSprite = this.stageAtlas.getByStageId(divider.stageId)?.dividerPost;
    if (!postSprite) return;

    const radialSpan = outerR - innerR;
    const count = Math.max(1, Math.min(4, Math.floor(radialSpan / 42)));
    const cosA = Math.cos(angle), sinA = Math.sin(angle);
    for (let i = 0; i <= count; i++) {
      const r = innerR + (i / Math.max(1, count)) * radialSpan;
      if (r < this.config.coreRadius * 0.85) continue;
      const sz = Math.max(14, Math.min(24, 14 + r * 0.026));
      ctx.save();
      ctx.translate(cosA * r, sinA * r);
      ctx.rotate(angle + Math.PI * 0.5);
      ctx.drawImage(postSprite, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
  }

  private drawCircularCentralHub(ctx: CanvasRenderingContext2D, stage: StageDefinition, pal: BiomePalette, beatPulse: number): void {
    const r = this.config.coreRadius * (1 + beatPulse * 0.05);
    ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TWO_PI); ctx.fillStyle = pal.wallShadow; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.fillStyle = pal.coreFill; ctx.fill();
    ctx.lineWidth = 4.5; ctx.strokeStyle = pal.coreRim; ctx.stroke();

    const landmark = this.stageAtlas.getStageSprites(stage).landmarkFrames[(Math.floor(this.animClock * 4) % 2) as 0 | 1];
    const sz = r * 1.32;
    ctx.drawImage(landmark, -sz * 0.5, -sz * 0.5, sz, sz);

    // Subtle cobblestone orbit track
    ctx.beginPath(); ctx.arc(0, 0, this.config.playerOrbitRadius, 0, TWO_PI);
    ctx.strokeStyle = pal.coreRim; ctx.globalAlpha = 0.28; ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }

  private drawAdventurer(ctx: CanvasRenderingContext2D, snapshot: SimulationSnapshot, pal: BiomePalette): void {
    const { player } = snapshot;
    const orbitR = this.config.playerOrbitRadius;
    const isCreatureMode = snapshot.biome.mode === 'creatures';

    if (player.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = pal.trailColor;
      for (let i = 1; i < player.trail.length; i++) {
        const a0 = player.trail[i - 1]!;
        const a1 = player.trail[i]!;
        const t = 1 - i / player.trail.length;
        ctx.globalAlpha = t * 0.42;
        ctx.lineWidth = Math.max(1.5, t * 4.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * orbitR, Math.sin(a0) * orbitR);
        ctx.lineTo(Math.cos(a1) * orbitR, Math.sin(a1) * orbitR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle radial Fireball aim chevron outside the wizard so outward aim is crystal-clear
    const aimR = orbitR + 20;
    const aimColor = player.skin === 'elder_witch' ? '#7dff78' : '#ffb85c';
    ctx.save();
    ctx.translate(Math.cos(player.angle) * aimR, Math.sin(player.angle) * aimR);
    ctx.rotate(player.angle);
    ctx.fillStyle = aimColor;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-2, -4.5);
    ctx.lineTo(-2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const frameKey: AdventurerFrameKey = !player.alive ? 'hit' : (`run${Math.floor(player.animTime) % 4}` as AdventurerFrameKey);
    const sprite = this.spriteBank.getFrame(frameKey, player.skin);
    const sz = isCreatureMode ? 36 : 32;
    const invulnBlink = player.invulnSec > 0 && Math.floor(this.animClock * 22) % 2 === 0;

    ctx.save();
    ctx.translate(Math.cos(player.angle) * orbitR, Math.sin(player.angle) * orbitR);
    if (isCreatureMode) {
      // Stand upright in screen space alongside the upright 64-bit medieval monsters
      ctx.rotate(-snapshot.worldAngle);
    } else {
      ctx.rotate(player.angle + Math.PI * 0.5);
    }

    // Golden Arcane Aegis ward ring when shielded
    if (snapshot.abilities.hasAegisShield) {
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.55, 0, TWO_PI);
      ctx.strokeStyle = '#ffd85c';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 216, 92, 0.16)';
      ctx.fill();
    }

    // Soft grounded shadow under feet
    ctx.beginPath();
    ctx.ellipse(0, sz * 0.36, sz * 0.34, sz * 0.12, 0, 0, TWO_PI);
    ctx.fillStyle = 'rgba(8, 6, 14, 0.62)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 1, sz * 0.38, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 250, 224, 0.14)';
    ctx.fill();

    if (invulnBlink) ctx.globalAlpha = 0.42;
    if (isCreatureMode) {
      // Face outward toward oncoming monsters on the side the wizard is aiming
      const screenAngle = player.angle + snapshot.worldAngle;
      if (Math.cos(screenAngle) < 0) ctx.scale(-1, 1);
    } else if (player.facing < 0) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  private drawDashGhost(
    ctx: CanvasRenderingContext2D,
    ghost: DashAfterimage,
    skin: SimulationSnapshot['player']['skin'],
    worldAngle = 0,
  ): void {
    const fade = 1 - Math.min(1, ghost.ageSec / ghost.durationSec);
    const orbitR = this.config.playerOrbitRadius;
    const sprite = this.spriteBank.getFrame('run1', skin);
    const sz = 32;

    ctx.save();
    ctx.translate(Math.cos(ghost.angle) * orbitR, Math.sin(ghost.angle) * orbitR);
    ctx.rotate(-worldAngle);
    ctx.globalAlpha = fade * 0.48;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TWO_PI);
    ctx.fillStyle = ghost.element === 'green' ? '#63ff91' : '#7ae8ff';
    ctx.fill();
    ctx.globalAlpha = fade * 0.65;
    if (Math.cos(ghost.angle + worldAngle) < 0) ctx.scale(-1, 1);
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  private drawFrostNova(ctx: CanvasRenderingContext2D, wave: FrostNovaWave): void {
    const p = Math.min(1, Math.max(0, wave.ageSec / wave.durationSec));
    const fade = 1 - p;
    const outerColor = wave.element === 'green' ? '#70ffd4' : '#70e2ff';
    const coreColor = '#f0fbff';

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, wave.radius, 0, TWO_PI);
    ctx.strokeStyle = outerColor;
    ctx.globalAlpha = fade * 0.85;
    ctx.lineWidth = Math.max(3, 12 * fade);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, wave.radius - 6), 0, TWO_PI);
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = fade * 0.65;
    ctx.lineWidth = Math.max(1.5, 4 * fade);
    ctx.stroke();

    // 12 crisp ice crystal shards riding the frost wave rim
    ctx.fillStyle = coreColor;
    ctx.globalAlpha = fade * 0.9;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TWO_PI + p * 0.45;
      const sx = Math.cos(a) * wave.radius;
      const sy = Math.sin(a) * wave.radius;
      const sz = Math.max(3, 7 * fade);
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  private drawLightningBolt(ctx: CanvasRenderingContext2D, bolt: LightningBolt): void {
    if (bolt.points.length < 2) return;
    const fade = 1 - Math.min(1, bolt.ageSec / bolt.durationSec);
    const outerColor = bolt.element === 'green' ? '#52ff7d' : '#ffe35c';
    const midColor = bolt.element === 'green' ? '#c8ff96' : '#85e8ff';

    ctx.save();
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    const drawJaggedPath = (lw: number, color: string, alpha: number): void => {
      ctx.beginPath();
      ctx.moveTo(bolt.points[0]!.x, bolt.points[0]!.y);
      for (let i = 1; i < bolt.points.length; i++) {
        const a = bolt.points[i - 1]!;
        const b = bolt.points[i]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const steps = 4;
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const jitter = Math.sin(bolt.id * 13 + i * 7 + s * 19 + Math.floor(bolt.ageSec * 40)) * 9;
          ctx.lineTo(a.x + dx * t + nx * jitter, a.y + dy * t + ny * jitter);
        }
        ctx.lineTo(b.x, b.y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.globalAlpha = alpha;
      ctx.stroke();
    };

    drawJaggedPath(9 * fade, outerColor, fade * 0.55);
    drawJaggedPath(4.5 * fade, midColor, fade * 0.9);
    drawJaggedPath(2 * fade, '#ffffff', fade);

    // Bright electric node bursts on each chained monster position
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = fade;
    for (let i = 1; i < bolt.points.length; i++) {
      const pt = bolt.points[i]!;
      const sz = Math.max(4, 12 * fade);
      ctx.fillRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  private drawFireball(ctx: CanvasRenderingContext2D, fb: FireballProjectile): void {
    const cosA = Math.cos(fb.angle), sinA = Math.sin(fb.angle);
    const theme = FIRE_THEMES[fb.element];

    for (let i = 1; i <= 5; i++) {
      const r = fb.distance - i * 8.5;
      if (r < this.config.coreRadius) continue;
      const t = 1 - i / 6;
      const sz = Math.max(3, t * 9);
      const jitter = Math.sin(fb.ageSec * 45 + i * 2.1) * 3.2;
      ctx.fillStyle = theme.trail[i <= 2 ? 0 : i <= 4 ? 1 : 2];
      ctx.globalAlpha = t * 0.85;
      ctx.fillRect(cosA * r - sinA * jitter - sz * 0.5, sinA * r + cosA * jitter - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;

    const sprite = this.fireballFrames[fb.element][(Math.floor(fb.ageSec * 18) % 2) as 0 | 1];
    ctx.save();
    ctx.translate(cosA * fb.distance, sinA * fb.distance);
    ctx.rotate(fb.angle + Math.PI * 0.5);
    ctx.drawImage(sprite, -14, -14, 28, 28);
    ctx.restore();
  }

  private drawEnemyProjectile(ctx: CanvasRenderingContext2D, proj: EnemyProjectile): void {
    if (proj.distance > this.config.spawnRadius * 1.02 || proj.distance < this.config.coreRadius * 0.5) return;
    const px = Math.cos(proj.angle) * proj.distance;
    const py = Math.sin(proj.angle) * proj.distance;

    ctx.save();
    ctx.translate(px, py);
    // Point +X directly INWARD toward the center spellcaster
    ctx.rotate(proj.angle + Math.PI);

    if (proj.kind === 'bone_arrow') {
      // Crisp feathered medieval bone arrow with glowing cyan tip
      ctx.fillStyle = 'rgba(12, 10, 18, 0.72)';
      ctx.fillRect(-13, -3.5, 24, 7);
      // Scarlet feather fletching at tail (-X)
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-13, -4, 5, 3);
      ctx.fillRect(-13, 1, 5, 3);
      // Ivory arrow shaft
      ctx.fillStyle = '#f5f0dc';
      ctx.fillRect(-10, -1.5, 17, 3);
      // Glowing cyan-white arrowhead (+X)
      ctx.fillStyle = '#63f5ff';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(5, -4.5);
      ctx.lineTo(5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, -1, 4, 2);
    } else if (proj.kind === 'shadow_lance') {
      // Piercing obsidian & crimson energy lance hurled by Dark Knights
      ctx.fillStyle = 'rgba(230, 41, 67, 0.34)';
      ctx.fillRect(-16, -5.5, 30, 11);
      ctx.fillStyle = '#24142b';
      ctx.fillRect(-14, -3, 24, 6);
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(-12, -1.5, 23, 3);
      ctx.fillStyle = '#fff0f3';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(6, -4.5);
      ctx.lineTo(6, 4.5);
      ctx.closePath();
      ctx.fill();
    } else if (proj.kind === 'dragon_fire') {
      // Blazing orange-gold dragonfire orb
      const pulse = 1 + Math.sin(proj.ageSec * 28) * 0.12;
      ctx.fillStyle = 'rgba(255, 92, 28, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * pulse, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#d92818';
      ctx.fillRect(-10, -6, 16, 12);
      ctx.fillStyle = '#ff8826';
      ctx.fillRect(-7, -5, 14, 10);
      ctx.fillStyle = '#ffe65c';
      ctx.fillRect(-3, -3.5, 9, 7);
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(1, -2, 4, 4);
    } else {
      // Neon-violet venom bolt spat by Shadow Bats (Tier II+)
      ctx.fillStyle = 'rgba(181, 107, 255, 0.36)';
      ctx.fillRect(-12, -4.5, 22, 9);
      ctx.fillStyle = '#7a2ee6';
      ctx.fillRect(-10, -2.5, 17, 5);
      ctx.fillStyle = '#d896ff';
      ctx.fillRect(-6, -1.5, 13, 3);
      ctx.fillStyle = '#f5ff80';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -3.5);
      ctx.lineTo(4, 3.5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCreature(
    ctx: CanvasRenderingContext2D,
    creature: CreatureEntity,
    isChilled: boolean,
    worldAngle: number,
  ): void {
    const r = creature.distance;
    if (r > this.config.spawnRadius * 1.04 || r < this.config.coreRadius * 0.48) return;

    const baseFps =
      creature.kind === 'shadow_bat'
        ? 10.5
        : creature.kind === 'goblin'
          ? 9.0
          : creature.kind === 'skeleton'
            ? 7.5
            : creature.kind === 'dragon'
              ? 7.0
              : 6.5;
    const animSpeed = baseFps * (isChilled ? 0.5 : 1);
    const frameIdx = (Math.floor(creature.animTime * animSpeed) % 4) as 0 | 1 | 2 | 3;
    const sprite = this.creatureSprites.getFrame(creature.kind, frameIdx);
    const sz = creature.renderSize;

    const px = Math.cos(creature.angle) * r;
    const py = Math.sin(creature.angle) * r;
    const screenAngle = creature.angle + worldAngle;
    const isFlying = creature.kind === 'shadow_bat' || creature.kind === 'dragon';

    ctx.save();
    ctx.translate(px, py);
    // Keep every monster UPRIGHT in screen space so its silhouette is instantly recognizable!
    ctx.rotate(-worldAngle);

    // Grounded elliptical contact shadow anchored cleanly to the courtyard floor
    const shadowY = isFlying ? sz * 0.44 : sz * 0.36;
    const shadowRx = isFlying ? sz * 0.3 : sz * 0.36;
    const shadowRy = isFlying ? sz * 0.1 : sz * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, shadowY, shadowRx, shadowRy, 0, 0, TWO_PI);
    ctx.fillStyle = isFlying ? 'rgba(6, 4, 10, 0.44)' : 'rgba(6, 4, 10, 0.64)';
    ctx.fill();

    // Subtle ground aura for Frost slow, Armored Elites (Wave 6+), or boss-class monsters
    if (isChilled) {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 2, sz * 0.44, sz * 0.22, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(112, 226, 255, 0.28)';
      ctx.fill();
    } else if (creature.eliteTier > 0) {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 1, sz * 0.44, sz * 0.19, 0, 0, TWO_PI);
      ctx.strokeStyle = creature.eliteTier >= 2 ? '#ff4d6d' : '#ffd257';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = creature.eliteTier >= 2 ? 'rgba(255, 59, 92, 0.24)' : 'rgba(255, 210, 87, 0.22)';
      ctx.fill();
    } else if (creature.kind === 'dragon') {
      ctx.beginPath();
      ctx.arc(0, 2, sz * 0.44, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 110, 42, 0.22)';
      ctx.fill();
    } else if (creature.kind === 'dark_knight') {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 2, sz * 0.4, sz * 0.18, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(230, 41, 57, 0.26)';
      ctx.fill();
    }

    // Flip horizontally so monsters on the right half face LEFT toward the center wizard, and vice versa!
    const faceLeft = Math.cos(screenAngle) > 0;
    const strideWave = Math.sin(creature.animTime * animSpeed * 1.55);
    const bobY = isFlying ? strideWave * 3.6 - 3 : -Math.abs(strideWave) * 2.8;
    const tilt = isFlying ? strideWave * 0.06 : strideWave * 0.05;
    const stretchY = isFlying ? 1 : 1 + Math.abs(strideWave) * 0.05;
    const stretchX = isFlying ? 1 : 1 - Math.abs(strideWave) * 0.03;

    ctx.save();
    ctx.translate(0, bobY);
    ctx.rotate(faceLeft ? -tilt : tilt);
    ctx.scale((faceLeft ? -1 : 1) * stretchX, stretchY);
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();

    // Crisp ranged wind-up telegraph glint right in front of the aiming monster before firing!
    if (creature.telegraphSec > 0 && creature.rangedKind !== null) {
      const pulse = 0.7 + 0.3 * Math.sin(this.animClock * 36);
      const glintColor =
        creature.rangedKind === 'dragon_fire'
          ? '#ff9d2e'
          : creature.rangedKind === 'shadow_lance'
            ? '#ff3b5c'
            : creature.rangedKind === 'venom_bolt'
              ? '#d88aff'
              : '#75f6ff';
      const gx = faceLeft ? -sz * 0.34 : sz * 0.34;
      const gy = bobY - sz * 0.06;
      const arm = 7.5 * pulse;
      ctx.fillStyle = glintColor;
      ctx.fillRect(gx - arm, gy - 1.5, arm * 2, 3);
      ctx.fillRect(gx - 1.5, gy - arm, 3, arm * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 2.2, gy - 2.2, 4.4, 4.4);
    }

    // Crisp Armored Elite HP pips above the monster's head for Wave 6+ multi-hit monsters
    if (creature.maxHp > 1) {
      const pipW = 5;
      const pipGap = 2;
      const totalW = creature.maxHp * pipW + (creature.maxHp - 1) * pipGap;
      const startX = -totalW * 0.5;
      const barY = -sz * 0.54 + bobY;
      for (let p = 0; p < creature.maxHp; p++) {
        const x = startX + p * (pipW + pipGap);
        ctx.fillStyle = '#120a0d';
        ctx.fillRect(x - 1, barY - 1, pipW + 2, 6);
        ctx.fillStyle =
          p < creature.hp
            ? creature.eliteTier >= 2
              ? '#ff4d6d'
              : '#ffd257'
            : '#3d2a30';
        ctx.fillRect(x, barY, pipW, 4);
      }
    }

    ctx.restore();
  }

  private drawWallExplosion(ctx: CanvasRenderingContext2D, exp: WallExplosion): void {
    const p = Math.min(1, Math.max(0, exp.ageSec / exp.durationSec));
    const fade = 1 - p;
    const theme = FIRE_THEMES[exp.element];
    const midR = (exp.innerDistance + exp.outerDistance) * 0.5;
    const thickness = exp.outerDistance - exp.innerDistance;

    // Centered radial fiery burst when a creature is slain by a fireball
    if (exp.centerAngle !== undefined) {
      const cx = Math.cos(exp.centerAngle) * midR;
      const cy = Math.sin(exp.centerAngle) * midR;
      if (p < 0.35) {
        ctx.globalAlpha = (1 - p / 0.35) * 0.85;
        ctx.beginPath();
        ctx.arc(cx, cy, thickness * (0.65 + p * 1.4), 0, TWO_PI);
        ctx.fillStyle = p < 0.14 ? theme.flashHot : theme.flashMid;
        ctx.fill();
      }
      for (let i = 0; i < 8; i++) {
        const seed = exp.id * 17 + i * 29;
        const burstA = (i / 8) * TWO_PI + (seed % 5) * 0.12;
        const spread = (8 + (seed % 14)) * p * 1.65;
        const px = cx + Math.cos(burstA) * spread;
        const py = cy + Math.sin(burstA) * spread;
        const swell = p < 0.28 ? 0.6 + (p / 0.28) * 0.65 : 1.25 * (1 - (p - 0.28) / 0.72);
        const outerSz = Math.max(4, (16 + (seed % 6)) * swell);
        const midSz = outerSz * 0.68, coreSz = outerSz * 0.38;

        ctx.globalAlpha = Math.min(1, fade * 1.25);
        ctx.fillStyle = p > 0.68 ? theme.smoke : theme.outer;
        ctx.fillRect(px - outerSz * 0.5, py - outerSz * 0.5, outerSz, outerSz);
        if (p < 0.85) { ctx.fillStyle = theme.mid; ctx.fillRect(px - midSz * 0.5, py - midSz * 0.5, midSz, midSz); }
        if (p < 0.58) { ctx.fillStyle = p < 0.22 ? theme.coreHot : theme.coreWarm; ctx.fillRect(px - coreSz * 0.5, py - coreSz * 0.5, coreSz, coreSz); }
      }
      ctx.globalAlpha = 1;
      return;
    }

    const { start, end } = getSectorArc(exp.sector, exp.sectorCount);

    if (p < 0.35) {
      ctx.globalAlpha = (1 - p / 0.35) * 0.85;
      fillArcBand(ctx, Math.max(this.config.coreRadius * 0.5, exp.innerDistance - p * 13), exp.outerDistance + p * 26, start, end, p < 0.14 ? theme.flashHot : theme.flashMid);
    }

    const arcSpan = end - start;
    for (let i = 0; i < 8; i++) {
      const seed = exp.id * 19 + i * 31;
      const a = start + ((i + 0.5) / 8) * arcSpan + Math.sin(seed) * 0.04 * p;
      const r = midR + (Math.cos(seed * 1.7) * 0.5 + 0.55) * p * thickness * 1.45;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      const swell = p < 0.28 ? 0.55 + (p / 0.28) * 0.65 : 1.2 * (1 - (p - 0.28) / 0.72);
      const outerSz = Math.max(4, (18 + (seed % 7)) * swell);
      const midSz = outerSz * 0.68, coreSz = outerSz * 0.38;

      ctx.globalAlpha = Math.min(1, fade * 1.25);
      ctx.fillStyle = p > 0.68 ? theme.smoke : theme.outer;
      ctx.fillRect(px - outerSz * 0.5, py - outerSz * 0.5, outerSz, outerSz);
      if (p < 0.85) { ctx.fillStyle = theme.mid; ctx.fillRect(px - midSz * 0.5, py - midSz * 0.5, midSz, midSz); }
      if (p < 0.58) { ctx.fillStyle = p < 0.22 ? theme.coreHot : theme.coreWarm; ctx.fillRect(px - coreSz * 0.5, py - coreSz * 0.5, coreSz, coreSz); }

      const er = r + (14 + (seed % 18)) * p;
      const ea = a + Math.sin(seed * 3.1) * 0.14 * p;
      const esz = Math.max(2, 5.5 * fade);
      ctx.fillStyle = i % 2 === 0 ? theme.emberA : theme.emberB;
      ctx.globalAlpha = fade * 0.95;
      ctx.fillRect(Math.cos(ea) * er - esz * 0.5, Math.sin(ea) * er - esz * 0.5, esz, esz);
    }
    ctx.globalAlpha = 1;
  }
}
