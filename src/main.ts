import './styles.css';
import { GE1Engine } from './engine/engine';
import type {
  AdventurerSkin,
  BoonDefinition,
  BoonId,
  EngineEvent,
  GamePhase,
  PerformanceMetrics,
  SimulationSnapshot,
} from './engine/core/types';
import { CreatureSpriteBank } from './engine/render/creatures';
import { StageSpriteAtlas } from './engine/render/pixelCompiler';
import { AdventurerSpriteBank } from './engine/render/sprite';
import { LANDSCAPE_BIOMES } from './game/biomes';
import { getBoonById } from './game/boons';
import { createDefaultGameConfig } from './game/config';

const BEST_TIME_STORAGE_KEY = 'ge1_wildward_best_time_sec';

const SKIN_OPTIONS: readonly { id: AdventurerSkin; label: string; meta: string }[] = [
  { id: 'master_wizard', label: 'Master Wizard', meta: 'Red Fire · Gold Storm' },
  { id: 'elder_witch', label: 'Elder Witch', meta: 'Green Fire · Hex Storm' },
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
  const hudKills = requireEl<HTMLElement>('hud-kills');
  const hudBiomeProgress = requireEl<HTMLElement>('hud-biome-progress');
  const hudTimer = requireEl<HTMLElement>('hud-timer');
  const hudHearts = requireEl<HTMLElement>('hud-hearts');
  const hudBestTime = requireEl<HTMLElement>('hud-best-time');
  const btnAi = requireEl<HTMLButtonElement>('btn-ai');
  const btnMute = requireEl<HTMLButtonElement>('btn-mute');
  const btnPause = requireEl<HTMLButtonElement>('btn-pause');

  const hudAbilities = requireEl<HTMLElement>('hud-fireball');
  const btnFireball = requireEl<HTMLButtonElement>('btn-fireball');
  const fireballPips = requireEl<HTMLElement>('fireball-pips');
  const fireballCount = requireEl<HTMLElement>('fireball-count');
  const btnFrostNova = requireEl<HTMLButtonElement>('btn-frost-nova');
  const frostStatus = requireEl<HTMLElement>('frost-status');
  const btnDash = requireEl<HTMLButtonElement>('btn-dash');
  const dashStatus = requireEl<HTMLElement>('dash-status');
  const btnLightning = requireEl<HTMLButtonElement>('btn-lightning');
  const lightningStatus = requireEl<HTMLElement>('lightning-status');

  const perfPill = requireEl<HTMLElement>('perf-pill');
  const perfText = requireEl<HTMLElement>('perf-text');

  const biomeToast = requireEl<HTMLElement>('biome-toast');
  const biomeToastKicker = requireEl<HTMLElement>('biome-toast-kicker');
  const biomeToastTitle = requireEl<HTMLElement>('biome-toast-title');

  const overlayTitle = requireEl<HTMLElement>('overlay-title');
  const overlayBoon = requireEl<HTMLElement>('overlay-boon');
  const boonCardsContainer = requireEl<HTMLElement>('boon-cards');
  const boonBuildStrip = requireEl<HTMLElement>('boon-build-strip');
  const overlayPause = requireEl<HTMLElement>('overlay-pause');
  const pauseStageDesc = requireEl<HTMLElement>('pause-stage-desc');
  const overlayGameOver = requireEl<HTMLElement>('overlay-gameover');
  const skinButtonsContainer = requireEl<HTMLElement>('skin-buttons');
  const siegeHeroSlot = requireEl<HTMLElement>('siege-hero-slot');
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
  const statTierLabel = requireEl<HTMLElement>('stat-tier-label');
  const statTier = requireEl<HTMLElement>('stat-tier');
  const statWallsLabel = requireEl<HTMLElement>('stat-walls-label');
  const statWalls = requireEl<HTMLElement>('stat-walls');
  const touchHint = requireEl<HTMLElement>('touch-hint');

  const previewSprites = new AdventurerSpriteBank();
  const previewCreatures = new CreatureSpriteBank();
  const previewAtlas = new StageSpriteAtlas();
  previewAtlas.precompileBiomes(LANDSCAPE_BIOMES);

  // Default to Monster Siege (the main 360° roguelike creature campaign)
  const siegeIndex = Math.max(
    0,
    LANDSCAPE_BIOMES.findIndex((b) => b.mode === 'creatures'),
  );
  let selectedBiomeIndex = siegeIndex;
  let selectedSkin: AdventurerSkin = 'master_wizard';
  let storedBestTime = loadBestTime();
  let runBeatRecord = false;
  let lastRenderedPhase: GamePhase | null = null;
  let lastFireballKey = '';
  let lastHeartsKey = '';
  let lastAccent = '';
  let toastTimeout: number | null = null;
  let showPerf = true;

  const config = createDefaultGameConfig();

  const renderHearts = (hp: number, maxHp: number, hasShield: boolean): void => {
    const key = `${hp}/${maxHp}/${hasShield ? 1 : 0}`;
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
    hudHearts.setAttribute('aria-label', `${hp} of ${maxHp} hearts${hasShield ? ' plus Arcane Aegis shield' : ''}`);
  };

  const renderFireballPips = (charges: number, maxCharges: number): void => {
    const key = `${charges}/${maxCharges}`;
    if (key === lastFireballKey) return;
    lastFireballKey = key;

    fireballPips.innerHTML = '';
    const visiblePips = Math.min(maxCharges, 7);
    for (let i = 0; i < visiblePips; i++) {
      const pip = document.createElement('span');
      pip.className = `fireball-pip${i >= charges ? ' spent' : ''}`;
      fireballPips.appendChild(pip);
    }
    fireballCount.textContent = `${charges}/${maxCharges}`;
    btnFireball.disabled = charges <= 0;
  };

  const syncCooldownBtn = (btn: HTMLButtonElement, labelEl: HTMLElement, cd: number): void => {
    const ready = cd <= 0.05;
    btn.disabled = !ready;
    labelEl.textContent = ready ? 'READY' : `${cd.toFixed(1)}s`;
    labelEl.classList.toggle('ready', ready);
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

  const renderBoonCards = (options: readonly BoonDefinition[], activeBoons: readonly BoonId[]): void => {
    const rankCounts = new Map<BoonId, number>();
    for (const id of activeBoons) {
      rankCounts.set(id, (rankCounts.get(id) ?? 0) + 1);
    }

    boonCardsContainer.innerHTML = '';
    options.forEach((boon, idx) => {
      const currentRank = rankCounts.get(boon.id) ?? 0;
      const rankLabel =
        boon.maxRank > 0
          ? currentRank === 0
            ? `NEW · LV 1/${boon.maxRank}`
            : `LV ${currentRank} → LV ${currentRank + 1}/${boon.maxRank}`
          : boon.id === 'aegis'
            ? 'WARD'
            : 'INSTANT';

      const card = document.createElement('button');
      card.type = 'button';
      card.id = `boon-choice-${idx}`;
      card.className = 'boon-card';
      card.style.setProperty('--boon-accent', boon.accent);
      card.innerHTML = `
        <span class="boon-top">
          <span class="boon-tag">${boon.tag}</span>
          <kbd class="boon-key">${idx + 1}</kbd>
        </span>
        <strong class="boon-name">${boon.name}</strong>
        <span class="boon-rank">${rankLabel}</span>
        <span class="boon-desc">${boon.description}</span>
      `;
      card.addEventListener('click', () => {
        engine.pickBoon(idx);
      });
      boonCardsContainer.appendChild(card);
    });

    // Show accumulated upgrades so every selection feels like it stacks onto your build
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
            return `<span class="build-chip" style="--chip-accent:${def.accent}">${def.name} <strong>LV ${rank}</strong></span>`;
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
      activeBoonCounts = new Map();
    } else if (event.type === 'stage_changed') {
      const isSiege = event.biomeId === 'monster_siege';
      if (isSiege) {
        const waveNum = event.waveNumber ?? event.stageIndex + 1;
        const tier = event.siegeTier ?? 1;
        const isNewEra = waveNum > 1 && (waveNum - 1) % 5 === 0;
        const kicker = isNewEra
          ? `WAVE ${waveNum} · TIER ${tier} ${getSiegeTierTitle(tier).toUpperCase()}!`
          : `WAVE ${waveNum} · +1 FIREBALL`;
        showBanner(kicker, event.stageName);
      } else {
        showBanner(`STAGE ${event.stageIndex + 1} / 5 · +1 FIREBALL`, event.stageName);
      }
    } else if (event.type === 'biome_changed') {
      const next = LANDSCAPE_BIOMES.find((b) => b.id === event.toBiomeId);
      if (next) {
        showBanner(`NEW REALM · ${next.difficultyLabel.toUpperCase()} · +2 FIREBALLS`, next.name);
      }
    } else if (event.type === 'player_damaged') {
      showBanner('HIT TAKEN', `${event.hp} / ${event.maxHp} HEARTS LEFT`);
    } else if (event.type === 'shield_broken') {
      showBanner('ARCANE AEGIS', 'HIT ABSORBED!');
    } else if (event.type === 'boon_picked') {
      const nextRank = (activeBoonCounts.get(event.boon.id) ?? 0) + 1;
      activeBoonCounts.set(event.boon.id, nextRank);
      const rankSuffix = event.boon.maxRank > 0 ? ` · LV ${nextRank}` : '';
      showBanner(`UPGRADE · ${event.boon.tag}`, `${event.boon.name}${rankSuffix}`);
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

    const isCreatureMode = snapshot.biome.mode === 'creatures';
    hudTimer.textContent = formatTime(snapshot.elapsedSec);
    hudBestTime.textContent = formatTime(Math.max(storedBestTime, snapshot.bestTimeSec));
    hudBiomeName.textContent = snapshot.biome.name;
    hudTierLabel.textContent = isCreatureMode
      ? `Tier ${snapshot.siegeTier} · ${getSiegeTierTitle(snapshot.siegeTier)}`
      : `Minigame · ${snapshot.biome.difficultyLabel} T${snapshot.mazeTier}`;
    hudStageLabel.textContent = isCreatureMode
      ? `Wave ${snapshot.waveNumber} · ${snapshot.stage.name}`
      : `Stage ${snapshot.stageIndex + 1}/${snapshot.biome.stages.length} · ${snapshot.stage.name}`;
    hudKills.textContent = isCreatureMode ? `SLAIN ${snapshot.kills}` : `CLEARED ${snapshot.wallsCleared}`;
    hudBiomeProgress.style.width = `${Math.round(snapshot.stageProgress * 100)}%`;

    renderHearts(snapshot.player.hp, snapshot.player.maxHp, snapshot.abilities.hasAegisShield);

    hudAbilities.classList.toggle('witchfire', snapshot.player.skin === 'elder_witch');
    renderFireballPips(snapshot.abilities.fireballCharges, snapshot.abilities.maxFireballCharges);
    syncCooldownBtn(btnFrostNova, frostStatus, snapshot.abilities.frostNovaCd);
    syncCooldownBtn(btnDash, dashStatus, snapshot.abilities.dashCd);
    syncCooldownBtn(btnLightning, lightningStatus, snapshot.abilities.lightningCd);

    if (snapshot.phase !== lastRenderedPhase) {
      lastRenderedPhase = snapshot.phase;
      const inRun =
        snapshot.phase === 'playing' || snapshot.phase === 'paused' || snapshot.phase === 'boon';

      hud.classList.toggle('hidden', !inRun);
      hudAbilities.classList.toggle('hidden', !inRun);
      overlayTitle.classList.toggle('hidden', snapshot.phase !== 'title');
      overlayBoon.classList.toggle('hidden', snapshot.phase !== 'boon');
      overlayPause.classList.toggle('hidden', snapshot.phase !== 'paused');
      overlayGameOver.classList.toggle('hidden', snapshot.phase !== 'gameover');

      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      touchHint.classList.toggle('hidden', !(isTouch && snapshot.phase === 'playing'));

      if (snapshot.phase === 'boon') {
        renderBoonCards(snapshot.pendingBoons, snapshot.activeBoons);
      }

      if (snapshot.phase === 'paused') {
        pauseStageDesc.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber} (${getSiegeTierTitle(snapshot.siegeTier)}) — ${snapshot.stage.name}`
          : `${snapshot.biome.name} — ${snapshot.stage.name}`;
      }

      if (snapshot.phase === 'gameover') {
        gameoverRecord.classList.toggle('hidden', !runBeatRecord);
        gameoverBiome.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber} · ${getSiegeTierTitle(snapshot.siegeTier)} · ${snapshot.stage.name}`
          : `${snapshot.biome.name} · ${snapshot.stage.name}`;
        statTime.textContent = `${formatTime(snapshot.elapsedSec)}s`;
        statBest.textContent = `${formatTime(Math.max(storedBestTime, snapshot.bestTimeSec))}s`;
        statTierLabel.textContent = isCreatureMode ? 'Wave Reached' : 'Stage Reached';
        statTier.textContent = isCreatureMode
          ? `Wave ${snapshot.waveNumber}`
          : `${snapshot.stageIndex + 1} / ${snapshot.biome.stages.length}`;
        statWallsLabel.textContent = isCreatureMode ? 'Monsters Slain' : 'Walls Cleared';
        statWalls.textContent = String(isCreatureMode ? snapshot.kills : snapshot.wallsCleared);
      }
    }
  };

  const engine = new GE1Engine(canvas, config, {
    onSnapshot: handleSnapshot,
    onEvent: handleEvent,
  });

  engine.setBestTime(storedBestTime);
  engine.setAdventurerSkin(selectedSkin);
  engine.setStartBiome(selectedBiomeIndex, false);

  const syncPlayButtonText = (): void => {
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    if (!selected) return;
    btnPlay.textContent =
      selected.mode === 'creatures' ? 'Play Monster Siege' : `Play ${selected.name}`;
  };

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
        ? `Goblins → Skeletons → Orcs → Dark Knights → Crimson Dragons`
        : `${biome.difficultyLabel} · ${biome.stages.length} Stages`;
      body.innerHTML = `
        <span class="biome-option-name">${biome.name}</span>
        <span class="biome-option-meta">${metaText}</span>
      `;

      btn.appendChild(thumb);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        selectedBiomeIndex = idx;
        const endless = isSiege ? false : toggleEndless.checked;
        engine.setStartBiome(selectedBiomeIndex, endless);
        renderBiomeButtons();
        syncPlayButtonText();
      });

      if (isSiege) {
        siegeHeroSlot.appendChild(btn);
      } else {
        biomeButtonsContainer.appendChild(btn);
      }
    });
  };

  renderSkinButtons();
  renderBiomeButtons();
  syncPlayButtonText();

  toggleEndless.addEventListener('change', () => {
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    engine.setStartBiome(selectedBiomeIndex, selected?.mode === 'creatures' ? false : toggleEndless.checked);
  });

  const syncAiLabel = (): void => {
    const active = engine.isAutopilot();
    btnAi.textContent = active ? 'AI: ON' : 'AI: OFF';
    btnAi.classList.toggle('active', active);
    btnAi.setAttribute('aria-pressed', String(active));
  };

  const launchCurrentSelection = (autopilot: boolean): void => {
    const selected = LANDSCAPE_BIOMES[selectedBiomeIndex];
    engine.setAutopilot(autopilot);
    syncAiLabel();
    engine.setStartBiome(selectedBiomeIndex, selected?.mode === 'creatures' ? false : toggleEndless.checked);
    engine.setAdventurerSkin(selectedSkin);
    engine.startRun();
  };

  btnPlay.addEventListener('click', () => launchCurrentSelection(false));
  btnWatchAi.addEventListener('click', () => launchCurrentSelection(true));

  btnAi.addEventListener('click', () => {
    engine.toggleAutopilot();
    syncAiLabel();
  });

  btnRetry.addEventListener('click', () => engine.startRun());
  btnResume.addEventListener('click', () => engine.resume());
  btnRestartPause.addEventListener('click', () => engine.startRun());
  btnMenuPause.addEventListener('click', () => engine.returnToTitle());
  btnMenuGameOver.addEventListener('click', () => engine.returnToTitle());
  btnPause.addEventListener('click', () => engine.togglePause());

  btnFireball.addEventListener('click', () => engine.castFireball());
  btnFrostNova.addEventListener('click', () => engine.castFrostNova());
  btnDash.addEventListener('click', () => engine.castArcaneDash());
  btnLightning.addEventListener('click', () => engine.castChainLightning());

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
