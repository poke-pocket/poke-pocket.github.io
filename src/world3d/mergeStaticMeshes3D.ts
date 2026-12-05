import * as THREE from 'three';

/**
 * Merges static `THREE.Mesh` geometries under `root` grouped by
 * `(material, hasUv, hasColor, castShadow, receiveShadow)` to collapse hundreds of
 * tiny box/plane draw calls into ~5–12 crisp batched meshes with zero visual change.
 * Any object inside `skipSet` (and its entire subtree) is left completely untouched.
 */
export function mergeStaticMeshesInGroup3D(
  root: THREE.Group,
  skipSet?: Set<THREE.Object3D>,
  mergeVoxelParts = false,
): void {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();

  interface MeshEntry {
    mesh: THREE.Mesh;
    relMatrix: THREE.Matrix4;
  }
  interface Bucket {
    mat: THREE.Material;
    hasUv: boolean;
    hasColor: boolean;
    hasNightEmit: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    entries: MeshEntry[];
  }

  const buckets = new Map<string, Bucket>();
  const matIds = new WeakMap<THREE.Material, number>();
  let nextMatId = 1;
  const getMatId = (m: THREE.Material) => {
    let id = matIds.get(m);
    if (!id) {
      id = nextMatId++;
      matIds.set(m, id);
    }
    return id;
  };

  const visit = (obj: THREE.Object3D) => {
    if (skipSet?.has(obj)) return;
    if (obj !== root && (obj.userData?.walkFrames || obj.userData?.skipStaticMerge)) return;
    if (obj instanceof THREE.InstancedMesh || obj instanceof THREE.Sprite) return;

    if (obj instanceof THREE.Mesh && !Array.isArray(obj.material) && obj.geometry) {
      const geo = obj.geometry;
      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      // Whole voxel models usually share cached geometry. Only batch their small fixed parts on request.
      const hasNightEmit = Boolean(geo.attributes.aNightEmit);
      if (posAttr && normAttr && (!hasNightEmit || mergeVoxelParts) && obj.children.length === 0) {
        const hasUv = Boolean(geo.attributes.uv);
        const hasColor = Boolean(geo.attributes.color);
        const key = `${getMatId(obj.material)}_${hasNightEmit}_${hasUv ? 1 : 0}_${hasColor ? 1 : 0}_${obj.castShadow ? 1 : 0}_${obj.receiveShadow ? 1 : 0}_${obj.renderOrder}`;
        let b = buckets.get(key);
        if (!b) {
          b = {
            mat: obj.material,
            hasUv,
            hasColor,
            hasNightEmit,
            castShadow: obj.castShadow,
            receiveShadow: obj.receiveShadow,
            renderOrder: obj.renderOrder,
            entries: [],
          };
          buckets.set(key, b);
        }
        b.entries.push({
          mesh: obj,
          relMatrix: invRoot.clone().multiply(obj.matrixWorld),
        });
        return;
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      visit(obj.children[i]);
    }
  };

  visit(root);

  const tmpVec = new THREE.Vector3();
  const tmpNormMat = new THREE.Matrix3();

  for (const b of buckets.values()) {
    if (b.entries.length < 2) continue;

    let totalVerts = 0;
    let totalIndices = 0;
    for (const e of b.entries) {
      const g = e.mesh.geometry;
      totalVerts += g.attributes.position.count;
      totalIndices += g.index ? g.index.count : g.attributes.position.count;
    }

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = b.hasUv ? new Float32Array(totalVerts * 2) : null;
    const colArr = b.hasColor ? new Float32Array(totalVerts * 3) : null;
    const emitArr = b.hasNightEmit ? new Float32Array(totalVerts * 3) : null;
    const idxArr = new Uint32Array(totalIndices);

    let vOff = 0;
    let iOff = 0;

    for (const e of b.entries) {
      const g = e.mesh.geometry;
      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uAttr = b.hasUv ? g.attributes.uv : null;
      const cAttr = b.hasColor ? g.attributes.color : null;
      const vCount = pAttr.count;
      if (emitArr) emitArr.set(g.attributes.aNightEmit.array, vOff * 3);
      tmpNormMat.getNormalMatrix(e.relMatrix);
      const detNeg = e.relMatrix.determinant() < 0;

      for (let i = 0; i < vCount; i++) {
        tmpVec.fromBufferAttribute(pAttr, i).applyMatrix4(e.relMatrix);
        const o3 = (vOff + i) * 3;
        posArr[o3] = tmpVec.x;
        posArr[o3 + 1] = tmpVec.y;
        posArr[o3 + 2] = tmpVec.z;

        tmpVec.fromBufferAttribute(nAttr, i).applyMatrix3(tmpNormMat).normalize();
        normArr[o3] = tmpVec.x;
        normArr[o3 + 1] = tmpVec.y;
        normArr[o3 + 2] = tmpVec.z;

        if (uvArr && uAttr) {
          const o2 = (vOff + i) * 2;
          uvArr[o2] = uAttr.getX(i);
          uvArr[o2 + 1] = uAttr.getY(i);
        }
        if (colArr && cAttr) {
          colArr[o3] = cAttr.getX(i);
          colArr[o3 + 1] = cAttr.getY(i);
          colArr[o3 + 2] = cAttr.getZ(i);
        }
      }

      if (g.index) {
        const src = g.index.array;
        if (detNeg) {
          for (let i = 0; i < src.length; i += 3) {
            idxArr[iOff + i] = src[i] + vOff;
            idxArr[iOff + i + 1] = src[i + 2] + vOff;
            idxArr[iOff + i + 2] = src[i + 1] + vOff;
          }
        } else {
          for (let i = 0; i < src.length; i++) {
            idxArr[iOff + i] = src[i] + vOff;
          }
        }
        iOff += src.length;
      } else {
        if (detNeg) {
          for (let i = 0; i < vCount; i += 3) {
            idxArr[iOff + i] = vOff + i;
            idxArr[iOff + i + 1] = vOff + i + 2;
            idxArr[iOff + i + 2] = vOff + i + 1;
          }
        } else {
          for (let i = 0; i < vCount; i++) {
            idxArr[iOff + i] = vOff + i;
          }
        }
        iOff += vCount;
      }

      vOff += vCount;
      e.mesh.parent?.remove(e.mesh);
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.userData.ownedByScene = true;
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    if (uvArr) mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    if (colArr) mergedGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    if (emitArr) mergedGeo.setAttribute('aNightEmit', new THREE.BufferAttribute(emitArr, 3));
    mergedGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
    mergedMesh.name = 'MergedStaticArchBatch';
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    mergedMesh.renderOrder = b.renderOrder;
    root.add(mergedMesh);
  }
}
