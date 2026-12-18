import { describe, expect, it } from 'vitest';
import type { BoonId, EngineEvent, InputState } from '../src/engine/core/types';
import { createSiegeBoss } from '../src/engine/maze/creatures';
import { angularDistance, shortestAngleDelta } from '../src/engine/math/polar';
import { GameSimulation, SIEGE_WAVE_DURATION_SEC } from '../src/engine/world/simulation';
import {
  ROGUELIKE_BOONS,
  areBoonRequirementsMet,
  getBoonById,
  getEvolutionBoons,
} from '../src/game/boons';
import { HERO_CLASSES, getHeroClass } from '../src/game/classes';
import { createDefaultGameConfig } from '../src/game/config';
import {
  ACHIEVEMENTS,
  ARMORY_UPGRADES,
  BESTIARY_ENTRIES,
  buyArmoryUpgrade,
  computeMetaRunModifiers,
  createDefaultMetaState,
  evaluateAchievements,
  getAchievementById,
  getDailyChallengeSeed,
  getDiscoveredSpeciesCount,
  recordRunResults,
  refundAllArmoryUpgrades,
  setSelectedAscension,
  unlockHeroClass,
} from '../src/game/meta';

const IDLE: InputState = { left: false, right: false };
const LEFT: InputState = { left: true, right: false };
const RIGHT: InputState = { left: false, right: true };
const MONSTER_SIEGE_BIOME_INDEX = 4;

