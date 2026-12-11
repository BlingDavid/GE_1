import { describe, expect, it } from 'vitest';
import { computeAutopilotInput } from '../src/engine/ai/autopilot';
import { getSectorArc, normalizeAngle } from '../src/engine/math/polar';
import { GameSimulation } from '../src/engine/world/simulation';
import { createDefaultGameConfig } from '../src/game/config';
import type { MazeTier } from '../src/engine/core/types';

interface SimulationScenario {
  label: string;
  biomeIndex: number;
  endlessMode: boolean;
  seed: number;
  targetSec: number;
  expectedFinalStageName?: string;
  expectedRealmsCount?: number;
}

interface SimulationRunReport {
  label: string;
  seed: number;
  survived: boolean;
  elapsedSec: number;
  targetSec: number;
  stageIndex: number;
  totalStages: number;
  stageName: string;
  maxTier: MazeTier;
  wallsCleared: number;
  reversals: number;
  realmsVisited: string[];
  stepsExecuted: number;
  wallClockMs: number;
  simSecPerRealSec: number;
  stepsPerSec: number;
  hitDiagnostic?: string;
}

function runHeadlessAutopilot(scenario: SimulationScenario): SimulationRunReport {
  const config = createDefaultGameConfig(scenario.seed);
  const sim = new GameSimulation(config);
  sim.setAutoPickBoons(true);
  sim.setStartBiome(scenario.biomeIndex, scenario.endlessMode);

  let reversals = 0;
  let damageTaken = 0;
  let maxTier: MazeTier = 1;
  const realmsVisited: string[] = [];

  sim.onEvent((event) => {
    if (event.type === 'run_started') {
      realmsVisited.push(event.biomeId);
    } else if (event.type === 'biome_changed') {
      if (!realmsVisited.includes(event.toBiomeId)) {
        realmsVisited.push(event.toBiomeId);
      }
    } else if (event.type === 'rotation_reversed') {
      reversals++;
    } else if (event.type === 'player_damaged' || event.type === 'shield_broken') {
      damageTaken++;
    } else if (event.type === 'tier_changed') {
      if (event.tier > maxTier) {
        maxTier = event.tier;
      }
    }
  });

  sim.startRun(scenario.seed);
  const initialSnap = sim.getReadonlySnapshot();
  if (initialSnap.mazeTier > maxTier) {
    maxTier = initialSnap.mazeTier;
  }

  const dt = config.fixedTimestep; // 1/240s
  const totalSteps = Math.ceil(scenario.targetSec / dt);
  let stepsExecuted = 0;

  const t0 = performance.now();
  for (let step = 0; step < totalSteps; step++) {
    const snap = sim.getReadonlySnapshot();
    if (snap.phase !== 'playing') {
      break;
    }
    const input = computeAutopilotInput(snap, config);
    sim.step(dt, input);
    stepsExecuted++;
  }
  const wallClockMs = Math.max(0.001, performance.now() - t0);

  const finalSnap = sim.getSnapshot();
  const survived = finalSnap.phase === 'playing' && finalSnap.player.alive && damageTaken === 0;

  let hitDiagnostic: string | undefined;
  if (!survived) {
    const nearbyWalls = finalSnap.walls
      .filter((w) => w.distance < config.playerOrbitRadius + 140)
      .slice(0, 12)
      .map((w) => `s${w.sector}/${w.sectorCount}@d=${w.distance.toFixed(1)}..${(w.distance + w.thickness).toFixed(1)}`)
      .join(', ');
    const nearbyDivs = finalSnap.dividers
      .filter((d) => d.innerDistance < config.playerOrbitRadius + 140)
      .slice(0, 8)
      .map((d) => `b${d.boundaryIndex}/${d.sectorCount}@${d.innerDistance.toFixed(1)}..${d.outerDistance.toFixed(1)}`)
      .join(', ');
    hitDiagnostic =
      `HIT @ ${finalSnap.elapsedSec.toFixed(3)}s | biome=${finalSnap.biome.id} stage=${finalSnap.stage.name} ` +
      `tier=${finalSnap.mazeTier} speed=${finalSnap.wallSpeed.toFixed(1)} ` +
      `playerAngle=${finalSnap.player.angle.toFixed(3)} sector=${sim.getPlayerSector()} | ` +
      `walls=[${nearbyWalls}] | divs=[${nearbyDivs}]`;
  }

  const elapsedRealSec = wallClockMs / 1000;
  return {
    label: scenario.label,
    seed: scenario.seed,
    survived,
    elapsedSec: finalSnap.elapsedSec,
    targetSec: scenario.targetSec,
    stageIndex: finalSnap.stageIndex,
    totalStages: finalSnap.biome.stages.length,
    stageName: finalSnap.stage.name,
    maxTier,
    wallsCleared: finalSnap.wallsCleared,
    reversals,
    realmsVisited,
    stepsExecuted,
    wallClockMs,
    simSecPerRealSec: finalSnap.elapsedSec / elapsedRealSec,
    stepsPerSec: stepsExecuted / elapsedRealSec,
    hitDiagnostic,
  };
}

