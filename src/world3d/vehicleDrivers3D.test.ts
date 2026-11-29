import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CITY_BUS_PASSENGER_SEATS,
  SEATED_DRIVER_BILLBOARD_GEO,
  VEHICLE_DRIVER_CONFIGS,
  VEHICLE_PASSENGER_POOL,
  createSeatedPixelDriverMesh,
  mountCityBusDriver3D,
  mountCityBusPassengers3D,
  mountVoxVehicleDriver3D,
  mountVoxVehiclePassengers3D,
  resolveDriverRoleForVoxUrl,
  syncVehicleDrivers3D,
  type VehicleDriverRole,
} from './vehicleDrivers3D';
import { TOWN_NIGHT_UNIFORM } from './townAssetLoader';
import { setGlobalVehicleInteriorLight3D } from './vehicleInteriorLights3D';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('configured 2D GBA pixel-art vehicle drivers & random passengers', () => {
  it('configures authentic GBA pixel-art character sprites for all 7 vehicle roles and 16 passenger types', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const roles: VehicleDriverRole[] = [
      'city_bus',
      'taxi',
      'sedan',
      'coupe',
      'suv',
      'food_truck',
      'hsr_train',
    ];
    for (const role of roles) {
      const cfg = VEHICLE_DRIVER_CONFIGS[role];
      expect(cfg.displayName.length).toBeGreaterThan(0);
      expect(cfg.roleTitle.length).toBeGreaterThan(0);
      expect(cfg.spriteUrl).toMatch(/^\/sprites\/people\/.+\.png$/);
      expect(fs.existsSync(path.join(publicDir, cfg.spriteUrl.slice(1)))).toBe(true);
      const mesh = createSeatedPixelDriverMesh(role);
      expect(mesh.geometry).toBe(SEATED_DRIVER_BILLBOARD_GEO);
      expect(mesh.userData.driverRole).toBe(role);
      expect(mesh.userData.driverSprite).toBe(cfg.spriteUrl);
    }

    expect(VEHICLE_PASSENGER_POOL.length).toBeGreaterThanOrEqual(12);
    for (const p of VEHICLE_PASSENGER_POOL) {
      expect(p.displayName.length).toBeGreaterThan(0);
      expect(p.spriteUrl).toMatch(/^\/sprites\/people\/.+\.png$/);
      expect(fs.existsSync(path.join(publicDir, p.spriteUrl.slice(1)))).toBe(true);
    }

    // Verify UV trims ONLY the bottom 2px standing shoes (v ∈ [0.11, 1.0]) so full head + torso stay intact,
    // and verify the quad carries a gentle camera-facing +Z offset so it never slices into seat backrests!
    const uv = SEATED_DRIVER_BILLBOARD_GEO.getAttribute('uv') as THREE.BufferAttribute;
    let minV = 1;
    for (let i = 0; i < uv.count; i++) {
      minV = Math.min(minV, uv.getY(i));
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0.10);
    }
    expect(minV).toBeLessThanOrEqual(0.13);
    const pos = SEATED_DRIVER_BILLBOARD_GEO.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      expect(pos.getZ(i)).toBeGreaterThan(0.1);
    }

    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_cab1.vox')).toBe('taxi');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_car1.vox')).toBe('sedan');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_car2.vox')).toBe('coupe');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_suv1.vox')).toBe('suv');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_lunch1.vox')).toBe('food_truck');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_train.vox')).toBe('hsr_train');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_bus.vox')).toBe('city_bus');
  });

  it('seats the bus driver & 4-9 random pixel passengers cleanly on distinct seats and syncs cabin lighting', () => {
    const scene = new THREE.Scene();
    const busHolder = new THREE.Group();
    busHolder.rotation.y = Math.PI / 2;
    const scaledBus = new THREE.Group();
    busHolder.add(scaledBus);
    scene.add(busHolder);

    const driver = mountCityBusDriver3D(scaledBus);
    const passengers = mountCityBusPassengers3D(scaledBus, { rng: createSeededRng(42) });

    expect(scaledBus.getObjectByName('Vehicle_driver_city_bus')).toBe(driver);
    expect(driver.position.x).toBeGreaterThan(0.4);
    expect(driver.position.y).toBeGreaterThanOrEqual(1.15);
    expect(driver.position.y).toBeLessThanOrEqual(1.3);
    expect(driver.position.z).toBeGreaterThan(4.5);

    expect(CITY_BUS_PASSENGER_SEATS.length).toBe(20);
    expect(passengers.length).toBeGreaterThanOrEqual(4);
    expect(passengers.length).toBeLessThanOrEqual(8);
    expect(scaledBus.userData.passengerCount).toBe(passengers.length);

    const seenSeats = new Set<string>();
    const seenBanks = new Set<string>();
    const seatById = new Map(CITY_BUS_PASSENGER_SEATS.map((s) => [s.id, s]));
    for (const p of passengers) {
      expect(p.geometry).toBe(SEATED_DRIVER_BILLBOARD_GEO);
      expect(p.userData.occupantKind).toBe('passenger');
      expect(p.userData.passengerSprite).not.toBe(VEHICLE_DRIVER_CONFIGS.city_bus.spriteUrl);
      expect(seenSeats.has(p.userData.seatId)).toBe(false);
      seenSeats.add(p.userData.seatId);
      const seat = seatById.get(p.userData.seatId);
      expect(seat).toBeDefined();
      expect(seenBanks.has(seat!.bankId)).toBe(false);
      seenBanks.add(seat!.bankId);
      // Every passenger sits behind the front driver cockpit and cleanly on the seat cushions (0.94..1.20)
      expect(p.position.z).toBeLessThan(3.5);
      expect(Math.abs(p.position.x)).toBeLessThan(0.95);
      expect(p.position.y).toBeGreaterThanOrEqual(0.9);
      expect(p.position.y).toBeLessThanOrEqual(1.25);
      expect(p.position.distanceTo(driver.position)).toBeGreaterThan(1.0);
    }

    scene.updateMatrixWorld(true);
    TOWN_NIGHT_UNIFORM.value = 1;
    setGlobalVehicleInteriorLight3D('off', 1);
    syncVehicleDrivers3D(0, -0.2, 0, -1, 1, 0, 1.0);
    const dimDriverR = (driver.material as THREE.MeshBasicMaterial).color.r;
    const dimPassR = (passengers[0].material as THREE.MeshBasicMaterial).color.r;

    setGlobalVehicleInteriorLight3D('on', 1);
    syncVehicleDrivers3D(0, -0.2, 0, -1, 1, 0, 1.0);
    const litDriverR = (driver.material as THREE.MeshBasicMaterial).color.r;
    const litPassR = (passengers[0].material as THREE.MeshBasicMaterial).color.r;

    // Turning interior cabin lights ON visibly illuminates BOTH the driver and all passengers at night!
    expect(litDriverR).toBeGreaterThan(dimDriverR + 0.35);
    expect(litPassR).toBeGreaterThan(dimPassR + 0.35);
    // Billboard cancels parent's +PI/2 yaw and stays strictly upright (rotation.x = 0) so heads never lean into backrests
    expect(driver.rotation.x).toBe(0);
    expect(passengers[0].rotation.x).toBe(0);
    expect(driver.rotation.y).toBeCloseTo(-Math.PI / 2, 3);
    expect(passengers[0].rotation.y).toBeCloseTo(-Math.PI / 2, 3);

    TOWN_NIGHT_UNIFORM.value = 0;
  });

  it('populates road vehicles & high-speed train carriages with random non-overlapping passengers', () => {
    const taxiBounds = {
      nx: 15,
      ny: 12,
      nz: 34,
      winMinX: 1,
      winMaxX: 13,
      winMinY: 7,
      winMaxY: 9,
      winMinZ: 8,
      winMaxZ: 22,
      voxelSize: 4.6 / 34,
    };
    const taxiRoot = new THREE.Group();
    const taxiDriver = mountVoxVehicleDriver3D(taxiRoot, 'taxi', taxiBounds);
    expect(taxiDriver.position.x).toBeGreaterThan(0.1);
    expect(taxiDriver.position.y).toBeGreaterThan(0.7);
    expect(taxiDriver.position.y).toBeLessThan(0.95);

    // Sample several taxis to ensure random counts stay within [0, 3] and never overlap driver
    let sawPassengerTaxi = false;
    for (let seed = 1; seed <= 12; seed++) {
      const root = new THREE.Group();
      const drv = mountVoxVehicleDriver3D(root, 'taxi', taxiBounds);
      const riders = mountVoxVehiclePassengers3D(root, 'taxi', taxiBounds, { rng: createSeededRng(seed * 97) });
      expect(riders.length).toBeGreaterThanOrEqual(0);
      expect(riders.length).toBeLessThanOrEqual(3);
      if (riders.length > 0) sawPassengerTaxi = true;
      for (const r of riders) {
        expect(r.position.distanceTo(drv.position)).toBeGreaterThan(0.35);
        expect(r.userData.passengerSprite).not.toBe(VEHICLE_DRIVER_CONFIGS.taxi.spriteUrl);
      }
    }
    expect(sawPassengerTaxi).toBe(true);

    const trainBounds = {
      nx: 14,
      ny: 17,
      nz: 49,
      winMinX: 1,
      winMaxX: 12,
      winMinY: 8,
      winMaxY: 13,
      winMinZ: 3,
      winMaxZ: 45,
      voxelSize: 11.6 / 49,
    };
    const trainRoot = new THREE.Group();
    const trainDriver = mountVoxVehicleDriver3D(trainRoot, 'hsr_train', trainBounds);
    const trainPassengers = mountVoxVehiclePassengers3D(trainRoot, 'hsr_train', trainBounds, {
      rng: createSeededRng(1337),
    });
    expect(Math.abs(trainDriver.position.x)).toBeLessThan(0.01);
    expect(trainDriver.position.z).toBeGreaterThan(2.5);
    expect(trainPassengers.length).toBeGreaterThanOrEqual(5);
    expect(trainPassengers.length).toBeLessThanOrEqual(9);
    for (const p of trainPassengers) {
      expect(p.position.z).toBeLessThan(trainDriver.position.z - 0.5);
      expect(p.userData.passengerSprite).not.toBe(VEHICLE_DRIVER_CONFIGS.hsr_train.spriteUrl);
    }
  });
});
