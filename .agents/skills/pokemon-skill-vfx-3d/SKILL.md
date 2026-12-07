---
name: pokemon-skill-vfx-3d
description: >-
  Use when designing, creating, upgrading, or debugging 3D Pokémon skill VFX,
  terrain/landform reactions, destructible skill constructs, shatter SFX, or
  Combat Lab per-skill entity sliders in the pixel-pet-pocket codebase.
---

# 3D Pokémon Skill Design & Implementation Workflow

Follow this end-to-end procedure whenever adding, reworking, or fixing a 3D skill in `pixel-pet-pocket`.

## Step 1: Classify Move Identity & Spatial Mechanics

Before writing meshes, define the move strictly from its **name and fantasy** (never copy an unrelated template):

1. **Archetype & Sub-style**: Update `resolveMoveStyleProfile3D` in `src/world3d/moveVisualSignature3D.ts`.
   - Set `subStyle`, `styleTagZh`, `paletteOverride`, `audioVariant`, and `anchorMode` (`'target' | 'caster_fixed' | 'caster_follow'`).
   - For Electric moves, always define a move-specific `electricArc` (`ElectricArcSpec3D`: `thickness`, `haloRatio`, `jaggedness`, `coreHex`, `haloHex`, `accentHex`, `flickerHz`, `motif`).
   - Keep `v_emblem_dive` restricted to `v_create` and `anvil_slam` restricted to genuine hammer/club moves.
2. **Semantic Entity Labels**: Update `resolveSkillEntityLabelsZh` in `src/world3d/moveVisualSignature3D.ts` so Combat Lab displays move-specific Chinese nouns (e.g., `雪矛数量/雪矛密度/雪矛大小`, `陨石数量/陨石密度/陨石大小`, `雾团数量/雾气密度/雾团大小`).

## Step 2: Build Authentic 3D VFX Geometry

Edit `src/world3d/moveSignatureVfxBuilders3D.ts` (for signature/status/electric/barrier sub-styles) or `src/world3d/physicalSkillVfx3D.ts` (for core archetypes like `draco_meteor`, `rock_slide`, `stone_edge`, `ice_spears`, `lightning_strike`):

- **Banned primitives / looks**:
  - Never use `geos.meteorGeo` or large round spheres as barriers or mist clouds.
  - Never rely on pure-white additive ribbons that wash out silhouettes; use cel-lit `makeLambertMat` with contrasting mid/deep/edge tones for solid constructs (ice lances, rocks, crystal plates).
- **Fractal Lightning**: Use `createBranchingLightningTree3D` / `writeFractalLightningBolt` from `src/world3d/fractalLightning3D.ts` (main trunk + primary core/halo forks + secondary sub-twigs).
- **Entity Tuning Wiring**: Wire `entityCountMult`, `entityDensityMult` (`spread = 1 / Math.sqrt(entityDensityMult)`), and `entitySizeMult` with safe upper clamps (e.g., `1..24` lances, `1..20` meteors, `2..36` boulders, `6..28` fog puffs) so unbounded UI inputs never freeze WebGL.
- **Zero Leaks**: Allocate per-cast dynamic geometries via `allocBoltGeo` / `disposableGeos` and materials via `makeBasicMat` / `makeLambertMat` / `makeElementalStreamMat` so Actor cleanup disposes everything automatically.

## Step 3: Wire World, Landform, Construct & Audio Feedback

1. **Terrain & Surface Accumulation**:
   - Check `resolveSkillLandformProfile3D` in `src/world3d/worldSkillInteraction3D.ts` so the move triggers only authentic terrain edits (and does not accidentally invoke `slash_gouge`).
   - Check `src/world3d/worldSurfaceAccumulation3D.ts` for walkable 3D surface deposits (`snow`, `water`, `sand`, `mud`) and emergent reactions (`water + sand -> mud`, `fire + mud -> steam`).
2. **Destructible Constructs & Shatter SFX**:
   - Check `src/world3d/destructibleSkillConstructs3D.ts` (`resolveSkillConstructSpec3D`, `spawnForSkill`) for colliding ice/stone constructs; preserve `onShatter` hook -> `sound.playShatterSfx('ice' | 'stone', intensity)` in `src/utils/sound.ts`.
3. **Combat Lab Integration**:
   - Verify `tools/world-demo/src/combatDestructionShowcase.ts` passes `entityCountMultiplier`, `entityDensityMultiplier`, `entitySizeMultiplier` into both `skillVfx.castMoveVfx` and `skillConstructs.spawnForSkill`.
   - Verify `tools/world-demo/src/combatLabPanel.ts` preserves URL query parameters (`ecount`, `edensity`, `esize`) and syncs labels on skill selection.

## Step 4: Verify Before Commit / Deploy

1. Add or update focused unit tests in `src/world3d/destructibleSkillConstructs3D.test.ts` and `tools/world-demo/src/combatLabPanel.test.ts` (cover routing, entity scaling, zero-sphere barriers, landform/surface interactions).
2. Run the targeted Vitest suite:
   ```bash
   npx vitest run src/world3d/destructibleSkillConstructs3D.test.ts src/world3d/physicalSkillVfx3D.test.ts src/world3d/physicalParticleField3D.test.ts src/world3d/pixelStylePipeline3D.test.ts src/world3d/directionalAndScaleDestruction3D.test.ts src/world3d/worldDestructionState3D.test.ts tools/world-demo/src/combatLabPanel.test.ts
   ```
3. Run production build:
   ```bash
   npm run build
   ```
4. Stage only intentional source/test files (never `tsconfig.app.tsbuildinfo` / `tsconfig.node.tsbuildinfo`), commit, push to `origin/main`, and verify GitHub Pages workflow (`gh run watch`).
