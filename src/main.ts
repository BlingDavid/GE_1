import './styles.css';
import { GE1Engine } from './engine/engine';
import type {
  AdventurerSkin,
  BoonDefinition,
  BoonId,
  BossState,
  EngineEvent,
  FireballElement,
  GamePhase,
  PerformanceMetrics,
  SimulationSnapshot,
} from './engine/core/types';
import { CreatureSpriteBank } from './engine/render/creatures';
import { StageSpriteAtlas } from './engine/render/pixelCompiler';
import { AdventurerSpriteBank } from './engine/render/sprite';
import { LANDSCAPE_BIOMES } from './game/biomes';
import { getBoonById, getEvolutionBoons } from './game/boons';
import { getHeroClass, HERO_CLASSES } from './game/classes';
import { createDefaultGameConfig } from './game/config';
import {
  ACHIEVEMENTS,
  ARMORY_UPGRADES,
  BESTIARY_ENTRIES,
  MAX_ASCENSION_LEVEL,
  buyArmoryUpgrade,
  computeMetaRunModifiers,
  evaluateAchievements,
  getArmoryNextCost,
  getAscensionDescription,
  getBestiaryEntry,
  getDailyChallengeSeed,
  getDiscoveredSpeciesCount,
  getTotalArmoryRanks,
  loadMetaState,
  recordRunResults,
  refundAllArmoryUpgrades,
  saveMetaState,
  setSelectedAscension,
  unlockHeroClass,
  type AchievementDefinition,
  type AchievementId,
  type MetaSaveState,
  type RunRecordResult,
} from './game/meta';

const BEST_TIME_STORAGE_KEY = 'ge1_wildward_best_time_sec';

