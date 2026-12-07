import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialSave, createPet, loadSave, SAVE_STORAGE_KEY } from './petEngine';
import {
  DEFAULT_GAME_PREFS,
  PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  PIXEL_STYLE_TIER_PRESETS,
  type GameSave,
} from '../types/pet';
import {
  applySharedSettingsToSave,
  loadSharedSaveForDemo,
  mergeGameSettings,
  persistDemoSettings,
  SHARED_SETTINGS_STORAGE_KEY,
} from './sharedGameSettings';

describe('shared demo & game system settings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('merges settings deeply without replacing Pokémon, progress or sibling pixelStyle targets', () => {
    const save = createInitialSave(1000);
    const pet = createPet('pikachu', '伙伴', 1000);
    save.pets = [pet];
    save.activePetId = pet.id;
    save.coins = 321;
    const updated = mergeGameSettings(save, {
      bgmVolume: 25,
      prefs: {
        cameraFollowMode: 'overhead',
        pixelStyle: {
          preset: 'ultra',
          pixelScale: 3,
          outlineMode: 'bold',
          ditherMode: 'gba',
          splatVfxDensity: 'high',
          volumetricSplatWorld: true,
          targets: {
            buildings: true,
            terrain: true,
            flora: true,
            vfx: true,
            characters: false,
            sky: true,
          },
        },
      },
    });
    expect(updated.pets).toEqual(save.pets);
    expect(updated.activePetId).toBe(pet.id);
    expect(updated.coins).toBe(321);
    expect(updated.bgmVolume).toBe(25);
    expect(updated.prefs?.cameraFollowMode).toBe('overhead');
    expect(updated.prefs?.pixelStyle?.preset).toBe('ultra');
    expect(updated.prefs?.pixelStyle?.pixelScale).toBe(3);
  });

  it('persists graphics & Ink-Style settings across reloads even without a game save, without fabricating a fake save', () => {
    const values = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    vi.stubGlobal('window', { localStorage });

    // Fresh browser: persisting settings writes ONLY SHARED_SETTINGS_STORAGE_KEY — NEVER creates a fake game save!
    expect(
      persistDemoSettings({
        bgmEnabled: false,
        prefs: {
          graphicsQuality: 'high',
          pixelStyle: {
            preset: 'ultra',
            pixelScale: 2,
            outlineMode: 'bold',
            ditherMode: 'gba',
            splatVfxDensity: 'high',
            volumetricSplatWorld: true,
            targets: {
              buildings: true,
              terrain: true,
              flora: true,
              vfx: true,
              characters: false,
              sky: true,
            },
          },
        },
      }),
    ).toBe(true);
    expect(values.has(SAVE_STORAGE_KEY)).toBe(false);
    expect(values.has('pocket_paw_slot_save_v2:slot_1')).toBe(false);
    expect(values.has(SHARED_SETTINGS_STORAGE_KEY)).toBe(true);

    // Reloading Demo World or applying to a main-game save restores 100% of graphics & Ink-Style config!
    const demoReloaded = loadSharedSaveForDemo();
    expect(demoReloaded.bgmEnabled).toBe(false);
    expect(demoReloaded.prefs?.graphicsQuality).toBe('high');
    expect(demoReloaded.prefs?.pixelStyle?.preset).toBe('ultra');
    expect(demoReloaded.prefs?.pixelStyle?.outlineMode).toBe('bold');
    expect(demoReloaded.prefs?.pixelStyle?.ditherMode).toBe('gba');

    const mainSave = applySharedSettingsToSave(createInitialSave(2000));
    expect(mainSave.prefs?.pixelStyle?.preset).toBe('ultra');

    // When a v2 slot save DOES exist, persistDemoSettings mirrors into it while preserving all Pokémon & coins!
    const slotSave = createInitialSave(1000);
    slotSave.coins = 452;
    values.set('pocket_paw_active_slot_v2', 'slot_1');
    values.set('pocket_paw_slot_save_v2:slot_1', JSON.stringify(slotSave));
    expect(persistDemoSettings({ prefs: { cameraFollowMode: 'free' } })).toBe(true);
    const savedV2 = JSON.parse(values.get('pocket_paw_slot_save_v2:slot_1')!);
    expect(savedV2.coins).toBe(452);
    expect(savedV2.pets).toEqual(slotSave.pets);
    expect(savedV2.prefs.cameraFollowMode).toBe('free');
  });

  it('restores settings and stored progress when switching entries or reloading', () => {
    const save = createInitialSave();
    const pet = createPet('pikachu', '伙伴');
    save.pets = [pet];
    save.storedPets = [createPet('bulbasaur', '寄存伙伴')];
    save.activePetId = pet.id;
    save.prefs = { cameraFollowMode: 'chase', worldWeatherMode: 'rain', worldTimeMode: 'night' };
    save.trainerProfile = { name: '训练家' };
    save.cryEnabled = false;
    save.cryVolume = 35;
    save.combatSfxEnabled = false;
    save.meta = { demoTest: true } as unknown as GameSave['meta'];
    const values = new Map([[SAVE_STORAGE_KEY, JSON.stringify(save)]]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    const loaded = loadSave();
    expect(loaded.prefs).toEqual(save.prefs);
    expect(loaded.trainerProfile).toEqual(save.trainerProfile);
    expect(loaded.storedPets?.[0].id).toBe(save.storedPets[0].id);
    expect(loaded.meta).toEqual(save.meta);
    expect([loaded.cryEnabled, loaded.cryVolume, loaded.combatSfxEnabled]).toEqual([false, 35, false]);
  });

  it('defaults 3D Pixel Style mode to ON (standard), migrates legacy pre-v2 off saves once, and respects explicit user opt-out', () => {
    const values = new Map<string, string>();
    const localStorage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    vi.stubGlobal('window', { localStorage });

    // 1. Fresh default must enable 3D Pixel Style mode out of the box
    expect(DEFAULT_GAME_PREFS.pixelStyle?.preset).toBe('standard');
    const freshDemo = loadSharedSaveForDemo();
    expect(freshDemo.prefs?.pixelStyle?.preset).toBe('standard');

    // 2. Legacy pre-v2 save with old default `preset: 'off'` (no schemaVer) upgrades cleanly to 'standard'
    const legacySave = createInitialSave(1000);
    legacySave.prefs = {
      pixelStyle: {
        preset: 'off',
        pixelScale: 2,
        ditherMode: 'natural',
        outlineMode: 'thin',
        splatVfxDensity: 'medium',
        volumetricSplatWorld: true,
        targets: { buildings: true, terrain: true, flora: true, vfx: true, characters: false, sky: false },
      },
    };
    values.set(SAVE_STORAGE_KEY, JSON.stringify(legacySave));
    const upgraded = loadSave();
    expect(upgraded.prefs?.pixelStyle?.preset).toBe('standard');
    expect(upgraded.prefs?.pixelStyle?.schemaVer).toBe(PIXEL_STYLE_DEFAULT_SCHEMA_VER);

    // 3. Explicit user toggle to OFF after v2 persists as 'off' across reloads
    expect(
      persistDemoSettings({
        prefs: {
          pixelStyle: { ...PIXEL_STYLE_TIER_PRESETS.off },
        },
      }),
    ).toBe(true);
    const optedOut = loadSharedSaveForDemo();
    expect(optedOut.prefs?.pixelStyle?.preset).toBe('off');
    expect(optedOut.prefs?.pixelStyle?.schemaVer).toBe(PIXEL_STYLE_DEFAULT_SCHEMA_VER);
  });
});
