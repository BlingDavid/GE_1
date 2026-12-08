# GE_1 — Wildward Chronicles (144fps+ Circular Medieval Pixel-Art Engine)

**GE_1** is a lean, zero-runtime-dependency TypeScript game engine built for **144fps+** high-speed circular radial maze adventures. Its playable flagship (**Wildward**) renders a 16-bit cozy-fantasy medieval world inside a circular compass portal where incoming curved landscape arcs carry handcrafted pixel-art cottages, castles, blossom forests, sky temples, and crystal citadels.

## Key Features

- **True Circular Medieval World:** Framed inside an ornate pre-baked wooden-and-gold compass bezel with atmospheric horizon mist, concentric circular elevation rings, curved arc walls, and a pulsing circular central sanctuary medallion.
- **144fps+ Zero-GC Runtime Architecture:**
  - `240Hz` fixed simulation step (`FixedTimestepClock`) with in-place array compaction and zero per-frame allocations.
  - Native 32-bit virtual pixel resolution (`440px` tall) upscaled on the GPU compositor via CSS `image-rendering: pixelated`, eliminating full-screen CPU blits and per-frame circular clipping overhead.
  - Pre-compiled 32-bit EPX-refined `StageSpriteAtlas` (`32×32` wall props, `40×40` sanctuary landmarks) and `30Hz` throttled HUD updates with a live toggleable performance telemetry pill (`F`).
- **Four Complete 5-Stage Medieval Realms (20 Progressive Stages, Escalating Difficulty):**
  1. **Emerald Kingdom** *(Apprentice · 6 Lanes · 124 BPM)*: Cottage Village → Royal Keep → Blossom Forest → Whispering Dark Forest → Dark Lord's Fortress.
  2. **Sunlit Harvest Realm** *(Knight · 6 Lanes · 134 BPM)*: Millstone Hamlet → Golden Abbey → Autumn Briarwood → Bramble Hollow → Cinder Keep.
  3. **Celestial Sky Citadel** *(Warden · 7 Lanes · 142 BPM)*: Cloudport Terrace → Marble Acropolis → Windborne Gardens → Stormspire Causeway → Aether Sovereign Bastion.
  4. **Moonlit Crystal Dominion** *(Sovereign · 8 Lanes · 152 BPM)*: Starlight Glade → Moonstone Sanctuary → Twisted Violet Weald → Abyssal Crystal Cavern → Eclipse Citadel.
- **Two Selectable 32×32 Animated Pixel Spellcasters:** *Master Wizard* (shoots Red Fireballs) and *Elder Witch* (shoots Green Witchfire Fireballs).

## Quickstart

```bash
npm install
npm run dev       # Start local playable dev server (port 5173)
npm test          # Run automated headless Vitest suite + 240Hz benchmark
npm run typecheck # Run strict TypeScript check
npm run build     # Build static production bundle into dist/
```

## Controls

- **Steer:** `←` / `→` or `A` / `D` (or hold left/right half of screen on touch/pointer devices)
- **Cast Fireball (5 Charges):** `Space`, `↑`, or `W` (or click the **FIREBALL** HUD button to blast walls ahead in flames)
- **Start / Instant Retry:** `Space` or `Enter`
- **Pause / Resume:** `P` or `Esc`
- **Quick Restart:** `R`
- **Mute / Unmute Audio:** `M`
- **Toggle Performance HUD:** `F`