import './styles.css';
import { GE1Engine } from './engine/engine';
import type {
  AdventurerSkin,
  EngineEvent,
  GamePhase,
  PerformanceMetrics,
  SimulationSnapshot,
} from './engine/core/types';
import { CreatureSpriteBank } from './engine/render/creatures';
import { StageSpriteAtlas } from './engine/render/pixelCompiler';
import { AdventurerSpriteBank } from './engine/render/sprite';
import { LANDSCAPE_BIOMES } from './game/biomes';
import { createDefaultGameConfig } from './game/config';

const BEST_TIME_STORAGE_KEY = 'ge1_wildward_best_time_sec';

const SKIN_OPTIONS: readonly { id: AdventurerSkin; label: string; meta: string }[] = [
  { id: 'master_wizard', label: 'Master Wizard', meta: 'Red Fireball' },
  { id: 'elder_witch', label: 'Elder Witch', meta: 'Green Fireball' },
];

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

function bootstrap(): void {
  const canvas = requireEl<HTMLCanvasElement>('game-canvas');
  const hud = requireEl<HTMLElement>('hud');
  const hudBiomeName = requireEl<HTMLElement>('hud-biome-name');
  const hudTierLabel = requireEl<HTMLElement>('hud-tier-label');
  const hudStageLabel = requireEl<HTMLElement>('hud-stage-label');
  const hudBiomeProgress = requireEl<HTMLElement>('hud-biome-progress');
  const hudTimer = requireEl<HTMLElement>('hud-timer');
  const hudBestTime = requireEl<HTMLElement>('hud-best-time');
  const btnAi = requireEl<HTMLButtonElement>('btn-ai');
  const btnMute = requireEl<HTMLButtonElement>('btn-mute');
  const btnPause = requireEl<HTMLButtonElement>('btn-pause');

  const hudFireball = requireEl<HTMLElement>('hud-fireball');
  const btnFireball = requireEl<HTMLButtonElement>('btn-fireball');
  const fireballPips = requireEl<HTMLElement>('fireball-pips');
  const fireballCount = requireEl<HTMLElement>('fireball-count');

  const perfPill = requireEl<HTMLElement>('perf-pill');
  const perfText = requireEl<HTMLElement>('perf-text');

  const biomeToast = requireEl<HTMLElement>('biome-toast');
  const biomeToastKicker = requireEl<HTMLElement>('biome-toast-kicker');
  const biomeToastTitle = requireEl<HTMLElement>('biome-toast-title');

  const overlayTitle = requireEl<HTMLElement>('overlay-title');
  const overlayPause = requireEl<HTMLElement>('overlay-pause');
  const pauseStageDesc = requireEl<HTMLElement>('pause-stage-desc');
  const overlayGameOver = requireEl<HTMLElement>('overlay-gameover');
  const skinButtonsContainer = requireEl<HTMLElement>('skin-buttons');
  const biomeButtonsContainer = requireEl<HTMLElement>('biome-buttons');
  const toggleEndless = requireEl<HTMLInputElement>('toggle-endless');

  const btnPlay = requireEl<HTMLButtonElement>('btn-play');
  const btnWatchAi = requireEl<HTMLButtonElement>('btn-watch-ai');
  const btnResume = requireEl<HTMLButtonElement>('btn-resume');
  const btnRestartPause = requireEl<HTMLButtonElement>('btn-restart-pause');
  const btnMenuPause = requireEl<HTMLButtonElement>('btn-menu-pause');
  const btnRetry = requireEl<HTMLButtonElement>('btn-retry');
  const btnMenuGameOver = requireEl<HTMLButtonElement>('btn-menu-gameover');

  const gameoverRecord = requireEl<HTMLElement>('gameover-record');
  const gameoverBiome = requireEl<HTMLElement>('gameover-biome');
  const statTime = requireEl<HTMLElement>('stat-time');
  const statBest = requireEl<HTMLElement>('stat-best');
  const statTier = requireEl<HTMLElement>('stat-tier');
  const statWalls = requireEl<HTMLElement>('stat-walls');
  const touchHint = requireEl<HTMLElement>('touch-hint');

  const previewSprites = new AdventurerSpriteBank();
  const previewCreatures = new CreatureSpriteBank();
  const previewAtlas = new StageSpriteAtlas();
  previewAtlas.precompileBiomes(LANDSCAPE_BIOMES);

  let selectedBiomeIndex = 0;
  let selectedSkin: AdventurerSkin = 'master_wizard';
  let storedBestTime = loadBestTime();
  let runBeatRecord = false;
  let lastRenderedPhase: GamePhase | null = null;
  let lastFireballCharges = -1;
  let lastAccent = '';
  let toastTimeout: number | null = null;
  let showPerf = true;

  const config = createDefaultGameConfig();

  const renderFireballPips = (charges: number, maxCharges: number): void => {
    fireballPips.innerHTML = '';
    for (let i = 0; i < maxCharges; i++) {
      const pip = document.createElement('span');
      pip.className = `fireball-pip${i >= charges ? ' spent' : ''}`;
      fireballPips.appendChild(pip);
    }
    fireballCount.textContent = `${charges}/${maxCharges}`;
    btnFireball.disabled = charges <= 0;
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
    }, 2200);
  };

  const handleEvent = (event: EngineEvent): void => {
    if (event.type === 'run_started') {
      runBeatRecord = false;
    } else if (event.type === 'stage_changed') {
      const isSiege = event.biomeId === 'monster_siege';
      showBanner(`${isSiege ? 'WAVE' : 'STAGE'} ${event.stageIndex + 1} / 5 · +1 FIREBALL`, event.stageName);
    } else if (event.type === 'biome_changed') {
      const next = LANDSCAPE_BIOMES.find((b) => b.id === event.toBiomeId);
      if (next) {
        showBanner(`NEW REALM · ${next.difficultyLabel.toUpperCase()} · +2 FIREBALLS`, next.name);
      }
    } else if (event.type === 'player_hit') {
      if (event.elapsedSec > storedBestTime) {
        storedBestTime = event.elapsedSec;
        runBeatRecord = true;
        saveBestTime(storedBestTime);
      }
    }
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

    hudTimer.textContent = formatTime(snapshot.elapsedSec);
    hudBestTime.textContent = formatTime(Math.max(storedBestTime, snapshot.bestTimeSec));
    hudBiomeName.textContent = snapshot.biome.name;
    const isCreatureMode = snapshot.biome.mode === 'creatures';
    hudTierLabel.textContent = isCreatureMode
      ? `${snapshot.biome.difficultyLabel} · 360° Horde`
      : `${snapshot.biome.difficultyLabel} · T${snapshot.mazeTier}`;
    hudStageLabel.textContent = `${isCreatureMode ? 'Wave' : 'Stage'} ${snapshot.stageIndex + 1}/${snapshot.biome.stages.length} · ${snapshot.stage.name}`;
    hudBiomeProgress.style.width = `${Math.round(snapshot.stageProgress * 100)}%`;

    hudFireball.classList.toggle('witchfire', snapshot.player.skin === 'elder_witch');

    if (snapshot.fireballCharges !== lastFireballCharges) {
      lastFireballCharges = snapshot.fireballCharges;
      renderFireballPips(snapshot.fireballCharges, snapshot.maxFireballCharges);
    }

    if (snapshot.phase !== lastRenderedPhase) {
      lastRenderedPhase = snapshot.phase;
      const inRun = snapshot.phase === 'playing' || snapshot.phase === 'paused';

      hud.classList.toggle('hidden', !inRun);
      hudFireball.classList.toggle('hidden', !inRun);
      overlayTitle.classList.toggle('hidden', snapshot.phase !== 'title');
      overlayPause.classList.toggle('hidden', snapshot.phase !== 'paused');
      overlayGameOver.classList.toggle('hidden', snapshot.phase !== 'gameover');

      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      touchHint.classList.toggle('hidden', !(isTouch && snapshot.phase === 'playing'));

      if (snapshot.phase === 'paused') {
        pauseStageDesc.textContent = `${snapshot.biome.name} — ${snapshot.stage.name}`;
      }

      if (snapshot.phase === 'gameover') {
        gameoverRecord.classList.toggle('hidden', !runBeatRecord);
        gameoverBiome.textContent = `${snapshot.biome.name} · ${snapshot.stage.name}`;
        statTime.textContent = `${formatTime(snapshot.elapsedSec)}s`;
        statBest.textContent = `${formatTime(Math.max(storedBestTime, snapshot.bestTimeSec))}s`;
        statTier.textContent = `${snapshot.stageIndex + 1} / ${snapshot.biome.stages.length}`;
        statWalls.textContent = String(snapshot.wallsCleared);
      }
    }
  };

  const engine = new GE1Engine(canvas, config, {
    onSnapshot: handleSnapshot,
    onEvent: handleEvent,
  });

  engine.setBestTime(storedBestTime);
  engine.setAdventurerSkin(selectedSkin);

  const renderSkinButtons = (): void => {
    skinButtonsContainer.innerHTML = '';
    for (const option of SKIN_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `skin-option-${option.id}`;
      btn.className = `skin-option${option.id === selectedSkin ? ' selected' : ''}`;

      const thumb = document.createElement('img');
      thumb.className = 'skin-preview';
      thumb.alt = option.label;
      thumb.src = previewSprites.getFrame('run0', option.id).toDataURL();

      const body = document.createElement('span');
      body.className = 'skin-option-body';

      const label = document.createElement('span');
      label.className = 'skin-option-name';
      label.textContent = option.label;

      const meta = document.createElement('span');
      meta.className = `skin-option-meta ${option.id === 'elder_witch' ? 'green-fire' : 'red-fire'}`;
      meta.textContent = option.meta;

      body.appendChild(label);
      body.appendChild(meta);
      btn.appendChild(thumb);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        selectedSkin = option.id;
        engine.setAdventurerSkin(selectedSkin);
        renderSkinButtons();
      });

      skinButtonsContainer.appendChild(btn);
    }
  };

  const renderBiomeButtons = (): void => {
    biomeButtonsContainer.innerHTML = '';
    LANDSCAPE_BIOMES.forEach((biome, idx) => {
      const firstStage = biome.stages[0]!;
      const isSiege = biome.mode === 'creatures';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `biome-option-${biome.id}`;
      btn.className = `biome-option${isSiege ? ' featured-siege' : ''}${idx === selectedBiomeIndex ? ' selected' : ''}`;
      btn.style.setProperty('--option-accent', isSiege ? '#ff8a36' : firstStage.palette.uiAccent);

      const propSprite = isSiege
        ? previewCreatures.getFrame('dragon', 0)
        : previewAtlas.getStageSprites(firstStage).wallProps[0];
      const thumb = document.createElement('img');
      thumb.className = 'biome-thumb';
      thumb.alt = biome.name;
      if (propSprite) {
        thumb.src = propSprite.toDataURL();
      }

      const body = document.createElement('span');
      body.className = 'biome-option-body';
      const metaText = isSiege
        ? `360° Creature Horde · Goblins → Skeletons → Orcs → Dark Knights → Dragons`
        : `${biome.difficultyLabel} · ${biome.stages.length} Stages · ${biome.bpm} BPM`;
      body.innerHTML = `
        <span class="biome-option-name">${biome.name}</span>
        <span class="biome-option-meta">${metaText}</span>
      `;

      btn.appendChild(thumb);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        selectedBiomeIndex = idx;
        engine.setStartBiome(selectedBiomeIndex, toggleEndless.checked);
        renderBiomeButtons();
      });

      biomeButtonsContainer.appendChild(btn);
    });
  };

  renderSkinButtons();
  renderBiomeButtons();

  toggleEndless.addEventListener('change', () => {
    engine.setStartBiome(selectedBiomeIndex, toggleEndless.checked);
  });

  const syncAiLabel = (): void => {
    const active = engine.isAutopilot();
    btnAi.textContent = active ? 'AI: ON' : 'AI: OFF';
    btnAi.classList.toggle('active', active);
    btnAi.setAttribute('aria-pressed', String(active));
  };

  btnPlay.addEventListener('click', () => {
    engine.setAutopilot(false);
    syncAiLabel();
    engine.setStartBiome(selectedBiomeIndex, toggleEndless.checked);
    engine.setAdventurerSkin(selectedSkin);
    engine.startRun();
  });

  btnWatchAi.addEventListener('click', () => {
    engine.setAutopilot(true);
    syncAiLabel();
    engine.setStartBiome(selectedBiomeIndex, toggleEndless.checked);
    engine.setAdventurerSkin(selectedSkin);
    engine.startRun();
  });

  btnAi.addEventListener('click', () => {
    engine.toggleAutopilot();
    syncAiLabel();
  });

  btnRetry.addEventListener('click', () => {
    engine.startRun();
  });

  btnResume.addEventListener('click', () => {
    engine.resume();
  });

  btnRestartPause.addEventListener('click', () => {
    engine.startRun();
  });

  btnMenuPause.addEventListener('click', () => {
    engine.returnToTitle();
  });

  btnMenuGameOver.addEventListener('click', () => {
    engine.returnToTitle();
  });

  btnPause.addEventListener('click', () => {
    engine.togglePause();
  });

  btnFireball.addEventListener('click', () => {
    engine.castFireball();
  });

  const syncMuteLabel = (): void => {
    btnMute.textContent = engine.isMuted() ? 'Sound Off' : 'Sound On';
  };

  btnMute.addEventListener('click', () => {
    engine.toggleMute();
    syncMuteLabel();
  });

  window.addEventListener('keydown', (e) => {
    if (!e.repeat && e.code === 'KeyM') {
      queueMicrotask(syncMuteLabel);
    } else if (!e.repeat && e.code === 'KeyB') {
      engine.toggleAutopilot();
      syncAiLabel();
    } else if (!e.repeat && e.code === 'KeyF') {
      showPerf = !showPerf;
      perfPill.classList.toggle('hidden', !showPerf);
    }
  });

  syncAiLabel();
  engine.mount();
}

bootstrap();
