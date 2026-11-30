import * as THREE from 'three';

type Motion = { type?: string; axis?: number[]; label?: string; max?: number; unit?: string };
type DoorAction = (amount: number) => void;
export type VehicleDoor = { id: string; label: string; anchor: THREE.Vector3; amount: number; target: number; actions: DoorAction[]; anchorCount: number };
export type VehicleMotion = ((amount: number, spin: boolean, dt: number) => void) & {
  root: THREE.Object3D;
  doors: VehicleDoor[];
  setAll: (amount: number) => void;
  tick: (spin: boolean, dt: number) => void;
};

/** Prepare independently controllable doors from the source nodes before placement. */
export function createVehicleMotion(root: THREE.Object3D, vehicleIndex: number): VehicleMotion {
  const doors: VehicleDoor[] = [], wheels: Array<(spin: boolean, dt: number) => void> = [];
  root.updateMatrixWorld(true);
  const addDoor = (node: THREE.Object3D, id: string, label: string, action: DoorAction) => {
    const box = new THREE.Box3().setFromObject(node);
    const point = box.isEmpty() ? node.getWorldPosition(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
    root.worldToLocal(point);
    let door = doors.find(item => item.id === id);
    if (!door) { door = { id, label, anchor: new THREE.Vector3(), amount: 0, target: 0, actions: [], anchorCount: 0 }; doors.push(door); }
    door.anchor.add(point); door.anchorCount++; door.actions.push(action);
  };
  root.traverse(node => {
    const data = node.userData;
    if (vehicleIndex === 0 && /^(Rear)?Door_[LR]$/.test(node.name) && Array.isArray(data.motion)) {
      const motion = (data.motion as Motion[]).find(item => item.type === 'rotate' && item.label === 'open');
      if (!motion?.axis || typeof motion.max !== 'number') return;
      const axis = new THREE.Vector3().fromArray(motion.axis).normalize();
      const angle = motion.unit === 'deg' ? THREE.MathUtils.degToRad(motion.max) : motion.max;
      const closed = node.quaternion.clone(), rotation = new THREE.Quaternion();
      const label = `${node.name.endsWith('_L') ? '左' : '右'}${node.name.startsWith('Rear') ? '后' : '前'}车门`;
      addDoor(node, node.name, label, amount => node.quaternion.copy(closed).multiply(rotation.setFromAxisAngle(axis, angle * amount)));
    } else if ((vehicleIndex === 1 && /^Door_\d+[ab]$/.test(node.name)) || (vehicleIndex === 2 && /^Door_\d+$/.test(node.name))) {
      const closed = node.position.clone();
      const width = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3()).z;
      const direction = vehicleIndex === 2 || node.name.endsWith('b') ? -1 : 1;
      const id = vehicleIndex === 1 ? node.name.replace(/[ab]$/, '') : node.name;
      const label = vehicleIndex === 1 ? (id === 'Door_1' ? '前车门' : '后车门') : '乘客门';
      addDoor(node, id, label, amount => {
        const outward = Math.min(amount * 4, 1) * 0.16;
        const travel = Math.max(0, (amount - 0.12) / 0.88);
        node.position.set(closed.x - outward, closed.y, closed.z + direction * width * travel);
      });
    } else if (data.motion === 'slide' && typeof data.open_distance_source_units === 'number') {
      const closed = node.position.clone();
      const axis = Array.isArray(data.axis) ? new THREE.Vector3().fromArray(data.axis).normalize() : new THREE.Vector3(0, 1, 0);
      addDoor(node, node.name, '后厢门', amount => node.position.copy(closed).addScaledVector(axis, data.open_distance_source_units * amount));
    } else if (data.motion === 'rotate') {
      wheels.push((spin, dt) => { if (spin) node.rotation.x += dt * 1.7; });
    }
  });
  doors.forEach(door => door.anchor.divideScalar(door.anchorCount));
  const update = ((amount: number, spin: boolean, dt: number) => {
    const value = THREE.MathUtils.clamp(amount, 0, 1);
    doors.forEach(door => { door.amount = value; door.target = value; door.actions.forEach(apply => apply(value)); });
    wheels.forEach(apply => apply(spin, dt));
  }) as VehicleMotion;
  update.root = root;
  update.doors = doors;
  update.setAll = amount => { const value = THREE.MathUtils.clamp(amount, 0, 1); doors.forEach(door => { door.target = value; }); };
  update.tick = (spin, dt) => {
    doors.forEach(door => { door.amount = THREE.MathUtils.lerp(door.amount, door.target, Math.min(1, dt * 7)); door.actions.forEach(apply => apply(door.amount)); });
    wheels.forEach(apply => apply(spin, dt));
  };
  return update;
}