function formatSummaryTable(reports: readonly SimulationRunReport[]): string {
  const headers = [
    'Realm / Mode',
    'Seed',
    'Outcome',
    'Stage',
    'Tier',
    'Walls',
    'Rev',
    'Speed (sim-s/s)',
    'Steps/s',
  ];
  const rows = reports.map((r) => [
    r.label,
    String(r.seed),
    r.survived ? `SURVIVED (${r.elapsedSec.toFixed(1)}s)` : `HIT @ ${r.elapsedSec.toFixed(2)}s`,
    `${r.stageIndex + 1}/${r.totalStages} ${r.stageName}`,
    `T${r.maxTier}`,
    String(r.wallsCleared),
    String(r.reversals),
    `${r.simSecPerRealSec.toFixed(0)}x`,
    `${Math.round(r.stepsPerSec).toLocaleString()}`,
  ]);

  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => (row[i] ?? '').length)),
  );
  const pad = (cols: string[]) =>
    '| ' + cols.map((c, i) => c.padEnd(widths[i]!)).join(' | ') + ' |';
  const sep = '|-' + widths.map((w) => '-'.repeat(w)).join('-|-') + '-|';

  return [pad(headers), sep, ...rows.map(pad)].join('\n');
}

describe('Autopilot AI unit behavior', () => {
  it('returns idle input when no incoming walls are ahead', () => {
    const config = createDefaultGameConfig(42);
    const sim = new GameSimulation(config);
    sim.startRun(42);
    sim.clearObstaclesForTest();

    const input = computeAutopilotInput(sim.getReadonlySnapshot(), config);
    expect(input).toEqual({ left: false, right: false });
  });

  it('steers directly toward an open gap sector and centers cleanly within deadzone', () => {
    const config = createDefaultGameConfig(42);
    const sim = new GameSimulation(config);
    sim.startRun(42);
    sim.clearObstaclesForTest();

    // Inject a 6-sector ring with ONLY sector 2 open
    for (let s = 0; s < 6; s++) {
      if (s !== 2) {
        sim.injectWallForTest({
          sector: s,
          sectorCount: 6,
          distance: 220,
          thickness: 24,
          stageId: 'ek_village',
        });
      }
    }

    // Player starts at sector 0 center -> should steer right (+CW) toward sector 2
    const initialInput = computeAutopilotInput(sim.getReadonlySnapshot(), config);
    expect(initialInput).toEqual({ left: false, right: true });

    // Step until player reaches sector 2 center
    const dt = config.fixedTimestep;
    for (let i = 0; i < 120; i++) {
      const inp = computeAutopilotInput(sim.getReadonlySnapshot(), config);
      sim.step(dt, inp);
    }

    expect(sim.getPlayerSector()).toBe(2);
    const settled = computeAutopilotInput(sim.getReadonlySnapshot(), config);
    expect(settled).toEqual({ left: false, right: false });
  });

  it('steers the unblocked way around a RadialDivider straddling the player orbit', () => {
    const config = createDefaultGameConfig(42);
    const sim = new GameSimulation(config);
    sim.startRun(42);
    sim.clearObstaclesForTest();

    // Player starts at sector 0 center (PI/6). Open sector is sector 1 (PI/2).
    // Place a divider directly on boundary 1 (between sector 0 and sector 1) straddling the player!
    for (let s = 0; s < 6; s++) {
      if (s !== 1) {
        sim.injectWallForTest({
          sector: s,
          sectorCount: 6,
          distance: 240,
          thickness: 24,
          stageId: 'ek_village',
        });
      }
    }
    sim.injectDividerForTest({
      boundaryIndex: 1,
      sectorCount: 6,
      innerDistance: config.playerOrbitRadius - 15,
      outerDistance: config.playerOrbitRadius + 40,
      halfWidthRad: 0.044,
      stageId: 'ek_village',
    });

    // Direct CW path is blocked by boundary 1 -> autopilot must steer CCW (left: true) around!
    const input = computeAutopilotInput(sim.getReadonlySnapshot(), config);
    expect(input).toEqual({ left: true, right: false });

    // Confirm sector center calculation sanity
    expect(normalizeAngle(getSectorArc(1, 6).center)).toBeCloseTo(Math.PI / 2, 5);
  });
});

