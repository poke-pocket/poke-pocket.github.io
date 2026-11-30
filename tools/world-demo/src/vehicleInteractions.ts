import * as THREE from 'three';
import { makeObbCollider, resolveTownWallCollisions, type TownCollider } from '../../../src/world3d/townTypes';
import type { VehicleDoor, VehicleMotion } from './vehicleMotion';

export interface DemoVehicle {
  id: string;
  label: string;
  object: THREE.Object3D;
  collider: TownCollider;
  hasDoors: boolean;
  motion?: VehicleMotion;
}

/** The imported meshes are centred on their local X axis before placement. */
export function vehicleFromObject(object: THREE.Object3D, spec: { id: string; label: string; length: number; width: number; height: number }, hasDoors: boolean): DemoVehicle {
  const position = object.getWorldPosition(new THREE.Vector3());
  const scale = object.getWorldScale(new THREE.Vector3());
  const rotation = new THREE.Euler().setFromQuaternion(object.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
  return {
    id: spec.id, label: spec.label, object, hasDoors, motion: object.userData.vehicleMotion as VehicleMotion | undefined,
    collider: makeObbCollider(position.x, position.z, spec.length * Math.abs(scale.x) / 2, spec.width * Math.abs(scale.z) / 2, rotation.y, spec.height * Math.abs(scale.y), undefined, position.y - .2, position.y + spec.height * Math.abs(scale.y)),
  };
}

/** Door anchors stay at their closed locations while the vehicle and doors move. */
export function nearestVehicleDoor(vehicle: DemoVehicle, player: THREE.Vector3, maxDistance = 3.2): { door: VehicleDoor; position: THREE.Vector3 } | undefined {
  const motion = vehicle.motion;
  if (!motion) return undefined;
  let nearest: { door: VehicleDoor; position: THREE.Vector3 } | undefined;
  let best = maxDistance;
  for (const door of motion.doors) {
    const position = motion.root.localToWorld(door.anchor.clone());
    const distance = Math.hypot(position.x - player.x, position.z - player.z);
    if (distance < best && Math.abs(player.y - vehicle.collider.minY! - .2) < 2.5) { best = distance; nearest = { door, position }; }
  }
  return nearest;
}

/** Closest point on the vehicle body, so long buses can be approached from either end. */
export function closestVehiclePoint(vehicle: DemoVehicle, player: THREE.Vector3): THREE.Vector3 {
  const c = vehicle.collider, angle = c.rotY ?? 0, cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = player.x - c.cx!, dz = player.z - c.cz!;
  const x = THREE.MathUtils.clamp(dx * cos - dz * sin, -c.halfW!, c.halfW!);
  const z = THREE.MathUtils.clamp(dx * sin + dz * cos, -c.halfD!, c.halfD!);
  return new THREE.Vector3(c.cx! + x * cos + z * sin, c.minY! + .2, c.cz! - x * sin + z * cos);
}

export function resolveVehicleCollisions(position: { x: number; z: number }, playerY: number, vehicles: DemoVehicle[], radius = .88): string[] {
  const hits: string[] = [];
  for (const vehicle of vehicles) {
    const x = position.x, z = position.z;
    resolveTownWallCollisions(position, radius, [vehicle.collider], playerY);
    if (Math.abs(position.x - x) + Math.abs(position.z - z) > 1e-6) hits.push(vehicle.id);
  }
  return hits;
}
