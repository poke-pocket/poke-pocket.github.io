import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createVehicleMotion } from './vehicleMotion';

function leaf(name: string, width: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2, width));
  mesh.name = name;
  return mesh;
}

describe('vehicle door motions', () => {
  it('opens and closes the taxi doors using the model axes, without moving the hood', () => {
    const root = new THREE.Group();
    const left = leaf('Door_L', 1), right = leaf('RearDoor_R', 0.6), hood = leaf('Hood', 1);
    left.userData.motion = [{ type: 'rotate', axis: [0, -1, 0], label: 'open', max: 72, unit: 'deg' }];
    right.userData.motion = [{ type: 'rotate', axis: [0, 1, 0], label: 'open', max: 72, unit: 'deg' }];
    hood.userData.motion = [{ type: 'rotate', axis: [1, 0, 0], label: 'open', max: 72, unit: 'deg' }];
    root.add(left, right, hood);
    const update = createVehicleMotion(root, 0);
    update(1, false, 0);
    expect(left.rotation.y).toBeCloseTo(-Math.PI * 0.4);
    expect(right.rotation.y).toBeCloseTo(Math.PI * 0.4);
    expect(hood.rotation.x).toBe(0);
    update(0, false, 0);
    expect(left.rotation.y).toBeCloseTo(0);
    expect(right.rotation.y).toBeCloseTo(0);
  });
  it('slides bus leaves apart and the coach door toward the rear, restoring their positions', () => {
    const bus = new THREE.Group(), a = leaf('Door_1a', 0.7), b = leaf('Door_1b', 0.6);
    a.position.z = 5; b.position.z = 4; bus.add(a, b);
    const updateBus = createVehicleMotion(bus, 1);
    updateBus(1, false, 0);
    expect(a.position.z).toBeCloseTo(5.7);
    expect(b.position.z).toBeCloseTo(3.4);
    expect(a.position.x).toBeCloseTo(-0.16);
    expect(a.rotation.y).toBe(0);
    updateBus(0, false, 0);
    expect(a.position.toArray()).toEqual([0, 0, 5]);
    expect(b.position.toArray()).toEqual([0, 0, 4]);
    const coach = new THREE.Group(), door = leaf('Door_1', 1.25); coach.add(door);
    createVehicleMotion(coach, 2)(1, false, 0);
    expect(door.position.z).toBeCloseTo(-1.25);
  });
  it('keeps the truck roller door and wheel animation working', () => {
    const root = new THREE.Group(), door = leaf('Roller_Door', 0.1), wheel = leaf('Wheel', 0.1);
    door.userData = { motion: 'slide', axis: [0, 1, 0], open_distance_source_units: 2 };
    wheel.userData = { motion: 'rotate' }; root.add(door, wheel);
    const update = createVehicleMotion(root, 3);
    update(0.5, true, 1);
    expect(door.position.y).toBeCloseTo(1);
    expect(wheel.rotation.x).toBeCloseTo(1.7);
    update(0, false, 1);
    expect(door.position.y).toBe(0);
    expect(wheel.rotation.x).toBeCloseTo(1.7);
  });
  it('opens one taxi door independently while the global control still affects all doors', () => {
    const root = new THREE.Group(), front = leaf('Door_L', 1), rear = leaf('RearDoor_L', 1), other = leaf('Door_R', 1);
    for (const node of [front, rear, other]) node.userData.motion = [{ type: 'rotate', axis: [0, 1, 0], label: 'open', max: 72, unit: 'deg' }];
    root.add(front, rear, other);
    const motion = createVehicleMotion(root, 0);
    motion.doors.find(door => door.id === 'Door_L')!.target = 1;
    motion.tick(false, 1);
    expect(front.rotation.y).toBeCloseTo(Math.PI * .4);
    expect(rear.rotation.y).toBe(0);
    expect(other.rotation.y).toBe(0);
    motion.setAll(1); motion.tick(false, 1);
    expect(rear.rotation.y).toBeCloseTo(Math.PI * .4);
    expect(other.rotation.y).toBeCloseTo(Math.PI * .4);
  });
  it('treats the two leaves at each bus entrance as one independently controlled door', () => {
    const bus = new THREE.Group(), frontA = leaf('Door_1a', 1), frontB = leaf('Door_1b', 1), backA = leaf('Door_2a', 1), backB = leaf('Door_2b', 1);
    const panel = leaf('Door_1a_1', .2); frontA.add(panel);
    bus.add(frontA, frontB, backA, backB);
    const motion = createVehicleMotion(bus, 1);
    expect(motion.doors.map(door => door.id)).toEqual(['Door_1', 'Door_2']);
    motion.doors[0].target = 1; motion.tick(false, 1);
    expect(frontA.position.z).toBeCloseTo(1);
    expect(frontB.position.z).toBeCloseTo(-1);
    expect(backA.position.z).toBe(0);
    expect(backB.position.z).toBe(0);
    expect(panel.position.z).toBe(0);
  });
});
