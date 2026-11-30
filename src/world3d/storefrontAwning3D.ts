import * as THREE from 'three';

/** A continuous, shallow fabric canopy above the entrance, with a hanging valance. */
export function createStripedStorefrontAwning(width: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Restaurant_awning';
  const red = new THREE.MeshLambertMaterial({ color: 0xa94435, side: THREE.DoubleSide });
  const cream = new THREE.MeshLambertMaterial({ color: 0xf2e8d6, side: THREE.DoubleSide });
  const trim = new THREE.MeshLambertMaterial({ color: 0x493d36 });
  const stripeCount = Math.max(8, Math.ceil(width / 1.35 / 2) * 2);
  const stripeWidth = width / stripeCount;
  const depth = 2.05;
  const drop = 0.38;
  for (let i = 0; i < stripeCount; i++) {
    const x0 = -width * 0.5 + i * stripeWidth;
    const x1 = x0 + stripeWidth;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      x0, 0, 0, x1, 0, 0, x0, -drop, depth, x1, -drop, depth,
    ], 3));
    geometry.setIndex([0, 2, 1, 1, 2, 3]);
    geometry.computeVertexNormals();
    const material = i % 2 === 0 ? red : cream;
    const fabric = new THREE.Mesh(geometry, material);
    fabric.name = 'Awning_fabric';
    fabric.receiveShadow = true;
    group.add(fabric);
    const valance = new THREE.Mesh(new THREE.BoxGeometry(stripeWidth, 0.22, 0.08), material);
    valance.position.set((x0 + x1) * 0.5, -drop - 0.11, depth);
    valance.name = 'Awning_valance';
    group.add(valance);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.13, 0.13), trim);
  beam.position.set(0, 0.02, 0); group.add(beam);
  return group;
}
