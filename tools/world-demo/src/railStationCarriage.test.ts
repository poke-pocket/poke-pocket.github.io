import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildRailStation, railStationScene } from './railStation';
import { createDemoPlans } from './demoFloorPlans';
import { planDemoRoute } from './demoNavigation';
import { resolveTownWallCollisions } from '../../../src/world3d/townTypes';
import plan from './railStation/plan.json';

const deck = plan.platformY;
const axisZ = (plan.cars[0][1] + plan.cars[0][3]) / 2;

describe('C01 passenger gangway', () => {
  it.each([1, 2])('walks from vestibule to vestibule indoors in both directions at scale %s', scale => {
    const model = buildRailStation();
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const down = new THREE.Raycaster(undefined, new THREE.Vector3(0, -1, 0));
    for (const sign of [1, -1]) {
      for (let i = 0; i <= 170; i++) {
        const x = sign * (-8.5 + i / 10);
        const pos = { x, z: axisZ };
        resolveTownWallCollisions(pos, .88 / scale, model.userData.demoColliders, deck);
        expect(pos.x, 'coach interior at x = ' + x).toBeCloseTo(x, 5);
        expect(pos.z).toBeCloseTo(axisZ, 5);
        down.ray.origin.set(x * scale, deck * scale + .1, axisZ * scale);
        const hit = down.intersectObjects(model.userData.groundSurfaces)[0];
        expect(hit?.point.y).toBeCloseTo(deck * scale, 5);
        expect(model.userData.isCoveredAt(new THREE.Vector3(x, deck, axisZ).multiplyScalar(scale))).toBe(true);
      }
    }
    const maps = createDemoPlans(model, railStationScene.name);
    const start = new THREE.Vector3(plan.carDoors[0], deck, axisZ);
    const route = planDemoRoute(start, { x: plan.carDoors[1], y: deck, z: axisZ, label: '东车厢', model,
      area: maps.areas[0], surfaces: maps.surfaces, outdoor: false });
    let result = route.next();
    while (!result.done) result = route.next();
    expect(result.value).not.toBeNull();
    expect(result.value!.every(point => Math.abs(point.z - axisZ) < 1.2)).toBe(true);
  });
  it('preserves the 1.60 m gangway width at miniature scale and routes via the platform instead',()=>{
    const model=buildRailStation(), scale=.4;
    model.scale.setScalar(scale);model.updateMatrixWorld(true);
    const bridge=model.getObjectByName('车端贯通渡板')!;
    expect(bridge.scale.z).toBeCloseTo(3.2);
    const pos={x:plan.cars[0][2],z:axisZ};
    resolveTownWallCollisions(pos,.88/scale,model.userData.demoColliders,deck);
    expect(Math.hypot(pos.x-plan.cars[0][2],pos.z-axisZ)).toBeGreaterThan(.1);
    const map=createDemoPlans(model,railStationScene.name);
    const route=planDemoRoute(new THREE.Vector3(plan.carDoors[0],deck,axisZ),{
      x:plan.carDoors[1],y:deck,z:axisZ,label:'东车厢',model,
      area:map.areas[0],surfaces:map.surfaces,outdoor:false});
    let result=route.next();
    while(!result.done)result=route.next();
    expect(result.value).not.toBeNull();
    expect(result.value!.some(point=>point.z>plan.platform[1]+1)).toBe(true);
  });
  it('keeps both sides of the train visible from a camera inside the gangway', () => {
    const model=buildRailStation(), original=model.userData.getCameraColliders();
    const player=new THREE.Vector3(0,deck,axisZ);
    for(const dz of [-.45,.45]){
      model.userData.updateInterior(player,new THREE.Vector3(-.3,deck+2.4,axisZ+dz),1);
      expect(model.userData.getCameraColliders()).toEqual(original);
    }
  });
  it('places seat backs away from the northbound boarding route', () => {
    const model = buildRailStation();
    const backs: THREE.Vector3[] = [];
    const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
    model.traverse(node => {
      if (!(node instanceof THREE.InstancedMesh)) return;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        scale.setFromMatrixScale(matrix);
        if (Math.abs(scale.x-5.4) < .001 && Math.abs(scale.y-.19) < .001 && Math.abs(scale.z-.15) < .001) {
          backs.push(pos.setFromMatrixPosition(matrix).clone());
        }
      }
    });
    for (const [x,z] of [...plan.waitingBenches, ...plan.platformBenches]) {
      expect(backs.filter(b => Math.abs(b.x-x)<.001 && Math.abs(b.z-z-.54)<.001)).toHaveLength(3);
    }
  });
  it('keeps passengers clear of the permanent trackside boundary and driving cabs', () => {
    const model = buildRailStation();
    for (const [x,z] of [[0,-30.5],[0,-23.12],[-32,axisZ],[32,axisZ]]) {
      expect(model.userData.checkPreviewJump(x,deck,z)).toContain('旅客车厢与站台');
    }
    for (const [x,z] of [[0,axisZ],[-8.5,-23.12],[28,axisZ]]) {
      expect(model.userData.checkPreviewJump(x,deck,z)).toContain('通过检票口');
    }
    for (const y of [deck, deck + 5]) {
      for (const [x,z] of [[0, axisZ-plan.gangwayWidth/2-.09], [0, axisZ+plan.gangwayWidth/2+.09], [-20, -29.2], [28, -23.25], [-32, axisZ], [32, axisZ]]) {
        const pos = {x, z};
        resolveTownWallCollisions(pos, .88, model.userData.demoColliders, y);
        expect(Math.hypot(pos.x-x, pos.z-z), 'barrier ' + [x,y,z]).toBeGreaterThan(.05);
      }
    }
  });
});