type HubTabId = 'play' | 'armory' | 'bestiary' | 'grimoire' | 'achievements';

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const whole = Math.floor(safe);
  const hundredths = Math.floor((safe - whole) * 100);
  return `${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function loadBestTime(): number {
  try {
    const raw = window.localStorage.getItem(BEST_TIME_STORAGE_KEY);
    const parsed = raw ? Number.parseFloat(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestTime(seconds: number): void {
  try {
    window.localStorage.setItem(BEST_TIME_STORAGE_KEY, seconds.toFixed(3));
  } catch {
    // Ignore storage errors
  }
}

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return el as T;
}

function createPixelPreviewCanvas(
  source: HTMLCanvasElement,
  size: number,
  className: string,
  ariaLabel: string,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.className = className;
  canvas.setAttribute('aria-label', ariaLabel);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(source, 0, 0, size, size);
  }
  return canvas;
}

function getAchievementProgressText(id: AchievementId, state: MetaSaveState): string {
  switch (id) {
    case 'first_blood':
      return `${Math.min(state.totalKills, 1)} / 1 Slain`;
    case 'goblin_bane':
      return `${Math.min(state.totalKills, 50)} / 50 Slain`;
    case 'horde_breaker':
      return `${Math.min(state.totalKills, 250)} / 250 Slain`;
    case 'legendary_slayer':
      return `${Math.min(state.totalKills, 1000)} / 1,000 Slain`;
    case 'wave_3':
      return `Best Wave ${state.bestWave} / 3`;
    case 'boss_slayer':
      return `${Math.min(state.totalBossesSlain, 1)} / 1 Boss Slain`;
    case 'bloodmoon_survivor':
      return `Best Wave ${state.bestWave} / 6`;
    case 'abyssal_warden':
      return `Best Wave ${state.bestWave} / 11`;
    case 'combo_15':
      return `Best Combo x${state.bestCombo} / x15`;
    case 'combo_35':
      return `Best Combo x${state.bestCombo} / x35`;
    case 'first_evolution':
      return `${Math.min(state.totalEvolutions, 1)} / 1 Evolution`;
    case 'armory_investor':
      return `${Math.min(getTotalArmoryRanks(state), 5)} / 5 Upgrades`;
    case 'full_roster':
      return `${state.unlockedHeroes.length} / ${HERO_CLASSES.length} Heroes`;
    case 'ascendant':
      return `ASC 1+ Best Wave ${state.bestWaveAtAscensionPlus} / 5`;
    case 'daily_challenger':
      return `${Math.min(state.dailyRunsCompleted, 1)} / 1 Daily Run`;
    case 'bestiary_scholar':
      return `${Math.min(getDiscoveredSpeciesCount(state), 10)} / 10 Species`;
  }
}

function getRarityLabel(boon: BoonDefinition): string {
  if (boon.isEvolution || boon.rarity === 'legendary') return '★ EVOLUTION';
  if (boon.rarity === 'epic') return 'EPIC';
  if (boon.rarity === 'rare') return 'RARE';
  return 'COMMON';
}

const ALL_ELEMENT_CLASSES: readonly string[] = [
  'el-red',
  'el-green',
  'el-gold',
  'el-violet',
  'el-cyan',
];

function bootstrap(): void {
  const canvas = requireEl<HTMLCanvasElement>('game-canvas');

  // In-Run HUD
  const hud = requireEl<HTMLElement>('hud');
  const hudBiomeName = requireEl<HTMLElement>('hud-biome-name');
  const hudTierLabel = requireEl<HTMLElement>('hud-tier-label');
  const hudStageLabel = requireEl<HTMLElement>('hud-stage-label');
  const hudKills = requireEl<HTMLElement>('hud-kills');
  const hudGold = requireEl<HTMLElement>('hud-gold');
  const hudCombo = requireEl<HTMLElement>('hud-combo');
  const hudBiomeProgress = requireEl<HTMLElement>('hud-biome-progress');
  const hudTimer = requireEl<HTMLElement>('hud-timer');
  const hudHearts = requireEl<HTMLElement>('hud-hearts');
  const hudBestTime = requireEl<HTMLElement>('hud-best-time');
  const btnAi = requireEl<HTMLButtonElement>('btn-ai');
  const btnMute = requireEl<HTMLButtonElement>('btn-mute');
  const btnPause = requireEl<HTMLButtonElement>('btn-pause');

  // Boss HUD
  const bossHud = requireEl<HTMLElement>('boss-hud');
  const bossHudName = requireEl<HTMLElement>('boss-hud-name');
  const bossHpText = requireEl<HTMLElement>('boss-hp-text');
  const bossHpFill = requireEl<HTMLElement>('boss-hp-fill');

  // 4-Spell Action Bar
  const hudAbilities = requireEl<HTMLElement>('hud-fireball');
  const abilityRingArcs = document.getElementById('ability-ring-arcs') as SVGSVGElement | null;
  const btnFireball = requireEl<HTMLButtonElement>('btn-fireball');
  const fireballPips = requireEl<HTMLElement>('fireball-pips');
  const fireballCount = requireEl<HTMLElement>('fireball-count');
  const btnFrostNova = requireEl<HTMLButtonElement>('btn-frost-nova');
  const frostStatus = requireEl<HTMLElement>('frost-status');
  const btnDash = requireEl<HTMLButtonElement>('btn-dash');
  const dashStatus = requireEl<HTMLElement>('dash-status');
  const btnLightning = requireEl<HTMLButtonElement>('btn-lightning');
  const lightningStatus = requireEl<HTMLElement>('lightning-status');
  const spellNameEls: readonly [HTMLElement, HTMLElement, HTMLElement, HTMLElement] = [
    requireEl<HTMLElement>('spell-name-0'),
    requireEl<HTMLElement>('spell-name-1'),
    requireEl<HTMLElement>('spell-name-2'),
    requireEl<HTMLElement>('spell-name-3'),
  ];
  const spellBtnEls: readonly [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement, HTMLButtonElement] = [
    btnFireball,
    btnFrostNova,
    btnDash,
    btnLightning,
  ];

  // Telemetry & Toasts
  const perfPill = requireEl<HTMLElement>('perf-pill');
  const perfText = requireEl<HTMLElement>('perf-text');
  const biomeToast = requireEl<HTMLElement>('biome-toast');
  const biomeToastKicker = requireEl<HTMLElement>('biome-toast-kicker');
  const biomeToastTitle = requireEl<HTMLElement>('biome-toast-title');
  const achievementToast = requireEl<HTMLElement>('achievement-toast');
  const achToastIcon = requireEl<HTMLElement>('ach-toast-icon');
  const achToastTitle = requireEl<HTMLElement>('ach-toast-title');
  const achToastReward = requireEl<HTMLElement>('ach-toast-reward');

  // Title Hub Elements
  const overlayTitle = requireEl<HTMLElement>('overlay-title');
  const hubGoldAmount = requireEl<HTMLElement>('hub-gold-amount');
  const hubAscBadge = requireEl<HTMLElement>('hub-asc-badge');
  const tabArmoryDot = requireEl<HTMLElement>('tab-armory-dot');
  const tabBestiaryCount = requireEl<HTMLElement>('tab-bestiary-count');
  const tabAchCount = requireEl<HTMLElement>('tab-ach-count');
  const heroUnlockSummary = requireEl<HTMLElement>('hero-unlock-summary');
  const skinButtonsContainer = requireEl<HTMLElement>('skin-buttons');
  const siegeHeroSlot = requireEl<HTMLElement>('siege-hero-slot');
  const biomeButtonsContainer = requireEl<HTMLElement>('biome-buttons');
  const toggleEndless = requireEl<HTMLInputElement>('toggle-endless');

  // Ascension & Daily
  const btnAscDec = requireEl<HTMLButtonElement>('btn-asc-dec');
  const btnAscInc = requireEl<HTMLButtonElement>('btn-asc-inc');
  const ascLevelDisplay = requireEl<HTMLElement>('asc-level-display');
  const ascGoldBonus = requireEl<HTMLElement>('asc-gold-bonus');
  const ascDesc = requireEl<HTMLElement>('asc-desc');
  const btnDailyRun = requireEl<HTMLButtonElement>('btn-daily-run');
  const dailyStatePill = requireEl<HTMLElement>('daily-state-pill');
  const dailySeedLabel = requireEl<HTMLElement>('daily-seed-label');
  const dailyBestLabel = requireEl<HTMLElement>('daily-best-label');

  // Armory / Bestiary / Grimoire / Achievements
  const armoryTotalRanks = requireEl<HTMLElement>('armory-total-ranks');
  const btnArmoryRefund = requireEl<HTMLButtonElement>('btn-armory-refund');
  const armoryGrid = requireEl<HTMLElement>('armory-grid');
  const bestiaryProgress = requireEl<HTMLElement>('bestiary-progress');
  const bestiaryGrid = requireEl<HTMLElement>('bestiary-grid');
  const grimoireClasses = requireEl<HTMLElement>('grimoire-classes');
  const grimoireEvolutions = requireEl<HTMLElement>('grimoire-evolutions');
  const lifeRuns = requireEl<HTMLElement>('life-runs');
  const lifeKills = requireEl<HTMLElement>('life-kills');
  const lifeWave = requireEl<HTMLElement>('life-wave');
  const lifeBosses = requireEl<HTMLElement>('life-bosses');
  const lifeAchCount = requireEl<HTMLElement>('life-ach-count');
  const achievementsGrid = requireEl<HTMLElement>('achievements-grid');

  // Boon Draft Overlay
  const overlayBoon = requireEl<HTMLElement>('overlay-boon');
  const boonCardsContainer = requireEl<HTMLElement>('boon-cards');
  const boonBuildStrip = requireEl<HTMLElement>('boon-build-strip');
  const btnBoonReroll = requireEl<HTMLButtonElement>('btn-boon-reroll');

  // Pause & Game Over Overlays
  const overlayPause = requireEl<HTMLElement>('overlay-pause');
  const pauseStageDesc = requireEl<HTMLElement>('pause-stage-desc');
  const overlayGameOver = requireEl<HTMLElement>('overlay-gameover');
  const gameoverRecord = requireEl<HTMLElement>('gameover-record');
  const gameoverBiome = requireEl<HTMLElement>('gameover-biome');
  const statTime = requireEl<HTMLElement>('stat-time');
  const statBest = requireEl<HTMLElement>('stat-best');
  const statTierLabel = requireEl<HTMLElement>('stat-tier-label');
  const statTier = requireEl<HTMLElement>('stat-tier');
  const statWallsLabel = requireEl<HTMLElement>('stat-walls-label');
  const statWalls = requireEl<HTMLElement>('stat-walls');
  const statGold = requireEl<HTMLElement>('stat-gold');
  const statCombo = requireEl<HTMLElement>('stat-combo');
  const statBosses = requireEl<HTMLElement>('stat-bosses');
  const gameoverUnlocks = requireEl<HTMLElement>('gameover-unlocks');

  // Action Buttons
  const btnPlay = requireEl<HTMLButtonElement>('btn-play');
  const btnWatchAi = requireEl<HTMLButtonElement>('btn-watch-ai');
  const btnResume = requireEl<HTMLButtonElement>('btn-resume');
  const btnRestartPause = requireEl<HTMLButtonElement>('btn-restart-pause');
  const btnMenuPause = requireEl<HTMLButtonElement>('btn-menu-pause');
  const btnRetry = requireEl<HTMLButtonElement>('btn-retry');
  const btnMenuGameOver = requireEl<HTMLButtonElement>('btn-menu-gameover');
  const touchHint = requireEl<HTMLElement>('touch-hint');

  const tabButtons: Readonly<Record<HubTabId, HTMLButtonElement>> = {
    play: requireEl<HTMLButtonElement>('tab-btn-play'),
    armory: requireEl<HTMLButtonElement>('tab-btn-armory'),
    bestiary: requireEl<HTMLButtonElement>('tab-btn-bestiary'),
    grimoire: requireEl<HTMLButtonElement>('tab-btn-grimoire'),
    achievements: requireEl<HTMLButtonElement>('tab-btn-achievements'),
  };

  const tabPanels: Readonly<Record<HubTabId, HTMLElement>> = {
    play: requireEl<HTMLElement>('panel-play'),
    armory: requireEl<HTMLElement>('panel-armory'),
    bestiary: requireEl<HTMLElement>('panel-bestiary'),
    grimoire: requireEl<HTMLElement>('panel-grimoire'),
    achievements: requireEl<HTMLElement>('panel-achievements'),
  };

  // Precompiled Sprite Banks for Crisp 64-bit Pixel Previews
  const previewSprites = new AdventurerSpriteBank();
  const previewCreatures = new CreatureSpriteBank();
  const previewAtlas = new StageSpriteAtlas();
  previewAtlas.precompileBiomes(LANDSCAPE_BIOMES);

  // Meta Progression & Hub State
  let metaState: MetaSaveState = loadMetaState();
  let activeTab: HubTabId = 'play';
  const siegeIndex = Math.max(
    0,
    LANDSCAPE_BIOMES.findIndex((b) => b.mode === 'creatures'),
  );
  let selectedBiomeIndex = siegeIndex;
  let selectedSkin: AdventurerSkin = 'master_wizard';
  let dailyRunEnabled = false;
  let activeRunIsDaily = false;
  let activeRunDailyDateKey = '';

  let storedBestTime = Math.max(loadBestTime(), metaState.bestTimeSec);
  let runBeatRecord = false;
  let runRecorded = false;
  let lastRunRecordResult: RunRecordResult | null = null;
  let lastRenderedPhase: GamePhase | null = null;
  let lastFireballKey = '';
  let lastHeartsKey = '';
  let lastGoldKey = -1;
  let lastComboKey = -1;
  let lastBossKey = '';
  let lastBoonKey = '';
  const biomeThumbCache = new Map<string, string>();
  let lastAccent = '';
  let lastElementClass: FireballElement | null = null;
  let lastAbilityBarSkin: AdventurerSkin | null = null;
  let toastTimeout: number | null = null;
  let showPerf = true;

  // Achievement Toast Queue
  const achToastQueue: AchievementDefinition[] = [];
  let achToastTimer: number | null = null;

  const flushNextAchievementToast = (): void => {
    if (achToastTimer !== null) return;
    const next = achToastQueue.shift();
    if (!next) return;

    achToastIcon.textContent = next.icon;
    achToastTitle.textContent = next.name;
    achToastReward.textContent = `+${next.rewardGold}g`;
    achievementToast.classList.remove('hidden');
    achievementToast.style.animation = 'none';
    void achievementToast.offsetWidth;
    achievementToast.style.animation = '';

    achToastTimer = window.setTimeout(() => {
      achievementToast.classList.add('hidden');
      achToastTimer = null;
      flushNextAchievementToast();
    }, 3450);
  };

  const enqueueAchievementToasts = (unlocked: readonly AchievementDefinition[]): void => {
    for (const ach of unlocked) {
      achToastQueue.push(ach);
    }
    flushNextAchievementToast();
  };

  const config = createDefaultGameConfig();

  const renderHearts = (
    hp: number,
    maxHp: number,
    hasShield: boolean,
    hasPhoenix: boolean,
  ): void => {
    const key = `${hp}/${maxHp}/${hasShield ? 1 : 0}/${hasPhoenix ? 1 : 0}`;
    if (key === lastHeartsKey) return;
    lastHeartsKey = key;

    hudHearts.innerHTML = '';
    for (let i = 0; i < maxHp; i++) {
      const heart = document.createElement('span');
      heart.className = `heart-icon${i >= hp ? ' empty' : ''}`;
      heart.textContent = i < hp ? '♥' : '♡';
      heart.setAttribute('aria-hidden', 'true');
      hudHearts.appendChild(heart);
    }
    if (hasShield) {
      const ward = document.createElement('span');
      ward.className = 'ward-badge';
      ward.textContent = 'AEGIS';
      hudHearts.appendChild(ward);
    }
    if (hasPhoenix) {
      const phoenix = document.createElement('span');
      phoenix.className = 'ward-badge phoenix';
      phoenix.textContent = 'PHOENIX';
      hudHearts.appendChild(phoenix);
    }
    hudHearts.setAttribute(
      'aria-label',
      `${hp} of ${maxHp} hearts${hasShield ? ' plus Arcane Aegis shield' : ''}${hasPhoenix ? ' plus Phoenix Pact' : ''}`,
    );
  };

  const renderBossHud = (boss: Readonly<BossState> | null, inRun: boolean): void => {
    if (!boss || !inRun) {
      if (lastBossKey !== '') {
        lastBossKey = '';
        bossHud.classList.add('hidden');
      }
      return;
    }

    const displayHp = Math.max(0, Math.ceil(boss.hp));
    const key = `${boss.id}:${displayHp}/${boss.maxHp}:p${boss.phase}`;
    if (key === lastBossKey) return;
    lastBossKey = key;

    const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    bossHud.classList.remove('hidden');
    bossHud.classList.toggle('boss-phase-2', boss.phase === 2);
    bossHudName.textContent =
      boss.phase === 2
        ? `${boss.name.toUpperCase()} · ENRAGED`
        : `${boss.name.toUpperCase()} · ${boss.title.toUpperCase()}`;
    bossHpText.textContent = `HP ${displayHp} / ${boss.maxHp}`;
    bossHpFill.style.width = `${pct.toFixed(1)}%`;
    const bossTrack = bossHpFill.parentElement;
    if (bossTrack) {
      bossTrack.setAttribute('aria-valuemax', String(boss.maxHp));
      bossTrack.setAttribute('aria-valuenow', String(displayHp));
    }
  };

  const positionRadialAbilityBar = (): void => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    const cx = w * 0.5;
    const cy = h * 0.535;
    const r = Math.min(w, h) * 0.415;

    const spellButtons = [btnFireball, btnFrostNova, btnDash, btnLightning];
    const hasFlankRoom = w >= r * 2 + 270;
    hudAbilities.classList.toggle('ability-compact', !hasFlankRoom);

    if (!hasFlankRoom) {
      for (const btn of spellButtons) {
        btn.style.left = '';
        btn.style.top = '';
        btn.style.transform = '';
      }
      if (abilityRingArcs) abilityRingArcs.innerHTML = '';
      return;
    }

    const deg = Math.PI / 180;
    const dockR = r + 22;
    const arcR = r + 13;

    // 4 symmetrical docking angles hugging the circular gold bezel:
    // Left flank (Fireball @ 200°, Frost Nova @ 152°), Right flank (Dash @ -20°, Lightning @ +28°)
    const slots: readonly { btn: HTMLButtonElement; angleDeg: number; side: 'left' | 'right' }[] = [
      { btn: btnFireball, angleDeg: 200, side: 'left' },
      { btn: btnFrostNova, angleDeg: 152, side: 'left' },
      { btn: btnDash, angleDeg: -20, side: 'right' },
      { btn: btnLightning, angleDeg: 28, side: 'right' },
    ];

    const nodes: { ax: number; ay: number; dx: number; dy: number }[] = [];
    for (const slot of slots) {
      const a = slot.angleDeg * deg;
      const dx = cx + Math.cos(a) * dockR;
      const dy = cy + Math.sin(a) * dockR;
      const ax = cx + Math.cos(a) * arcR;
      const ay = cy + Math.sin(a) * arcR;
      nodes.push({ ax, ay, dx, dy });

      slot.btn.style.left = `${Math.round(dx)}px`;
      slot.btn.style.top = `${Math.round(dy)}px`;
      slot.btn.style.transform =
        slot.side === 'left' ? 'translate(-100%, -50%)' : 'translate(0, -50%)';
    }

    // Draw sleek antique-gold astrolabe flanking arcs & docking rune diamonds hugging the bezel
    if (abilityRingArcs) {
      const arcPath = (startDeg: number, endDeg: number): string => {
        const a0 = startDeg * deg;
        const a1 = endDeg * deg;
        const x0 = (cx + Math.cos(a0) * arcR).toFixed(1);
        const y0 = (cy + Math.sin(a0) * arcR).toFixed(1);
        const x1 = (cx + Math.cos(a1) * arcR).toFixed(1);
        const y1 = (cy + Math.sin(a1) * arcR).toFixed(1);
        return `M ${x0} ${y0} A ${arcR.toFixed(1)} ${arcR.toFixed(1)} 0 0 1 ${x1} ${y1}`;
      };

      const leftArc = arcPath(144, 208);
      const rightArc = arcPath(-28, 36);
      const ticksAndDiamonds = nodes
        .map(
          ({ ax, ay, dx, dy }) =>
            `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${dx.toFixed(1)}" y2="${dy.toFixed(1)}" stroke="rgba(240,204,122,0.72)" stroke-width="2" />` +
            `<rect x="${(ax - 3).toFixed(1)}" y="${(ay - 3).toFixed(1)}" width="6" height="6" transform="rotate(45 ${ax.toFixed(1)} ${ay.toFixed(1)})" fill="#f5d27a" stroke="#18100a" stroke-width="1.5" />`,
        )
        .join('');

      abilityRingArcs.setAttribute('viewBox', `0 0 ${w} ${h}`);
      abilityRingArcs.innerHTML =
        `<path d="${leftArc}" fill="none" stroke="rgba(240,204,122,0.42)" stroke-width="2" stroke-linecap="round" />` +
        `<path d="${rightArc}" fill="none" stroke="rgba(240,204,122,0.42)" stroke-width="2" stroke-linecap="round" />` +
        ticksAndDiamonds;
    }
  };

  const renderFireballPips = (charges: number, maxCharges: number): void => {
    const key = `${charges}/${maxCharges}`;
    if (key === lastFireballKey) return;
    lastFireballKey = key;

    fireballPips.innerHTML = '';
    const visiblePips = Math.min(maxCharges, 8);
    for (let i = 0; i < visiblePips; i++) {
      const pip = document.createElement('span');
      pip.className = `fireball-pip${i >= charges ? ' spent' : ''}`;
      fireballPips.appendChild(pip);
    }
    fireballCount.textContent = `${charges}/${maxCharges}`;
    const ready = charges > 0;
    btnFireball.disabled = !ready;
    btnFireball.classList.toggle('is-ready', ready);
    const pct = maxCharges > 0 ? Math.round((charges / maxCharges) * 100) : 0;
    btnFireball.style.setProperty('--cd-pct', `${pct}%`);
  };

  const syncCooldownBtn = (btn: HTMLButtonElement, labelEl: HTMLElement, cd: number, maxCd: number): void => {
    const ready = cd <= 0.05;
    btn.disabled = !ready;
    btn.classList.toggle('is-ready', ready);
    labelEl.textContent = ready ? 'READY' : `${cd.toFixed(1)}s`;
    labelEl.classList.toggle('ready', ready);
    const pct = ready ? 100 : Math.max(0, Math.min(100, Math.round((1 - cd / Math.max(0.1, maxCd)) * 100)));
    btn.style.setProperty('--cd-pct', `${pct}%`);
  };

  const showBanner = (kicker: string, title: string): void => {
    biomeToastKicker.textContent = kicker;
    biomeToastTitle.textContent = title;
    biomeToast.classList.remove('hidden');
    biomeToast.style.animation = 'none';
    void biomeToast.offsetWidth;
    biomeToast.style.animation = '';

    if (toastTimeout !== null) {
      window.clearTimeout(toastTimeout);
    }
    toastTimeout = window.setTimeout(() => {
      biomeToast.classList.add('hidden');
    }, 2400);
  };

  const renderBoonCards = (
    options: readonly BoonDefinition[],
    activeBoons: readonly BoonId[],
    rerollsLeft: number,
  ): void => {
    const rankCounts = new Map<BoonId, number>();
    for (const id of activeBoons) {
      rankCounts.set(id, (rankCounts.get(id) ?? 0) + 1);
    }

    btnBoonReroll.disabled = rerollsLeft <= 0;
    btnBoonReroll.textContent =
      rerollsLeft > 0 ? `🎲 Reroll (R) · ${rerollsLeft} left` : '🎲 No Rerolls Left';

    boonCardsContainer.innerHTML = '';
    options.forEach((boon, idx) => {
      const currentRank = rankCounts.get(boon.id) ?? 0;
      const isEvo = boon.isEvolution === true || boon.rarity === 'legendary';
      const rankLabel = isEvo
        ? 'LEGENDARY EVOLUTION'
        : boon.maxRank > 0
          ? currentRank === 0
            ? `NEW · LV 1/${boon.maxRank}`
            : `LV ${currentRank} → LV ${currentRank + 1}/${boon.maxRank}`
          : boon.id === 'aegis'
            ? 'WARD'
            : 'INSTANT';

      const rarityClass = isEvo ? 'legendary' : boon.rarity;
      const rarityLabel = getRarityLabel(boon);

      const card = document.createElement('button');
      card.type = 'button';
      card.id = `boon-choice-${idx}`;
      card.className = `boon-card boon-rarity-${rarityClass}`;
      card.style.setProperty('--boon-accent', boon.accent);
      card.innerHTML = `
        <span class="boon-top">
          <span class="boon-tag">${boon.tag}</span>
          <kbd class="boon-key">${idx + 1}</kbd>
        </span>
        <span class="boon-rarity-badge badge-${rarityClass}">${rarityLabel}</span>
        <strong class="boon-name">${boon.name}</strong>
        <span class="boon-rank">${rankLabel}</span>
        <span class="boon-desc">${boon.description}</span>
      `;
      card.addEventListener('click', () => {
        engine.pickBoon(idx);
      });
      boonCardsContainer.appendChild(card);
    });

    const stackedEntries = [...rankCounts.entries()].filter(([id]) => {
      const def = getBoonById(id);
      return def !== undefined && def.maxRank > 0;
    });
    if (stackedEntries.length === 0) {
      boonBuildStrip.classList.add('hidden');
      boonBuildStrip.innerHTML = '';
    } else {
      boonBuildStrip.classList.remove('hidden');
      boonBuildStrip.innerHTML =
        `<span class="build-strip-label">BUILD</span>` +
        stackedEntries
          .map(([id, rank]) => {
            const def = getBoonById(id)!;
            const evoClass = def.isEvolution ? ' is-evo' : '';
            const suffix = def.isEvolution ? '★ EVO' : `LV ${rank}`;
            return `<span class="build-chip${evoClass}" style="--chip-accent:${def.accent}">${def.name} <strong>${suffix}</strong></span>`;
          })
          .join('');
    }
  };

  let activeBoonCounts = new Map<BoonId, number>();

  const SIEGE_TIER_NAMES = ['Vanguard', 'Bloodmoon', 'Abyssal', 'Cataclysm'];
  const getSiegeTierTitle = (tier: number): string =>
    SIEGE_TIER_NAMES[Math.min(tier - 1, SIEGE_TIER_NAMES.length - 1)] ?? 'Cataclysm';

  const handleEvent = (event: EngineEvent): void => {
    if (event.type === 'run_started') {
      runBeatRecord = false;
      runRecorded = false;
      lastRunRecordResult = null;
      lastBoonKey = '';
      lastGoldKey = -1;
      lastComboKey = -1;
      lastBossKey = '';
      activeBoonCounts = new Map();
      if (toastTimeout !== null) {
        window.clearTimeout(toastTimeout);
        toastTimeout = null;
      }
      biomeToast.classList.add('hidden');
    } else if (event.type === 'stage_changed') {
      const isSiege = event.biomeId === 'monster_siege';
      const primaryName = getHeroClass(selectedSkin).abilities[0].name;
      if (isSiege) {
        const waveNum = event.waveNumber ?? event.stageIndex + 1;
        const tier = event.siegeTier ?? 1;
        const isNewEra = waveNum > 1 && (waveNum - 1) % 5 === 0;
        const kicker = isNewEra
          ? `WAVE ${waveNum} · TIER ${tier} ${getSiegeTierTitle(tier).toUpperCase()}!`
          : `WAVE ${waveNum} · +1 ${primaryName}`;
        showBanner(kicker, event.stageName);
      } else {
        showBanner(`STAGE ${event.stageIndex + 1} / 5 · +1 ${primaryName}`, event.stageName);
      }
    } else if (event.type === 'biome_changed') {
      const next = LANDSCAPE_BIOMES.find((b) => b.id === event.toBiomeId);
      if (next) {
        const primaryName = getHeroClass(selectedSkin).abilities[0].name;
        showBanner(`NEW REALM · ${next.difficultyLabel.toUpperCase()} · +2 ${primaryName}`, next.name);
      }
    } else if (event.type === 'boss_spawned') {
      showBanner(`WAVE ${event.waveNumber} SIEGE BOSS`, `${event.boss.name} · ${event.boss.title}`);
    } else if (event.type === 'boss_slain') {
      showBanner(`BOSS SLAIN · +${event.goldBonus}g`, event.name);
    } else if (event.type === 'evolution_unlocked') {
      showBanner('★ LEGENDARY EVOLUTION', event.boon.name);
    } else if (event.type === 'phoenix_revive') {
      showBanner('PHOENIX PACT', `REVIVED · +${event.hpRestored} HEARTS!`);
    } else if (event.type === 'player_damaged') {
      showBanner('HIT TAKEN', `${event.hp} / ${event.maxHp} HEARTS LEFT`);
    } else if (event.type === 'shield_broken') {
      showBanner('ARCANE AEGIS', 'HIT ABSORBED!');
    } else if (event.type === 'boon_picked') {
      const nextRank = (activeBoonCounts.get(event.boon.id) ?? 0) + 1;
      activeBoonCounts.set(event.boon.id, nextRank);
      if (!event.boon.isEvolution) {
        const rankSuffix = event.boon.maxRank > 0 ? ` · LV ${nextRank}` : '';
        showBanner(`UPGRADE · ${event.boon.tag}`, `${event.boon.name}${rankSuffix}`);
      }
    } else if (event.type === 'player_hit') {
      if (toastTimeout !== null) {
        window.clearTimeout(toastTimeout);
        toastTimeout = null;
      }
      biomeToast.classList.add('hidden');
      if (event.elapsedSec > storedBestTime) {
        storedBestTime = event.elapsedSec;
        runBeatRecord = true;
        saveBestTime(storedBestTime);
      }

      if (!runRecorded) {
        runRecorded = true;
        const snap = engine.getSnapshot();
        const isMonsterSiege = snap.biome.mode === 'creatures';
        const result = recordRunResults(metaState, {
          elapsedSec: Math.max(event.elapsedSec, snap.elapsedSec),
          waveReached: isMonsterSiege ? snap.waveNumber : snap.stageIndex + 1,
          kills: snap.kills,
          goldEarned: snap.goldEarned,
          maxCombo: snap.maxCombo,
          bossesSlain: snap.bossesSlain,
          evolutionsCount: snap.evolutionsUnlocked.length,
          speciesSlain: snap.speciesSlainThisRun,
          isDailyRun: activeRunIsDaily && isMonsterSiege,
          dailyDateKey: activeRunIsDaily ? activeRunDailyDateKey : undefined,
          ascensionLevel: snap.ascensionLevel,
          isMonsterSiege,
        });
        metaState = result.state;
        lastRunRecordResult = result;
        saveMetaState(metaState);
        // Update engine modifiers silently (avoid re-entrant HUD render inside simulation.step; hub views refresh on returnToTitle)
        syncMetaToEngine(false);

        if (result.newlyUnlockedAchievements.length > 0) {
          enqueueAchievementToasts(result.newlyUnlockedAchievements);
        }
      }
    }
  };

  const renderGameOverUnlocks = (result: RunRecordResult | null): void => {
    if (!result) {
      gameoverUnlocks.classList.add('hidden');
      gameoverUnlocks.innerHTML = '';
      return;
    }

    const chips: string[] = [];
    if (result.unlockedNewAscension) {
      chips.push(
        `<span class="unlock-chip asc-chip">🔥 ASCENSION ${metaState.maxAscensionUnlocked} UNLOCKED!</span>`,
      );
    }
    for (const ach of result.newlyUnlockedAchievements) {
      chips.push(
        `<span class="unlock-chip">${ach.icon} <strong>${ach.name}</strong> (+${ach.rewardGold}g)</span>`,
      );
    }
    for (const kind of result.newBestiarySpecies) {
      const entry = getBestiaryEntry(kind);
      if (entry) {
        chips.push(
          `<span class="unlock-chip bestiary-chip">📖 Discovered: ${entry.name}</span>`,
        );
      }
    }

    if (chips.length === 0) {
      gameoverUnlocks.classList.add('hidden');
      gameoverUnlocks.innerHTML = '';
      return;
    }

    gameoverUnlocks.classList.remove('hidden');
    gameoverUnlocks.innerHTML = `
      <span class="unlocks-title">NEW UNLOCKS &amp; MILESTONES</span>
      <div class="unlocks-list">${chips.join('')}</div>
    `;
  };

  const handleSnapshot = (snapshot: SimulationSnapshot, perf: PerformanceMetrics): void => {
    const accent = snapshot.stage.palette.uiAccent;
    if (accent !== lastAccent) {
      lastAccent = accent;
      document.documentElement.style.setProperty('--accent', accent);
    }

    if (showPerf) {
      perfText.textContent = `${perf.fps} FPS · ${perf.avgFrameWorkMs.toFixed(1)}ms (p95 ${perf.p95FrameWorkMs.toFixed(1)}ms) · Cap ${perf.capacityFps} · ${perf.activeObstacles} obs`;
    }

    const inRun =
      snapshot.phase === 'playing' || snapshot.phase === 'paused' || snapshot.phase === 'boon';
    const isCreatureMode = snapshot.biome.mode === 'creatures';

    hudTimer.textContent = formatTime(snapshot.elapsedSec);
    hudBestTime.textContent = formatTime(Math.max(storedBestTime, snapshot.bestTimeSec));
    hudBiomeName.textContent = snapshot.biome.name;
    hudTierLabel.textContent = isCreatureMode
      ? `Tier ${snapshot.siegeTier} · ${getSiegeTierTitle(snapshot.siegeTier)}${snapshot.ascensionLevel > 0 ? ` · ASC ${snapshot.ascensionLevel}` : ''}`
      : `Minigame · ${snapshot.biome.difficultyLabel} T${snapshot.mazeTier}`;
    hudStageLabel.textContent = isCreatureMode
      ? `Wave ${snapshot.waveNumber} · ${snapshot.stage.name}`
      : `Stage ${snapshot.stageIndex + 1}/${snapshot.biome.stages.length} · ${snapshot.stage.name}`;
    hudKills.textContent = isCreatureMode
      ? `SLAIN ${snapshot.kills}`
      : `CLEARED ${snapshot.wallsCleared}`;
    hudBiomeProgress.style.width = `${Math.round(snapshot.stageProgress * 100)}%`;

    // Gold & Kill Combo HUD Pills
    if (snapshot.goldEarned !== lastGoldKey) {
      lastGoldKey = snapshot.goldEarned;
      hudGold.textContent = `🪙 ${snapshot.goldEarned}g`;
    }

    if (snapshot.comboCount !== lastComboKey) {
      const increased = snapshot.comboCount > lastComboKey;
      lastComboKey = snapshot.comboCount;
      if (snapshot.comboCount >= 2) {
        hudCombo.classList.remove('hidden');
        hudCombo.classList.toggle('combo-hot', snapshot.comboCount >= 15);
        hudCombo.textContent = `COMBO x${snapshot.comboCount}!`;
        if (increased) {
          hudCombo.style.animation = 'none';
          void hudCombo.offsetWidth;
          hudCombo.style.animation = '';
        }
      } else {
        hudCombo.classList.add('hidden');
      }
    }

    renderHearts(
      snapshot.player.hp,
      snapshot.player.maxHp,
      snapshot.abilities.hasAegisShield,
      snapshot.abilities.hasPhoenixPact,
    );
    renderBossHud(snapshot.boss, inRun);

    const heroDef = getHeroClass(snapshot.player.skin);
    if (heroDef.element !== lastElementClass) {
      lastElementClass = heroDef.element;
      for (const cls of ALL_ELEMENT_CLASSES) {
        hudAbilities.classList.remove(cls);
      }
      hudAbilities.classList.add(`el-${heroDef.element}`);
    }
    hudAbilities.classList.toggle('witchfire', snapshot.player.skin === 'elder_witch');

    if (snapshot.player.skin !== lastAbilityBarSkin) {
      lastAbilityBarSkin = snapshot.player.skin;
      for (let i = 0; i < 4; i++) {
        const ab = heroDef.abilities[i]!;
        spellNameEls[i]!.textContent = ab.name;
        spellBtnEls[i]!.title = `${ab.name} (${ab.key}) — ${ab.shortDesc}`;
        spellBtnEls[i]!.style.setProperty('--spell-accent', ab.accent);
      }
    }

    renderFireballPips(snapshot.abilities.fireballCharges, snapshot.abilities.maxFireballCharges);
    syncCooldownBtn(btnFrostNova, frostStatus, snapshot.abilities.frostNovaCd, snapshot.abilities.frostNovaMaxCd);
    if (snapshot.abilities.whirlwindSec > 0.05) {
      frostStatus.textContent = `SPIN ${snapshot.abilities.whirlwindSec.toFixed(1)}s`;
      frostStatus.classList.add('active-buff');
    } else if (
      snapshot.player.skin === 'frost_necromancer' &&
      snapshot.abilities.activeMinions > 0 &&
      snapshot.abilities.frostNovaCd > 0.05
    ) {
      frostStatus.textContent = `${snapshot.abilities.activeMinions}★ · ${snapshot.abilities.frostNovaCd.toFixed(1)}s`;
      frostStatus.classList.add('active-buff');
    } else {
      frostStatus.classList.remove('active-buff');
    }
    syncCooldownBtn(btnDash, dashStatus, snapshot.abilities.dashCd, snapshot.abilities.dashMaxCd);
    syncCooldownBtn(btnLightning, lightningStatus, snapshot.abilities.lightningCd, snapshot.abilities.lightningMaxCd);

    // Live-refresh boon cards whenever pendingBoons or rerollsLeft changes during boon draft
    if (snapshot.phase === 'boon') {
      const boonKey = `${snapshot.pendingBoons.map((b) => b.id).join(',')}|${snapshot.rerollsLeft}|${snapshot.activeBoons.length}`;
      if (boonKey !== lastBoonKey) {
        lastBoonKey = boonKey;
        renderBoonCards(snapshot.pendingBoons, snapshot.activeBoons, snapshot.rerollsLeft);
      }
    }

    if (snapshot.phase !== lastRenderedPhase) {
      lastRenderedPhase = snapshot.phase;

      hud.classList.toggle('hidden', !inRun);
      hudAbilities.classList.toggle('hidden', !inRun);
      if (inRun) {
        positionRadialAbilityBar();
      }
      overlayTitle.classList.toggle('hidden', snapshot.phase !== 'title');
      overlayBoon.classList.toggle('hidden', snapshot.phase !== 'boon');
      overlayPause.classList.toggle('hidden', snapshot.phase !== 'paused');
      overlayGameOver.classList.toggle('hidden', snapshot.phase !== 'gameover');

      if (snapshot.phase !== 'playing') {
        if (toastTimeout !== null) {
          window.clearTimeout(toastTimeout);
          toastTimeout = null;
        }
        biomeToast.classList.add('hidden');
      }

      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      touchHint.classList.toggle('hidden', !(isTouch && snapshot.phase === 'playing'));

      if (snapshot.phase === 'title') {
        refreshAllHubViews();
      }

      if (snapshot.phase === 'boon') {
        lastBoonKey = `${snapshot.pendingBoons.map((b) => b.id).join(',')}|${snapshot.rerollsLeft}|${snapshot.activeBoons.length}`;
        renderBoonCards(snapshot.pendingBoons, snapshot.activeBoons, snapshot.rerollsLeft);
      }

      if (snapshot.phase === 'paused') {
        pauseStageDesc.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber} (${getSiegeTierTitle(snapshot.siegeTier)}) — ${snapshot.stage.name}`
          : `${snapshot.biome.name} — ${snapshot.stage.name}`;
      }

      if (snapshot.phase === 'gameover') {
        gameoverRecord.classList.toggle('hidden', !runBeatRecord);
        const dailyBadge = activeRunIsDaily && isCreatureMode ? ' · DAILY' : '';
        gameoverBiome.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber} · ${getSiegeTierTitle(snapshot.siegeTier)} · ${snapshot.stage.name}${dailyBadge}`
          : `${snapshot.biome.name} · ${snapshot.stage.name}`;
        statTime.textContent = `${formatTime(snapshot.elapsedSec)}s`;
        statBest.textContent = `${formatTime(Math.max(storedBestTime, snapshot.bestTimeSec))}s`;
        statTierLabel.textContent = isCreatureMode ? 'Wave Reached' : 'Stage Reached';
        statTier.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber}`
          : `${snapshot.stageIndex + 1} / ${snapshot.biome.stages.length}`;
        statWallsLabel.textContent = isCreatureMode ? 'Monsters Slain' : 'Walls Cleared';
        statWalls.textContent = String(isCreatureMode ? snapshot.kills : snapshot.wallsCleared);
        statGold.textContent = `+${snapshot.goldEarned}g`;
        statCombo.textContent = `x${snapshot.maxCombo}`;
        statBosses.textContent = String(snapshot.bossesSlain);
        renderGameOverUnlocks(lastRunRecordResult);
      }
    }
  };

  const engine = new GE1Engine(canvas, config, {
    onSnapshot: handleSnapshot,
    onEvent: handleEvent,
    onRestartRequested: () => {
      startConfiguredRun(activeRunIsDaily);
    },
    onTitleStartRequested: () => {
      if (activeTab === 'play') {
        launchCurrentSelection(false);
      }
    },
  });

  const syncMetaToEngine = (notify = true): void => {
    engine.setMetaModifiers(computeMetaRunModifiers(metaState), notify);
  };

  const commitMetaState = (nextState: MetaSaveState, checkAchievements: boolean): void => {
    if (checkAchievements) {
      const evaluated = evaluateAchievements(nextState);
      metaState = evaluated.state;
      if (evaluated.newlyUnlockedAchievements.length > 0) {
        enqueueAchievementToasts(evaluated.newlyUnlockedAchievements);
      }
    } else {
      metaState = nextState;
    }
    saveMetaState(metaState);
    syncMetaToEngine();
    refreshAllHubViews();
  };

  const setActiveTab = (tab: HubTabId): void => {
    activeTab = tab;
    (Object.keys(tabButtons) as HubTabId[]).forEach((key) => {
      const isSelected = key === tab;
      tabButtons[key].classList.toggle('active', isSelected);
      tabButtons[key].setAttribute('aria-selected', String(isSelected));
      tabPanels[key].classList.toggle('hidden', !isSelected);
    });
  };

  (Object.keys(tabButtons) as HubTabId[]).forEach((key) => {
    tabButtons[key].addEventListener('click', () => setActiveTab(key));
  });

  const syncPlayButtonText = (): void => {
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    if (!selected) return;
    if (selected.mode === 'creatures') {
      btnPlay.textContent = dailyRunEnabled
        ? 'Play Daily Siege'
        : metaState.selectedAscension > 0
          ? `Play Siege · ASC ${metaState.selectedAscension}`
          : 'Play Monster Siege';
    } else {
      btnPlay.textContent = `Play ${selected.name}`;
    }
  };

  const renderHubBadges = (): void => {
    hubGoldAmount.textContent = `${metaState.gold}g`;
    hubAscBadge.textContent = `ASC ${metaState.selectedAscension}`;

    const discoveredCount = getDiscoveredSpeciesCount(metaState);
    tabBestiaryCount.textContent = `${discoveredCount}/${BESTIARY_ENTRIES.length}`;
    tabAchCount.textContent = `${metaState.unlockedAchievements.length}/${ACHIEVEMENTS.length}`;

    const canAffordAnyUpgrade = ARMORY_UPGRADES.some((u) => {
      const nextCost = getArmoryNextCost(metaState, u.id);
      return nextCost !== null && metaState.gold >= nextCost;
    });
    tabArmoryDot.classList.toggle('hidden', !canAffordAnyUpgrade);
  };

  const renderSkinButtons = (): void => {
    const unlockedSet = new Set<AdventurerSkin>(metaState.unlockedHeroes);
    if (!unlockedSet.has(selectedSkin)) {
      selectedSkin = 'master_wizard';
      engine.setAdventurerSkin(selectedSkin);
    }

    heroUnlockSummary.textContent = `${metaState.unlockedHeroes.length} / ${HERO_CLASSES.length} UNLOCKED`;
    skinButtonsContainer.innerHTML = '';

    for (const hero of HERO_CLASSES) {
      const isUnlocked = unlockedSet.has(hero.id);
      const isSelected = isUnlocked && hero.id === selectedSkin;
      const canAfford = metaState.gold >= hero.unlockCostGold;

      const card = document.createElement('div');
      card.id = `skin-option-${hero.id}`;
      card.className = `hero-card${isSelected ? ' selected' : ''}${!isUnlocked ? ' locked' : ''}`;
      card.style.setProperty('--hero-accent', hero.accent);

      const top = document.createElement('div');
      top.className = 'hero-card-top';

      const spriteFrame = document.createElement('div');
      spriteFrame.className = 'hero-sprite-frame';
      const spriteCanvas = createPixelPreviewCanvas(
        previewSprites.getFrame('run0', hero.id),
        64,
        'hero-sprite-canvas',
        hero.name,
      );
      spriteFrame.appendChild(spriteCanvas);

      const ident = document.createElement('div');
      ident.className = 'hero-card-ident';
      ident.innerHTML = `
        <span class="hero-name-row">
          <span class="hero-name">${hero.name}</span>
          <span class="hero-role-badge">${hero.role}</span>
        </span>
        <span class="hero-role">${hero.title}</span>
        <span class="hero-mini-stats">
          <span>♥ ${hero.baseMaxHp}</span>
          <span>⚡ ${hero.baseMaxFireballs}</span>
          <span>✦ ${Math.round(hero.critChance * 100)}%</span>
        </span>
      `;

      top.appendChild(spriteFrame);
      top.appendChild(ident);

      const kitStrip = document.createElement('div');
      kitStrip.className = 'hero-kit-strip';
      kitStrip.innerHTML = hero.abilities
        .map(
          (ab) =>
            `<span class="hero-kit-chip" style="--kit-accent:${ab.accent}" title="${ab.name} (${ab.key}): ${ab.shortDesc}"><kbd>${ab.key}</kbd>${ab.name}</span>`,
        )
        .join('');

      const passive = document.createElement('p');
      passive.className = 'hero-passive';
      passive.title = `${hero.passiveName}: ${hero.passiveDesc}`;
      passive.innerHTML = `<strong>${hero.passiveName}:</strong> ${hero.passiveDesc}`;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'hero-action-btn';

      if (isUnlocked) {
        actionBtn.textContent = isSelected ? '✓ SELECTED' : 'SELECT';
        actionBtn.classList.toggle('is-selected', isSelected);
        const selectHero = (): void => {
          selectedSkin = hero.id;
          engine.setAdventurerSkin(selectedSkin);
          renderSkinButtons();
        };
        actionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          selectHero();
        });
        card.addEventListener('click', selectHero);
      } else {
        actionBtn.textContent = `UNLOCK · ${hero.unlockCostGold}g`;
        actionBtn.classList.toggle('can-unlock', canAfford);
        actionBtn.disabled = !canAfford;
        actionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const res = unlockHeroClass(metaState, hero.id, hero.unlockCostGold);
          if (res.ok) {
            selectedSkin = hero.id;
            engine.setAdventurerSkin(selectedSkin);
            commitMetaState(res.state, true);
          }
        });
      }

      card.appendChild(top);
      card.appendChild(kitStrip);
      card.appendChild(passive);
      card.appendChild(actionBtn);
      skinButtonsContainer.appendChild(card);
    }
  };

  const renderAscensionAndDaily = (): void => {
    const level = metaState.selectedAscension;
    const maxUnlocked = metaState.maxAscensionUnlocked;
    const goldPct = level * 15;

    ascLevelDisplay.textContent = maxUnlocked > 0 ? `ASC ${level}/${maxUnlocked}` : 'ASC 0';
    ascGoldBonus.textContent = `+${goldPct}% GOLD`;
    btnAscDec.disabled = level <= 0;
    btnAscInc.disabled = level >= maxUnlocked;

    const unlockHint =
      maxUnlocked < MAX_ASCENSION_LEVEL
        ? ` Slay a Wave 5+ Boss at ASC ${maxUnlocked} to unlock ASC ${maxUnlocked + 1}.`
        : ' Maximum Citadel Ascension unlocked!';
    const fullAscDesc = `${getAscensionDescription(level)}${unlockHint}`;
    ascDesc.textContent = fullAscDesc;
    ascDesc.title = fullAscDesc;

    const daily = getDailyChallengeSeed();
    dailySeedLabel.textContent = `DAILY ${daily.dateKey} · #${daily.seed}`;
    btnDailyRun.classList.toggle('active', dailyRunEnabled);
    btnDailyRun.setAttribute('aria-pressed', String(dailyRunEnabled));
    dailyStatePill.textContent = dailyRunEnabled ? 'ACTIVE' : 'OFF';

    const todayRec = metaState.dailyRecords[daily.dateKey];
    dailyBestLabel.textContent = todayRec
      ? `Today's Best: Wave ${todayRec.bestWave} · ${formatTime(todayRec.bestTimeSec)}s · ${todayRec.bestKills} Slain`
      : 'Deterministic daily siege seed · +80g Milestone';
  };

  const renderBiomeButtons = (): void => {
    siegeHeroSlot.innerHTML = '';
    biomeButtonsContainer.innerHTML = '';

    LANDSCAPE_BIOMES.forEach((biome, idx) => {
      const firstStage = biome.stages[0]!;
      const isSiege = biome.mode === 'creatures';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `biome-option-${biome.id}`;
      btn.className = `biome-option${isSiege ? ' featured-siege' : ' minigame-option'}${idx === selectedBiomeIndex ? ' selected' : ''}`;
      btn.style.setProperty('--option-accent', isSiege ? '#ff8a36' : firstStage.palette.uiAccent);

      const thumb = document.createElement('img');
      thumb.className = 'biome-thumb';
      thumb.alt = biome.name;
      let cachedThumb = biomeThumbCache.get(biome.id);
      if (cachedThumb === undefined) {
        const propSprite = isSiege
          ? previewCreatures.getFrame('boss_goblin_king', 0)
          : previewAtlas.getStageSprites(firstStage).wallProps[0];
        cachedThumb = propSprite ? propSprite.toDataURL() : '';
        biomeThumbCache.set(biome.id, cachedThumb);
      }
      if (cachedThumb) {
        thumb.src = cachedThumb;
      }

      const body = document.createElement('span');
      body.className = 'biome-option-body';
      const metaText = isSiege
        ? '12 Monsters · 4 Siege Bosses (Wave 5, 10, 15, 20) · 26 Boons & Evolutions'
        : `${biome.difficultyLabel} · ${biome.stages.length} Stages`;
      body.innerHTML = `
        <span class="biome-option-name">${biome.name}</span>
        <span class="biome-option-meta">${metaText}</span>
      `;

      btn.appendChild(thumb);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        selectedBiomeIndex = idx;
        if (!isSiege) {
          dailyRunEnabled = false;
        }
        const endless = isSiege ? false : toggleEndless.checked;
        engine.setStartBiome(selectedBiomeIndex, endless);
        renderBiomeButtons();
        renderAscensionAndDaily();
        syncPlayButtonText();
      });

      if (isSiege) {
        siegeHeroSlot.appendChild(btn);
      } else {
        biomeButtonsContainer.appendChild(btn);
      }
    });
  };

  const renderArmory = (): void => {
    const totalRanks = getTotalArmoryRanks(metaState);
    armoryTotalRanks.textContent = `${totalRanks} RANK${totalRanks === 1 ? '' : 'S'}`;
    btnArmoryRefund.disabled = totalRanks === 0;

    armoryGrid.innerHTML = '';
    for (const upgrade of ARMORY_UPGRADES) {
      const rank = metaState.armoryRanks[upgrade.id] ?? 0;
      const nextCost = getArmoryNextCost(metaState, upgrade.id);
      const isMaxed = nextCost === null;
      const canAfford = !isMaxed && metaState.gold >= nextCost;

      const card = document.createElement('div');
      card.className = `armory-card${isMaxed ? ' maxed' : ''}`;
      card.style.setProperty('--upgrade-accent', upgrade.accent);

      const pipsHtml = Array.from({ length: upgrade.maxRank }, (_, i) => {
        return `<span class="rank-pip${i < rank ? ' filled' : ''}"></span>`;
      }).join('');

      card.innerHTML = `
        <div class="armory-top">
          <strong class="armory-name">${upgrade.name}</strong>
          <span class="armory-rank-text mono">${rank} / ${upgrade.maxRank}</span>
        </div>
        <p class="armory-desc">${upgrade.description}</p>
        <div class="armory-bottom">
          <div class="rank-pips" aria-label="Rank ${rank} of ${upgrade.maxRank}">${pipsHtml}</div>
        </div>
      `;

      const bottom = card.querySelector('.armory-bottom')!;
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.id = `btn-buy-${upgrade.id}`;
      buyBtn.className = `btn-buy-upgrade${isMaxed ? ' is-maxed' : canAfford ? ' can-afford' : ''}`;
      buyBtn.textContent = isMaxed ? 'MAXED' : `BUY · ${nextCost}g`;
      buyBtn.disabled = isMaxed || !canAfford;

      if (!isMaxed) {
        buyBtn.addEventListener('click', () => {
          const res = buyArmoryUpgrade(metaState, upgrade.id);
          if (res.ok) {
            commitMetaState(res.state, true);
          }
        });
      }

      bottom.appendChild(buyBtn);
      armoryGrid.appendChild(card);
    }
  };

  const renderBestiary = (): void => {
    const discovered = getDiscoveredSpeciesCount(metaState);
    bestiaryProgress.textContent = `${discovered} / ${BESTIARY_ENTRIES.length} DISCOVERED · ${metaState.totalKills} SLAIN`;
    bestiaryGrid.innerHTML = '';

    for (const entry of BESTIARY_ENTRIES) {
      const slainCount = metaState.bestiaryKills[entry.kind] ?? 0;
      const isDiscovered = slainCount > 0;

      const card = document.createElement('div');
      card.className = `bestiary-card${entry.isBoss ? ' bestiary-boss' : ''}${!isDiscovered ? ' undiscovered' : ''}`;

      const portraitWrap = document.createElement('div');
      portraitWrap.className = 'bestiary-portrait-wrap';
      const portraitCanvas = createPixelPreviewCanvas(
        previewCreatures.getFrame(entry.kind, 0),
        64,
        'bestiary-canvas',
        isDiscovered ? entry.name : 'Undiscovered Monster',
      );
      portraitWrap.appendChild(portraitCanvas);

      const body = document.createElement('div');
      body.className = 'bestiary-body';
      body.innerHTML = `
        <div class="bestiary-head">
          <strong class="bestiary-name">${isDiscovered ? entry.name : '???'}</strong>
          <span class="bestiary-slain${isDiscovered ? '' : ' is-undiscovered'}">${
            isDiscovered ? `SLAIN ${slainCount}` : 'UNDISCOVERED'
          }</span>
        </div>
        <div class="bestiary-tags">
          <span class="role-badge role-${entry.role}">${entry.role}</span>
          <span class="bestiary-tier">${entry.tierLabel}</span>
        </div>
        <p class="bestiary-note">${
          isDiscovered
            ? entry.abilityNote
            : `Encounter & slay in ${entry.tierLabel} to reveal combat lore.`
        }</p>
      `;

      card.appendChild(portraitWrap);
      card.appendChild(body);
      bestiaryGrid.appendChild(card);
    }
  };

  const renderGrimoire = (): void => {
    grimoireClasses.innerHTML = '';
    for (const hero of HERO_CLASSES) {
      const card = document.createElement('div');
      card.className = 'grimoire-class-card';
      card.style.setProperty('--hero-accent', hero.accent);

      const head = document.createElement('div');
      head.className = 'grimoire-class-head';
      const portrait = createPixelPreviewCanvas(
        previewSprites.getFrame('run0', hero.id),
        48,
        'grimoire-class-sprite',
        hero.name,
      );
      const meta = document.createElement('div');
      meta.className = 'grimoire-class-meta';
      meta.innerHTML = `
        <div class="grimoire-class-title-row">
          <strong class="grimoire-class-name">${hero.name}</strong>
          <span class="hero-role-badge">${hero.role}</span>
        </div>
        <span class="grimoire-class-passive"><strong>${hero.passiveName}:</strong> ${hero.passiveDesc}</span>
      `;
      head.appendChild(portrait);
      head.appendChild(meta);

      const list = document.createElement('div');
      list.className = 'grimoire-class-skills';
      list.innerHTML = hero.abilities
        .map(
          (ab) => `
            <div class="grimoire-skill-row" style="--kit-accent:${ab.accent}">
              <kbd class="grimoire-skill-key">${ab.key}</kbd>
              <div class="grimoire-skill-body">
                <strong class="grimoire-skill-name">${ab.name}</strong>
                <span class="grimoire-skill-desc">${ab.shortDesc}</span>
              </div>
            </div>
          `,
        )
        .join('');

      card.appendChild(head);
      card.appendChild(list);
      grimoireClasses.appendChild(card);
    }

    grimoireEvolutions.innerHTML = '';
    for (const evo of getEvolutionBoons()) {
      const card = document.createElement('div');
      card.className = 'evo-guide-card';
      card.style.setProperty('--evo-accent', evo.accent);

      const reqHtml = (evo.requires ?? [])
        .map((req) => {
          const def = getBoonById(req.id);
          return `<span class="evo-req-chip">${def?.name ?? req.id} LV ${req.minRank}+</span>`;
        })
        .join('');

      card.innerHTML = `
        <div class="evo-guide-head">
          <strong class="evo-guide-name">${evo.name}</strong>
          <span class="evo-guide-badge">★ EVOLUTION</span>
        </div>
        <p class="evo-guide-desc">${evo.description}</p>
        <div class="evo-reqs">${reqHtml}</div>
      `;
      grimoireEvolutions.appendChild(card);
    }
  };

  const renderAchievements = (): void => {
    const unlockedSet = new Set<AchievementId>(metaState.unlockedAchievements);

    lifeRuns.textContent = String(metaState.totalRuns);
    lifeKills.textContent = String(metaState.totalKills);
    lifeWave.textContent = metaState.bestWave > 0 ? `Wave ${metaState.bestWave}` : '—';
    lifeBosses.textContent = String(metaState.totalBossesSlain);
    lifeAchCount.textContent = `${unlockedSet.size} / ${ACHIEVEMENTS.length}`;

    achievementsGrid.innerHTML = '';
    for (const ach of ACHIEVEMENTS) {
      const unlocked = unlockedSet.has(ach.id);
      const card = document.createElement('div');
      card.className = `ach-card${unlocked ? ' unlocked' : ''}`;
      card.innerHTML = `
        <span class="ach-icon" aria-hidden="true">${ach.icon}</span>
        <div class="ach-body">
          <div class="ach-head">
            <strong class="ach-name">${ach.name}</strong>
            <span class="ach-gold">+${ach.rewardGold}g</span>
          </div>
          <p class="ach-desc">${ach.description}</p>
          <span class="ach-status">${unlocked ? '✓ UNLOCKED' : getAchievementProgressText(ach.id, metaState)}</span>
        </div>
      `;
      achievementsGrid.appendChild(card);
    }
  };

  const refreshAllHubViews = (): void => {
    renderHubBadges();
    renderSkinButtons();
    renderAscensionAndDaily();
    renderBiomeButtons();
    renderArmory();
    renderBestiary();
    renderAchievements();
    syncPlayButtonText();
  };

  // Initial Engine Setup
  engine.setBestTime(storedBestTime);
  engine.setAdventurerSkin(selectedSkin);
  engine.setStartBiome(selectedBiomeIndex, false);
  syncMetaToEngine();
  renderGrimoire();
  refreshAllHubViews();
  setActiveTab(activeTab);

  // Hub Controls & Listeners
  btnAscDec.addEventListener('click', () => {
    const next = setSelectedAscension(metaState, metaState.selectedAscension - 1);
    if (next !== metaState) {
      commitMetaState(next, false);
    }
  });

  btnAscInc.addEventListener('click', () => {
    const next = setSelectedAscension(metaState, metaState.selectedAscension + 1);
    if (next !== metaState) {
      commitMetaState(next, false);
    }
  });

  btnDailyRun.addEventListener('click', () => {
    dailyRunEnabled = !dailyRunEnabled;
    if (dailyRunEnabled) {
      selectedBiomeIndex = siegeIndex;
      engine.setStartBiome(selectedBiomeIndex, false);
    }
    renderBiomeButtons();
    renderAscensionAndDaily();
    syncPlayButtonText();
  });

  btnArmoryRefund.addEventListener('click', () => {
    if (getTotalArmoryRanks(metaState) === 0) return;
    const refunded = refundAllArmoryUpgrades(metaState);
    commitMetaState(refunded, false);
  });

  toggleEndless.addEventListener('change', () => {
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    engine.setStartBiome(
      selectedBiomeIndex,
      selected?.mode === 'creatures' ? false : toggleEndless.checked,
    );
  });

  const syncAiLabel = (): void => {
    const active = engine.isAutopilot();
    btnAi.textContent = active ? 'AI: ON' : 'AI: OFF';
    btnAi.classList.toggle('active', active);
    btnAi.setAttribute('aria-pressed', String(active));
  };

  const startConfiguredRun = (useDaily: boolean): void => {
    syncMetaToEngine();
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    const isSiege = selected?.mode === 'creatures';
    engine.setStartBiome(selectedBiomeIndex, isSiege ? false : toggleEndless.checked);
    engine.setAdventurerSkin(selectedSkin);

    if (useDaily && isSiege) {
      const daily = getDailyChallengeSeed();
      activeRunIsDaily = true;
      activeRunDailyDateKey = daily.dateKey;
      engine.startRun(daily.seed);
    } else {
      activeRunIsDaily = false;
      activeRunDailyDateKey = '';
      engine.startRun();
    }
  };

  const launchCurrentSelection = (autopilot: boolean): void => {
    engine.setAutopilot(autopilot);
    syncAiLabel();
    startConfiguredRun(dailyRunEnabled);
  };

  btnPlay.addEventListener('click', () => {
    btnPlay.blur();
    launchCurrentSelection(false);
  });
  btnWatchAi.addEventListener('click', () => {
    btnWatchAi.blur();
    launchCurrentSelection(true);
  });

  btnAi.addEventListener('click', () => {
    btnAi.blur();
    engine.toggleAutopilot();
    syncAiLabel();
  });

  btnBoonReroll.addEventListener('click', () => {
    btnBoonReroll.blur();
    engine.rerollBoons();
  });

  btnRetry.addEventListener('click', () => {
    btnRetry.blur();
    startConfiguredRun(activeRunIsDaily);
  });
  btnResume.addEventListener('click', () => {
    btnResume.blur();
    engine.resume();
  });
  btnRestartPause.addEventListener('click', () => {
    btnRestartPause.blur();
    startConfiguredRun(activeRunIsDaily);
  });
  btnMenuPause.addEventListener('click', () => {
    btnMenuPause.blur();
    engine.returnToTitle();
  });
  btnMenuGameOver.addEventListener('click', () => {
    btnMenuGameOver.blur();
    engine.returnToTitle();
  });
  btnPause.addEventListener('click', () => {
    btnPause.blur();
    engine.togglePause();
  });

  btnFireball.addEventListener('click', () => {
    btnFireball.blur();
    engine.castFireball();
  });
  btnFrostNova.addEventListener('click', () => {
    btnFrostNova.blur();
    engine.castFrostNova();
  });
  btnDash.addEventListener('click', () => {
    btnDash.blur();
    engine.castArcaneDash();
  });
  btnLightning.addEventListener('click', () => {
    btnLightning.blur();
    engine.castChainLightning();
  });

  const syncMuteLabel = (): void => {
    btnMute.textContent = engine.isMuted() ? 'Sound Off' : 'Sound On';
  };

  btnMute.addEventListener('click', () => {
    btnMute.blur();
    engine.toggleMute();
    syncMuteLabel();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyM') {
      queueMicrotask(syncMuteLabel);
    } else if (e.code === 'KeyB') {
      engine.toggleAutopilot();
      syncAiLabel();
    } else if (e.code === 'KeyF') {
      showPerf = !showPerf;
      perfPill.classList.toggle('hidden', !showPerf);
    }
  });

  window.addEventListener('resize', positionRadialAbilityBar);
  syncAiLabel();
  engine.mount();
  positionRadialAbilityBar();
}

bootstrap();