describe('6 Medieval Hero Classes & Signature Passives', () => {
  it('defines all 6 distinct medieval Hero Classes with valid starter and unlockable costs', () => {
    expect(HERO_CLASSES.length).toBe(6);

    const ids = HERO_CLASSES.map((h) => h.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids).toEqual([
      'master_wizard',
      'elder_witch',
      'sun_paladin',
      'shadow_rogue',
      'pyro_berserker',
      'frost_necromancer',
    ]);

    for (const hero of HERO_CLASSES) {
      expect(getHeroClass(hero.id)).toEqual(hero);
      expect(hero.baseMaxHp).toBeGreaterThanOrEqual(3);
      expect(hero.baseMaxFireballs).toBeGreaterThanOrEqual(4);
      expect(hero.speedMul).toBeGreaterThan(0);
      expect(hero.critChance).toBeGreaterThan(0);
    }

    const starters = HERO_CLASSES.filter((h) => h.unlockCostGold === 0);
    const unlockables = HERO_CLASSES.filter((h) => h.unlockCostGold > 0);
    expect(starters.map((h) => h.id)).toEqual(['master_wizard', 'elder_witch', 'sun_paladin']);
    expect(unlockables.map((h) => h.id)).toEqual([
      'shadow_rogue',
      'pyro_berserker',
      'frost_necromancer',
    ]);
  });

  it('starts Sun Paladin with 4 Hearts and Arcane Aegis that absorbs the first hit', () => {
    const config = createDefaultGameConfig(101);
    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));

    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAdventurerSkin('sun_paladin');
    sim.startRun(101);
    sim.clearObstaclesForTest();

    const startSnap = sim.getSnapshot();
    expect(startSnap.player.hp).toBe(4);
    expect(startSnap.player.maxHp).toBe(4);
    expect(startSnap.abilities.hasAegisShield).toBe(true);

    // Inject a creature colliding with the player — Arcane Aegis must absorb it cleanly
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: startSnap.player.angle,
      distance: config.playerOrbitRadius + 8,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 10,
      angularHalfWidth: 0.14,
      renderSize: 38,
      stageId: 'ms_goblins',
      animTime: 0,
    });

    for (let i = 0; i < 40; i++) {
      sim.step(1 / 240, IDLE);
    }

    const afterHit = sim.getSnapshot();
    expect(afterHit.player.hp).toBe(4);
    expect(afterHit.abilities.hasAegisShield).toBe(false);
    expect(events.some((e) => e.type === 'shield_broken')).toBe(true);
  });

  it('starts Frost Necromancer with 1 Orbiting Rune Orb and bonus Frost/Lightning passives', () => {
    const config = createDefaultGameConfig(202);
    const sim = new GameSimulation(config);
    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAdventurerSkin('frost_necromancer');
    sim.startRun(202);

    const snap = sim.getSnapshot();
    expect(snap.orbitingOrbs.length).toBe(1);
    expect(snap.orbitingOrbs[0]!.element).toBe('cyan');
    expect(snap.orbitingOrbs[0]!.evolved).toBe(false);

    // Frost Necromancer also receives -15% Frost & Lightning cooldowns vs Master Wizard baseline
    const wizSim = new GameSimulation(config);
    wizSim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    wizSim.setAdventurerSkin('master_wizard');
    wizSim.startRun(202);
    const wizSnap = wizSim.getSnapshot();

    expect(snap.abilities.frostNovaMaxCd).toBeLessThan(wizSnap.abilities.frostNovaMaxCd);
    expect(snap.abilities.lightningMaxCd).toBeLessThan(wizSnap.abilities.lightningMaxCd);
  });

  it('triggers Pyro Berserker Bloodlust Nova counter-blast and grants +2 Fireballs on taking damage', () => {
    const config = createDefaultGameConfig(303);
    const sim = new GameSimulation(config);
    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAdventurerSkin('pyro_berserker');
    sim.startRun(303);
    sim.clearObstaclesForTest();

    expect(sim.getSnapshot().player.hp).toBe(4);
    expect(sim.getSnapshot().maxFireballCharges).toBe(6);

    // Spend 3 Fireballs so we have room to verify the +2 instant recharge
    for (let c = 0; c < 3; c++) {
      expect(sim.castFireball()).toBe(true);
      for (let i = 0; i < 60; i++) sim.step(1 / 240, IDLE);
    }
    sim.clearObstaclesForTest();
    expect(sim.getSnapshot().fireballCharges).toBe(3);

    const playerAngle = sim.getSnapshot().player.angle;

    // Place a nearby goblin inside the counter-blast radius (< 155) on the opposite side of the arena
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: playerAngle + Math.PI,
      distance: 130,
      speedMul: 0.2,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 10,
      angularHalfWidth: 0.12,
      renderSize: 38,
      stageId: 'ms_goblins',
      animTime: 0,
      hp: 2,
    });

    // Place a colliding goblin right on the player to trigger damage
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: playerAngle,
      distance: config.playerOrbitRadius + 5,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 10,
      angularHalfWidth: 0.14,
      renderSize: 38,
      stageId: 'ms_goblins',
      animTime: 0,
      hp: 1,
    });

    for (let i = 0; i < 30; i++) {
      sim.step(1 / 240, IDLE);
    }

    const snap = sim.getSnapshot();
    expect(snap.player.hp).toBe(3);
    expect(snap.fireballCharges).toBe(5); // 3 + 2 from Bloodlust Nova
    expect(snap.kills).toBeGreaterThanOrEqual(1); // Opposite goblin blasted by counter-blast
    expect(snap.creatures.length).toBe(0);
    expect(snap.floatingTexts.some((ft) => ft.text === 'BLOODLUST +2!')).toBe(true);
    expect(snap.frostWaves.some((w) => w.element === 'red')).toBe(true);
  });

  it('gives Shadow Rogue faster orbit movement speed, higher Crit Chance, and shorter Dash cooldown', () => {
    const config = createDefaultGameConfig(404);
    const rogueSim = new GameSimulation(config);
    const wizardSim = new GameSimulation(config);

    rogueSim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    rogueSim.setAdventurerSkin('shadow_rogue');
    rogueSim.startRun(404);
    rogueSim.clearObstaclesForTest();

    wizardSim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    wizardSim.setAdventurerSkin('master_wizard');
    wizardSim.startRun(404);
    wizardSim.clearObstaclesForTest();

    const rogueStartAngle = rogueSim.getSnapshot().player.angle;
    const wizardStartAngle = wizardSim.getSnapshot().player.angle;

    for (let i = 0; i < 60; i++) {
      rogueSim.step(1 / 240, RIGHT);
      wizardSim.step(1 / 240, RIGHT);
    }

    const rogueSnap = rogueSim.getSnapshot();
    const wizardSnap = wizardSim.getSnapshot();

    const rogueTravel = angularDistance(rogueStartAngle, rogueSnap.player.angle);
    const wizardTravel = angularDistance(wizardStartAngle, wizardSnap.player.angle);

    expect(rogueTravel).toBeGreaterThan(wizardTravel * 1.2);
    expect(rogueSnap.critChance).toBeCloseTo(0.25, 4);
    expect(rogueSnap.critChance).toBeGreaterThan(wizardSnap.critChance);
    expect(rogueSnap.abilities.dashMaxCd).toBeLessThan(wizardSnap.abilities.dashMaxCd);
  });
});

