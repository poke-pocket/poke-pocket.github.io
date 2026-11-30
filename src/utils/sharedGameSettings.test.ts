import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialSave, createPet, loadSave, SAVE_STORAGE_KEY } from './petEngine';
import type { GameSave } from '../types/pet';
import { mergeGameSettings, persistDemoSettings } from './sharedGameSettings';

describe('shared demo system settings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('merges settings without replacing Pokémon, progress or other preferences', () => {
    const save=createInitialSave(1000),pet=createPet('pikachu','伙伴',1000);
    save.pets=[pet];save.activePetId=pet.id;save.coins=321;
    const updated=mergeGameSettings(save,{bgmVolume:25,prefs:{cameraFollowMode:'overhead'}});
    expect(updated.pets).toEqual(save.pets);
    expect(updated.activePetId).toBe(pet.id);
    expect(updated.coins).toBe(321);
    expect(updated.bgmVolume).toBe(25);
    expect(updated.prefs?.cameraFollowMode).toBe('overhead');
  });

  it('does not create a save in a fresh browser, and preserves existing progress', () => {
    const values=new Map<string,string>();
    const localStorage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)};
    vi.stubGlobal('window',{localStorage});
    expect(persistDemoSettings({bgmEnabled:false})).toBe(false);
    expect(values.size).toBe(0);
    const save=createInitialSave(1000);save.coins=452;
    values.set(SAVE_STORAGE_KEY,JSON.stringify(save));
    expect(persistDemoSettings({bgmEnabled:false,prefs:{cameraFollowMode:'free'}})).toBe(true);
    const saved=JSON.parse(values.get(SAVE_STORAGE_KEY)!);
    expect(saved.coins).toBe(452);
    expect(saved.pets).toEqual(save.pets);
    expect(saved.bgmEnabled).toBe(false);
    expect(saved.prefs.cameraFollowMode).toBe('free');
  });

  it('restores settings and stored progress when switching entries or reloading', () => {
    const save=createInitialSave(),pet=createPet('pikachu','伙伴');
    save.pets=[pet];save.storedPets=[createPet('bulbasaur','寄存伙伴')];save.activePetId=pet.id;
    save.prefs={cameraFollowMode:'chase',worldWeatherMode:'rain',worldTimeMode:'night'};
    save.trainerProfile={name:'训练家'};save.cryEnabled=false;save.cryVolume=35;save.combatSfxEnabled=false;
    save.meta={demoTest:true} as unknown as GameSave['meta'];
    const values=new Map([[SAVE_STORAGE_KEY,JSON.stringify(save)]]);
    vi.stubGlobal('window',{localStorage:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)}});
    const loaded=loadSave();
    expect(loaded.prefs).toEqual(save.prefs);
    expect(loaded.trainerProfile).toEqual(save.trainerProfile);
    expect(loaded.storedPets?.[0].id).toBe(save.storedPets[0].id);
    expect(loaded.meta).toEqual(save.meta);
    expect([loaded.cryEnabled,loaded.cryVolume,loaded.combatSfxEnabled]).toEqual([false,35,false]);
  });
});
