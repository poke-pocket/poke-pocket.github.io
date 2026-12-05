import * as THREE from 'three';
import { VoxelGrid3D, getSharedIndoorLitVoxelMaterial, getSharedVoxelArchMaterial } from './voxelMesher3D';

// Fixtures share the game's voxel mesher, so vents, switches and lamps retain
// their stepped pixel detail at the same scale as the interior furniture.
const geometries = new Map<string, THREE.BufferGeometry>();
function fixture(name: string, size: [number, number, number], draw: (g: VoxelGrid3D) => void, indoor = true): THREE.Mesh {
  let geometry = geometries.get(name);
  if (!geometry) {
    const grid = new VoxelGrid3D(...size);
    draw(grid);
    geometry = grid.toGreedyGeometry(.08);
    geometries.set(name, geometry);
  }
  const mesh = new THREE.Mesh(geometry, indoor ? getSharedIndoorLitVoxelMaterial() : getSharedVoxelArchMaterial());
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Back lies on local -Z, the visible face points to +Z. Origin at the base. */
export function createBreakerPanel(): THREE.Mesh {
  return fixture('Building_breaker_panel', [12, 16, 4], g => {
    g.fillBox(0, 1, 0, 11, 15, 2, 0xb9c0b9);
    g.fillBox(1, 2, 3, 10, 14, 3, 0xe3e4db);
    g.fillBox(2, 10, 3, 9, 12, 3, 0x576c70);
    for (let x = 3; x <= 8; x += 2) g.set(x, 7, 3, 0x334147);
    g.set(9, 3, 3, 0xc49e54);
  }, false);
}

export function createIndoorAirConditioner(): THREE.Mesh {
  return fixture('Building_indoor_ac', [25, 8, 6], g => {
    g.fillBox(1, 1, 0, 23, 7, 5, 0xe5e7df);
    g.fillBox(2, 1, 5, 22, 2, 5, 0x748c90);
    for (let x = 3; x < 22; x += 3) g.set(x, 2, 5, 0x405e65);
    g.set(21, 5, 5, 0x86c08c);
  });
}

export function createOutdoorAirConditioner(): THREE.Mesh {
  return fixture('Building_outdoor_ac', [20, 15, 10], g => {
    g.fillBox(0, 2, 0, 19, 14, 8, 0xb7c1bc);
    g.fillBox(1, 1, 1, 3, 1, 8, 0x687c7c);
    g.fillBox(16, 1, 1, 18, 1, 8, 0x687c7c);
    // Squared fan and grille read as pixels rather than a smooth cylinder.
    for (let y = 4; y <= 12; y++) for (let x = 3; x <= 12; x++) {
      const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 8));
      if (r <= 4) g.set(x, y, 9, r >= 3 ? 0x667c7b : ((x + y) % 3 ? 0x8f9f99 : 0x566d70));
    }
    for (let y = 5; y <= 11; y += 2) g.fillBox(15, y, 9, 18, y, 9, 0x647879);
  }, false);
}

export function createFlushRoomLight(lit = true): THREE.Mesh {
  return fixture(lit ? 'Apartment_room_LED' : 'Apartment_room_LED_unlit', [16, 4, 8], g => {
    g.fillBox(0, 2, 0, 15, 3, 7, 0xa9b4ad);
    g.fillBox(1, 1, 1, 14, 1, 6, lit ? 0xffefc3 : 0xd0d1c7, lit ? 0xffedbd : 0);
  });
}

/** The plate faces local +Z. The rocker is also the picking anchor. */
export function createWallLightSwitch() {
  const plate = fixture('Wall_switch_plate', [6, 7, 1], g => {
    g.fillBox(0, 0, 0, 5, 6, 0, 0xd9d7cb);
  });
  const rocker = fixture('Wall_switch_rocker', [4, 5, 1], g => {
    g.fillBox(0, 0, 0, 3, 4, 0, 0xf7f2df);
    g.fillBox(1, 1, 0, 2, 1, 0, 0x788778);
  });
  rocker.position.set(0, .08, .065);
  plate.add(rocker);
  return {plate, rocker};
}