describe('20 Single-Stat Upgrades, 6 Legendary Evolutions & Reroll System', () => {
  it('registers all 26 Roguelike Boons (20 single-stat upgrades + 6 Legendary Evolutions)', () => {
    expect(ROGUELIKE_BOONS.length).toBe(26);

    const uniqueIds = new Set(ROGUELIKE_BOONS.map((b) => b.id));
    expect(uniqueIds.size).toBe(26);

    const evolutions = getEvolutionBoons();
    const regularBoons = ROGUELIKE_BOONS.filter((b) => !b.isEvolution);

    expect(regularBoons.length).toBe(20);
    expect(evolutions.length).toBe(6);

    for (const boon of ROGUELIKE_BOONS) {
      expect(getBoonById(boon.id)).toEqual(boon);
    }

    for (const evo of evolutions) {
      expect(evo.rarity).toBe('legendary');
      expect(evo.maxRank).toBe(1);
      expect(evo.requires && evo.requires.length > 0).toBe(true);
    }
  });

  it('checks areBoonRequirementsMet accurately and unlocks evo_meteor after stacking fireball_ammo x2 + fireball_blast x2', () => {
    const evoMeteor = getBoonById('evo_meteor')!;
    expect(evoMeteor).toBeDefined();

    // Missing both
    expect(areBoonRequirementsMet(evoMeteor, new Map())).toBe(false);

    // Only rank 1 of each
    expect(
      areBoonRequirementsMet(
        evoMeteor,
        new Map<BoonId, number>([
          ['fireball_ammo', 1],
          ['fireball_blast', 1],
        ]),
      ),
    ).toBe(false);

    // One met, one short
    expect(
      areBoonRequirementsMet(
        evoMeteor,
        new Map<BoonId, number>([
          ['fireball_ammo', 2],
          ['fireball_blast', 1],
        ]),
      ),
    ).toBe(false);

    // Both stacked to x2 -> unlocked!
    expect(
      areBoonRequirementsMet(
        evoMeteor,
        new Map<BoonId, number>([
          ['fireball_ammo', 2],
          ['fireball_blast', 2],
        ]),
      ),
    ).toBe(true);

    // Regular upgrades without prerequisites are always met
    const emberQuiver = getBoonById('fireball_ammo')!;
    expect(areBoonRequirementsMet(emberQuiver, new Map())).toBe(true);
  });

  it('revives the player once with 2 Hearts and supernova on fatal hit when evo_phoenix is active', () => {
    const config = createDefaultGameConfig(505);
    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));

    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAdventurerSkin('master_wizard');
    sim.startRun(505);
    sim.clearObstaclesForTest();

    expect(sim.applyBoonForTest('heart_vessel')).toBe(true);
    expect(sim.applyBoonForTest('evo_phoenix')).toBe(true);
    expect(sim.getSnapshot().abilities.hasPhoenixPact).toBe(true);
    expect(sim.getSnapshot().evolutionsUnlocked).toContain('evo_phoenix');

    const dealOneHit = () => {
      sim.clearObstaclesForTest();
      const angle = sim.getSnapshot().player.angle;
      sim.injectCreatureForTest({
        kind: 'goblin',
        angle,
        distance: config.playerOrbitRadius + 4,
        speedMul: 1.0,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 10,
        angularHalfWidth: 0.14,
        renderSize: 38,
        stageId: 'ms_goblins',
        animTime: 0,
      });
      for (let i = 0; i < 30; i++) {
        sim.step(1 / 240, IDLE);
      }
    };

    // Player starts at 4 HP (3 base + 1 heart_vessel); take 3 non-fatal hits -> down to 1 HP
    dealOneHit();
    expect(sim.getSnapshot().player.hp).toBe(3);
    dealOneHit();
    expect(sim.getSnapshot().player.hp).toBe(2);
    dealOneHit();
    expect(sim.getSnapshot().player.hp).toBe(1);

    // 4th hit is fatal -> Phoenix Pact triggers revive with 2 Hearts!
    dealOneHit();
    const revived = sim.getSnapshot();
    expect(revived.phase).toBe('playing');
    expect(revived.player.alive).toBe(true);
    expect(revived.player.hp).toBe(2);
    expect(revived.abilities.hasPhoenixPact).toBe(false);
    expect(
      events.some((e) => e.type === 'phoenix_revive' && e.hpRestored === 2),
    ).toBe(true);

    // Subsequent fatal damage (2 more hits) ends the run because Phoenix Pact is once per run
    dealOneHit();
    expect(sim.getSnapshot().player.hp).toBe(1);
    dealOneHit();
    expect(sim.getSnapshot().phase).toBe('gameover');
    expect(sim.getSnapshot().player.alive).toBe(false);
  });

  it('consumes 1 reroll cleanly via rerollBoons() in boon phase and rejects rerolls when unavailable', () => {
    const config = createDefaultGameConfig(606);
    const sim = new GameSimulation(config);
    const offeredEvents: EngineEvent[] = [];
    sim.onEvent((e) => {
      if (e.type === 'boon_offered') offeredEvents.push(e);
    });

    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAutoPickBoons(false);
    sim.setMetaModifiers({ startingRerolls: 2 });
    sim.startRun(606);

    // Cannot reroll while actively playing
    expect(sim.rerollBoons()).toBe(false);
    expect(sim.getSnapshot().rerollsLeft).toBe(2);

    // Advance cleanly past Wave 1 (30s) to trigger the 'boon' phase
    const dt = 1 / 60;
    const maxSteps = Math.ceil((SIEGE_WAVE_DURATION_SEC + 1) / dt);
    for (let i = 0; i < maxSteps; i++) {
      sim.clearObstaclesForTest();
      sim.step(dt, IDLE);
      if (sim.getSnapshot().phase === 'boon') break;
    }

    const beforeReroll = sim.getSnapshot();
    expect(beforeReroll.phase).toBe('boon');
    expect(beforeReroll.pendingBoons.length).toBe(3);
    expect(beforeReroll.rerollsLeft).toBe(2);
    const initialIds = beforeReroll.pendingBoons.map((b) => b.id);

    // Reroll #1: consumes 1 reroll and drafts 3 fresh cards
    expect(sim.rerollBoons()).toBe(true);
    const afterReroll1 = sim.getSnapshot();
    expect(afterReroll1.phase).toBe('boon');
    expect(afterReroll1.rerollsLeft).toBe(1);
    expect(afterReroll1.pendingBoons.length).toBe(3);
    expect(afterReroll1.pendingBoons.every((b) => !initialIds.includes(b.id))).toBe(true);

    // Reroll #2: consumes final reroll
    expect(sim.rerollBoons()).toBe(true);
    expect(sim.getSnapshot().rerollsLeft).toBe(0);
    expect(offeredEvents.length).toBe(3); // initial draft + 2 rerolls

    // Reroll #3: rejected with 0 rerolls remaining
    expect(sim.rerollBoons()).toBe(false);

    // Picking an upgrade card resumes 'playing'
    expect(sim.pickBoon(0)).toBe(true);
    expect(sim.getSnapshot().phase).toBe('playing');
  });
});

