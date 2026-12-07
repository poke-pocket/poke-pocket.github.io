import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  applySteppedToonPixelStyle3D,
  createChibiRigController3D,
  createDynamicModelPixelSplats3D,
  voxelizeModel3D,
} from './skinnedModelPixelSplat3D';
import {
  createChibiStarterPetModel3D,
  createChibiTrainerModel3D,
} from './cartoonChibiModels3D';
import {
  createJpSummerCharacter3D,
  JP_SUMMER_PRESETS,
} from './jpSummerCharacters3D';
import { PIXEL_STYLE_CAT_KEY } from './pixelStylePipeline3D';

function createSampleCreatureGroup(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.4, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xe67e22 }),
  );
  body.position.set(0, 0.7, 0);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1c40f }),
  );
  head.position.set(0, 1.65, 0.25);
  group.add(body, head);
  group.updateMatrixWorld(true);
  return group;
}

describe('skinnedModelPixelSplat3D', () => {
  it('applySteppedToonPixelStyle3D converts PBR meshes to nearest-filtered 3-band MeshToonMaterial', () => {
    const model = createSampleCreatureGroup();
    applySteppedToonPixelStyle3D(model, 'buildings');

    let toonCount = 0;
    let outlineCount = 0;
    model.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        if (node.userData.isCartoonOutline) {
          outlineCount++;
          expect((node.material as THREE.Material).side).toBe(THREE.BackSide);
          return;
        }
        expect(node.material).toBeInstanceOf(THREE.MeshToonMaterial);
        const toon = node.material as THREE.MeshToonMaterial;
        expect(toon.gradientMap).toBeTruthy();
        expect(toon.gradientMap?.minFilter).toBe(THREE.NearestFilter);
        expect(toon.gradientMap?.magFilter).toBe(THREE.NearestFilter);
        expect(node.userData[PIXEL_STYLE_CAT_KEY]).toBe('buildings');
        toonCount++;
      }
    });
    expect(toonCount).toBe(2);
    expect(outlineCount).toBe(2);
  });

  it('createChibiRigController3D scales Head bone and builds animated Chibi Trainer & Starter Pet cleanly', () => {
    const rig = new THREE.Group();
    const headBone = new THREE.Bone();
    headBone.name = 'mixamorig:Head';
    const handBone = new THREE.Bone();
    handBone.name = 'mixamorig:LeftHand';
    rig.add(headBone, handBone);

    const ctrl = createChibiRigController3D(rig);
    expect(ctrl.headBoneCount).toBe(1);
    expect(ctrl.handBoneCount).toBe(1);

    ctrl.applyPostMixer(1.0);
    expect(headBone.scale.x).toBeGreaterThan(1.5);
    expect(rig.scale.y).toBeLessThan(0.95);

    ctrl.applyPostMixer(0.0);
    expect(headBone.scale.x).toBeCloseTo(1.0, 3);

    const trainer = createChibiTrainerModel3D();
    expect(trainer.animations.map((a) => a.name)).toEqual(['Walk', 'Wave', 'Cheer', 'Idle']);
    const pet = createChibiStarterPetModel3D();
    expect(pet.animations.map((a) => a.name)).toEqual(['Hop', 'Happy', 'Idle']);

    // Wholesome configurable Japanese Summer SD/anime presets & proportion updater
    for (const preset of JP_SUMMER_PRESETS) {
      const inst = createJpSummerCharacter3D(preset.config);
      expect(inst.animations.map((a) => a.name)).toEqual(['Walk', 'Wave', 'Idle']);
      inst.applyProportions({ headScale: 1.25, heightScale: 1.15, shoulderWidth: 1.05 });
      expect(inst.scene.children.length).toBeGreaterThan(0);
    }
  });

  it('applySteppedToonPixelStyle3D handles normal-less and vertex-colored GLB meshes (fox/parrot) without turning black', () => {
    const geom = new THREE.BoxGeometry(1, 1, 1);
    geom.deleteAttribute('normal');
    const posCount = geom.attributes.position.count;
    const cols = new Float32Array(posCount * 3).fill(0.9);
    geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0xffffff }));
    const group = new THREE.Group();
    group.add(mesh);

    applySteppedToonPixelStyle3D(group, 'buildings');

    expect(mesh.geometry.attributes.normal).toBeTruthy();
    expect(mesh.geometry.attributes.normal.count).toBe(posCount);
    const mat = mesh.material as unknown as THREE.MeshToonMaterial;
    expect(mat).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(mat.vertexColors).toBe(true);
  });

  it('createDynamicModelPixelSplats3D increases active splats and shrinks particle diameter when camera moves closer', () => {
    const root = new THREE.Group();
    const model = createSampleCreatureGroup();
    root.add(model);

    const splats = createDynamicModelPixelSplats3D(model, {
      maxSplats: 1200,
      baseDiamRatio: 0.045,
      surfaceStyle: 'fur',
      hideSourceMeshes: true,
      category: 'buildings',
      seed: 42,
    });
    root.add(splats.splatMesh);

    expect(splats.maxSplatCount).toBe(1200);
    // Source meshes should be hidden when hideSourceMeshes is true
    model.traverse((n) => {
      if (n instanceof THREE.Mesh) expect(n.visible).toBe(false);
    });

    // Far view: fewer active splats, larger compensating diameter
    splats.syncFromModel({
      cameraPos: new THREE.Vector3(0, 2, 28),
      timeSec: 0.5,
      forceDeform: true,
    });
    const farCount = splats.getActiveSplatCount();
    const farDiam = splats.getCurrentDiamScale();

    // Close-up view: MORE active splats and SMALLER finer diameter
    splats.syncFromModel({
      cameraPos: new THREE.Vector3(0, 1.2, 3.8),
      timeSec: 1.0,
      forceDeform: true,
    });
    const nearCount = splats.getActiveSplatCount();
    const nearDiam = splats.getCurrentDiamScale();

    expect(nearCount).toBeGreaterThan(farCount * 2);
    expect(nearDiam).toBeLessThan(farDiam * 0.65);

    // Moving the parent transform updates centers in splatMesh local space without NaNs
    root.position.set(5, 0, -2);
    root.rotation.y = 0.7;
    root.updateMatrixWorld(true);
    splats.syncFromModel({
      cameraPos: new THREE.Vector3(5, 1.2, 1.2),
      timeSec: 1.5,
      forceDeform: true,
    });
    const centers = splats.splatMesh.geometry.getAttribute('aCenter') as THREE.InstancedBufferAttribute;
    expect(Number.isFinite(centers.getX(0))).toBe(true);
    expect(Number.isFinite(centers.getY(0))).toBe(true);
    expect(Number.isFinite(centers.getZ(0))).toBe(true);

    splats.dispose();
  });

  it('voxelizeModel3D generates a greedy-meshed voxel BufferGeometry with vertex colors', () => {
    const model = createSampleCreatureGroup();
    const voxelMesh = voxelizeModel3D(model, {
      resolution: 18,
    });

    expect(voxelMesh).toBeInstanceOf(THREE.Mesh);
    expect(voxelMesh.userData[PIXEL_STYLE_CAT_KEY]).toBe('buildings');
    const pos = voxelMesh.geometry.getAttribute('position');
    const col = voxelMesh.geometry.getAttribute('color');
    expect(pos && pos.count).toBeGreaterThan(24);
    expect(col && col.count).toBe(pos.count);

    voxelMesh.geometry.dispose();
    (voxelMesh.material as THREE.Material).dispose();
  });
});
