import { describe, expect, it } from 'vitest';
import type { AdventurerSkin, CreatureKind, EnemyProjectileKind, InputState } from '../src/engine/core/types';
import { GameSimulation } from '../src/engine/world/simulation';
import { HERO_CLASSES, getHeroClass } from '../src/game/classes';
import { createDefaultGameConfig } from '../src/game/config';

const IDLE: InputState = { left: false, right: false };
const MONSTER_SIEGE_BIOME_INDEX = 4;
const WALL_MAZE_BIOME_INDEX = 0;

function setupSiegeSim(skin: AdventurerSkin, seed = 42): GameSimulation {
  const sim = new GameSimulation(createDefaultGameConfig(seed));
  sim.setStartBiome(MONSTER_SIEGE_BIOME_INDEX, false);
  sim.setAdventurerSkin(skin);
  sim.startRun(seed);
  sim.clearObstaclesForTest();
  return sim;
}

function spawnCreature(
  sim: GameSimulation,
  kind: CreatureKind,
  angle: number,
  distance: number,
  hp = 1,
): void {
  sim.injectCreatureForTest({
    kind,
    angle,
    distance,
    hp,
    maxHp: hp,
    speedMul: 1.0,
    angularDrift: 0,
    weaveAmp: 0,
    weaveFreq: 0,
    weavePhase: 0,
    radialHalfSize: 12,
    angularHalfWidth: 0.16,
    renderSize: 40,
    stageId: 'ms_goblins',
    animTime: 0,
  });
}

function spawnProjectile(
  sim: GameSimulation,
  kind: EnemyProjectileKind,
  angle: number,
  distance: number,
): void {
  sim.injectEnemyProjectileForTest({
    kind,
    angle,
    distance,
    speed: 140,
    radialHalfSize: 7,
    angularHalfWidth: 0.08,
  });
}