describe('5-Wave Siege Bosses (King Grimgut, Malakor, Sir Vaelor, Ignis Rex)', () => {
  it('creates all 4 named Siege Bosses at Waves 5, 10, 15, and 20 with Ascension scaling', () => {
    const wave5 = createSiegeBoss(5, 440, 0);
    expect(wave5.bossMeta.kind).toBe('boss_goblin_king');
    expect(wave5.bossMeta.name).toBe('King Grimgut');
    expect(wave5.bossMeta.title).toBe('Goblin Warlord');
    expect(wave5.bossEntity.isBoss).toBe(true);
    expect(wave5.bossEntity.rangedKind).toBe('bone_arrow');

    const wave10 = createSiegeBoss(10, 440, 0);
    expect(wave10.bossMeta.kind).toBe('boss_lich_lord');
    expect(wave10.bossMeta.name).toBe('Malakor');
    expect(wave10.bossMeta.title).toBe('The Crypt Lich');
    expect(wave10.bossEntity.rangedKind).toBe('arcane_orb');

    const wave15 = createSiegeBoss(15, 440, 0);
    expect(wave15.bossMeta.kind).toBe('boss_dread_knight');
    expect(wave15.bossMeta.name).toBe('Sir Vaelor');
    expect(wave15.bossMeta.title).toBe('Obsidian Dreadlord');
    expect(wave15.bossEntity.rangedKind).toBe('shadow_lance');

    const wave20 = createSiegeBoss(20, 440, 0);
    expect(wave20.bossMeta.kind).toBe('boss_elder_wyrm');
    expect(wave20.bossMeta.name).toBe('Ignis Rex');
    expect(wave20.bossMeta.title).toBe('The Elder Wyrm');
    expect(wave20.bossEntity.rangedKind).toBe('dragon_fire');

    // HP escalates across boss tiers and Ascension levels
    expect(wave10.bossEntity.maxHp).toBeGreaterThan(wave5.bossEntity.maxHp);
    expect(wave15.bossEntity.maxHp).toBeGreaterThan(wave10.bossEntity.maxHp);
    expect(wave20.bossEntity.maxHp).toBeGreaterThan(wave15.bossEntity.maxHp);

    const wave5Asc5 = createSiegeBoss(5, 440, 5);
    expect(wave5Asc5.bossEntity.maxHp).toBeGreaterThan(wave5.bossEntity.maxHp);
    expect(wave5Asc5.bossEntity.speedMul).toBeGreaterThan(wave5.bossEntity.speedMul);
  });

  it('spawns King Grimgut on Wave 5 inside GameSimulation and awards Gold jackpot, bossesSlain, and species tracking when slain', () => {
    const config = createDefaultGameConfig(707);
    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));

    sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, true);
    sim.setAutoPickBoons(true);
    sim.setAdventurerSkin('master_wizard');
    sim.startRun(707);

    // Advance cleanly through Waves 1 -> 4 up to just before Wave 5 (120s)
    const dt = 1 / 60;
    const wave5Time = SIEGE_WAVE_DURATION_SEC * 4;
    const preWave5Steps = Math.floor((wave5Time - 0.1) / dt);
    for (let i = 0; i < preWave5Steps; i++) {
      sim.clearObstaclesForTest();
      sim.step(dt, IDLE);
    }

    expect(sim.getSnapshot().waveNumber).toBe(4);
    expect(sim.getSnapshot().boss).toBeNull();

    // Cross into Wave 5 without clearing obstacles so King Grimgut persists
    for (let i = 0; i < 30; i++) {
      sim.step(dt, IDLE);
      if (sim.getSnapshot().boss !== null) break;
    }

    const bossSnap = sim.getSnapshot();
    expect(bossSnap.waveNumber).toBe(5);
    expect(bossSnap.boss).not.toBeNull();
    expect(bossSnap.boss!.kind).toBe('boss_goblin_king');
    expect(bossSnap.boss!.name).toBe('King Grimgut');
    expect(bossSnap.boss!.hp).toBeGreaterThan(0);
    expect(
      events.some((e) => e.type === 'boss_spawned' && e.boss.kind === 'boss_goblin_king'),
    ).toBe(true);

    // Power up spells so we can decisively slay King Grimgut in-simulation
    sim.applyBoonForTest('spell_power');
    sim.applyBoonForTest('spell_power');
    sim.applyBoonForTest('spell_power');
    sim.applyBoonForTest('fireball_ammo');
    sim.applyBoonForTest('fireball_ammo');
    sim.applyBoonForTest('fireball_homing');
    sim.applyBoonForTest('fireball_homing');
    sim.applyBoonForTest('evo_meteor');
    sim.applyBoonForTest('aegis');

    const goldBeforeKill = sim.getSnapshot().goldEarned;

    // Steer toward King Grimgut and fire Golden Meteors + Chain Lightning until slain
    for (let step = 0; step < 600; step++) {
      const snap = sim.getSnapshot();
      if (snap.bossesSlain > 0 || snap.phase !== 'playing') break;

      const bossEntity = snap.creatures.find((c) => c.isBoss);
      if (!bossEntity) break;

      const delta = shortestAngleDelta(snap.player.angle, bossEntity.angle);
      const input = delta > 0.04 ? RIGHT : delta < -0.04 ? LEFT : IDLE;
      if (Math.abs(delta) < 0.25) {
        sim.castFireball();
      }
      sim.castChainLightning();
      sim.step(dt, input);
    }

    const afterSlay = sim.getSnapshot();
    expect(afterSlay.bossesSlain).toBe(1);
    expect(afterSlay.boss).toBeNull();
    expect(afterSlay.goldEarned).toBeGreaterThanOrEqual(goldBeforeKill + 80);
    expect(afterSlay.speciesSlainThisRun['boss_goblin_king']).toBe(1);
    expect(
      events.some(
        (e) =>
          e.type === 'boss_slain' &&
          e.kind === 'boss_goblin_king' &&
          e.name === 'King Grimgut' &&
          e.goldBonus >= 80,
      ),
    ).toBe(true);
  });
});

