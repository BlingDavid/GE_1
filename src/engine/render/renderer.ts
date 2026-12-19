import type {
  AdventurerSkin,
  AlliedMinion,
  ArenaPickup,
  BiomePalette,
  CreatureEntity,
  DashAfterimage,
  EnemyProjectile,
  EngineConfig,
  FireballElement,
  FireballProjectile,
  FloatingText,
  FrostNovaWave,
  HazardZone,
  LightningBolt,
  MeleeSlash,
  OrbitingOrb,
  PixelSpriteDefinition,
  RadialDivider,
  SimulationSnapshot,
  SkyBeam,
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
  novaOuter: string;
  novaCore: string;
  dashAura: string;
  boltOuter: string;
  boltMid: string;
}

const GROUND_PROP_COUNT = 28;
const VIRTUAL_PIXEL_HEIGHT = 640;
const SECTOR_LINE_DASH: number[] = [6, 12];
const ORBIT_TRACK_DASH: number[] = [4, 6];
const BOSS_SIGIL_DASH: number[] = [7, 5];
const EMPTY_DASH: number[] = [];

const HERO_AIM_COLORS: Record<AdventurerSkin, string> = {
  master_wizard: '#ffb85c',
  elder_witch: '#7dff78',
  sun_paladin: '#ffe066',
  shadow_rogue: '#c884ff',
  pyro_berserker: '#ff6438',
  frost_necromancer: '#63f0ff',
};

const FIRE_THEMES: Record<FireballElement, FireVisualTheme> = {
  red: {
    trail: ['#ffe66d', '#ff7b24', '#c9261c'],
    flashHot: '#fff6cc', flashMid: '#ff8c2b',
    outer: '#c9231a', smoke: '#4a211d', mid: '#ff7b1f',
    coreHot: '#fffbe0', coreWarm: '#ffe354', emberA: '#ffe66d', emberB: '#ff6a24',
    novaOuter: '#70e2ff', novaCore: '#f0fbff',
    dashAura: '#ff8c3a',
    boltOuter: '#ffe35c', boltMid: '#85e8ff',
  },
  green: {
    trail: ['#d9ff80', '#44e652', '#138a36'],
    flashHot: '#f2ffd9', flashMid: '#4ce65e',
    outer: '#138a36', smoke: '#183b22', mid: '#45e657',
    coreHot: '#f5ffe6', coreWarm: '#c9ff66', emberA: '#d9ff78', emberB: '#3ee058',
    novaOuter: '#70ffd4', novaCore: '#edfff8',
    dashAura: '#63ff91',
    boltOuter: '#52ff7d', boltMid: '#c8ff96',
  },
  gold: {
    trail: ['#fff7b8', '#ffd242', '#b87414'],
    flashHot: '#fffef0', flashMid: '#ffdb59',
    outer: '#b87414', smoke: '#473416', mid: '#ffca3a',
    coreHot: '#ffffff', coreWarm: '#fff29c', emberA: '#fff3a1', emberB: '#ffae24',
    novaOuter: '#ffd954', novaCore: '#fffbe6',
    dashAura: '#ffe066',
    boltOuter: '#ffd84d', boltMid: '#fff5a8',
  },
  violet: {
    trail: ['#f2c2ff', '#b95eff', '#5e1a9e'],
    flashHot: '#fcf0ff', flashMid: '#c978ff',
    outer: '#631ba8', smoke: '#2b1440', mid: '#b85eff',
    coreHot: '#fdf5ff', coreWarm: '#e8b3ff', emberA: '#eba8ff', emberB: '#9e47ff',
    novaOuter: '#c47dff', novaCore: '#f8ebff',
    dashAura: '#c478ff',
    boltOuter: '#c46bff', boltMid: '#f0b8ff',
  },
  cyan: {
    trail: ['#d4fdff', '#4cebff', '#12739e'],
    flashHot: '#f0feff', flashMid: '#63f0ff',
    outer: '#12739e', smoke: '#133142', mid: '#3de2ff',
    coreHot: '#f5ffff', coreWarm: '#b8faff', emberA: '#a8f8ff', emberB: '#30d4ff',
    novaOuter: '#4ceeff', novaCore: '#ebfdff',
    dashAura: '#63f0ff',
    boltOuter: '#4ceeff', boltMid: '#c2fcff',
  },
};