describe('6 Distinct RPG Hero Class Ability Kits (24 Unique Skills)', () => {
  it('defines unique RPG roles and 24 completely distinct ability names while keeping Master Wizard classic', () => {
    expect(HERO_CLASSES.length).toBe(6);

    const roles = HERO_CLASSES.map((h) => h.role);
    expect(new Set(roles).size).toBe(6);

    const allAbilityNames = HERO_CLASSES.flatMap((h) => h.abilities.map((a) => a.name));
    expect(allAbilityNames.length).toBe(24);
    expect(new Set(allAbilityNames).size).toBe(24);

    const wizard = getHeroClass('master_wizard');
    expect(wizard.role).toBe('Caster');
    expect(wizard.abilities.map((a) => a.name)).toEqual([
      'FIREBALL',
      'FROST NOVA',
      'ARCANE DASH',
      'CHAIN LIGHTNING',
    ]);
  });

  it('Master Wizard keeps classic Fireball, Frost Nova, Arcane Dash, and Chain Lightning', () => {
    const sim = setupSiegeSim('master_wizard', 101);
    const angle = sim.getSnapshot().player.angle;

    expect(sim.castFireball()).toBe(true);
    expect(sim.getSnapshot().fireballs.length).toBe(1);
    expect(sim.getSnapshot().fireballs[0]!.style ?? 'fireball').toBe('fireball');
    expect(sim.getSnapshot().meleeSlashes.length).toBe(0);

    spawnCreature(sim, 'goblin', angle, 120, 1);
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().frostWaves.length).toBeGreaterThanOrEqual(1);

    expect(sim.castArcaneDash()).toBe(true);
    expect(sim.getSnapshot().dashGhosts.length).toBeGreaterThanOrEqual(2);

    spawnCreature(sim, 'skeleton', angle + 0.5, 220, 2);
    expect(sim.castChainLightning()).toBe(true);
    expect(sim.getSnapshot().lightningBolts.length).toBeGreaterThanOrEqual(1);
  });

  it('Elder Witch casts Venom Volley (dual bolts), Blight Pool (zone dissolves projectiles), Broom Flight, and Soul Hex', () => {
    const sim = setupSiegeSim('elder_witch', 202);
    const angle = sim.getSnapshot().player.angle;

    // Slot 1: Venom Volley shoots 2 piercing venom_bolt projectiles
    const startCharges = sim.getSnapshot().abilities.fireballCharges;
    expect(sim.castFireball()).toBe(true);
    const afterVolley = sim.getSnapshot();
    expect(afterVolley.fireballs.length).toBe(2);
    expect(afterVolley.fireballs.every((f) => f.style === 'venom_bolt')).toBe(true);
    expect(afterVolley.abilities.fireballCharges).toBe(startCharges - 1);

    // Slot 2: Blight Pool spawns toxic emerald HazardZone that ticks damage & dissolves arrows
    spawnCreature(sim, 'goblin', angle, 150, 1);
    spawnProjectile(sim, 'bone_arrow', angle, 150);
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().hazardZones.some((z) => z.kind === 'blight_pool')).toBe(true);

    // Step forward so the blight pool ticks damage and dissolves the enemy arrow
    for (let i = 0; i < 40; i++) sim.step(1 / 60, IDLE);
    expect(sim.getSnapshot().enemyProjectiles.length).toBe(0);
    expect(sim.getSnapshot().kills).toBeGreaterThanOrEqual(1);

    // Slot 3: Broom Flight drops trailing blight spore zones
    const zonesBefore = sim.getSnapshot().hazardZones.length;
    expect(sim.castArcaneDash()).toBe(true);
    expect(sim.getSnapshot().hazardZones.length).toBeGreaterThan(zonesBefore);

    // Slot 4: Soul Hex drops emerald soul_hex SkyBeams & siphons +1 charge
    const chargesBeforeHex = sim.getSnapshot().abilities.fireballCharges;
    spawnCreature(sim, 'orc', angle + 0.2, 220, 2);
    spawnCreature(sim, 'orc', angle - 0.3, 240, 2);
    expect(sim.castChainLightning()).toBe(true);
    const afterHex = sim.getSnapshot();
    expect(afterHex.skyBeams.some((b) => b.kind === 'soul_hex')).toBe(true);
    expect(afterHex.abilities.fireballCharges).toBeGreaterThanOrEqual(chargesBeforeHex);
  });

  it('Sun Paladin cleaves with Sunblade (shatters monsters, arrows & maze walls), Consecration, Shield Bash (reforges Aegis), and Judgment', () => {
    const sim = setupSiegeSim('sun_paladin', 303);
    const angle = sim.getSnapshot().player.angle;

    // Slot 1: Sunblade spawns a golden MeleeSlash + crescent axe_wave, cleaves close monsters & shatters arrows
    spawnCreature(sim, 'goblin', angle, 115, 2);
    spawnProjectile(sim, 'bone_arrow', angle, 115);
    expect(sim.castFireball()).toBe(true);
    const afterBlade = sim.getSnapshot();
    expect(afterBlade.meleeSlashes.some((s) => s.style === 'sunblade')).toBe(true);
    expect(afterBlade.fireballs.some((f) => f.style === 'axe_wave')).toBe(true);
    expect(afterBlade.kills).toBeGreaterThanOrEqual(1);
    expect(afterBlade.enemyProjectiles.length).toBe(0);

    // Slot 2: Consecration creates a full-ring hallowed gold HazardZone
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().hazardZones.some((z) => z.kind === 'consecration' && z.fullRing)).toBe(true);

    // Slot 3: Shield Bash spawns shield_bash MeleeSlash and reforges Arcane Aegis when striking 2+ foes
    // First consume initial Aegis via a collision
    spawnCreature(sim, 'goblin', angle, 66, 1);
    sim.step(1 / 60, IDLE);
    expect(sim.getSnapshot().abilities.hasAegisShield).toBe(false);

    // Clear invuln & place 2 goblins directly in front of the Shield Bash sweep
    for (let i = 0; i < 75; i++) sim.step(1 / 60, IDLE);
    sim.clearObstaclesForTest();
    const bashAngle = sim.getSnapshot().player.angle;
    spawnCreature(sim, 'goblin', bashAngle + 0.15, 110, 1);
    spawnCreature(sim, 'goblin', bashAngle + 0.35, 120, 1);
    expect(sim.castArcaneDash()).toBe(true);
    const afterBash = sim.getSnapshot();
    expect(afterBash.meleeSlashes.some((s) => s.style === 'shield_bash')).toBe(true);
    expect(afterBash.abilities.hasAegisShield).toBe(true);

    // Slot 4: Judgment drops golden judgment SkyBeams
    spawnCreature(sim, 'iron_golem', bashAngle + 1.0, 220, 4);
    expect(sim.castChainLightning()).toBe(true);
    expect(sim.getSnapshot().skyBeams.some((b) => b.kind === 'judgment')).toBe(true);

    // Wall Maze Minigame compatibility: Sunblade cleaves incoming walls cleanly
    const wallSim = new GameSimulation(createDefaultGameConfig(304));
    wallSim.setStartBiome(WALL_MAZE_BIOME_INDEX, false);
    wallSim.setAdventurerSkin('sun_paladin');
    wallSim.startRun(304);
    wallSim.clearObstaclesForTest();
    wallSim.injectWallForTest({
      sector: wallSim.getPlayerSector(),
      sectorCount: wallSim.getSnapshot().biome.sectors,
      distance: 110,
      thickness: 20,
      stageId: 'ek_village',
    });
    const wallsBefore = wallSim.getSnapshot().walls.length;
    expect(wallSim.castFireball()).toBe(true);
    expect(wallSim.getSnapshot().walls.length).toBeLessThan(wallsBefore);
  });

  it('Shadow Rogue unleashes Twin Fang, 360° Fan of Knives, Smoke Cloud Shadowstep, and Death Mark', () => {
    const sim = setupSiegeSim('shadow_rogue', 404);
    const angle = sim.getSnapshot().player.angle;

    // Slot 1: Twin Fang creates twin_fang MeleeSlash + 2 piercing throwing daggers
    expect(sim.castFireball()).toBe(true);
    const afterFang = sim.getSnapshot();
    expect(afterFang.meleeSlashes.some((s) => s.style === 'twin_fang')).toBe(true);
    expect(afterFang.fireballs.filter((f) => f.style === 'dagger').length).toBe(2);

    // Slot 2: Fan of Knives fires 10+ 360° spinning daggers
    const daggersBefore = sim.getSnapshot().fireballs.length;
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().fireballs.length - daggersBefore).toBeGreaterThanOrEqual(10);

    // Slot 3: Shadowstep drops a violet smoke_cloud HazardZone
    expect(sim.castArcaneDash()).toBe(true);
    expect(sim.getSnapshot().hazardZones.some((z) => z.kind === 'smoke_cloud')).toBe(true);

    // Slot 4: Death Mark drops death_mark SkyBeams on enemies
    spawnCreature(sim, 'dark_knight', angle + 0.4, 200, 3);
    expect(sim.castChainLightning()).toBe(true);
    expect(sim.getSnapshot().skyBeams.some((b) => b.kind === 'death_mark')).toBe(true);
  });

  it('Pyro Berserker cleaves 3-HP Iron Golems with Axe Cleave, spins Whirlwind, slams Heroic Leap, and erupts Seismic Sunder', () => {
    const sim = setupSiegeSim('pyro_berserker', 505);
    const angle = sim.getSnapshot().player.angle;

    // Slot 1: Axe Cleave deals 3 base damage — one-shots a 3-HP Iron Golem!
    spawnCreature(sim, 'iron_golem', angle, 120, 3);
    expect(sim.castFireball()).toBe(true);
    const afterAxe = sim.getSnapshot();
    expect(afterAxe.meleeSlashes.some((s) => s.style === 'greataxe')).toBe(true);
    expect(afterAxe.kills).toBeGreaterThanOrEqual(1);

    // Slot 2: Whirlwind sets whirlwindSec > 2, cleaves immediately, AND continues spinning AoE cleaves over time
    const killsBeforeWhirlwind = sim.getSnapshot().kills;
    spawnCreature(sim, 'goblin', angle + 2.5, 120, 1);
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().abilities.whirlwindSec).toBeGreaterThan(2);
    expect(sim.getSnapshot().kills).toBeGreaterThan(killsBeforeWhirlwind);

    const killsAfterInitial = sim.getSnapshot().kills;
    spawnCreature(sim, 'goblin', angle - 2.0, 125, 1);
    for (let i = 0; i < 35; i++) sim.step(1 / 60, IDLE);
    expect(sim.getSnapshot().kills).toBeGreaterThan(killsAfterInitial);

    // Slot 3: Heroic Leap creates a 360° leap_slam MeleeSlash
    expect(sim.castArcaneDash()).toBe(true);
    expect(sim.getSnapshot().meleeSlashes.some((s) => s.style === 'leap_slam')).toBe(true);

    // Slot 4: Seismic Sunder erupts fissure_pillar SkyBeams & spawns burning fissure HazardZone
    spawnCreature(sim, 'orc', angle + 0.6, 200, 2);
    expect(sim.castChainLightning()).toBe(true);
    const afterSunder = sim.getSnapshot();
    expect(afterSunder.skyBeams.some((b) => b.kind === 'fissure_pillar')).toBe(true);
    expect(afterSunder.hazardZones.some((z) => z.kind === 'fissure')).toBe(true);
  });

  it('Frost Necromancer reaps with Soul Scythe + Bone Lance, summons 3 Skeletons with Raise Dead, and raises allies via Wraith Walk & Soul Harvest', () => {
    const sim = setupSiegeSim('frost_necromancer', 606);
    const angle = sim.getSnapshot().player.angle;

    // Slot 1: Soul Scythe creates scythe MeleeSlash + piercing bone_lance projectile
    expect(sim.castFireball()).toBe(true);
    const afterScythe = sim.getSnapshot();
    expect(afterScythe.meleeSlashes.some((s) => s.style === 'scythe')).toBe(true);
    const lance = afterScythe.fireballs.find((f) => f.style === 'bone_lance');
    expect(lance).toBeDefined();
    expect(lance!.pierceLeft ?? 0).toBeGreaterThanOrEqual(3);

    // Slot 2: Raise Dead summons 3 allied frost_skeleton minions that hunt & slay monsters
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().alliedMinions.length).toBe(3);
    expect(sim.getSnapshot().abilities.activeMinions).toBe(3);

    spawnCreature(sim, 'goblin', angle, 120, 1);
    for (let i = 0; i < 50; i++) sim.step(1 / 60, IDLE);
    expect(sim.getSnapshot().kills).toBeGreaterThanOrEqual(1);

    // Slot 3: Wraith Walk summons an additional allied skeleton (up to cap)
    const minionsBefore = sim.getSnapshot().alliedMinions.length;
    expect(sim.castArcaneDash()).toBe(true);
    expect(sim.getSnapshot().alliedMinions.length).toBeGreaterThanOrEqual(minionsBefore);

    // Slot 4: Soul Harvest reaps monsters, drops icy soul_harvest SkyBeams, and raises an allied skeleton from a kill
    sim.clearObstaclesForTest();
    spawnCreature(sim, 'goblin', angle + 0.4, 180, 1);
    expect(sim.castChainLightning()).toBe(true);
    const afterHarvest = sim.getSnapshot();
    expect(afterHarvest.skyBeams.some((b) => b.kind === 'soul_harvest')).toBe(true);
    expect(afterHarvest.alliedMinions.length).toBeGreaterThanOrEqual(1);
    expect(afterHarvest.player.castAnimSec ?? 0).toBeGreaterThan(0);
    expect(afterHarvest.player.castSlot).toBe(3);

    // Verify castAnimSec decays cleanly to 0 over time and melee swings alternate castSwingFlip
    for (let i = 0; i < 40; i++) sim.step(1 / 60, IDLE);
    expect(sim.getSnapshot().player.castAnimSec).toBe(0);
    const flipBefore = Boolean(sim.getSnapshot().player.castSwingFlip);
    expect(sim.castFireball()).toBe(true);
    expect(Boolean(sim.getSnapshot().player.castSwingFlip)).toBe(!flipBefore);
    expect(sim.getSnapshot().player.castAnimSec ?? 0).toBeGreaterThan(0);
  });
});
