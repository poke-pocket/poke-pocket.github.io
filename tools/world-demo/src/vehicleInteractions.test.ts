import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { closestVehiclePoint, nearestVehicleDoor, resolveVehicleCollisions, vehicleFromObject } from './vehicleInteractions';
import { createVehicleMotion } from './vehicleMotion';

describe('demo vehicle collisions and approach', () => {
  const spec = { id: 'bus', label: '公交车', length: 20, width: 4, height: 5 };
  it('follows the parent scale and rotation for a long vehicle', () => {
    const parent = new THREE.Group(); parent.scale.setScalar(2);
    const bus = new THREE.Group(); bus.position.set(3, 0, 4); bus.rotation.y = Math.PI / 2; parent.add(bus);
    const vehicle = vehicleFromObject(bus, spec, true);
    const position = { x: 6, z: 15 };
    expect(resolveVehicleCollisions(position, 0, [vehicle])).toEqual(['bus']);
    expect(position.x).not.toBe(6);
    const point = closestVehiclePoint(vehicle, new THREE.Vector3(12, 0, 15));
    expect(point.x).toBeCloseTo(10);
    expect(point.z).toBeCloseTo(15);
  });

  it('does not block a player above the vehicle', () => {
    const vehicle = vehicleFromObject(new THREE.Group(), spec, true);
    const position = { x: 0, z: 0 };
    expect(resolveVehicleCollisions(position, 6, [vehicle])).toEqual([]);
    expect(position).toEqual({ x: 0, z: 0 });
  });
  it('chooses the nearest real door after the vehicle is moved, rotated and scaled', () => {
    const root = new THREE.Group(), left = new THREE.Mesh(new THREE.BoxGeometry(.1, 2, 1)), right = left.clone();
    left.name = 'Door_L'; right.name = 'Door_R'; left.position.set(2, 1, 2); right.position.set(-2, 1, 2);
    for (const door of [left, right]) door.userData.motion = [{ type: 'rotate', axis: [0, 1, 0], label: 'open', max: 72, unit: 'deg' }];
    root.add(left, right);
    const motion = createVehicleMotion(root, 0), body = new THREE.Group();
    body.position.set(10, 0, 20); body.rotation.y = Math.PI / 2; body.scale.setScalar(2); body.add(root); body.userData.vehicleMotion = motion;
    const vehicle = vehicleFromObject(body, spec, true);
    const player = root.localToWorld(new THREE.Vector3(2, 0, 3));
    expect(nearestVehicleDoor(vehicle, player)?.door.id).toBe('Door_L');
    expect(nearestVehicleDoor(vehicle, root.localToWorld(new THREE.Vector3(-2, 0, 3)))?.door.id).toBe('Door_R');
    expect(nearestVehicleDoor(vehicle, new THREE.Vector3(50, 0, 50))).toBeUndefined();
    const anchor = motion.doors[0].anchor.clone();
    motion.doors[0].target = 1; motion.tick(false, 1);
    expect(motion.doors[0].anchor).toEqual(anchor);
    expect(nearestVehicleDoor(vehicle, player)?.door.id).toBe('Door_L');
  });
});
