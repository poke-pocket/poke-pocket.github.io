import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BUS_CABIN_SPILL_MAT,
  BUS_CABIN_STRIP_MAT,
  VEHICLE_CABIN_SPILL_MAT,
  VEHICLE_INTERIOR_LIGHT_UNIFORM,
  VOXEL_CABIN_EMIT_FLAG,
  computeVehicleInteriorGlow,
  mountCityBusInteriorLights3D,
  patchCityBusAssetInteriorMaterials3D,
  setGlobalVehicleInteriorLight3D,
} from './vehicleInteriorLights3D';
import { detectAutoNightEmit } from './voxLoader3D';
import { VoxelGrid3D } from './voxelMesher3D';

describe('configurable vehicle interior cabin lighting', () => {
  it('supports auto, always-on, and off modes and updates shared vehicle materials immediately', () => {
    expect(computeVehicleInteriorGlow('auto', 0)).toBe(0);
    expect(computeVehicleInteriorGlow('auto', 0.85)).toBeCloseTo(0.85, 5);
    expect(computeVehicleInteriorGlow('on', 0)).toBe(1);
    expect(computeVehicleInteriorGlow('off', 1)).toBe(0);

    setGlobalVehicleInteriorLight3D('on', 0);
    expect(VEHICLE_INTERIOR_LIGHT_UNIFORM.value).toBe(1);
    expect(BUS_CABIN_SPILL_MAT.visible).toBe(true);
    expect(BUS_CABIN_SPILL_MAT.opacity).toBeGreaterThan(0.2);
    expect(VEHICLE_CABIN_SPILL_MAT.visible).toBe(true);
    expect(BUS_CABIN_STRIP_MAT.color.r).toBeGreaterThan(0.9);

    setGlobalVehicleInteriorLight3D('off', 1);
    expect(VEHICLE_INTERIOR_LIGHT_UNIFORM.value).toBe(0);
    expect(BUS_CABIN_SPILL_MAT.visible).toBe(false);
    expect(BUS_CABIN_SPILL_MAT.opacity).toBe(0);
    expect(VEHICLE_CABIN_SPILL_MAT.visible).toBe(false);
    expect(BUS_CABIN_STRIP_MAT.color.r).toBeLessThan(0.4);
  });

  it('classifies VOX vehicle cabin windows separately from headlights, taillights, tires, and roofs', () => {
    // Headlights & taillights remain standard night emission (not cabin-flagged)
    const headlight = detectAutoNightEmit(0xfccc00, 'vehicle', 0.4, false);
    const taillight = detectAutoNightEmit(0xec0000, 'vehicle', 0.4, false);
    expect(headlight).toBeGreaterThan(0);
    expect(headlight & VOXEL_CABIN_EMIT_FLAG).toBe(0);
    expect(taillight).toBeGreaterThan(0);
    expect(taillight & VOXEL_CABIN_EMIT_FLAG).toBe(0);

    // Upper cabin dark window (#202020) gets VOXEL_CABIN_EMIT_FLAG, while low tires & high roof cap do not
    const windowEmit = detectAutoNightEmit(0x202020, 'vehicle', 0.72, false);
    const tireEmit = detectAutoNightEmit(0x202020, 'vehicle', 0.25, false);
    const roofCapEmit = detectAutoNightEmit(0x202020, 'vehicle', 0.93, false);
    expect(windowEmit & VOXEL_CABIN_EMIT_FLAG).toBe(VOXEL_CABIN_EMIT_FLAG);
    expect(tireEmit).toBe(0);
    expect(roofCapEmit).toBe(0);

    // High-speed train carriage windows (#98ccfc) get VOXEL_CABIN_EMIT_FLAG
    const trainWin = detectAutoNightEmit(0x98ccfc, 'vehicle', 0.65, true);
    expect(trainWin & VOXEL_CABIN_EMIT_FLAG).toBe(VOXEL_CABIN_EMIT_FLAG);

    // Greedy mesher encodes cabin voxels as negative RGB in aNightEmit so the shader toggles them independently
    const grid = new VoxelGrid3D(3, 3, 3);
    grid.set(1, 1, 1, 0x202020, windowEmit);
    const geo = grid.toGreedyGeometry(1);
    const emitAttr = geo.getAttribute('aNightEmit') as THREE.BufferAttribute;
    expect(emitAttr.count).toBeGreaterThan(0);
    expect(emitAttr.getX(0)).toBeLessThan(-0.5);
    geo.dispose();
  });

  it('patches city bus interior materials and mounts ceiling light bars + curbside spill', () => {
    const bodyMat = new THREE.MeshStandardMaterial({ name: 'Voxel_vertex_palette' });
    const glassMat = new THREE.MeshStandardMaterial({ name: 'Voxel_window_glass', transparent: true, opacity: 0.24 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    body.name = 'Voxel_body';
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glassMat);
    glass.name = 'Voxel_body_glass';
    const wheel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    wheel.name = 'Wheel_Front_L';

    const tpl = new THREE.Group();
    tpl.add(body, glass, wheel);
    patchCityBusAssetInteriorMaterials3D(tpl);

    // Only Voxel_body gets the cloned cabin shader material; wheels keep the untouched original material
    expect(body.material).not.toBe(bodyMat);
    expect(wheel.material).toBe(bodyMat);

    setGlobalVehicleInteriorLight3D('on', 0);
    expect(glassMat.emissiveIntensity).toBeGreaterThan(0.2);
    setGlobalVehicleInteriorLight3D('off', 1);
    expect(glassMat.emissiveIntensity).toBe(0);

    const holder = new THREE.Group();
    const scaled = new THREE.Group();
    holder.add(scaled);
    mountCityBusInteriorLights3D(holder, scaled);
    expect(scaled.getObjectByName('Bus_cabin_light_strips')).toBeTruthy();
    expect(holder.getObjectByName('Bus_cabin_ground_spill')).toBeTruthy();

    bodyMat.dispose();
    glassMat.dispose();
    (body.material as THREE.Material).dispose();
  });
});