describe('Headless 240Hz Multi-Realm & Endless Odyssey Playtest Suite', () => {
  it('completes all 4 medieval realms across 3 seeds each and a 220s Endless Odyssey run', () => {
    const scenarios: SimulationScenario[] = [
      // 1. Emerald Kingdom (6 lanes)
      { label: 'Emerald Kingdom', biomeIndex: 0, endlessMode: false, seed: 101, targetSec: 65, expectedFinalStageName: "Dark Lord's Fortress" },
      { label: 'Emerald Kingdom', biomeIndex: 0, endlessMode: false, seed: 202, targetSec: 65, expectedFinalStageName: "Dark Lord's Fortress" },
      { label: 'Emerald Kingdom', biomeIndex: 0, endlessMode: false, seed: 303, targetSec: 65, expectedFinalStageName: "Dark Lord's Fortress" },
      // 2. Sunlit Harvest Realm (6 lanes)
      { label: 'Sunlit Harvest Realm', biomeIndex: 1, endlessMode: false, seed: 101, targetSec: 65, expectedFinalStageName: 'Cinder Keep' },
      { label: 'Sunlit Harvest Realm', biomeIndex: 1, endlessMode: false, seed: 202, targetSec: 65, expectedFinalStageName: 'Cinder Keep' },
      { label: 'Sunlit Harvest Realm', biomeIndex: 1, endlessMode: false, seed: 303, targetSec: 65, expectedFinalStageName: 'Cinder Keep' },
      // 3. Celestial Sky Citadel (7 lanes)
      { label: 'Celestial Sky Citadel', biomeIndex: 2, endlessMode: false, seed: 101, targetSec: 65, expectedFinalStageName: 'Aether Sovereign Bastion' },
      { label: 'Celestial Sky Citadel', biomeIndex: 2, endlessMode: false, seed: 202, targetSec: 65, expectedFinalStageName: 'Aether Sovereign Bastion' },
      { label: 'Celestial Sky Citadel', biomeIndex: 2, endlessMode: false, seed: 303, targetSec: 65, expectedFinalStageName: 'Aether Sovereign Bastion' },
      // 4. Moonlit Crystal Dominion (8 lanes + Tier 3-4 dividers)
      { label: 'Moonlit Crystal Dominion', biomeIndex: 3, endlessMode: false, seed: 101, targetSec: 65, expectedFinalStageName: 'Eclipse Citadel' },
      { label: 'Moonlit Crystal Dominion', biomeIndex: 3, endlessMode: false, seed: 202, targetSec: 65, expectedFinalStageName: 'Eclipse Citadel' },
      { label: 'Moonlit Crystal Dominion', biomeIndex: 3, endlessMode: false, seed: 303, targetSec: 65, expectedFinalStageName: 'Eclipse Citadel' },
      // 5. Monster Siege (360° Creature Horde: Goblins -> Skeletons -> Orcs -> Dark Knights -> Dragons)
      { label: 'Monster Siege (360°)', biomeIndex: 4, endlessMode: false, seed: 101, targetSec: 65, expectedFinalStageName: "Dragon's Wrath" },
      { label: 'Monster Siege (360°)', biomeIndex: 4, endlessMode: false, seed: 202, targetSec: 65, expectedFinalStageName: "Dragon's Wrath" },
      { label: 'Monster Siege (360°)', biomeIndex: 4, endlessMode: false, seed: 303, targetSec: 65, expectedFinalStageName: "Dragon's Wrath" },
      // 6. Full Endless Odyssey (all 4 classic realms)
      { label: 'Endless Odyssey (All 4)', biomeIndex: 0, endlessMode: true, seed: 777, targetSec: 220, expectedRealmsCount: 4 },
    ];

    const reports = scenarios.map(runHeadlessAutopilot);

    console.log('\n=== GE_1 (WILDWARD) 240Hz AI AUTOPILOT PLAYTEST SIMULATION REPORT ===\n');
    console.log(formatSummaryTable(reports));
    console.log('');

    const failures = reports.filter((r) => !r.survived);
    if (failures.length > 0) {
      for (const f of failures) {
        console.error(`[DIAGNOSTIC] ${f.label} (seed ${f.seed}): ${f.hitDiagnostic}`);
      }
    }

    for (let i = 0; i < reports.length; i++) {
      const report = reports[i]!;
      const scenario = scenarios[i]!;
      expect(report.survived, report.hitDiagnostic ?? `${report.label} seed ${report.seed} died early`).toBe(true);
      expect(report.elapsedSec).toBeGreaterThanOrEqual(scenario.targetSec - 0.01);

      if (scenario.expectedFinalStageName) {
        expect(report.stageIndex).toBe(4);
        expect(report.stageName).toBe(scenario.expectedFinalStageName);
      }
      if (scenario.expectedRealmsCount) {
        expect(report.realmsVisited.length).toBe(scenario.expectedRealmsCount);
      }
    }
  }, 15_000);
});
