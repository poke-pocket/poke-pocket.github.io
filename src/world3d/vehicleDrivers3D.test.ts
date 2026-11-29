import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  SEATED_DRIVER_BILLBOARD_GEO,
  VEHICLE_DRIVER_CONFIGS,
  createSeatedPixelDriverMesh,
  mountCityBusDriver3D,
  mountVoxVehicleDriver3D,
  resolveDriverRoleForVoxUrl,
  syncVehicleDrivers3D,
  type VehicleDriverRole,
} from './vehicleDrivers3D';
import { TOWN_NIGHT_UNIFORM } from './townAssetLoader';
import { setGlobalVehicleInteriorLight3D } from './vehicleInteriorLights3D';

describe('configured 2D GBA pixel-art vehicle drivers', () => {
  it('configures authentic GBA pixel-art character sprites for all 7 vehicle roles and resolves VOX URLs', () => {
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
      const mesh = createSeatedPixelDriverMesh(role);
      expect(mesh.geometry).toBe(SEATED_DRIVER_BILLBOARD_GEO);
      expect(mesh.userData.driverRole).toBe(role);
      expect(mesh.userData.driverSprite).toBe(cfg.spriteUrl);
    }

    // Verify UV is cropped to seated upper body (v >= 0.26) so legs never poke through vehicle floors
    const uv = SEATED_DRIVER_BILLBOARD_GEO.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0.25);
    }

    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_cab1.vox')).toBe('taxi');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_car1.vox')).toBe('sedan');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_car2.vox')).toBe('coupe');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_suv1.vox')).toBe('suv');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_lunch1.vox')).toBe('food_truck');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_train.vox')).toBe('hsr_train');
    expect(resolveDriverRoleForVoxUrl('/models/vox/veh_bus.vox')).toBe('city_bus');
  });

  it('seats the pixel-art bus driver inside the LHD cockpit and updates billboard orientation + cabin lighting', () => {
    const scene = new THREE.Scene();
    const busHolder = new THREE.Group();
    busHolder.rotation.y = Math.PI / 2;
    const scaledBus = new THREE.Group();
    busHolder.add(scaledBus);
    scene.add(busHolder);

    const driver = mountCityBusDriver3D(scaledBus);
    expect(scaledBus.getObjectByName('Vehicle_driver_city_bus')).toBe(driver);
    expect(driver.position.x).toBeGreaterThan(0.4);
    expect(driver.position.y).toBeGreaterThan(1.3);
    expect(driver.position.y).toBeLessThan(1.6);
    expect(driver.position.z).toBeGreaterThan(4.2);

    scene.updateMatrixWorld(true);
    TOWN_NIGHT_UNIFORM.value = 1;
    setGlobalVehicleInteriorLight3D('off', 1);
    syncVehicleDrivers3D(0, -0.2, 0, -1, 1, 0, 1.0);
    const dimR = (driver.material as THREE.MeshBasicMaterial).color.r;

    setGlobalVehicleInteriorLight3D('on', 1);
    syncVehicleDrivers3D(0, -0.2, 0, -1, 1, 0, 1.0);
    const litR = (driver.material as THREE.MeshBasicMaterial).color.r;

    // Turning interior cabin lights ON visibly illuminates the pixel-art driver at night!
    expect(litR).toBeGreaterThan(dimR + 0.35);
    // Billboard cancels parent's +PI/2 yaw so it faces the camera cleanly
    expect(driver.rotation.y).toBeCloseTo(-Math.PI / 2, 3);

    TOWN_NIGHT_UNIFORM.value = 0;
  });

  it('seats road vehicle pixel drivers on the LHD side (+X) and centers high-speed train drivers in the cab', () => {
    const taxiRoot = new THREE.Group();
    const taxiDriver = mountVoxVehicleDriver3D(taxiRoot, 'taxi', {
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
    });
    expect(taxiDriver.position.x).toBeGreaterThan(0.1);
    expect(taxiDriver.position.y).toBeGreaterThan(0.7);

    const trainRoot = new THREE.Group();
    const trainDriver = mountVoxVehicleDriver3D(trainRoot, 'hsr_train', {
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
    });
    expect(Math.abs(trainDriver.position.x)).toBeLessThan(0.01);
    expect(trainDriver.position.z).toBeGreaterThan(2.5);
  });
});
