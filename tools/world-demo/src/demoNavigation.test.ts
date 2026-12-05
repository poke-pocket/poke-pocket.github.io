import { CanvasTexture, Group, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import {
  resolveTownWallCollisions,
  setHeldHotelKeycard,
  type ProximityAutoDoor3D,
} from '../../../src/world3d/townTypes';
import { updateProximityAutoDoors3D } from '../../../src/utils/architecturalBuildings3D';
import { buildApprovedVilla } from './approvedVilla';
import { createDemoPlans } from './demoFloorPlans';
import { colliderEntry } from './interactionVisibility';
import { createDemoNavigator, planDemoRoute, type MapDestination } from './demoNavigation';

afterEach(() => setHeldHotelKeycard('test-hotel', null));

function room() {
  const model = new Group(),
    bounds = { minX: -5, maxX: 5, minZ: -3, maxZ: 3 };
  // Only 0.16 spare units after the player's collision footprint is accounted for.
  const wall = (minZ: number, maxZ: number) => ({ minX: -0.12, maxX: 0.12, minZ, maxZ, minY: 0, maxY: 4 });
  const collider = wall(-0.735, 1.185);
  const door: ProximityAutoDoor3D = {
    mode: 'hotel_keycard',
    roomNumber: '201',
    hotelId: 'test-hotel',
    worldX: 0,
    worldY: 0,
    worldZ: 0.225,
    openT: 0,
    triggerRadius: 2,
    applyOpenT: () => {},
    collider,
  };
  model.userData.demoColliders = [wall(-4, collider.minZ), collider, wall(collider.maxZ, 4)];
  model.userData.demoDoors = [door];
  const hero = new Vector3(-3, 0, 0),
    messages: string[] = [];
  const nav = createDemoNavigator((text) => messages.push(text), {
    call: (lift, up) => lift.call(up), depart: (lift, up) => lift.depart(up),
  });
  const target: MapDestination = {
    x: 3,
    y: 0,
    z: 0,
    label: '客房',
    area: { name: '酒店', bounds, floors: [{ label: '1F', y: 0 }] },
    model,
    surfaces: [],
    outdoor: false,
  };
  function tick(manual = false) {
    const move = nav.step(model, hero, 0.04, manual);
    if (move) hero.add(move);
    const p = { x: hero.x, z: hero.z };
    resolveTownWallCollisions(p, 0.88, model.userData.demoColliders, 0);
    expect(Math.hypot(p.x - hero.x, p.z - hero.z)).toBeLessThan(0.001);
    updateProximityAutoDoors3D([door], [hero], 0.04);
  }
  return { hero, door, nav, target, messages, tick };
}

describe('Demo map navigation', () => {
  it('performs the arrival action only for a completed, permitted approach', () => {
    const {nav,hero,target,tick}=room();
    let seated=0;
    const approach=()=>nav.start(target,hero,()=>{seated++});
    approach();
    for(let i=0;i<200;i++)tick();
    expect(seated).toBe(0);
    setHeldHotelKeycard('test-hotel','201');
    approach();tick(true);
    for(let i=0;i<200;i++)tick();
    expect(seated).toBe(0);
    approach();
    for(let i=0;i<300;i++)tick();
    expect(seated).toBe(1);
    expect(hero.x).toBeCloseTo(target.x);
  });
  it.each([1 / 60, 0.04])('holds a single heading and walking speed across open ground at dt=%s', (dt) => {
    const { hero, nav, target, messages } = room();
    target.model.userData.demoDoors = [];
    target.model.userData.demoColliders = [];
    target.area.bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
    target.x = 11.2;
    target.z = 6.7;
    const end = new Vector3(target.x, 0, target.z);
    const heading = end.clone().sub(hero).normalize();
    nav.start(target, hero);
    for (let i = 0; i < 300; i++) {
      const move = nav.step(target.model, hero, dt, false);
      if (!move) continue;
      expect(move.clone().normalize().dot(heading)).toBeCloseTo(1, 6);
      expect(move.length()).toBeCloseTo(Math.min(7.6 * dt, hero.distanceTo(end)), 6);
      hero.add(move);
    }
    expect(hero.distanceTo(end)).toBeLessThan(0.05);
    expect(messages.at(-1)).toContain('已抵达');
  });

  it('walks around a corner without cutting through a wall or a restricted area', () => {
    const { hero, nav, target, messages } = room();
    const wall = { minX: -1, maxX: 1.5, minZ: -1, maxZ: 2 };
    const staff = { minX: -1, maxX: 3, minZ: 1.5, maxZ: 5 };
    target.area.bounds = { minX: -10, maxX: 10, minZ: -5, maxZ: 5 };
    target.area.floors[0].restricted = [staff];
    target.model.userData.demoColliders = [wall];
    target.model.userData.demoDoors = [];
    target.x = 7;
    target.z = 1;
    hero.set(-6, 0, 0);
    nav.start(target, hero);
    const heading = new Vector3();
    let turns = 0;
    for (let i = 0; i < 300; i++) {
      const move = nav.step(target.model, hero, 0.04, false);
      if (!move) continue;
      const next = hero.clone().add(move);
      expect(colliderEntry(hero, next, wall, -Infinity, Infinity, 0.8799)).toBe(1);
      expect(colliderEntry(hero, next, staff, -Infinity, Infinity)).toBe(1);
      const direction = move.clone().normalize();
      if (heading.lengthSq() && direction.dot(heading) < 0.9999) turns++;
      heading.copy(direction);
      hero.copy(next);
    }
    expect(turns).toBeGreaterThan(0);
    expect(turns).toBeLessThanOrEqual(4);
    expect(messages.at(-1)).toContain('已抵达');
  });

  it('uses the real switchback and crosses the master bedroom doorway on 2F', () => {
    const model = new Group(),
      x = 37,
      z = 2.82;
    const villa = buildApprovedVilla({
      interiorId: 'villa',
      townName: 'Demo',
      lotX: x,
      lotZ: z,
      localX: x,
      localZ: z,
      rotY: 0,
      width: 30,
      depth: 28,
      floorTex: new CanvasTexture({} as HTMLCanvasElement),
    });
    try {
      model.add(villa.shellGroup);
      model.userData.demoColliders = villa.colliders;
      model.userData.demoDoors = villa.autoDoors;
      const target: MapDestination = {
        model,
        x: 52,
        y: 7.66,
        z: 0.8,
        label: '主卧',
        outdoor: false,
        surfaces: createDemoPlans(model, 'Demo').surfaces,
        area: {
          name: '别墅',
          bounds: { minX: 20.08, maxX: 66.61, minZ: -10.34, maxZ: 15.98 },
          floors: [
            { label: '1F', y: 0 },
            { label: '2F', y: 7.66 },
          ],
        },
      };
      const route = planDemoRoute({ x: 37, y: 0.18, z: -1 }, target);
      let result = route.next();
      while (!result.done) result = route.next();
      const points = result.value!;
      expect(points.some((p) => p.z < -7.5 && Math.abs(p.y - 3.91) < 0.01)).toBe(true);
      const door = villa.autoDoors.find((d) => d.id === 'villa_master')!;
      expect(points.some((p, i) => i > 0 && colliderEntry(points[i - 1], p, door.collider!, 7, 9) < 1)).toBe(
        true,
      );
      expect(points.at(-1)).toMatchObject({ x: 52, z: 0.8 });
    } finally {
      villa.disposePreview();
    }
  });

  it('opens a permitted narrow door, waits for clearance and closes it after passage', () => {
    const { hero, door, nav, target, messages, tick } = room();
    setHeldHotelKeycard('test-hotel', '201');
    nav.start(target, hero);
    let passed = false,
      waited = false;
    for (let i = 0; i < 200; i++) {
      tick();
      if (hero.x < -2) expect(door.isOpen).toBeFalsy();
      if (door.isOpen && !door.collider!.disabled && hero.x < 0) waited = true;
      if (Math.abs(hero.x) < 0.2 && door.collider!.disabled) passed = true;
    }
    expect([waited, passed]).toEqual([true, true]);
    expect(door.isOpen).toBe(false);
    expect(hero.x).toBeCloseTo(3, 1);
    expect(messages.at(-1)).toContain('已抵达');
  });

  it('rejects a different room card even when the doorway is physically open', () => {
    const { hero, door, nav, target, messages, tick } = room();
    setHeldHotelKeycard('test-hotel', '202');
    door.isOpen = true;
    door.openT = 1;
    door.collider!.disabled = true;
    nav.start(target, hero);
    for (let i = 0; i < 120; i++) tick();
    expect(hero.x).toBe(-3);
    expect(messages.at(-1)).toContain('无法抵达');
  });

  it('rejects staff space and lets manual movement take over immediately', () => {
    const { hero, door, nav, target, messages, tick } = room();
    target.area.floors[0].restricted = [{ minX: 2, maxX: 4, minZ: -1, maxZ: 1 }];
    nav.start(target, hero);
    tick();
    expect(messages.at(-1)).toContain('无法抵达');
    target.area.floors[0].restricted = [];
    setHeldHotelKeycard('test-hotel', '201');
    nav.start(target, hero);
    tick();
    tick(true);
    const stopped = hero.clone();
    for (let i = 0; i < 120; i++) tick();
    expect(hero.equals(stopped)).toBe(true);
    expect(door.isOpen).toBeFalsy();
  });
});
