import { Vector3 } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resolveTownWallCollisions } from '../../../src/world3d/townTypes';
import { createDemoNavigator, type MapDestination } from './demoNavigation';
import { PlazaGeometry } from './plaza/geometry';
import { addLift } from './plaza/lift';

beforeEach(() => vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) }));
afterEach(() => vi.unstubAllGlobals());

function liftOnlyBuilding(up: boolean, scale = 1) {
  const g = new PlazaGeometry(),
    model = g.root;
  model.scale.setScalar(scale);
  const { spec, tick } = addLift(g, 'test', '客梯', 50, 38, up ? -1 : 1, up ? 1 : 0);
  model.userData.demoLifts = [spec];
  const source = up ? spec.bottomY : spec.topY,
    target = up ? spec.topY : spec.bottomY;
  const hallSide = Math.sign(spec.hallZ - spec.z);
  const bounds = { minX: -15, maxX: 15, minZ: -16, maxZ: 16 };
  const goal: MapDestination = {
    model,
    x: 2,
    y: target,
    z: spec.hallZ + 3 * hallSide,
    label: '标点',
    outdoor: false,
    area: {
      name: '双层大厅',
      wholeScene: true,
      bounds,
      floors: [
        { label: 'B1', y: -8 },
        { label: '1F', y: 0 },
      ],
    },
    surfaces: [-8, 0].map((top) => ({ bounds, top, stair: false })),
  };
  const hero = new Vector3(-3, source, spec.hallZ + 4 * hallSide).multiplyScalar(scale);
  hero.y += 0.02;
  let riding: boolean | undefined;
  let betweenFloors = 0;
  const events: string[] = [],
    messages: string[] = [];
  const nav = createDemoNavigator((m) => messages.push(m), {
    call(l, from) {
      expect(l.inside(hero.x / scale, hero.z / scale)).toBe(false);
      expect(Math.hypot(hero.x / scale - l.x, hero.z / scale - l.hallZ)).toBeLessThan(0.15);
      events.push('call');
      l.call(from);
    },
    depart(l, from) {
      expect(l.inside(hero.x / scale, hero.z / scale)).toBe(true);
      expect(l.available(from)).toBe(true);
      events.push('depart');
      riding = from;
      l.depart(from);
    },
  });
  function frame(manual = false) {
    const move = riding === undefined ? nav.step(model, hero, 0.04, manual) : undefined;
    if (move) {
      hero.add(move);
      const x = hero.x / scale,
        z = hero.z / scale,
        p = { x, z };
      resolveTownWallCollisions(p, spec.passageRadius(x, z, 0.88 / scale), g.colliders, hero.y / scale);
      expect(Math.hypot(x - p.x, z - p.z)).toBeLessThan(0.001);
    }
    tick(hero, 0.04);
    if (riding !== undefined) {
      hero.y = spec.getHeight() * scale + 0.02;
      if (spec.getHeight() > spec.bottomY && spec.getHeight() < spec.topY) betweenFloors++;
      if (spec.available(!riding)) {
        riding = undefined;
        events.push('arrive');
      }
    }
  }
  function run() {
    for (let i = 0; i < 900 && !messages.some((m) => /已抵达|无法|停止/.test(m)); i++) frame();
  }
  return { spec, scale, hero, goal, nav, events, messages, frame, run, between: () => betweenFloors };
}

it.each([
  [true, 1],
  [false, 0.5],
] as const)('calls a distant car, rides and exits to the pin (up=%s, scale=%s)', (up, scale) => {
  const b = liftOnlyBuilding(up, scale);
  b.nav.start(b.goal, b.hero);
  b.run();
  expect(b.events).toEqual(['call', 'depart', 'arrive']);
  expect(b.between()).toBeGreaterThan(10);
  expect(b.hero.y).toBeCloseTo(b.goal.y * scale + 0.02);
  expect(Math.hypot(b.hero.x / scale - b.goal.x, b.hero.z / scale - b.goal.z)).toBeLessThan(0.06);
  expect(b.messages.at(-1)).toBe('已抵达标点');
});

it('can start inside a parked car and finish inside or outside the car', () => {
  const b = liftOnlyBuilding(true);
  b.hero.set(b.spec.x, b.spec.topY + 0.02, b.spec.z);
  b.goal.x = b.spec.x;
  b.goal.y = b.spec.bottomY;
  b.goal.z = b.spec.z;
  b.nav.start(b.goal, b.hero);
  b.run();
  expect(b.events).toEqual(['depart', 'arrive']);
  expect(b.spec.inside(b.hero.x, b.hero.z)).toBe(true);
  b.goal.z = b.spec.hallZ - 2;
  b.messages.length = 0;
  b.nav.start(b.goal, b.hero);
  b.run();
  expect(b.spec.inside(b.hero.x, b.hero.z)).toBe(false);
  expect(b.messages.at(-1)).toBe('已抵达标点');
});

it('does not board after manual takeover while waiting', () => {
  const b = liftOnlyBuilding(true);
  b.nav.start(b.goal, b.hero);
  for (let i = 0; i < 900 && !b.events.length; i++) b.frame();
  expect(b.events).toEqual(['call']);
  b.frame(true);
  const position = b.hero.clone();
  for (let i = 0; i < 180; i++) b.frame();
  expect(b.events).toEqual(['call']);
  expect(b.hero.equals(position)).toBe(true);
});

it('rejects a restricted destination before calling the lift', () => {
  const b = liftOnlyBuilding(true);
  b.goal.area.floors[1].restricted = [
    { minX: b.goal.x - 1, maxX: b.goal.x + 1, minZ: b.goal.z - 1, maxZ: b.goal.z + 1 },
  ];
  b.nav.start(b.goal, b.hero);
  b.run();
  expect(b.events).toEqual([]);
  expect(b.messages.at(-1)).toContain('无法抵达');
});