describe('Meta-Progression: Citadel Armory, Hero Unlocks, Bestiary, Achievements, Ascension & Daily Seed', () => {
  it('buys Armory upgrades and refunds 100% of spent Gold cleanly via refundAllArmoryUpgrades', () => {
    const initial = { ...createDefaultMetaState(), gold: 500 };

    // Buy rank 1 & 2 of armory_fireballs (60 + 140 = 200)
    const buy1 = buyArmoryUpgrade(initial, 'armory_fireballs');
    expect(buy1.ok).toBe(true);
    expect(buy1.cost).toBe(60);
    expect(buy1.state.gold).toBe(440);
    expect(buy1.state.armoryRanks.armory_fireballs).toBe(1);

    const buy2 = buyArmoryUpgrade(buy1.state, 'armory_fireballs');
    expect(buy2.ok).toBe(true);
    expect(buy2.cost).toBe(140);
    expect(buy2.state.gold).toBe(300);
    expect(buy2.state.armoryRanks.armory_fireballs).toBe(2);

    // Buy sanctuary ward (220) -> 80 gold left
    const buyAegis = buyArmoryUpgrade(buy2.state, 'armory_aegis');
    expect(buyAegis.ok).toBe(true);
    expect(buyAegis.cost).toBe(220);
    expect(buyAegis.state.gold).toBe(80);
    expect(buyAegis.state.armoryRanks.armory_aegis).toBe(1);

    // Buying already-maxed upgrade fails without mutating gold
    const buyMaxed = buyArmoryUpgrade(buyAegis.state, 'armory_aegis');
    expect(buyMaxed.ok).toBe(false);
    expect(buyMaxed.state.gold).toBe(80);

    // Insufficient gold fails cleanly (rank 3 fireballs costs 280 > 80)
    const buyTooExpensive = buyArmoryUpgrade(buyAegis.state, 'armory_fireballs');
    expect(buyTooExpensive.ok).toBe(false);
    expect(buyTooExpensive.cost).toBe(280);
    expect(buyTooExpensive.state.gold).toBe(80);

    // Refund all returns exact 500 gold and zeroes every armory rank
    const refunded = refundAllArmoryUpgrades(buyAegis.state);
    expect(refunded.gold).toBe(500);
    for (const upgrade of ARMORY_UPGRADES) {
      expect(refunded.armoryRanks[upgrade.id]).toBe(0);
    }
  });

  it('unlocks Hero Classes with Gold and rejects duplicate or unaffordable unlocks', () => {
    const base = { ...createDefaultMetaState(), gold: 100 };

    // Already unlocked starter hero fails
    const dupStarter = unlockHeroClass(base, 'master_wizard', 0);
    expect(dupStarter.ok).toBe(false);

    // Unaffordable hero fails
    const tooCostly = unlockHeroClass(base, 'pyro_berserker', 160);
    expect(tooCostly.ok).toBe(false);
    expect(tooCostly.state.gold).toBe(100);

    // Unlock Shadow Rogue (80 Gold) succeeds
    const unlocked = unlockHeroClass(base, 'shadow_rogue', 80);
    expect(unlocked.ok).toBe(true);
    expect(unlocked.state.gold).toBe(20);
    expect(unlocked.state.unlockedHeroes).toContain('shadow_rogue');

    // Re-unlocking Shadow Rogue fails
    const dupUnlocked = unlockHeroClass(unlocked.state, 'shadow_rogue', 80);
    expect(dupUnlocked.ok).toBe(false);
  });

  it('computes MetaRunModifiers accurately from Armory ranks and selected Ascension', () => {
    let state = { ...createDefaultMetaState(), gold: 5000, maxAscensionUnlocked: 4 };
    state = setSelectedAscension(state, 3);
    state = buyArmoryUpgrade(state, 'armory_fireballs').state; // +1
    state = buyArmoryUpgrade(state, 'armory_fireballs').state; // +2
    state = buyArmoryUpgrade(state, 'armory_hearts').state; // +1
    state = buyArmoryUpgrade(state, 'armory_speed').state; // +0.04
    state = buyArmoryUpgrade(state, 'armory_speed').state; // +0.08
    state = buyArmoryUpgrade(state, 'armory_haste').state; // 0.05
    state = buyArmoryUpgrade(state, 'armory_crit').state; // 0.05
    state = buyArmoryUpgrade(state, 'armory_gold').state; // 1.15
    state = buyArmoryUpgrade(state, 'armory_gold').state; // 1.30
    state = buyArmoryUpgrade(state, 'armory_rerolls').state; // 1 + 1 = 2
    state = buyArmoryUpgrade(state, 'armory_aegis').state; // true

    const mods = computeMetaRunModifiers(state);
    expect(mods).toEqual({
      bonusMaxHp: 1,
      bonusMaxFireballs: 2,
      speedBonus: 0.08,
      cooldownReduction: 0.05,
      critChanceBonus: 0.05,
      goldMultiplier: 1.3,
      startingRerolls: 2,
      startWithAegis: true,
      ascensionLevel: 3,
    });

    // Attempting to select an Ascension above maxAscensionUnlocked clamps cleanly
    const clamped = setSelectedAscension(state, 99);
    expect(clamped.selectedAscension).toBe(4);
  });

  it('records run results: unlocks achievements, awards achievement Gold, updates Bestiary, and unlocks Ascension 1 on Boss kill', () => {
    expect(ACHIEVEMENTS.length).toBe(16);
    expect(BESTIARY_ENTRIES.length).toBe(16);

    const initial = createDefaultMetaState();

    const run1 = recordRunResults(initial, {
      elapsedSec: 155,
      waveReached: 6,
      kills: 60,
      goldEarned: 180,
      maxCombo: 18,
      bossesSlain: 1,
      evolutionsCount: 1,
      speciesSlain: {
        goblin: 20,
        dire_wolf: 10,
        slime_knight: 6,
        shadow_bat: 5,
        skeleton: 5,
        plague_doctor: 4,
        orc: 4,
        cultist: 2,
        gargoyle: 2,
        boss_goblin_king: 1,
        invalid_species: 99,
      },
      isDailyRun: true,
      dailyDateKey: '2026-12-18',
      ascensionLevel: 0,
      isMonsterSiege: true,
    });

    // Ascension 1 unlocked on Boss kill at Ascension 0
    expect(run1.unlockedNewAscension).toBe(true);
    expect(run1.state.maxAscensionUnlocked).toBe(1);

    // Bestiary recorded all 10 valid species and ignored invalid species
    expect(run1.newBestiarySpecies.length).toBe(10);
    expect(getDiscoveredSpeciesCount(run1.state)).toBe(10);
    expect(run1.state.bestiaryKills.goblin).toBe(20);
    expect(run1.state.bestiaryKills.boss_goblin_king).toBe(1);
    expect((run1.state.bestiaryKills as Record<string, number>)['invalid_species']).toBeUndefined();

    // Verify expected achievements unlocked
    const unlockedIds = run1.newlyUnlockedAchievements.map((a) => a.id);
    const expectedIds = [
      'first_blood',
      'goblin_bane',
      'wave_3',
      'boss_slayer',
      'bloodmoon_survivor',
      'combo_15',
      'first_evolution',
      'daily_challenger',
      'bestiary_scholar',
    ] as const;

    for (const id of expectedIds) {
      expect(unlockedIds).toContain(id);
      expect(run1.state.unlockedAchievements).toContain(id);
    }

    // Verify achievement reward Gold was added on top of run Gold
    const expectedAchievementGold = run1.newlyUnlockedAchievements.reduce(
      (sum, ach) => sum + ach.rewardGold,
      0,
    );
    expect(expectedAchievementGold).toBeGreaterThan(0);
    expect(run1.state.gold).toBe(180 + expectedAchievementGold);
    expect(run1.state.lifetimeGoldEarned).toBe(180 + expectedAchievementGold);

    // Verify Daily Challenge record saved
    expect(run1.state.dailyRunsCompleted).toBe(1);
    expect(run1.state.dailyRecords['2026-12-18']).toEqual({
      bestWave: 6,
      bestTimeSec: 155,
      bestKills: 60,
    });

    // Run 2 at Ascension 1 reaching Wave 5 unlocks 'ascendant' and doesn't re-award old achievements
    const run2 = recordRunResults(run1.state, {
      elapsedSec: 130,
      waveReached: 5,
      kills: 20,
      goldEarned: 90,
      maxCombo: 10,
      bossesSlain: 1,
      evolutionsCount: 0,
      speciesSlain: { goblin: 15, boss_goblin_king: 1 },
      isDailyRun: false,
      ascensionLevel: 1,
      isMonsterSiege: true,
    });

    expect(run2.unlockedNewAscension).toBe(true);
    expect(run2.state.maxAscensionUnlocked).toBe(2);
    expect(run2.newBestiarySpecies).toEqual([]); // Both already discovered
    expect(run2.state.bestiaryKills.goblin).toBe(35);
    expect(run2.state.bestiaryKills.boss_goblin_king).toBe(2);
    expect(run2.newlyUnlockedAchievements.map((a) => a.id)).toEqual(['ascendant']);

    const ascendantReward = getAchievementById('ascendant')!.rewardGold;
    expect(run2.state.gold).toBe(run1.state.gold + 90 + ascendantReward);

    // Also verify evaluateAchievements awards full_roster when all 6 heroes are unlocked
    let rosterState = { ...run2.state, gold: 1000 };
    rosterState = unlockHeroClass(rosterState, 'shadow_rogue', 80).state;
    rosterState = unlockHeroClass(rosterState, 'pyro_berserker', 160).state;
    rosterState = unlockHeroClass(rosterState, 'frost_necromancer', 260).state;
    const evalRoster = evaluateAchievements(rosterState);
    expect(evalRoster.newlyUnlockedAchievements.map((a) => a.id)).toContain('full_roster');
  });

  it('produces deterministic Daily Challenge seeds from UTC dates', () => {
    const morning = getDailyChallengeSeed(new Date('2026-12-18T00:01:00Z'));
    const evening = getDailyChallengeSeed(new Date('2026-12-18T23:59:59Z'));
    const nextDay = getDailyChallengeSeed(new Date('2026-12-19T00:00:00Z'));

    expect(morning).toEqual(evening);
    expect(morning.dateKey).toBe('2026-12-18');
    expect(morning.seed).toBe(20261218);

    expect(nextDay.dateKey).toBe('2026-12-19');
    expect(nextDay.seed).toBe(20261219);
    expect(nextDay.seed).not.toBe(morning.seed);
  });
});