const FIREBALL_PALETTES: Record<FireballElement, Record<string, string>> = {
  red: { O: '#240908', r: '#b81d18', R: '#eb4921', o: '#ff8a24', y: '#ffe052', w: '#fffbe0' },
  green: { O: '#071f0e', r: '#137a2e', R: '#24b845', o: '#54eb5e', y: '#c7ff66', w: '#f3ffe0' },
  gold: { O: '#261805', r: '#9e5d0c', R: '#d98f18', o: '#ffca3a', y: '#fff28f', w: '#fffef2' },
  violet: { O: '#170726', r: '#591696', R: '#8b2ed9', o: '#c06bff', y: '#eab8ff', w: '#fcf2ff' },
  cyan: { O: '#061a26', r: '#0d608a', R: '#1ba3cf', o: '#54e6ff', y: '#bdf9ff', w: '#f2ffff' },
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
    this.spriteBank.precompileAll();
    this.preloadRealmBackgrounds();

    const compileFire = (el: FireballElement): readonly [HTMLCanvasElement, HTMLCanvasElement] => {
      const palette = FIREBALL_PALETTES[el];
      const def0: PixelSpriteDefinition = { palette, grid: FIREBALL_GRIDS[0] };
      const def1: PixelSpriteDefinition = { palette, grid: FIREBALL_GRIDS[1] };
      return [compileRefined64BitSprite(def0), compileRefined64BitSprite(def1)];
    };
    this.fireballFrames = {
      red: compileFire('red'),
      green: compileFire('green'),
      gold: compileFire('gold'),
      violet: compileFire('violet'),
      cyan: compileFire('cyan'),
    };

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

    // Persistent ground hazard zones (Consecration, Blight Pool, Smoke Cloud, Molten Fissure)
    for (let i = 0; i < snapshot.hazardZones.length; i++) {
      this.drawHazardZone(ctx, snapshot.hazardZones[i]!);
    }

    // Arena drops (gold coins, mana gems, heart drops) behind monsters
    this.drawPickups(ctx, snapshot.pickups, snapshot.worldAngle);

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

    // Allied summoned skeletons hunting monsters across the arena
    for (let i = 0; i < snapshot.alliedMinions.length; i++) {
      this.drawAlliedMinion(ctx, snapshot.alliedMinions[i]!, snapshot.worldAngle);
    }

    for (let i = 0; i < snapshot.frostWaves.length; i++) this.drawFrostNova(ctx, snapshot.frostWaves[i]!);
    for (let i = 0; i < snapshot.explosions.length; i++) this.drawWallExplosion(ctx, snapshot.explosions[i]!);
    for (let i = 0; i < snapshot.enemyProjectiles.length; i++) this.drawEnemyProjectile(ctx, snapshot.enemyProjectiles[i]!);
    for (let i = 0; i < snapshot.fireballs.length; i++) this.drawFireball(ctx, snapshot.fireballs[i]!);
    for (let i = 0; i < snapshot.lightningBolts.length; i++) this.drawLightningBolt(ctx, snapshot.lightningBolts[i]!);
    for (let i = 0; i < snapshot.meleeSlashes.length; i++) this.drawMeleeSlash(ctx, snapshot.meleeSlashes[i]!);
    for (let i = 0; i < snapshot.skyBeams.length; i++) this.drawSkyBeam(ctx, snapshot.skyBeams[i]!, snapshot.worldAngle);

    this.drawCircularCentralHub(ctx, snapshot.stage, pal, snapshot.beatPulse);
    for (let i = 0; i < snapshot.dashGhosts.length; i++) {
      this.drawDashGhost(ctx, snapshot.dashGhosts[i]!, snapshot.player.skin, snapshot.worldAngle);
    }
    this.drawAdventurer(ctx, snapshot, pal);
    this.drawOrbitingOrbs(ctx, snapshot.orbitingOrbs);

    // Upright crisp floating combat numbers on top of all arena entities
    this.drawFloatingTexts(ctx, snapshot.floatingTexts, snapshot.worldAngle);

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
    ctx.setLineDash(SECTOR_LINE_DASH);
    for (let s = 0; s < sectors; s++) {
      const c = Math.cos(s * span), sn = Math.sin(s * span);
      ctx.beginPath();
      ctx.moveTo(c * (this.config.coreRadius + 6), sn * (this.config.coreRadius + 6));
      ctx.lineTo(c * horizonR, sn * horizonR);
      ctx.stroke();
    }
    ctx.setLineDash(EMPTY_DASH);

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
    ctx.setLineDash(ORBIT_TRACK_DASH); ctx.stroke(); ctx.setLineDash(EMPTY_DASH); ctx.globalAlpha = 1;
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

    // Subtle radial Fireball aim chevron outside the hero matching all 6 medieval classes
    const aimR = orbitR + 20;
    const aimColor = HERO_AIM_COLORS[player.skin];
    ctx.save();
    ctx.translate(Math.cos(player.angle) * aimR, Math.sin(player.angle) * aimR);
    ctx.rotate(player.angle);
    ctx.fillStyle = aimColor;
    ctx.globalAlpha = 0.82;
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
    const castSec = player.castAnimSec ?? 0;
    const castSlot = player.castSlot ?? 0;
    const castMaxDur = castSlot === 3 ? 0.42 : castSlot === 1 ? 0.36 : 0.32;
    const castP = castSec > 0 ? 1 - Math.min(1, castSec / castMaxDur) : 0;
    const castActive = castSec > 0 && player.alive;
    const isMeleeSkin =
      player.skin === 'sun_paladin' ||
      player.skin === 'pyro_berserker' ||
      player.skin === 'shadow_rogue' ||
      player.skin === 'frost_necromancer';
    const isMeleeSwing = castActive && isMeleeSkin && (castSlot === 0 || castSlot === 2);

    ctx.save();
    ctx.translate(Math.cos(player.angle) * orbitR, Math.sin(player.angle) * orbitR);
    if (isCreatureMode) {
      // Stand upright in screen space alongside the upright 64-bit medieval monsters
      ctx.rotate(-snapshot.worldAngle);
    } else {
      ctx.rotate(player.angle + Math.PI * 0.5);
    }

    // 1) Persistent WoW Class Presence Ground Aura right beneath the hero's feet
    if (player.alive) {
      this.drawHeroClassAura(ctx, player.skin, sz, player.hp, player.maxHp);
    }

    // 2) Active WoW Spellcasting Ground Mandala whenever casting any ability
    if (castActive) {
      this.drawHeroCastCircle(ctx, player.skin, castSlot, castP, sz);
    }

    // Subtle golden-orange Phoenix Pact wing halo when revival pact is active
    if (snapshot.abilities.hasPhoenixPact) {
      const flap = Math.sin(this.animClock * 7.2) * 2.2;
      const haloPulse = 0.58 + 0.18 * Math.sin(this.animClock * 5.4);
      ctx.save();
      ctx.globalAlpha = haloPulse;
      ctx.beginPath();
      ctx.arc(0, -1, sz * 0.58, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 148, 42, 0.18)';
      ctx.fill();
      for (let side = -1; side <= 1; side += 2) {
        ctx.fillStyle = '#ff7b24';
        ctx.beginPath();
        ctx.moveTo(side * 5, 2);
        ctx.lineTo(side * (sz * 0.62), -sz * 0.34 + flap);
        ctx.lineTo(side * (sz * 0.5), 2 + flap * 0.5);
        ctx.lineTo(side * (sz * 0.36), 8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.moveTo(side * 6, 1);
        ctx.lineTo(side * (sz * 0.48), -sz * 0.24 + flap * 0.8);
        ctx.lineTo(side * (sz * 0.34), 3 + flap * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(0, -sz * 0.52, sz * 0.28, sz * 0.09, 0, 0, TWO_PI);
      ctx.strokeStyle = '#ffe878';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // Golden Arcane Aegis ward bubble with subtle rotating sacred rim when shielded
    if (snapshot.abilities.hasAegisShield) {
      const aegisPulse = 0.86 + Math.sin(this.animClock * 6.5) * 0.14;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.57, 0, TWO_PI);
      ctx.strokeStyle = '#ffd85c';
      ctx.globalAlpha = aegisPulse;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 216, 92, 0.15)';
      ctx.fill();

      // 4 rotating golden shield nodes around the Aegis barrier
      ctx.fillStyle = '#fff5b8';
      for (let k = 0; k < 4; k++) {
        const na = this.animClock * 2.4 + k * (Math.PI * 0.5);
        ctx.fillRect(Math.cos(na) * sz * 0.57 - 2, Math.sin(na) * sz * 0.57 - 2, 4, 4);
      }
      ctx.restore();
    }

    // Pyro Berserker blazing spinning Whirlwind Bladestorm cyclone
    if (snapshot.abilities.whirlwindSec > 0) {
      this.drawWhirlwindAura(ctx, sz);
    }

    // Soft grounded shadow under feet
    ctx.beginPath();
    ctx.ellipse(0, sz * 0.36, sz * 0.34, sz * 0.12, 0, 0, TWO_PI);
    ctx.fillStyle = 'rgba(8, 6, 14, 0.62)';
    ctx.fill();

    // Dynamic stride bounce, steering lean, melee strike lunge, and caster levitation!
    const strideBob = player.alive ? -Math.abs(Math.sin(player.animTime * 2.4)) * 2.4 : 0;
    const castLevitate = castActive && !isMeleeSwing ? -Math.sin(castP * Math.PI) * 4.5 : 0;
    const screenAngle = player.angle + snapshot.worldAngle;
    const faceSign = isCreatureMode ? (Math.cos(screenAngle) < 0 ? -1 : 1) : player.facing < 0 ? -1 : 1;
    const swingPulse = isMeleeSwing ? Math.sin(castP * Math.PI) : 0;
    const lungeX = isMeleeSwing ? faceSign * swingPulse * 5.2 : 0;
    const lungeY = isMeleeSwing ? Math.sin(screenAngle) * swingPulse * 3.2 : 0;
    const moveLean = player.moveDir * 0.085;
    const swingTorque = isMeleeSwing
      ? (player.castSwingFlip ? -1 : 1) * faceSign * Math.sin(castP * Math.PI) * 0.32
      : castActive && castSlot === 3
        ? Math.sin(castP * Math.PI * 2) * 0.08
        : 0;
    const squashX = 1 + (isMeleeSwing ? swingPulse * 0.12 : 0);
    const squashY = 1 - (isMeleeSwing ? swingPulse * 0.08 : 0) + (castActive && !isMeleeSwing ? Math.sin(castP * Math.PI) * 0.08 : 0);

    ctx.save();
    ctx.translate(lungeX, strideBob + castLevitate + lungeY);
    ctx.rotate(moveLean + swingTorque);
    if (invulnBlink) ctx.globalAlpha = 0.42;
    ctx.scale(faceSign * squashX, squashY);
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);

    // Drawn 64-bit class weapon / spell flare animated right in the hero's hand during cast!
    if (castActive && snapshot.abilities.whirlwindSec <= 0) {
      this.drawHeroDrawnWeapon(ctx, player.skin, castSlot, castP, Boolean(player.castSwingFlip), sz);
    }
    ctx.restore();
    ctx.restore();
  }

  private drawHeroClassAura(
    ctx: CanvasRenderingContext2D,
    skin: SimulationSnapshot['player']['skin'],
    sz: number,
    hp: number,
    maxHp: number,
  ): void {
    const auraY = sz * 0.34;
    const rx = sz * 0.54;
    const ry = sz * 0.22;
    const pulse = 0.72 + Math.sin(this.animClock * 4.5) * 0.28;

    ctx.save();
    ctx.translate(0, auraY);

    if (skin === 'sun_paladin') {
      // WoW Paladin Devotion Aura: radiant golden ground sunburst
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(255, 214, 72, ${(0.12 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 224, 102, ${(0.62 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 4 orbiting golden Light pips
      ctx.fillStyle = '#fff5b8';
      for (let i = 0; i < 4; i++) {
        const a = this.animClock * 1.4 + i * (Math.PI * 0.5);
        ctx.fillRect(Math.cos(a) * rx - 1.5, Math.sin(a) * ry - 1.5, 3, 3);
      }
    } else if (skin === 'pyro_berserker') {
      // WoW Fury Warrior Bloodlust Aura: intensifies when enraged / wounded
      const rage = hp < maxHp ? 1.35 : 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (0.98 + pulse * 0.06), ry * (0.98 + pulse * 0.06), 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(255, 68, 24, ${(0.14 * rage * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 132, 36, ${(0.64 * Math.min(1.2, rage)).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Rising molten rage sparks
      for (let i = 0; i < 3; i++) {
        const rise = ((this.animClock * 24 + i * 9) % 18);
        const a = i * 2.1 + this.animClock * 1.8;
        ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#ff521f';
        ctx.globalAlpha = Math.max(0, 1 - rise / 18) * 0.85;
        ctx.fillRect(Math.cos(a) * rx * 0.72 - 1.5, -rise, 3, 3);
      }
    } else if (skin === 'elder_witch') {
      // WoW Warlock Fel-Venom Presence: emerald hex ring & bubbling wisps
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(42, 214, 82, ${(0.13 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(122, 255, 118, ${(0.56 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const a = -this.animClock * 1.6 + i * (TWO_PI / 3);
        ctx.fillStyle = '#c2ff85';
        ctx.fillRect(Math.cos(a) * rx - 1.5, Math.sin(a) * ry - 1.5, 3, 3);
      }
    } else if (skin === 'shadow_rogue') {
      // WoW Subtlety Rogue Shadow-Mist Presence: swirling violet stealth wisps
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(116, 44, 196, ${(0.18 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(202, 118, 255, ${(0.55 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      for (let i = 0; i < 2; i++) {
        const a = this.animClock * 3.1 + i * Math.PI;
        ctx.fillStyle = '#f2b8ff';
        ctx.fillRect(Math.cos(a) * rx * 0.88 - 1.5, Math.sin(a) * ry * 0.88 - 1.5, 3, 3);
      }
    } else if (skin === 'frost_necromancer') {
      // WoW Death Knight Frost Presence: icy cyan rune ring with crystalline nodes
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(38, 206, 240, ${(0.13 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(125, 244, 255, ${(0.62 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const a = -this.animClock * 1.2 + i * (Math.PI * 0.5);
        ctx.fillStyle = '#d4ffff';
        ctx.fillRect(Math.cos(a) * rx - 1.5, Math.sin(a) * ry - 1.5, 3, 3);
      }
    } else {
      // Master Wizard Arcane Brilliance: classic golden-sapphire mage rune ring
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
      ctx.fillStyle = `rgba(255, 162, 54, ${(0.11 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 208, 108, ${(0.52 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const a = this.animClock * 1.9 + i * (TWO_PI / 3);
        ctx.fillStyle = '#ffe88c';
        ctx.fillRect(Math.cos(a) * rx - 1.5, Math.sin(a) * ry - 1.5, 3, 3);
      }
    }

    ctx.restore();
  }

  private drawHeroCastCircle(
    ctx: CanvasRenderingContext2D,
    skin: SimulationSnapshot['player']['skin'],
    slot: 0 | 1 | 2 | 3,
    p: number,
    sz: number,
  ): void {
    const fade = 1 - p;
    const isUltimate = slot === 3;
    const r = Math.max(12, sz * ((isUltimate ? 0.85 : 0.62) + p * (isUltimate ? 0.55 : 0.34)));
    let col = '#ffae42';
    let core = '#fff5b8';
    if (skin === 'elder_witch') {
      col = '#3ee862';
      core = '#d6ff9c';
    } else if (skin === 'sun_paladin') {
      col = '#ffd642';
      core = '#fffbe0';
    } else if (skin === 'shadow_rogue') {
      col = '#b854ff';
      core = '#ffc2eb';
    } else if (skin === 'pyro_berserker') {
      col = '#ff441c';
      core = '#ffe478';
    } else if (skin === 'frost_necromancer') {
      col = '#32daf5';
      core = '#e0ffff';
    }

    ctx.save();
    ctx.translate(0, sz * 0.24);
    ctx.scale(1, 0.44);
    ctx.rotate(this.animClock * (isUltimate ? 3.5 : 2.2));

    // Outer cast-mandala ring
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = col;
    ctx.globalAlpha = fade * (isUltimate ? 0.92 : 0.72);
    ctx.lineWidth = isUltimate ? 3.5 : 2.2;
    ctx.stroke();

    // Inscribed geometric star / hexagram (signature World of Warcraft spellcast floor seal!)
    const pts = isUltimate ? 6 : 4;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * TWO_PI;
      const x = Math.cos(a) * r * 0.92;
      const y = Math.sin(a) * r * 0.92;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = core;
    ctx.globalAlpha = fade * 0.75;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (isUltimate) {
      // Counter-rotated second triangle completes the 6-point grand seal
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * TWO_PI + Math.PI;
        const x = Math.cos(a) * r * 0.92;
        const y = Math.sin(a) * r * 0.92;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHeroDrawnWeapon(
    ctx: CanvasRenderingContext2D,
    skin: SimulationSnapshot['player']['skin'],
    slot: 0 | 1 | 2 | 3,
    p: number,
    flipped: boolean,
    sz: number,
  ): void {
    const fade = p < 0.75 ? 1 : (1 - p) / 0.25;
    const sweep = (flipped ? 1 : -1) * (-1.35 + p * 2.55);

    ctx.save();
    ctx.globalAlpha = fade;

    if (skin === 'sun_paladin') {
      // Radiant 64-bit Golden Greatsword swinging in the Paladin's hand!
      ctx.translate(sz * 0.16, -2);
      ctx.rotate(sweep);
      // Hilt & golden crossguard
      ctx.fillStyle = '#5c3416';
      ctx.fillRect(-2, 0, 4, 8);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(-8, -2, 16, 4);
      // Broad radiant greatsword blade
      ctx.fillStyle = '#ffbe2e';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(-3, -28);
      ctx.lineTo(0, -35);
      ctx.lineTo(3, -28);
      ctx.lineTo(4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fffbe0';
      ctx.fillRect(-1.5, -31, 3, 28);
    } else if (skin === 'pyro_berserker') {
      // Massive Molten Double-Bitted Greataxe whipping across the Berserker!
      ctx.translate(sz * 0.14, -1);
      ctx.rotate(sweep * 1.12);
      ctx.fillStyle = '#3d2415';
      ctx.fillRect(-2, -32, 4, 40);
      // Twin blazing axe blades
      ctx.fillStyle = '#d92814';
      ctx.beginPath();
      ctx.moveTo(-2, -18);
      ctx.lineTo(-14, -24);
      ctx.lineTo(-15, -10);
      ctx.lineTo(-2, -13);
      ctx.lineTo(2, -13);
      ctx.lineTo(15, -10);
      ctx.lineTo(14, -24);
      ctx.lineTo(2, -18);
      ctx.closePath();
      ctx.fill();
      // White-hot molten sharpened rims
      ctx.fillStyle = '#ffe878';
      ctx.fillRect(-15, -23, 3, 12);
      ctx.fillRect(12, -23, 3, 12);
    } else if (skin === 'shadow_rogue') {
      // Dual criss-crossing Shadow-Violet Assassin Daggers!
      for (let d = 0; d < 2; d++) {
        ctx.save();
        ctx.translate(d === 0 ? sz * 0.2 : -sz * 0.12, d === 0 ? -3 : 2);
        ctx.rotate((d === 0 ? sweep : -sweep) * 1.25);
        ctx.fillStyle = '#241033';
        ctx.fillRect(-2.5, -20, 5, 22);
        ctx.fillStyle = '#d88aff';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(-3.5, -6);
        ctx.lineTo(3.5, -6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -21, 2, 14);
        ctx.restore();
      }
    } else if (skin === 'frost_necromancer') {
      // Tall Spectral Frost-Cyan Grim Reaper Scythe!
      ctx.translate(sz * 0.14, 0);
      ctx.rotate(sweep);
      ctx.fillStyle = '#1b3c4d';
      ctx.fillRect(-2, -30, 3.6, 38);
      ctx.fillStyle = '#24d2f0';
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(18, -32, 24, -14);
      ctx.quadraticCurveTo(14, -22, 0, -23);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8ffff';
      ctx.beginPath();
      ctx.moveTo(2, -29);
      ctx.quadraticCurveTo(16, -29, 22, -15);
      ctx.lineTo(16, -22);
      ctx.closePath();
      ctx.fill();
    } else {
      // Master Wizard / Elder Witch glowing Arcane / Fel Staff Orb Flare on cast!
      const isWitch = skin === 'elder_witch';
      const orbR = Math.max(4, (slot === 3 ? 11 : 7.5) * (1 - p * 0.4));
      ctx.translate(sz * 0.28, -sz * 0.24);
      ctx.beginPath();
      ctx.arc(0, 0, orbR * 1.45, 0, TWO_PI);
      ctx.fillStyle = isWitch ? 'rgba(64, 240, 96, 0.42)' : 'rgba(255, 168, 48, 0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, orbR * 0.72, 0, TWO_PI);
      ctx.fillStyle = isWitch ? '#e6ff9e' : '#fff8d6';
      ctx.fill();
    }

    ctx.restore();
  }

  private drawWhirlwindAura(ctx: CanvasRenderingContext2D, sz: number): void {
    const spin = this.animClock * 20.5;
    const outerR = Math.max(22, sz * 1.28);
    const midR = Math.max(16, sz * 0.98);
    const innerR = Math.max(12, sz * 0.68);
    ctx.save();
    ctx.rotate(spin);

    // Blizzard Bladestorm: 3-tier layered steel-and-flame motion ribbons
    for (let k = 0; k < 2; k++) {
      const baseA = k * Math.PI;
      // Outer blazing crimson cyclone smear
      ctx.beginPath();
      ctx.arc(0, 0, outerR, baseA - 0.1, baseA + Math.PI * 0.88);
      ctx.strokeStyle = 'rgba(255, 56, 20, 0.68)';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Mid searing gold-steel blade streak
      ctx.beginPath();
      ctx.arc(0, 0, midR, baseA + 0.08, baseA + Math.PI * 0.8);
      ctx.strokeStyle = 'rgba(255, 188, 52, 0.88)';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Inner white-hot vortex core arc
      ctx.beginPath();
      ctx.arc(0, 0, innerR, baseA + 0.22, baseA + Math.PI * 0.68);
      ctx.strokeStyle = 'rgba(255, 250, 212, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Orbiting blazing molten double-bitted greataxe on opposite sides
      ctx.save();
      ctx.rotate(baseA);
      ctx.fillStyle = '#4a2b18';
      ctx.fillRect(sz * 0.3, -2, sz * 0.66, 4);
      ctx.fillStyle = '#ff3814';
      ctx.beginPath();
      ctx.moveTo(sz * 0.78, -11);
      ctx.lineTo(sz * 1.24, -16);
      ctx.lineTo(sz * 1.32, 0);
      ctx.lineTo(sz * 1.24, 16);
      ctx.lineTo(sz * 0.78, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff08c';
      ctx.fillRect(sz * 1.12, -13, 3.8, 26);
      ctx.restore();
    }

    // Tangential flying forge sparks whipping off the spinning blades
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * TWO_PI + this.animClock * 4;
      const sr = outerR + 3 + (s % 2) * 5;
      ctx.fillStyle = s % 2 === 0 ? '#fff299' : '#ff6b24';
      ctx.fillRect(Math.cos(sa) * sr - 2, Math.sin(sa) * sr - 2, 4, 4);
    }
    ctx.restore();
  }

  private drawDashGhost(
    ctx: CanvasRenderingContext2D,
    ghost: DashAfterimage,
    skin: SimulationSnapshot['player']['skin'],
    worldAngle = 0,
  ): void {
    const dur = Math.max(0.01, ghost.durationSec);
    const fade = 1 - Math.min(1, Math.max(0, ghost.ageSec / dur));
    const orbitR = this.config.playerOrbitRadius;
    const sprite = this.spriteBank.getFrame('run1', skin);
    const theme = FIRE_THEMES[ghost.element];
    const sz = 34;

    ctx.save();
    ctx.translate(Math.cos(ghost.angle) * orbitR, Math.sin(ghost.angle) * orbitR);
    ctx.rotate(-worldAngle);

    // Expanding spatial blink-rift ring & diamond rune behind each afterimage
    ctx.globalAlpha = fade * 0.56;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, 13 + (1 - fade) * 9), 0, TWO_PI);
    ctx.strokeStyle = theme.boltMid;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, TWO_PI);
    ctx.fillStyle = theme.dashAura;
    ctx.fill();

    // Glowing spatial rift star-diamond
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = fade * 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = fade * 0.68;
    if (Math.cos(ghost.angle + worldAngle) < 0) ctx.scale(-1, 1);
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  private drawFrostNova(ctx: CanvasRenderingContext2D, wave: FrostNovaWave): void {
    const dur = Math.max(0.01, wave.durationSec);
    const p = Math.min(1, Math.max(0, wave.ageSec / dur));
    const fade = 1 - p;
    const safeR = Math.max(4, Number.isFinite(wave.radius) ? wave.radius : 4);
    const theme = FIRE_THEMES[wave.element];
    const evolved = Boolean(wave.evolved);
    const outerColor = evolved ? '#54f0ff' : theme.novaOuter;
    const coreColor = evolved ? '#ffffff' : theme.novaCore;

    ctx.save();
    // Translucent frost-ice ground flash inside expanding nova
    if (p < 0.65) {
      ctx.beginPath();
      ctx.arc(0, 0, safeR, 0, TWO_PI);
      ctx.fillStyle = outerColor;
      ctx.globalAlpha = (1 - p / 0.65) * (evolved ? 0.16 : 0.11);
      ctx.fill();
    }

    // Iconic WoW 6-point crystalline frost snowflake mandala radiating from center
    ctx.save();
    ctx.rotate(p * 0.42);
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = fade * (evolved ? 0.65 : 0.45);
    ctx.lineWidth = evolved ? 2.4 : 1.8;
    const mandalaR = Math.max(8, safeR * 0.92);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * TWO_PI;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx * 18, cy * 18);
      ctx.lineTo(cx * mandalaR, cy * mandalaR);
      // Forked ice chevrons halfway down each spoke
      const mid = mandalaR * 0.62;
      const tip = mandalaR * 0.8;
      ctx.moveTo(cx * mid, cy * mid);
      ctx.lineTo(Math.cos(a + 0.14) * tip, Math.sin(a + 0.14) * tip);
      ctx.moveTo(cx * mid, cy * mid);
      ctx.lineTo(Math.cos(a - 0.14) * tip, Math.sin(a - 0.14) * tip);
      ctx.stroke();
    }
    ctx.restore();

    // Primary frost shockwave ring
    ctx.beginPath();
    ctx.arc(0, 0, safeR, 0, TWO_PI);
    ctx.strokeStyle = outerColor;
    ctx.globalAlpha = fade * (evolved ? 0.95 : 0.88);
    ctx.lineWidth = Math.max(3, (evolved ? 16 : 12.5) * fade);
    ctx.stroke();

    // Crisp bright inner core rim
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, safeR - 6), 0, TWO_PI);
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = fade * (evolved ? 0.9 : 0.72);
    ctx.lineWidth = Math.max(1.5, (evolved ? 5.5 : 4.2) * fade);
    ctx.stroke();

    if (evolved) {
      // Absolute Zero: secondary trailing cyan-white crystalline shockwave ring
      const innerWaveR = Math.max(4, safeR - 17);
      ctx.beginPath();
      ctx.arc(0, 0, innerWaveR, 0, TWO_PI);
      ctx.strokeStyle = '#9cf8ff';
      ctx.globalAlpha = fade * 0.68;
      ctx.lineWidth = Math.max(1.5, 4.8 * fade);
      ctx.stroke();
    }

    // Pointed crystalline icicle spikes jutting radially out along the shockwave rim!
    const shardCount = evolved ? 18 : 12;
    const spikeLen = Math.max(6, (evolved ? 22 : 16) * fade);
    const spikeHalfW = Math.max(2, (evolved ? 5.5 : 4.2) * fade);
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * TWO_PI + p * (evolved ? 0.65 : 0.45);
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const nx = -sinA;
      const ny = cosA;
      const bx = cosA * (safeR - 3);
      const by = sinA * (safeR - 3);
      const tx = cosA * (safeR + spikeLen);
      const ty = sinA * (safeR + spikeLen);

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx + nx * spikeHalfW, by + ny * spikeHalfW);
      ctx.lineTo(bx - nx * spikeHalfW, by - ny * spikeHalfW);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? coreColor : outerColor;
      ctx.globalAlpha = fade * 0.94;
      ctx.fill();
    }
    ctx.restore();
  }

  private traceJaggedBoltPath(
    ctx: CanvasRenderingContext2D,
    bolt: LightningBolt,
    lw: number,
    color: string,
    alpha: number,
    jitterScale: number,
    phaseOffset: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(bolt.points[0]!.x, bolt.points[0]!.y);
    const frameTick = Math.floor(bolt.ageSec * 40);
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
        const jitter = Math.sin(bolt.id * 13 + i * 7 + s * 19 + frameTick + phaseOffset) * jitterScale;
        ctx.lineTo(a.x + dx * t + nx * jitter, a.y + dy * t + ny * jitter);
      }
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }

  private drawLightningBolt(ctx: CanvasRenderingContext2D, bolt: LightningBolt): void {
    if (bolt.points.length < 2) return;
    const dur = Math.max(0.01, bolt.durationSec);
    const p = Math.min(1, Math.max(0, bolt.ageSec / dur));
    const fade = 1 - p;
    const theme = FIRE_THEMES[bolt.element];
    const evolved = Boolean(bolt.evolved);
    const frameTick = Math.floor(bolt.ageSec * 42);

    ctx.save();
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    if (evolved) {
      // Tempest Sovereign: wider blazing golden-cyan crackling arcs + counter-phase plasma ribbon
      this.traceJaggedBoltPath(ctx, bolt, 16 * fade, '#ffd84d', fade * 0.56, 12, 0);
      this.traceJaggedBoltPath(ctx, bolt, 8.5 * fade, '#5ef2ff', fade * 0.94, 9.5, 0);
      this.traceJaggedBoltPath(ctx, bolt, 4 * fade, '#ffe875', fade * 0.85, 14.5, 3.1);
      this.traceJaggedBoltPath(ctx, bolt, 3.2 * fade, '#ffffff', fade, 9.5, 0);
    } else {
      this.traceJaggedBoltPath(ctx, bolt, 10 * fade, theme.boltOuter, fade * 0.58, 9.5, 0);
      this.traceJaggedBoltPath(ctx, bolt, 5 * fade, theme.boltMid, fade * 0.92, 9.5, 0);
      // Secondary crackling parallel plasma filament
      this.traceJaggedBoltPath(ctx, bolt, 2.2 * fade, theme.boltMid, fade * 0.65, 13.5, 2.7);
      this.traceJaggedBoltPath(ctx, bolt, 2.2 * fade, '#ffffff', fade, 9.5, 0);
    }

    // Secondary branching plasma forks crackling off each segment midpoint!
    ctx.strokeStyle = evolved ? '#ffe875' : theme.boltMid;
    ctx.lineWidth = Math.max(1.2, 2.2 * fade);
    ctx.globalAlpha = fade * 0.82;
    for (let i = 1; i < bolt.points.length; i++) {
      const a = bolt.points[i - 1]!;
      const b = bolt.points[i]!;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const forkA = Math.atan2(b.y - a.y, b.x - a.x) + (i % 2 === 0 ? 0.72 : -0.72);
      const fLen = 16 + ((bolt.id + i * 7 + frameTick) % 12);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(forkA) * fLen * 0.55, my + Math.sin(forkA) * fLen * 0.55);
      ctx.lineTo(mx + Math.cos(forkA + 0.35) * fLen, my + Math.sin(forkA + 0.35) * fLen);
      ctx.stroke();
    }

    // Electric corona rings + cross-star flash bursts on every chained enemy node
    for (let i = 1; i < bolt.points.length; i++) {
      const pt = bolt.points[i]!;
      const coronaR = Math.max(6, (evolved ? 22 : 16) * (0.65 + p * 0.7));
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, coronaR, 0, TWO_PI);
      ctx.strokeStyle = evolved ? '#ffd84d' : theme.boltMid;
      ctx.globalAlpha = fade * 0.84;
      ctx.lineWidth = Math.max(1.5, 3.2 * fade);
      ctx.stroke();

      const arm = Math.max(5, (evolved ? 16 : 12) * fade);
      ctx.fillStyle = evolved ? '#63f0ff' : theme.boltOuter;
      ctx.globalAlpha = fade * 0.9;
      ctx.fillRect(pt.x - arm, pt.y - 2, arm * 2, 4);
      ctx.fillRect(pt.x - 2, pt.y - arm, 4, arm * 2);

      const coreSz = Math.max(4, (evolved ? 9 : 7) * fade);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = fade;
      ctx.fillRect(pt.x - coreSz * 0.5, pt.y - coreSz * 0.5, coreSz, coreSz);
    }
    ctx.restore();
  }

  private drawFireball(ctx: CanvasRenderingContext2D, fb: FireballProjectile): void {
    const cosA = Math.cos(fb.angle), sinA = Math.sin(fb.angle);
    const theme = FIRE_THEMES[fb.element];
    const evolved = Boolean(fb.evolved);
    const style = fb.style ?? 'fireball';

    // 1) Shadow Rogue spinning silver-violet throwing dagger
    if (style === 'dagger') {
      ctx.save();
      ctx.translate(cosA * fb.distance, sinA * fb.distance);
      // Faint shadow-violet motion trail behind dagger
      for (let i = 1; i <= 3; i++) {
        const back = i * 7;
        ctx.fillStyle = i === 1 ? '#e2a8ff' : '#8a3dff';
        ctx.globalAlpha = (1 - i / 4) * 0.6;
        ctx.fillRect(-cosA * back - 3, -sinA * back - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
      ctx.rotate(fb.angle + fb.ageSec * 22);
      // 4-point spinning assassin shuriken/dagger cross
      ctx.fillStyle = '#1d102b';
      ctx.fillRect(-10, -3.5, 20, 7);
      ctx.fillRect(-3.5, -10, 7, 20);
      ctx.fillStyle = evolved ? '#ffe875' : '#e6e8f5';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(2, -3.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(2, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c56bff';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
      return;
    }

    // 2) Frost Necromancer piercing ivory & frost-cyan Bone Lance
    if (style === 'bone_lance') {
      ctx.save();
      ctx.translate(cosA * fb.distance, sinA * fb.distance);
      ctx.rotate(fb.angle);
      // Icy soul wake
      for (let i = 1; i <= 4; i++) {
        const s = Math.max(2, 8 - i * 1.5);
        ctx.fillStyle = i % 2 === 0 ? '#a8f8ff' : '#25c8f0';
        ctx.globalAlpha = (1 - i / 5) * 0.72;
        ctx.fillRect(-i * 8 - s * 0.5, -s * 0.5, s, s);
      }
      ctx.globalAlpha = 1;
      // Frost-rune spinning halo behind the Bone Lance tip
      ctx.beginPath();
      ctx.ellipse(-2, 0, 4.5, 11, 0, 0, TWO_PI);
      ctx.strokeStyle = 'rgba(130, 248, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Dark outline
      ctx.fillStyle = '#091f2b';
      ctx.fillRect(-15, -4, 30, 8);
      // Ivory bone spear shaft
      ctx.fillStyle = '#eef5f7';
      ctx.fillRect(-13, -2, 20, 4);
      // Glowing frost-cyan spearhead
      ctx.fillStyle = evolved ? '#fff282' : '#6cf2ff';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(5, -7);
      ctx.lineTo(8, 0);
      ctx.lineTo(5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, -1.5, 10, 3);
      ctx.restore();
      return;
    }

    // 3) Sun Paladin / Pyro Berserker sweeping crescent melee shockwave blade
    if (style === 'axe_wave') {
      const isGold = fb.element === 'gold';
      const outerCol = isGold ? '#ffbe24' : '#ff3d14';
      const midCol = isGold ? '#ffe875' : '#ff942e';
      const coreCol = isGold ? '#ffffff' : '#fff5b0';
      const waveR = evolved ? 26 : 20;
      ctx.save();
      ctx.translate(cosA * fb.distance, sinA * fb.distance);
      ctx.rotate(fb.angle);

      // Trailing wind-shear ribbon behind the crescent sword wave
      ctx.beginPath();
      ctx.arc(-11, 0, Math.max(8, waveR - 3), -Math.PI * 0.42, Math.PI * 0.42);
      ctx.strokeStyle = outerCol;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = evolved ? 12 : 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(-6, 0, waveR, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.strokeStyle = outerCol;
      ctx.lineWidth = evolved ? 11 : 8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-4.5, 0, Math.max(4, waveR - 1.5), -Math.PI * 0.4, Math.PI * 0.4);
      ctx.strokeStyle = midCol;
      ctx.lineWidth = evolved ? 6 : 4.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-3, 0, Math.max(4, waveR - 2), -Math.PI * 0.34, Math.PI * 0.34);
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = evolved ? 3.5 : 2.4;
      ctx.stroke();

      // Starburst glint at wave apex
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(waveR - 9, -1.2, 12, 2.4);
      ctx.fillRect(waveR - 4.2, -6, 2.4, 12);
      ctx.restore();
      return;
    }

    // 4) Elder Witch piercing emerald Venom Bolt with double-helix fel-acid trail
    if (style === 'venom_bolt') {
      ctx.save();
      for (let i = 1; i <= 6; i++) {
        const r = fb.distance - i * 6.8;
        if (r < this.config.coreRadius) continue;
        const t = 1 - i / 7;
        const sz = Math.max(2.5, t * (evolved ? 11 : 7.5));
        const wob = Math.sin(fb.ageSec * 40 + i * 1.8) * 5.2;
        ctx.fillStyle = i <= 2 ? '#d6ff85' : '#25c946';
        ctx.globalAlpha = t * 0.88;
        ctx.fillRect(cosA * r - sinA * wob - sz * 0.5, sinA * r + cosA * wob - sz * 0.5, sz, sz);
        // Counter-phase acid helix bead
        ctx.fillStyle = '#7dff78';
        ctx.globalAlpha = t * 0.62;
        ctx.fillRect(cosA * r + sinA * wob - sz * 0.38, sinA * r - cosA * wob - sz * 0.38, sz * 0.76, sz * 0.76);
      }
      ctx.globalAlpha = 1;
      ctx.translate(cosA * fb.distance, sinA * fb.distance);
      ctx.rotate(fb.angle);
      ctx.beginPath();
      ctx.arc(0, 0, evolved ? 15 : 11, 0, TWO_PI);
      ctx.fillStyle = 'rgba(72, 235, 96, 0.36)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 255, 130, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Pointed emerald hex-needle core
      ctx.fillStyle = '#0c3012';
      ctx.fillRect(-10, -4.5, 22, 9);
      ctx.fillStyle = '#40e85c';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-8, -5.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f0ffb8';
      ctx.fillRect(-3, -2, 12, 4);
      ctx.restore();
      return;
    }

    // 5) Classic Master Wizard Fireball enhanced with rotating arcane ember corona!
    const trailSteps = evolved ? 8 : 6;
    const trailSpacing = evolved ? 7.6 : 7.8;
    const maxTrailSz = evolved ? 13 : 9.5;

    for (let i = 1; i <= trailSteps; i++) {
      const r = fb.distance - i * trailSpacing;
      if (r < this.config.coreRadius) continue;
      const t = 1 - i / (trailSteps + 1);
      const sz = Math.max(3, t * maxTrailSz);
      const jitter = Math.sin(fb.ageSec * 45 + i * 2.1) * (evolved ? 4.4 : 3.4);
      const tx = cosA * r - sinA * jitter;
      const ty = sinA * r + cosA * jitter;
      ctx.fillStyle = evolved && i % 2 === 1 ? '#ffe875' : theme.trail[i <= 2 ? 0 : i <= 5 ? 1 : 2];
      ctx.globalAlpha = t * (evolved ? 0.92 : 0.88);
      ctx.fillRect(tx - sz * 0.5, ty - sz * 0.5, sz, sz);
      if (evolved && i <= 5) {
        // Blazing golden meteor spark flecks flaking off the wake
        const sparkOff = (i % 2 === 0 ? 1 : -1) * (5 + i * 1.1);
        const ssz = Math.max(2, t * 5);
        ctx.fillStyle = '#ffaa2b';
        ctx.fillRect(tx - sinA * sparkOff - ssz * 0.5, ty + cosA * sparkOff - ssz * 0.5, ssz, ssz);
      }
    }
    ctx.globalAlpha = 1;

    const sprite = this.fireballFrames[fb.element][(Math.floor(fb.ageSec * 18) % 2) as 0 | 1];
    ctx.save();
    ctx.translate(cosA * fb.distance, sinA * fb.distance);
    ctx.rotate(fb.angle + Math.PI * 0.5);
    if (evolved) {
      // Meteor Cataclysm: blazing 38×38 golden-halo meteor
      const pulse = 1 + Math.sin(fb.ageSec * 30) * 0.09;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, 21.5 * pulse), 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 196, 48, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#ffd84d';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 248, 204, 0.28)';
      ctx.fill();

      ctx.drawImage(sprite, -19, -19, 38, 38);
    } else {
      // Subtle warm arcane fire corona around classic fireball
      const pulse = 1 + Math.sin(fb.ageSec * 28) * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, 14.5 * pulse), 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 136, 36, 0.28)';
      ctx.fill();
      ctx.drawImage(sprite, -14, -14, 28, 28);
    }
    ctx.restore();
  }

  private drawHazardZone(ctx: CanvasRenderingContext2D, zone: HazardZone): void {
    const dur = Math.max(0.1, zone.maxAgeSec);
    const remainRatio = Math.max(0, Math.min(1, 1 - zone.ageSec / dur));
    const intro = Math.min(1, zone.ageSec / 0.18);
    const fade = (remainRatio < 0.2 ? remainRatio / 0.2 : 1) * intro;
    const pulse = 0.86 + Math.sin(this.animClock * 7.2 + zone.id) * 0.14;
    const r = Math.max(10, zone.radius * (0.86 + intro * 0.14));
    const isRing = Boolean(zone.fullRing) || zone.distance <= 0.5;
    const zx = isRing ? 0 : Math.cos(zone.angle) * zone.distance;
    const zy = isRing ? 0 : Math.sin(zone.angle) * zone.distance;

    ctx.save();
    ctx.translate(zx, zy);

    if (zone.kind === 'consecration') {
      // Iconic WoW Paladin CONSECRATION: radiant hammered-gold floor seal, sacred hexagram, rune ticks & rising Light motes!
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = `rgba(255, 208, 62, ${(0.16 * fade * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 224, 96, ${(0.9 * fade).toFixed(3)})`;
      ctx.lineWidth = 3.8;
      ctx.stroke();

      // Inner hammered-gold secondary seal
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, r * 0.84), 0, TWO_PI);
      ctx.strokeStyle = `rgba(255, 246, 196, ${(0.58 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Expanding radiant holy pulse wave rippling outward inside the ring
      const rippleP = (this.animClock * 0.72 + zone.id * 0.3) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(12, r * (0.28 + rippleP * 0.72)), 0, TWO_PI);
      ctx.strokeStyle = `rgba(255, 250, 210, ${((1 - rippleP) * 0.55 * fade).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 16 perimeter sacred rune ticks rotating slowly clockwise
      ctx.save();
      ctx.rotate(this.animClock * 0.35);
      ctx.strokeStyle = `rgba(255, 232, 128, ${(0.68 * fade).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TWO_PI;
        const innerTick = i % 2 === 0 ? r * 0.85 : r * 0.9;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * innerTick, Math.sin(a) * innerTick);
        ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
        ctx.stroke();
      }
      // 8-point radiant golden sunburst spokes
      ctx.strokeStyle = `rgba(255, 238, 152, ${(0.46 * fade).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
        ctx.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating sacred 6-point Light hexagram!
      ctx.save();
      ctx.rotate(-this.animClock * 0.28);
      ctx.strokeStyle = `rgba(255, 248, 196, ${(0.52 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      const hexR = Math.max(12, r * 0.82);
      for (let tri = 0; tri < 2; tri++) {
        ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
          const a = (k / 3) * TWO_PI + tri * Math.PI;
          const x = Math.cos(a) * hexR;
          const y = Math.sin(a) * hexR;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Twinkling golden Light motes shimmering across the consecrated floor
      for (let m = 0; m < 10; m++) {
        const ma = m * 0.63 + this.animClock * 0.45;
        const mr = r * (0.42 + ((m * 29) % 48) / 100);
        const twinkle = 0.5 + 0.5 * Math.sin(this.animClock * 8 + m * 2.1);
        const msz = 2.4 + twinkle * 2.4;
        ctx.fillStyle = m % 2 === 0 ? '#ffffff' : '#ffe066';
        ctx.globalAlpha = fade * twinkle * 0.9;
        ctx.fillRect(Math.cos(ma) * mr - msz * 0.5, Math.sin(ma) * mr - msz * 0.5, msz, msz);
      }
    } else if (zone.kind === 'blight_pool') {
      // WoW Warlock FEL-BLIGHT POOL: concentric toxic acid ripples, occult sigil & animated popping blisters
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = `rgba(28, 186, 62, ${(0.24 * fade * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(128, 255, 112, ${(0.84 * fade).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Concentric bubbling acid ripple expanding outward
      const rip = (this.animClock * 0.95 + zone.id * 0.4) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(6, r * (0.2 + rip * 0.78)), 0, TWO_PI);
      ctx.strokeStyle = `rgba(182, 255, 128, ${((1 - rip) * 0.65 * fade).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating cursed occult triangle seal inside the cauldron mire
      ctx.save();
      ctx.rotate(-this.animClock * 0.65);
      ctx.strokeStyle = `rgba(176, 255, 128, ${(0.45 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * TWO_PI;
        const x = Math.cos(a) * r * 0.72;
        const y = Math.sin(a) * r * 0.72;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Animated swelling & popping emerald venom bubbles
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8 + this.animClock * 0.55;
        const br = r * (0.24 + ((i * 23) % 58) / 100);
        const popCycle = (this.animClock * 1.6 + i * 0.37) % 1;
        const bubR = Math.max(2, (2.2 + popCycle * 4.4) * fade);
        const bx = Math.cos(a) * br;
        const by = Math.sin(a) * br;
        ctx.beginPath();
        ctx.arc(bx, by, bubR, 0, TWO_PI);
        if (popCycle > 0.75) {
          ctx.strokeStyle = `rgba(218, 255, 152, ${((1 - popCycle) * 3.5 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(188, 255, 128, ${(0.76 * fade).toFixed(3)})`;
          ctx.fill();
        }
      }
    } else if (zone.kind === 'smoke_cloud') {
      // WoW Rogue VANISH SMOKE BOMB: counter-rotating void-mist billows & glowing magenta assassin sigil
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = `rgba(28, 12, 48, ${(0.48 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(196, 114, 255, ${(0.78 * fade * pulse).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Counter-rotating swirling shadow smoke billows
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TWO_PI + this.animClock * (i % 2 === 0 ? 1.5 : -1.1);
        const puffR = Math.max(6, r * (0.32 + (i % 2) * 0.08));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, puffR, 0, TWO_PI);
        ctx.fillStyle = i % 2 === 0 ? `rgba(116, 46, 196, ${(0.28 * fade).toFixed(3)})` : `rgba(52, 20, 86, ${(0.36 * fade).toFixed(3)})`;
        ctx.fill();
      }

      // Glowing neon-magenta assassin diamond sigil pulsing at center
      ctx.save();
      ctx.rotate(this.animClock * 1.8);
      ctx.strokeStyle = `rgba(255, 112, 204, ${(0.72 * fade * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.34);
      ctx.lineTo(r * 0.22, 0);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(-r * 0.22, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else {
      // WoW Berserker MOLTEN FISSURE: scorched volcanic caldera with branching incandescent lava veins!
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = `rgba(48, 14, 8, ${(0.45 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, r * 0.82), 0, TWO_PI);
      ctx.fillStyle = `rgba(240, 62, 16, ${(0.26 * fade * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 152, 42, ${(0.86 * fade).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Jagged branching white-hot molten cracks
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TWO_PI + zone.id * 0.7;
        const midX = Math.cos(a + 0.14) * r * 0.48;
        const midY = Math.sin(a + 0.14) * r * 0.48;
        const tipX = Math.cos(a - 0.08) * r * 0.92;
        const tipY = Math.sin(a - 0.08) * r * 0.92;
        ctx.strokeStyle = `rgba(255, 128, 28, ${(0.85 * fade).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(midX, midY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 240, 128, ${(0.92 * fade * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(midX, midY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
      }

      // Glowing embers flickering across the caldera
      for (let e = 0; e < 6; e++) {
        const ea = e * 1.1 + this.animClock * 1.2;
        const er = r * (0.2 + ((e * 31) % 60) / 100);
        ctx.fillStyle = e % 2 === 0 ? '#fff288' : '#ff6624';
        ctx.globalAlpha = fade * (0.65 + 0.35 * Math.sin(this.animClock * 12 + e));
        ctx.fillRect(Math.cos(ea) * er - 2, Math.sin(ea) * er - 2, 4, 4);
      }
    }

    ctx.restore();
  }

  private drawAlliedMinion(ctx: CanvasRenderingContext2D, minion: AlliedMinion, worldAngle: number): void {
    const mx = Math.cos(minion.angle) * minion.distance;
    const my = Math.sin(minion.angle) * minion.distance;
    const stride = Math.sin(minion.animTime * 10.5);
    const bob = -Math.abs(stride) * 2.8;
    const remainRatio = Math.max(0, Math.min(1, 1 - minion.ageSec / Math.max(0.2, minion.maxAgeSec)));
    const fade = remainRatio < 0.15 ? remainRatio / 0.15 : 1;
    const isSwinging = minion.attackCd > 0.32;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-worldAngle);
    ctx.globalAlpha = fade;

    // Distinct bright cyan necromantic command rune ring beneath the allied Frost Skeleton
    ctx.beginPath();
    ctx.ellipse(0, 7, 16, 7.5, 0, 0, TWO_PI);
    ctx.fillStyle = 'rgba(38, 224, 255, 0.24)';
    ctx.fill();
    ctx.strokeStyle = minion.evolved ? '#ffe875' : '#6cf4ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 2 tiny orbiting frost command pips so allies are unmistakable at 144fps
    ctx.fillStyle = '#e6ffff';
    for (let p = 0; p < 2; p++) {
      const pa = this.animClock * 3.4 + p * Math.PI + minion.id;
      ctx.fillRect(Math.cos(pa) * 16 - 1.5, 7 + Math.sin(pa) * 7.5 - 1.5, 3, 3);
    }

    // Visible gleaming frost-cyan sword-slash crescent whenever the skeleton strikes an enemy!
    if (isSwinging) {
      const sp = Math.min(1, (0.55 - minion.attackCd) / 0.23);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -1, 22, -Math.PI * 0.72 + sp * 0.4, Math.PI * 0.38 + sp * 0.4);
      ctx.strokeStyle = minion.evolved ? '#ffe875' : '#6cf4ff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -1, 20, -Math.PI * 0.62 + sp * 0.4, Math.PI * 0.28 + sp * 0.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // 64-bit Frost Death-Knight Skeleton Warrior body with marching stride
    ctx.translate(0, bob);
    ctx.rotate(stride * 0.07);
    // Fluttering tattered frost cloak
    ctx.fillStyle = '#0c3045';
    ctx.fillRect(-8, -2, 16, 13);
    ctx.fillStyle = '#1f8ab5';
    ctx.fillRect(-6, 0, 12, 9);
    // Pauldron frost-steel shoulders
    ctx.fillStyle = '#6cf2ff';
    ctx.fillRect(-9, -3, 4, 4);
    ctx.fillRect(5, -3, 4, 4);
    // Bone ribcage
    ctx.fillStyle = '#edf7fc';
    ctx.fillRect(-4, -1, 8, 2);
    ctx.fillRect(-3, 2, 6, 2);
    // Skull with blazing ice-cyan eye flames
    ctx.fillStyle = '#0e1d26';
    ctx.fillRect(-6, -13, 12, 10);
    ctx.fillStyle = '#f0faff';
    ctx.fillRect(-5, -12, 10, 8);
    ctx.fillStyle = '#3ef5ff';
    ctx.fillRect(-3.6, -9.2, 2.8, 2.8);
    ctx.fillRect(1.1, -9.2, 2.8, 2.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -8.8, 1.4, 1.4);
    ctx.fillRect(1.7, -8.8, 1.4, 1.4);

    // Glowing cyan runeblade swinging dynamically on attack or march
    const swing = isSwinging ? -1.45 + ((0.55 - minion.attackCd) / 0.23) * 2.5 : -0.55 + Math.sin(minion.animTime * 11) * 0.35;
    ctx.save();
    ctx.translate(7, 0);
    ctx.rotate(swing);
    ctx.fillStyle = minion.evolved ? '#ffe875' : '#7ef6ff';
    ctx.fillRect(-2, -16, 4, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.8, -15, 1.6, 13);
    ctx.fillStyle = '#ffd85c';
    ctx.fillRect(-4.5, -2, 9, 2.6);
    ctx.restore();

    ctx.restore();
  }

  private drawMeleeSlash(ctx: CanvasRenderingContext2D, slash: MeleeSlash): void {
    const dur = Math.max(0.05, slash.durationSec);
    const p = Math.min(1, Math.max(0, slash.ageSec / dur));
    // Fast punchy ease-out sweep so blades snap across the screen like WoW melee attacks!
    const sweepEase = 1 - (1 - p) * (1 - p) * (1 - p);
    const fade = p < 0.25 ? 1 : 1 - (p - 0.25) / 0.75;
    const innerR = Math.max(8, slash.innerRadius);
    const outerR = Math.max(innerR + 16, slash.outerRadius * (0.84 + sweepEase * 0.2));
    const midR = (innerR + outerR) * 0.5;
    const bandThickness = Math.max(10, outerR - innerR);
    const isFullRing = slash.arcHalfWidth >= Math.PI * 0.95 || slash.style === 'leap_slam';

    ctx.save();

    // 1) 360° Full-Ring Melee Animations (Pyro Berserker HEROIC LEAP Crater & WHIRLWIND Cyclone!)
    if (isFullRing) {
      const isLeap = slash.style === 'leap_slam';
      const outerCol = isLeap ? '#ff5514' : '#ff471a';
      const midCol = isLeap ? '#ffb838' : '#ff9929';
      const coreCol = isLeap ? '#fff8cc' : '#ffe875';

      // Translucent shockwave wash inside the slam ring
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, TWO_PI);
      ctx.fillStyle = outerCol;
      ctx.globalAlpha = fade * (isLeap ? 0.18 : 0.12);
      ctx.fill();

      // Primary blazing impact ring
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, TWO_PI);
      ctx.strokeStyle = outerCol;
      ctx.globalAlpha = fade * 0.9;
      ctx.lineWidth = Math.max(3, (isLeap ? 18 : 13) * fade);
      ctx.stroke();

      // Inner white-hot steel/shock rim
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, outerR - 11), 0, TWO_PI);
      ctx.strokeStyle = coreCol;
      ctx.globalAlpha = fade * 0.96;
      ctx.lineWidth = Math.max(2, 5.5 * fade);
      ctx.stroke();

      if (isLeap) {
        // Heroic Leap: 10 jagged cracked-earth lava fissures radiating out from the impact ring!
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TWO_PI + slash.id * 0.4;
          const r0 = innerR * 0.7;
          const r1 = outerR * (0.72 + (i % 2) * 0.15);
          const r2 = outerR + 12 + sweepEase * 16;
          ctx.strokeStyle = i % 2 === 0 ? coreCol : midCol;
          ctx.lineWidth = Math.max(1.5, 4 * fade);
          ctx.globalAlpha = fade * 0.9;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a + 0.08) * r1, Math.sin(a + 0.08) * r1);
          ctx.lineTo(Math.cos(a - 0.05) * r2, Math.sin(a - 0.05) * r2);
          ctx.stroke();
        }
      }

      // Flying forged embers & rock debris shards
      const spokes = isLeap ? 14 : 10;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * TWO_PI + p * 1.5;
        const sr = outerR + 4 + sweepEase * (isLeap ? 20 : 12);
        const sx = Math.cos(a) * sr;
        const sy = Math.sin(a) * sr;
        const sz = Math.max(3, (isLeap ? 10 : 8) * fade);
        ctx.fillStyle = i % 2 === 0 ? coreCol : midCol;
        ctx.globalAlpha = fade * 0.95;
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
      ctx.restore();
      return;
    }

    // 2) Directional WoW Melee Weapon Arcs (Sunblade, Greataxe, Twin Fang, Soul Scythe, Shield Bash)
    const dir = slash.flipped ? -1 : 1;
    const halfArc = Math.min(Math.PI * 0.92, Math.max(0.32, slash.arcHalfWidth));
    const tailA = slash.angle - halfArc * dir * (1 - p * 0.35);
    const leadA = slash.angle + halfArc * dir * (-0.35 + sweepEase * 1.35);
    const a0 = Math.min(tailA, leadA);
    const a1 = Math.max(tailA, leadA);

    let outerColor = '#ffbf24';
    let midColor = '#fff099';
    let coreColor = '#ffffff';
    let edgeWidth = 20;
    if (slash.style === 'greataxe') {
      outerColor = '#e82c0e';
      midColor = '#ff8c24';
      coreColor = '#fff5b0';
      edgeWidth = 26;
    } else if (slash.style === 'twin_fang') {
      outerColor = '#9b3dff';
      midColor = '#eb9cff';
      coreColor = '#ffffff';
      edgeWidth = 14;
    } else if (slash.style === 'scythe') {
      outerColor = '#14bce0';
      midColor = '#8cf8ff';
      coreColor = '#ffffff';
      edgeWidth = 21;
    } else if (slash.style === 'shield_bash') {
      outerColor = '#ffb71c';
      midColor = '#ffeb85';
      coreColor = '#ffffff';
      edgeWidth = 24;
    }

    // Translucent sweeping steel/magic cleave wash across the radial hitbox band
    ctx.beginPath();
    ctx.arc(0, 0, midR, a0, a1);
    ctx.strokeStyle = outerColor;
    ctx.globalAlpha = fade * 0.3;
    ctx.lineWidth = bandThickness;
    ctx.lineCap = 'butt';
    ctx.stroke();

    // Inner kinetic speed streak inside the cleave band
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(10, innerR + bandThickness * 0.38), a0 + 0.06, Math.max(a0 + 0.08, a1 - 0.06));
    ctx.strokeStyle = midColor;
    ctx.globalAlpha = fade * 0.52;
    ctx.lineWidth = Math.max(2, 5.5 * fade);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Outer broad weapon crescent rim
    ctx.beginPath();
    ctx.arc(0, 0, outerR, a0, a1);
    ctx.strokeStyle = outerColor;
    ctx.globalAlpha = fade * 0.94;
    ctx.lineWidth = Math.max(3, edgeWidth * fade);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Bright mid-steel edge
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(8, outerR - 6), a0 + 0.04, Math.max(a0 + 0.06, a1 - 0.04));
    ctx.strokeStyle = midColor;
    ctx.globalAlpha = fade * 0.98;
    ctx.lineWidth = Math.max(2, edgeWidth * 0.48 * fade);
    ctx.stroke();

    // Razor white-hot leading glint
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(8, outerR - 2), a0 + 0.08, Math.max(a0 + 0.1, a1 - 0.08));
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = fade;
    ctx.lineWidth = Math.max(1.8, 3.8 * fade);
    ctx.stroke();

    // Class-signature weapon silhouette riding the leading tip of the cleave!
    if (p < 0.72) {
      ctx.save();
      ctx.rotate(leadA);
      ctx.globalAlpha = fade;
      if (slash.style === 'sunblade') {
        // Radiant Golden Greatsword blade sweeping along leadA + holy cross glint!
        ctx.fillStyle = '#ffd84d';
        ctx.fillRect(innerR, -4, outerR - innerR + 10, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(innerR + 4, -1.8, outerR - innerR + 12, 3.6);
        // Starburst holy flare at sword tip
        const tx = outerR + 6;
        ctx.fillRect(tx - 10, -1.5, 20, 3);
        ctx.fillRect(tx - 1.5, -10, 3, 20);
      } else if (slash.style === 'greataxe') {
        // Heavy blazing double-bitted molten axe head whipping at outerR!
        ctx.fillStyle = '#4f2814';
        ctx.fillRect(innerR, -2.5, outerR - innerR - 6, 5);
        ctx.fillStyle = '#ff3614';
        ctx.beginPath();
        ctx.moveTo(outerR - 18, -14);
        ctx.lineTo(outerR + 8, -20);
        ctx.lineTo(outerR + 14, 0);
        ctx.lineTo(outerR + 8, 20);
        ctx.lineTo(outerR - 18, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff5a6';
        ctx.fillRect(outerR + 2, -16, 4.5, 32);
      } else if (slash.style === 'scythe') {
        // Curved spectral ice-cyan grim-reaper scythe blade!
        ctx.fillStyle = '#1b4759';
        ctx.fillRect(innerR, -2, outerR - innerR, 4);
        ctx.fillStyle = '#70f4ff';
        ctx.beginPath();
        ctx.moveTo(outerR, 0);
        ctx.quadraticCurveTo(outerR + 8, -26 * dir, outerR - 24, -30 * dir);
        ctx.quadraticCurveTo(outerR - 6, -16 * dir, outerR - 10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(outerR - 2, -4, 5, 8);
      } else if (slash.style === 'shield_bash') {
        // Convex golden kite-shield impact wave chevrons at slash center!
        ctx.rotate(slash.angle - leadA);
        ctx.strokeStyle = '#fff7cc';
        ctx.lineWidth = 3.5;
        for (let c = 0; c < 3; c++) {
          const cr = outerR - 6 + c * 9;
          ctx.globalAlpha = fade * (0.95 - c * 0.25);
          ctx.beginPath();
          ctx.arc(0, 0, cr, -0.34, 0.34);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Shadow Rogue TWIN FANG renders a dramatic staggered criss-crossing second neon-violet X-slash!
    if (slash.style === 'twin_fang') {
      const p2 = Math.max(0, Math.min(1, (p - 0.12) / 0.88));
      if (p2 > 0) {
        const s2 = 1 - (1 - p2) * (1 - p2);
        const f2 = 1 - p2;
        const bStart = slash.angle + halfArc * dir * (1 - p2 * 0.25);
        const bEnd = slash.angle - halfArc * dir * (-0.35 + s2 * 1.35);
        const ba0 = Math.min(bStart, bEnd);
        const ba1 = Math.max(bStart, bEnd);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(12, midR + 6), ba0, ba1);
        ctx.strokeStyle = '#ff5ec4';
        ctx.globalAlpha = f2 * 0.9;
        ctx.lineWidth = Math.max(2, 10 * f2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, Math.max(12, midR + 6), ba0 + 0.04, Math.max(ba0 + 0.06, ba1 - 0.04));
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = f2;
        ctx.lineWidth = Math.max(1.5, 3.5 * f2);
        ctx.stroke();
      }
    }

    // Crisp weapon sparks & class motes spraying tangentially off the blade edge
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const sa = a0 + (a1 - a0) * t;
      const sr = outerR + 3 + sweepEase * 18 * ((i % 3) * 0.35 + 0.4);
      const sz = Math.max(2.5, 6.5 * fade);
      ctx.fillStyle = i % 3 === 0 ? coreColor : i % 3 === 1 ? midColor : outerColor;
      ctx.globalAlpha = fade * 0.95;
      ctx.fillRect(Math.cos(sa) * sr - sz * 0.5, Math.sin(sa) * sr - sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  private drawSkyBeam(ctx: CanvasRenderingContext2D, beam: SkyBeam, worldAngle: number): void {
    const dur = Math.max(0.08, beam.durationSec);
    const p = Math.min(1, Math.max(0, beam.ageSec / dur));
    const slamEase = Math.min(1, p / 0.22);
    const fade = p < 0.2 ? 1 : 1 - (p - 0.2) / 0.8;
    const baseW = Math.max(16, beam.radius * 0.72);
    const w = Math.max(6, baseW * (1 - p * 0.42));
    const groundR = Math.max(12, beam.radius * (0.78 + p * 0.62));
    const bx = Math.cos(beam.angle) * beam.distance;
    const by = Math.sin(beam.angle) * beam.distance;

    let outerCol = '#ffd84d';
    let innerCol = '#fffbe0';
    if (beam.kind === 'soul_hex') {
      outerCol = '#3ce858';
      innerCol = '#e6ffb0';
    } else if (beam.kind === 'death_mark') {
      outerCol = '#c842ff';
      innerCol = '#ff85c8';
    } else if (beam.kind === 'fissure_pillar') {
      outerCol = '#ff4414';
      innerCol = '#ffe675';
    } else if (beam.kind === 'soul_harvest' || beam.element === 'cyan') {
      outerCol = '#24d6f5';
      innerCol = '#e8ffff';
    }

    ctx.save();
    ctx.translate(bx, by);
    // Keep vertical sky pillars strictly upright in screen space
    ctx.rotate(-worldAngle);

    // 1) Ground impact seal & expanding shock-ellipse
    ctx.beginPath();
    ctx.ellipse(0, 0, groundR, Math.max(5, groundR * 0.44), 0, 0, TWO_PI);
    ctx.fillStyle = outerCol;
    ctx.globalAlpha = fade * 0.34;
    ctx.fill();
    ctx.strokeStyle = innerCol;
    ctx.globalAlpha = fade * 0.94;
    ctx.lineWidth = Math.max(2, 4.2 * fade);
    ctx.stroke();

    // Secondary outer expanding impact shock-ring
    ctx.beginPath();
    ctx.ellipse(0, 0, groundR * (1.1 + p * 0.45), Math.max(6, groundR * (0.48 + p * 0.2)), 0, 0, TWO_PI);
    ctx.strokeStyle = outerCol;
    ctx.globalAlpha = fade * 0.55;
    ctx.lineWidth = Math.max(1.5, 2.5 * fade);
    ctx.stroke();

    // 2) Class-specific World of Warcraft Ultimate Column Animations!
    const colH = 270;

    if (beam.kind === 'judgment') {
      // Sun Paladin JUDGMENT: Holy Golden Pillar + Descending Great Hammer / Cross of Light + Angelic Flares!
      ctx.fillStyle = '#ffbf24';
      ctx.globalAlpha = fade * 0.48;
      ctx.fillRect(-w * 0.72, -colH, w * 1.44, colH);
      ctx.fillStyle = '#ffe675';
      ctx.globalAlpha = fade * 0.78;
      ctx.fillRect(-w * 0.42, -colH, w * 0.84, colH);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = fade;
      ctx.fillRect(-w * 0.18, -colH, w * 0.36, colH);

      // Descending Radiant Hammer / Cross of Light slamming from sky (-160 -> -18)
      const hammerY = -150 * (1 - slamEase) - 18;
      ctx.save();
      ctx.translate(0, hammerY);
      ctx.globalAlpha = fade;
      // Golden glow halo behind Judgment crest
      ctx.fillStyle = 'rgba(255, 232, 110, 0.65)';
      ctx.beginPath();
      ctx.arc(0, -10, 22, 0, TWO_PI);
      ctx.fill();
      // Iconic Golden War-Hammer / Holy Cross silhouette
      ctx.fillStyle = '#ffcf38';
      ctx.fillRect(-5, -24, 10, 42);
      ctx.fillRect(-19, -22, 38, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2.5, -22, 5, 38);
      ctx.fillRect(-16, -19, 32, 6);
      ctx.restore();
    } else if (beam.kind === 'soul_hex') {
      // Elder Witch SOUL HEX: Twisting Double-Helix Emerald Fel-Beam + Rising Soul Wisps!
      ctx.fillStyle = '#24c442';
      ctx.globalAlpha = fade * 0.42;
      ctx.fillRect(-w * 0.52, -colH, w * 1.04, colH);
      ctx.fillStyle = '#d6ff9e';
      ctx.globalAlpha = fade * 0.88;
      ctx.fillRect(-w * 0.18, -colH, w * 0.36, colH);

      // Animated double-helix swirling fel ribbons climbing the beam
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        for (let y = 0; y >= -colH; y -= 14) {
          const sx = Math.sin(y * 0.055 + this.animClock * 16 + strand * Math.PI) * (w * 0.72);
          if (y === 0) ctx.moveTo(sx, y);
          else ctx.lineTo(sx, y);
        }
        ctx.strokeStyle = strand === 0 ? '#7aff6e' : '#eaff9c';
        ctx.lineWidth = Math.max(2, 4 * fade);
        ctx.globalAlpha = fade * 0.9;
        ctx.stroke();
      }
    } else if (beam.kind === 'death_mark') {
      // Shadow Rogue DEATH MARK: 3 Phantom Shadow Daggers plunging from above + Snapping Crimson Execution X!
      ctx.fillStyle = '#8b2be2';
      ctx.globalAlpha = fade * 0.38;
      ctx.fillRect(-w * 0.35, -colH, w * 0.7, colH);

      // 3 plunging phantom violet-silver daggers
      for (let d = -1; d <= 1; d++) {
        const dropY = -140 * (1 - slamEase) - 10 + Math.abs(d) * 14;
        const dx = d * 13;
        ctx.save();
        ctx.translate(dx, dropY);
        ctx.fillStyle = '#e2a8ff';
        ctx.globalAlpha = fade * 0.95;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(-4.5, -14);
        ctx.lineTo(4.5, -14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.2, -12, 2.4, 24);
        ctx.restore();
      }

      // Snapping Crimson-Magenta Execution X-Crest
      const xSize = 18 * (1.35 - slamEase * 0.35);
      ctx.strokeStyle = '#ff2e88';
      ctx.lineWidth = Math.max(3, 7 * fade);
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.moveTo(-xSize, -28);
      ctx.lineTo(xSize, 4);
      ctx.moveTo(xSize, -28);
      ctx.lineTo(-xSize, 4);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 2.6 * fade);
      ctx.stroke();
    } else if (beam.kind === 'fissure_pillar') {
      // Pyro Berserker SEISMIC SUNDER: Volcanic Lava Geyser erupting UPWARD + Flying Molten Boulders!
      const eruptH = colH * (0.28 + slamEase * 0.72);
      ctx.fillStyle = '#d9280e';
      ctx.globalAlpha = fade * 0.65;
      ctx.fillRect(-w * 0.65, -eruptH, w * 1.3, eruptH);
      ctx.fillStyle = '#ff9424';
      ctx.globalAlpha = fade * 0.88;
      ctx.fillRect(-w * 0.38, -eruptH, w * 0.76, eruptH);
      ctx.fillStyle = '#fff5a6';
      ctx.globalAlpha = fade;
      ctx.fillRect(-w * 0.16, -eruptH, w * 0.32, eruptH);

      // Molten volcanic chunks blasting upward & outward
      for (let b = 0; b < 6; b++) {
        const side = b % 2 === 0 ? 1 : -1;
        const bxOff = side * (8 + b * 4) * (0.4 + p * 1.4);
        const byOff = -(22 + b * 24) * p - Math.sin(p * Math.PI) * 34;
        const bsz = Math.max(3, (8 - b * 0.6) * fade);
        ctx.fillStyle = b % 2 === 0 ? '#ffe875' : '#ff4714';
        ctx.fillRect(bxOff - bsz * 0.5, byOff - bsz * 0.5, bsz, bsz);
      }
    } else {
      // Frost Necromancer SOUL HARVEST: Icy-Cyan Necromantic Spire + Ascending Spectral Soul Wisps!
      ctx.fillStyle = '#14a8d4';
      ctx.globalAlpha = fade * 0.52;
      ctx.fillRect(-w * 0.56, -colH, w * 1.12, colH);
      ctx.fillStyle = '#8ef8ff';
      ctx.globalAlpha = fade * 0.86;
      ctx.fillRect(-w * 0.28, -colH, w * 0.56, colH);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = fade;
      ctx.fillRect(-w * 0.12, -colH, w * 0.24, colH);

      // Ascending ghostly frost soul-wisps ripped skyward!
      for (let s = 0; s < 5; s++) {
        const sy = -18 - p * 150 - s * 24;
        const sx = Math.sin(this.animClock * 12 + s * 1.7) * (w * 0.65);
        const ssz = Math.max(3, 8 * fade);
        ctx.fillStyle = s % 2 === 0 ? '#e8ffff' : '#4ef2ff';
        ctx.globalAlpha = fade * 0.92;
        ctx.beginPath();
        ctx.arc(sx, sy, ssz * 0.6, 0, TWO_PI);
        ctx.fill();
      }
    }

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
    } else if (proj.kind === 'arcane_orb') {
      // Pulsing royal-purple / magenta glowing rune orb fired by Blood Cultists & Malakor the Crypt Lich
      const pulse = 1 + Math.sin(proj.ageSec * 24) * 0.14;
      const runeSpin = proj.ageSec * 6.5;
      ctx.fillStyle = 'rgba(204, 66, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, 12 * pulse, 0, TWO_PI);
      ctx.fill();

      // Orbiting magenta rune pips
      ctx.fillStyle = '#f08cff';
      for (let k = 0; k < 4; k++) {
        const ra = runeSpin + k * (Math.PI * 0.5);
        const rx = Math.cos(ra) * 9.5;
        const ry = Math.sin(ra) * 9.5;
        ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
      }

      // Layered 64-bit crisp orb body
      ctx.fillStyle = '#2d0a4d';
      ctx.beginPath();
      ctx.arc(0, 0, 7.6 * pulse, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#9926e6';
      ctx.beginPath();
      ctx.arc(0, 0, 6.1 * pulse, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ff5ee6';
      ctx.beginPath();
      ctx.arc(0, 0, 4.1 * pulse, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#fff2ff';
      ctx.fillRect(-2, -2, 4, 4);
    } else {
      // Neon-violet venom bolt spat by Shadow Bats & Plague Doctors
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
        : creature.kind === 'dire_wolf'
          ? 9.5
          : creature.kind === 'goblin'
            ? 9.0
            : creature.kind === 'gargoyle'
              ? 8.5
              : creature.kind === 'skeleton' || creature.kind === 'slime_knight'
                ? 7.5
                : creature.kind === 'dragon' || creature.kind === 'boss_elder_wyrm'
                  ? 7.0
                  : creature.kind === 'iron_golem' || creature.kind === 'boss_goblin_king' || creature.kind === 'boss_dread_knight'
                    ? 5.8
                    : 6.5;
    const animSpeed = baseFps * (isChilled ? 0.5 : 1);
    const frameIdx = (Math.floor(creature.animTime * animSpeed) % 4) as 0 | 1 | 2 | 3;
    const sprite = this.creatureSprites.getFrame(creature.kind, frameIdx);
    const sz = creature.renderSize;

    const px = Math.cos(creature.angle) * r;
    const py = Math.sin(creature.angle) * r;
    const screenAngle = creature.angle + worldAngle;
    const isFlying =
      creature.kind === 'shadow_bat' ||
      creature.kind === 'dragon' ||
      creature.kind === 'gargoyle' ||
      creature.kind === 'boss_lich_lord' ||
      creature.kind === 'boss_elder_wyrm';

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

    // Dramatic pulsing crimson-gold boss ground sigil ring & crisp aura for Siege Bosses
    if (creature.isBoss) {
      const bossPulse = 0.5 + 0.5 * Math.sin(this.animClock * 6.4);
      const sigilR = sz * 0.56;
      // Subtle crimson aura behind boss silhouette
      ctx.beginPath();
      ctx.arc(0, 0, sz * (0.5 + bossPulse * 0.04), 0, TWO_PI);
      ctx.fillStyle = 'rgba(218, 30, 58, 0.19)';
      ctx.fill();

      // Pulsing outer crimson ground sigil ring
      ctx.beginPath();
      ctx.arc(0, 0, sigilR, 0, TWO_PI);
      ctx.strokeStyle = '#ff3b5c';
      ctx.globalAlpha = 0.72 + bossPulse * 0.26;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Inner dashed antique-gold rune ring
      ctx.beginPath();
      ctx.arc(0, 0, sigilR - 5.5, 0, TWO_PI);
      ctx.strokeStyle = '#ffd85c';
      ctx.globalAlpha = 0.68 + bossPulse * 0.22;
      ctx.lineWidth = 1.8;
      ctx.setLineDash(BOSS_SIGIL_DASH);
      ctx.stroke();
      ctx.setLineDash(EMPTY_DASH);

      // 4 slowly rotating golden cardinal sigil gems on the boss ring
      ctx.fillStyle = '#ffe580';
      ctx.globalAlpha = 0.9;
      for (let k = 0; k < 4; k++) {
        const ga = this.animClock * 1.15 + k * (Math.PI * 0.5);
        const gx = Math.cos(ga) * sigilR;
        const gy = Math.sin(ga) * sigilR;
        ctx.fillRect(gx - 2.4, gy - 2.4, 4.8, 4.8);
      }
      ctx.globalAlpha = 1;
    }

    // Subtle ground aura for Frost slow, Armored Elites (Wave 6+), or boss-class regular monsters
    if (isChilled) {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 2, sz * 0.44, sz * 0.22, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(112, 226, 255, 0.28)';
      ctx.fill();
    } else if (!creature.isBoss && creature.eliteTier > 0) {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 1, sz * 0.44, sz * 0.19, 0, 0, TWO_PI);
      ctx.strokeStyle = creature.eliteTier >= 2 ? '#ff4d6d' : '#ffd257';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = creature.eliteTier >= 2 ? 'rgba(255, 59, 92, 0.24)' : 'rgba(255, 210, 87, 0.22)';
      ctx.fill();
    } else if (!creature.isBoss && creature.kind === 'dragon') {
      ctx.beginPath();
      ctx.arc(0, 2, sz * 0.44, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 110, 42, 0.22)';
      ctx.fill();
    } else if (!creature.isBoss && creature.kind === 'dark_knight') {
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 2, sz * 0.4, sz * 0.18, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(230, 41, 57, 0.26)';
      ctx.fill();
    }

    // Subtle emerald venom indicator ring under poisoned monsters (Elder Witch hex)
    if (creature.poisonSec && creature.poisonSec > 0) {
      const venomPulse = 0.65 + 0.35 * Math.sin(this.animClock * 9.5 + creature.id);
      ctx.beginPath();
      ctx.ellipse(0, shadowY - 1, sz * 0.45, sz * 0.2, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(56, 224, 96, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#4ef274';
      ctx.globalAlpha = venomPulse;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Two tiny emerald venom bubbles rising softly beside the monster
      const rise = (this.animClock * 18 + creature.id * 7) % 12;
      ctx.fillStyle = '#8cff9e';
      ctx.fillRect(-sz * 0.32, shadowY - 5 - rise, 3, 3);
      ctx.fillRect(sz * 0.28, shadowY - 9 - ((rise + 6) % 12), 2.5, 2.5);
      ctx.globalAlpha = 1;
    }

    // Flip horizontally so monsters on the right half face LEFT toward the center wizard, and vice versa!
    const faceLeft = Math.cos(screenAngle) > 0;
    const strideWave = Math.sin(creature.animTime * animSpeed * 1.55);
    const bobY = isFlying ? strideWave * 3.6 - 3 : -Math.abs(strideWave) * 2.8;
    const tilt = isFlying ? strideWave * 0.06 : strideWave * 0.05;
    const stretchY = isFlying ? 1 : 1 + Math.abs(strideWave) * 0.05;
    const stretchX = isFlying ? 1 : 1 - Math.abs(strideWave) * 0.03;

    const hitFlash = creature.hitFlashSec && creature.hitFlashSec > 0 ? Math.min(1, creature.hitFlashSec / 0.16) : 0;
    const hitJitterX = hitFlash > 0 ? Math.sin(this.animClock * 95 + creature.id) * hitFlash * 4.5 : 0;
    const hitSquashX = 1 + hitFlash * 0.16;
    const hitSquashY = 1 - hitFlash * 0.12;

    ctx.save();
    ctx.translate(hitJitterX, bobY - hitFlash * 2.5);
    ctx.rotate((faceLeft ? -tilt : tilt) + hitFlash * (faceLeft ? 0.14 : -0.14));
    ctx.scale((faceLeft ? -1 : 1) * stretchX * hitSquashX, stretchY * hitSquashY);
    ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();

    // Tactile crisp bright highlight ring / hit flash on damaged multi-hit elites & bosses
    if (creature.hitFlashSec && creature.hitFlashSec > 0) {
      const hitRatio = Math.min(1, creature.hitFlashSec / 0.14);
      ctx.beginPath();
      ctx.arc(0, bobY, sz * 0.34, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = hitRatio * 0.38;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, bobY, sz * (0.42 + (1 - hitRatio) * 0.1), 0, TWO_PI);
      ctx.strokeStyle = '#fff9de';
      ctx.globalAlpha = hitRatio * 0.92;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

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
              : creature.rangedKind === 'arcane_orb'
                ? '#e070ff'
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

    // Clean multi-segment mini HP bar above Siege Bosses, or crisp HP pips for multi-hit elites
    if (creature.isBoss) {
      const barW = Math.max(54, Math.round(sz * 0.8));
      const barH = 6;
      const barX = -barW * 0.5;
      const barY = -sz * 0.58 + bobY;
      const hpRatio = Math.max(0, Math.min(1, creature.hp / Math.max(1, creature.maxHp)));
      const fillW = Math.round(barW * hpRatio);

      // Dark frame + subtle gold cap trim
      ctx.fillStyle = '#12070c';
      ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(barX - 2, barY - 2, 2, barH + 4);
      ctx.fillRect(barX + barW, barY - 2, 2, barH + 4);
      // Empty trough
      ctx.fillStyle = '#36131c';
      ctx.fillRect(barX, barY, barW, barH);
      // Active crimson-gold health fill
      if (fillW > 0) {
        ctx.fillStyle = hpRatio <= 0.5 ? '#ff3355' : '#e62e49';
        ctx.fillRect(barX, barY, fillW, barH);
        ctx.fillStyle = '#ffd257';
        ctx.fillRect(barX, barY, fillW, 2);
      }
      // Clean multi-segment tick dividers (8 crisp segments)
      const segments = 8;
      ctx.fillStyle = '#12070c';
      for (let s = 1; s < segments; s++) {
        const sx = Math.round(barX + (barW * s) / segments);
        ctx.fillRect(sx, barY, 1, barH);
      }
    } else if (creature.maxHp > 1) {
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

  private drawPickups(ctx: CanvasRenderingContext2D, pickups: readonly ArenaPickup[], worldAngle: number): void {
    const count = pickups.length;
    if (count === 0) return;

    for (let i = 0; i < count; i++) {
      const p = pickups[i]!;
      if (p.distance > this.config.spawnRadius * 1.03 || p.distance < this.config.coreRadius * 0.45) continue;
      // Subtle despawn warning blink in the final 1.8s
      const rem = p.maxAgeSec - p.ageSec;
      if (rem < 1.8 && Math.floor(this.animClock * 14) % 2 === 0) continue;

      const px = Math.cos(p.angle) * p.distance;
      const py = Math.sin(p.angle) * p.distance;
      const bobY = Math.sin(this.animClock * 5.2 + p.id * 1.9) * 2.2;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-worldAngle);

      // Grounded contact shadow ellipse
      ctx.beginPath();
      ctx.ellipse(0, 8.5, 6.2, 2.3, 0, 0, TWO_PI);
      ctx.fillStyle = 'rgba(6, 4, 12, 0.52)';
      ctx.fill();

      ctx.translate(0, bobY);

      if (p.kind === 'gold') {
        // Spinning gleaming 64-bit Gold Coin medallion with $/shine
        const spin = Math.max(0.32, Math.abs(Math.cos(this.animClock * 4.6 + p.id * 1.3)));
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, TWO_PI);
        ctx.fillStyle = 'rgba(255, 214, 72, 0.22)';
        ctx.fill();

        ctx.scale(spin, 1);
        ctx.beginPath();
        ctx.arc(0, 0, 7.8, 0, TWO_PI);
        ctx.fillStyle = '#382105';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 6.6, 0, TWO_PI);
        ctx.fillStyle = '#d48d17';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, TWO_PI);
        ctx.fillStyle = '#ffd94a';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-1, -1, 3.6, 0, TWO_PI);
        ctx.fillStyle = '#fff39e';
        ctx.fill();

        if (spin > 0.52) {
          // Crisp embossed '$' pixel mark + specular gleam
          ctx.fillStyle = '#8f5208';
          ctx.fillRect(-0.8, -4.2, 1.6, 8.4);
          ctx.fillRect(-2.6, -2.8, 5.2, 1.3);
          ctx.fillRect(-2.6, -0.5, 5.2, 1.3);
          ctx.fillRect(-2.6, 1.7, 5.2, 1.3);
          ctx.fillRect(-2.6, -2.8, 1.4, 3.4);
          ctx.fillRect(1.2, -0.5, 1.4, 3.4);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3.4, -4.2, 2.2, 2.2);
      } else if (p.kind === 'mana_gem') {
        // Glowing faceted Cyan Mana Gem diamond
        const pulse = 1 + Math.sin(this.animClock * 6.5 + p.id) * 0.08;
        ctx.beginPath();
        ctx.arc(0, 0, 11 * pulse, 0, TWO_PI);
        ctx.fillStyle = 'rgba(76, 238, 255, 0.28)';
        ctx.fill();

        // Outer dark sapphire diamond outline
        ctx.beginPath();
        ctx.moveTo(0, -9.5);
        ctx.lineTo(7.4, 0);
        ctx.lineTo(0, 9.5);
        ctx.lineTo(-7.4, 0);
        ctx.closePath();
        ctx.fillStyle = '#072438';
        ctx.fill();

        // Lower-right deep teal facet
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fillStyle = '#0f8db8';
        ctx.fill();

        // Upper-left blazing cyan facet
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(2, -1);
        ctx.lineTo(0, 4);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fillStyle = '#5ef4ff';
        ctx.fill();

        // Crisp white specular highlight facet & star twinkle
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(1.5, -1.5);
        ctx.lineTo(-3.6, -0.5);
        ctx.closePath();
        ctx.fillStyle = '#f2ffff';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -10.5, 2, 2);
      } else {
        // Pulsing Scarlet Heart Drop (♥)
        const beat = 1 + Math.sin(this.animClock * 7.8 + p.id) * 0.11;
        ctx.beginPath();
        ctx.arc(0, 0, 11 * beat, 0, TWO_PI);
        ctx.fillStyle = 'rgba(255, 59, 92, 0.3)';
        ctx.fill();

        ctx.scale(beat, beat);
        // Dark ruby pixel outline
        ctx.beginPath();
        ctx.moveTo(0, 8.2);
        ctx.lineTo(-8.2, 0.2);
        ctx.arc(-4.1, -2.6, 4.4, Math.PI, 0, false);
        ctx.arc(4.1, -2.6, 4.4, Math.PI, 0, false);
        ctx.lineTo(8.2, 0.2);
        ctx.closePath();
        ctx.fillStyle = '#380612';
        ctx.fill();

        // Rich crimson heart body
        ctx.beginPath();
        ctx.moveTo(0, 6.6);
        ctx.lineTo(-6.8, 0);
        ctx.arc(-3.4, -2.4, 3.5, Math.PI, 0, false);
        ctx.arc(3.4, -2.4, 3.5, Math.PI, 0, false);
        ctx.lineTo(6.8, 0);
        ctx.closePath();
        ctx.fillStyle = '#e62246';
        ctx.fill();

        // Bright scarlet inner highlight + crisp white shine pixel
        ctx.fillStyle = '#ff5c7c';
        ctx.fillRect(-5, -3.5, 3.4, 3.2);
        ctx.fillRect(1.5, -3.5, 2.8, 2.6);
        ctx.fillStyle = '#fff0f5';
        ctx.fillRect(-4.6, -4.1, 2.2, 2.2);
      }

      ctx.restore();
    }
  }

  private drawOrbitingOrbs(ctx: CanvasRenderingContext2D, orbs: readonly OrbitingOrb[]): void {
    const count = orbs.length;
    if (count === 0) return;

    for (let i = 0; i < count; i++) {
      const orb = orbs[i]!;
      const theme = FIRE_THEMES[orb.element];
      const ox = Math.cos(orb.angle) * orb.radius;
      const oy = Math.sin(orb.angle) * orb.radius;
      const pulse = 1 + Math.sin(this.animClock * 10 + i * 2.1) * 0.1;

      // Subtle motion wake arc along the familiar orbit
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius, orb.angle - (orb.evolved ? 0.44 : 0.26), orb.angle);
      ctx.strokeStyle = orb.evolved ? '#ffd85c' : theme.mid;
      ctx.globalAlpha = orb.evolved ? 0.52 : 0.34;
      ctx.lineWidth = orb.evolved ? 3.2 : 2.2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(ox, oy);

      if (orb.evolved) {
        // Orbital Blade Ring: spinning golden-edged rune blades around each orb
        ctx.beginPath();
        ctx.arc(0, 0, 14.5 * pulse, 0, TWO_PI);
        ctx.fillStyle = 'rgba(255, 216, 92, 0.24)';
        ctx.fill();

        const bladeSpin = this.animClock * 11.5 + i * 2.1;
        for (let b = 0; b < 3; b++) {
          ctx.save();
          ctx.rotate(bladeSpin + b * (TWO_PI / 3));
          // Dark metallic backing edge
          ctx.fillStyle = '#291b0c';
          ctx.beginPath();
          ctx.moveTo(4, -2.4);
          ctx.lineTo(15.5, -1.2);
          ctx.lineTo(17.5, 0.5);
          ctx.lineTo(13, 2.8);
          ctx.lineTo(4, 2.2);
          ctx.closePath();
          ctx.fill();
          // Golden-edged rune blade
          ctx.fillStyle = '#ffd84d';
          ctx.beginPath();
          ctx.moveTo(5, -1.6);
          ctx.lineTo(14.8, -0.6);
          ctx.lineTo(16.2, 0.4);
          ctx.lineTo(12.2, 1.8);
          ctx.lineTo(5, 1.2);
          ctx.closePath();
          ctx.fill();
          // Bright razor highlight
          ctx.fillStyle = '#fffef0';
          ctx.fillRect(6, -1.1, 8, 1);
          ctx.restore();
        }
      }

      // Glowing elemental Arcane Familiar Orb core
      ctx.beginPath();
      ctx.arc(0, 0, 10 * pulse, 0, TWO_PI);
      ctx.fillStyle = theme.outer;
      ctx.globalAlpha = 0.34;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(0, 0, 6.8, 0, TWO_PI);
      ctx.fillStyle = theme.smoke;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, TWO_PI);
      ctx.fillStyle = theme.mid;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-0.8, -0.8, 3.2, 0, TWO_PI);
      ctx.fillStyle = theme.coreWarm;
      ctx.fill();

      ctx.fillStyle = theme.coreHot;
      ctx.fillRect(-1.5, -1.5, 3, 3);
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: readonly FloatingText[], worldAngle: number): void {
    const count = texts.length;
    if (count === 0) return;

    ctx.save();
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0e0814';
    ctx.lineWidth = 3.4;

    for (let i = 0; i < count; i++) {
      const ft = texts[i]!;
      const dur = ft.durationSec > 0.01 ? ft.durationSec : 0.8;
      const p = Math.min(1, Math.max(0, ft.ageSec / dur));
      const fade = p < 0.62 ? 1 : Math.max(0, (1 - p) / 0.38);
      if (fade <= 0.01) continue;

      const pop = p < 0.14 ? 0.78 + (p / 0.14) * 0.34 : 1.12 - Math.min(1, (p - 0.14) / 0.24) * 0.12;
      const finalScale = ft.scale * pop;
      const driftY = p * 26;

      ctx.save();
      ctx.translate(Math.cos(ft.angle) * ft.distance, Math.sin(ft.angle) * ft.distance);
      ctx.rotate(-worldAngle);
      ctx.translate(0, -driftY);
      ctx.scale(finalScale, finalScale);
      ctx.globalAlpha = fade;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWallExplosion(ctx: CanvasRenderingContext2D, exp: WallExplosion): void {
    const dur = Math.max(0.01, exp.durationSec);
    const p = Math.min(1, Math.max(0, exp.ageSec / dur));
    const fade = 1 - p;
    const theme = FIRE_THEMES[exp.element];
    const midR = (exp.innerDistance + exp.outerDistance) * 0.5;
    const thickness = Math.max(4, exp.outerDistance - exp.innerDistance);

    // Centered radial fiery burst when a creature is slain or hit by a spell/weapon
    if (exp.centerAngle !== undefined) {
      const cx = Math.cos(exp.centerAngle) * midR;
      const cy = Math.sin(exp.centerAngle) * midR;

      // Crisp expanding impact shockwave ring
      const ringR = Math.max(5, thickness * (0.55 + p * 1.95));
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, TWO_PI);
      ctx.strokeStyle = p < 0.25 ? theme.coreHot : theme.mid;
      ctx.globalAlpha = fade * 0.85;
      ctx.lineWidth = Math.max(1.5, 4.5 * fade);
      ctx.stroke();

      if (p < 0.35) {
        ctx.globalAlpha = (1 - p / 0.35) * 0.88;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, thickness * (0.65 + p * 1.45)), 0, TWO_PI);
        ctx.fillStyle = p < 0.14 ? theme.flashHot : theme.flashMid;
        ctx.fill();
      }
      for (let i = 0; i < 10; i++) {
        const seed = exp.id * 17 + i * 29;
        const burstA = (i / 10) * TWO_PI + (seed % 5) * 0.12;
        const spread = (9 + (seed % 16)) * p * 1.8;
        const px = cx + Math.cos(burstA) * spread;
        const py = cy + Math.sin(burstA) * spread;
        const swell = p < 0.28 ? 0.6 + (p / 0.28) * 0.65 : 1.25 * (1 - (p - 0.28) / 0.72);
        const outerSz = Math.max(3.5, (15 + (seed % 6)) * swell);
        const midSz = outerSz * 0.68, coreSz = outerSz * 0.38;

        ctx.globalAlpha = Math.min(1, fade * 1.25);
        ctx.fillStyle = p > 0.68 ? theme.smoke : theme.outer;
        ctx.fillRect(px - outerSz * 0.5, py - outerSz * 0.5, outerSz, outerSz);
        if (p < 0.85) { ctx.fillStyle = theme.mid; ctx.fillRect(px - midSz * 0.5, py - midSz * 0.5, midSz, midSz); }
        if (p < 0.58) { ctx.fillStyle = p < 0.22 ? theme.coreHot : theme.coreWarm; ctx.fillRect(px - coreSz * 0.5, py - coreSz * 0.5, coreSz, coreSz); }

        // High-velocity outer ember spark zipping ahead of each fireball puff
        const sparkR = spread * 1.48 + 5;
        const sx = cx + Math.cos(burstA) * sparkR;
        const sy = cy + Math.sin(burstA) * sparkR;
        const ssz = Math.max(2, 4.5 * fade);
        ctx.fillStyle = i % 2 === 0 ? theme.emberA : theme.emberB;
        ctx.globalAlpha = fade * 0.95;
        ctx.fillRect(sx - ssz * 0.5, sy - ssz * 0.5, ssz, ssz);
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
