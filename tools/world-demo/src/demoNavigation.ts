import { Vector3, type Object3D } from 'three';
import {
  canUseBuildingDoor,
  resolveTownWallCollisions,
  type ProximityAutoDoor3D,
  type TownCollider,
} from '../../../src/world3d/townTypes';
import { orientDoorSwingAwayFromActor } from '../../../src/utils/architecturalBuildings3D';
import { colliderEntry, type Point3 } from './interactionVisibility';
import { passageDoors, restrictedAreas, type DemoMapArea, type DemoSurface } from './demoFloorPlans';
import { liftSize, type PlazaLift } from './plaza/lift';
import type { MapBounds } from '../../../src/components/localFloorMap';

export interface MapDestination extends Point3 {
  model: Object3D;
  area: DemoMapArea;
  surfaces: DemoSurface[];
  label: string;
  outdoor: boolean;
}

type LiftTrip = { spec: PlazaLift; from: number; to: number; action: 'ride' | 'enter' | 'exit' };
type RoutePoint = Point3 & { trip?: LiftTrip };
type LiftControls = {
  call: (spec: PlazaLift, up: boolean, from: number) => void;
  depart: (spec: PlazaLift, up: boolean, from: number, to: number) => void;
};
const walkSpeed = 7.6;

const contains = (b: MapBounds, x: number, z: number) =>
  x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

// Only examine fixtures and walk surfaces in the current neighbourhood during A*.
function spatialIndex<T>(entries: T[], bounds: (entry: T) => MapBounds, padding = 0) {
  const bins = new Map<number, T[]>();
  const key = (x: number, z: number) => x * 1000003 + z;
  for (const entry of entries) {
    const b = bounds(entry);
    for (let x = Math.floor((b.minX - padding) / 6); x <= Math.floor((b.maxX + padding) / 6); x++)
      for (let z = Math.floor((b.minZ - padding) / 6); z <= Math.floor((b.maxZ + padding) / 6); z++) {
        const k = key(x, z),
          bucket = bins.get(k);
        if (bucket) bucket.push(entry);
        else bins.set(k, [entry]);
      }
  }
  const empty: T[] = [];
  return (x: number, z: number) => bins.get(key(Math.floor(x / 6), Math.floor(z / 6))) ?? empty;
}

// Include narrow doorway centre lines: a passable doorway can lie between two grid rows.
function gridAxis(
  min: number,
  max: number,
  origin: number,
  step: number,
  extra: number[],
  landings: number[],
) {
  const values = new Set<number>([origin, ...landings]);
  for (let i = Math.ceil((min - origin) / step); i <= Math.floor((max - origin) / step); i++)
    values.add(origin + i * step);
  for (const v of extra)
    if (v >= min && v <= max && Math.abs(v - origin - Math.round((v - origin) / step) * step) > 0.03)
      values.add(v);
  return [...values].sort((a, b) => a - b);
}

interface SearchNode extends RoutePoint {
  ix: number;
  iz: number;
  cost: number;
  previous?: SearchNode;
}
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
// Yield regularly so a blocked or cross-floor destination cannot freeze the game.
export function* planDemoRoute(start: Point3, target: MapDestination): Generator<void, RoutePoint[] | null> {
  if (
    target.area.floors.some(
      (f) =>
        Math.abs(target.y - f.y) < 1.5 &&
        restrictedAreas(f).some((bounds) => contains(bounds, target.x, target.z)),
    )
  )
    return null;
  const lifts = ((target.model.userData.demoLifts ?? []) as PlazaLift[]).filter((l) =>
    contains(target.area.bounds, l.x, l.hallZ),
  );
  const cabinAt = (p: Point3) =>
    lifts.find(
      (l) => l.inside(p.x, p.z) && l.stopAt(p.y) >= 0,
    );
  const cabin = cabinAt(start),
    endCabin = cabinAt(target);
  const entrance = (l: PlazaLift, y: number) => ({ x: l.x, z: l.hallZ, y });
  const first: RoutePoint[] = [];
  let origin = start;
  if (cabin) {
    const from = cabin.stopAt(start.y);
    if (!cabin.parkedAt(from)) return null;
    const desired = cabin.stopAt(target.y), to = desired < 0 ? from : desired;
    const ride = from !== to;
    if (cabin === endCabin) {
      const goal = { x: target.x, z: target.z, y: target.y };
      return ride ? [{ ...goal, trip: { spec: cabin, from, to, action: 'ride' } }] : [goal];
    }
    origin = entrance(cabin, cabin.stops[to].y);
    first.push({ ...origin, trip: { spec: cabin, from, to, action: ride ? 'ride' : 'exit' } });
  }
  const goal = endCabin ? { ...target, ...entrance(endCabin, target.y) } : target;
  // A multi-storey car can take the passenger directly. Solve the two short floor
  // routes independently before considering stairs or a transfer through another floor.
  let path: RoutePoint[] | null = null;
  for (const spec of lifts) {
    const from = spec.stopAt(origin.y), to = spec.stopAt(goal.y);
    if (spec.stops.length < 3 || from < 0 || to < 0 || from === to) continue;
    const hall = entrance(spec, spec.stops[from].y), exit = entrance(spec, spec.stops[to].y);
    const approach = yield* planWalkingRoute(origin, {...goal, ...hall}, lifts, false);
    if (!approach) continue;
    const onward = yield* planWalkingRoute(exit, goal, lifts, false);
    if (onward) {
      path = [...approach, {...exit, trip: {spec, from, to, action:'ride'}}, ...onward];
      break;
    }
  }
  path ??= yield* planWalkingRoute(origin, goal, lifts);
  if (!path) return null;
  if (endCabin) {
    // If the last ride is already in this car, finish inside instead of stepping out and back in.
    const arrival = path[path.length - 2];
    if (arrival?.trip?.spec === endCabin && arrival.trip.action === 'ride') {
      path.pop();
      arrival.x = target.x;
      arrival.z = target.z;
    } else {
      path.push({
        x: target.x,
        z: target.z,
        y: target.y,
        trip: { spec: endCabin, from: endCabin.stopAt(target.y), to: endCabin.stopAt(target.y), action: 'enter' },
      });
    }
  }
  return first.concat(path);
}

function* planWalkingRoute(
  start: Point3,
  target: MapDestination,
  lifts: PlazaLift[],
  useLiftEdges = true,
): Generator<void, RoutePoint[] | null> {
  const { model, area, surfaces } = target,
    radius = 0.88 / model.scale.x,
    step = 0.45;
  function radiusAt(x: number, z: number) {
    if (model.scale.x >= 1) return radius;
    let result = radius;
    for (const lift of lifts) result = lift.passageRadius(x, z, result);
    return result;
  }
  const all: TownCollider[] = model.userData.demoColliders ?? [];
  const doors = new Map(passageDoors(model).map((d) => [d.collider!, d]));
  const obstacles = spatialIndex(
    all.flatMap((box) => {
      const door = doors.get(box);
      if (door) return canUseBuildingDoor(door) ? [] : [{ ...box, disabled: false }];
      return box.disabled ? [] : [box];
    }),
    (b) => b,
    radius + step,
  );
  const ground = spatialIndex(surfaces, (s) => s.bounds);
  const rise = Math.min(1 / model.scale.x, 1),
    defaultY = area.wholeScene ? -Infinity : 0;
  const forbidden = area.floors.flatMap((f) => restrictedAreas(f).map((bounds) => ({ bounds, y: f.y })));
  function support(x: number, z: number, fromY: number) {
    let top = defaultY <= fromY + rise ? defaultY : -Infinity;
    for (const s of ground(x, z)) {
      if (!contains(s.bounds, x, z)) continue;
      const y = s.top + (s.slopeX ?? 0) * (x - s.bounds.minX);
      if (y <= fromY + rise + 0.001 && y > top) top = y;
    }
    return top;
  }
  function clear(x: number, z: number, y: number) {
    if (
      !contains(area.bounds, x, z) ||
      lifts.some((l) => y >= l.bottomY - 0.02 && y < l.topY + 2 * liftSize.ceiling && l.inside(x, z)) ||
      forbidden.some((r) => Math.abs(r.y - y) < 1.5 && contains(r.bounds, x, z))
    )
      return false;
    const p = { x, z };
    resolveTownWallCollisions(p, radiusAt(x, z), obstacles(x, z), y);
    return Math.abs(p.x - x) + Math.abs(p.z - z) < 0.0001;
  }
  const flatTolerance = 0.015;
  function edge(from: Point3, x: number, z: number, flatY?: number) {
    const mx = (from.x + x) / 2,
      mz = (from.z + z) / 2;
    const mid = support(mx, mz, from.y),
      y = support(x, z, mid);
    if (flatY !== undefined && (Math.abs(mid - flatY) > flatTolerance || Math.abs(y - flatY) > flatTolerance))
      return undefined;
    const reverseBelt = ground(mx, mz).some(
      (s) =>
        s.travelX &&
        contains(s.bounds, mx, mz) &&
        Math.abs(s.top + (s.slopeX ?? 0) * (mx - s.bounds.minX) - mid) < 0.1 &&
        (x - from.x) * s.travelX < -0.001,
    );
    // A frame can skip the midpoint. Both endpoints must be reachable in one ordinary stride.
    return !reverseBelt &&
      Number.isFinite(y) &&
      Math.abs(y - from.y) <= Math.min(rise, 0.58) + 0.001 &&
      Math.abs(mid - from.y) <= rise + 0.001 &&
      Math.abs(y - mid) <= rise + 0.001 &&
      clear(mx, mz, mid) &&
      clear(x, z, y)
      ? y
      : undefined;
  }
  const goalY = support(target.x, target.z, target.y);
  if (!Number.isFinite(goalY) || Math.abs(goalY - target.y) > rise || !clear(target.x, target.z, goalY))
    return null;
  const originY = support(start.x, start.z, start.y);
  if (!Number.isFinite(originY) || (!target.outdoor && Math.abs(originY - start.y) > rise)) return null;
  // A grid is useful for finding a way around walls, but its eight headings are
  // visible as a zigzag if fed directly to the walker. Check the whole body
  // along a shortcut and keep the original transitions between walking surfaces.
  let budget = performance.now() + 4;
  function* canWalkStraight(from: Point3, to: Point3): Generator<void, boolean> {
    if (Math.abs(to.y - from.y) > flatTolerance || !contains(area.bounds, from.x, from.z)) return false;
    for (const r of forbidden) {
      if (Math.abs(r.y - from.y) < 1.5 && colliderEntry(from, to, r.bounds, -Infinity, Infinity) < 1)
        return false;
    }
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (step / 2)));
    let prev = from;
    for (let i = 1; i <= steps; i++) {
      if (i % 32 === 0 && performance.now() > budget) {
        yield;
        budget = performance.now() + 4;
      }
      const x = from.x + dx * (i / steps),
        z = from.z + dz * (i / steps);
      const y = edge(prev, x, z, from.y);
      if (y === undefined) return false;
      const point = { x, y, z };
      const padding = Math.max(radiusAt(x, z), radiusAt(prev.x, prev.z)) - 0.00001;
      for (const box of obstacles((prev.x + x) / 2, (prev.z + z) / 2)) {
        const minY = box.maxY !== undefined ? (box.minY ?? -Infinity) - 1.55 : -Infinity;
        const maxY = box.minY !== undefined ? (box.maxY ?? Infinity) - 0.25 : Infinity;
        if (colliderEntry(prev, point, box, minY, maxY, padding) < 1) return false;
      }
      prev = point;
    }
    return true;
  }
  function* straighten(path: RoutePoint[]): Generator<void, RoutePoint[]> {
    const turns: RoutePoint[] = [];
    for (let anchor = 0; anchor < path.length - 1; ) {
      let end = anchor;
      while (end + 1 < path.length && Math.abs(path[end + 1].y - path[anchor].y) <= flatTolerance) end++;
      let next = anchor + 1;
      if (end > next) {
        if (yield* canWalkStraight(path[anchor], path[end])) next = end;
        else {
          // Keep a known traversable prefix when the ray meets a corner.
          let blocked = end;
          while (blocked - next > 1) {
            const mid = Math.floor((next + blocked) / 2);
            if (yield* canWalkStraight(path[anchor], path[mid])) next = mid;
            else blocked = mid;
          }
        }
      }
      turns.push(path[next]);
      anchor = next;
      if (performance.now() > budget) {
        yield;
        budget = performance.now() + 4;
      }
    }
    return turns;
  }
  const origin = { x: start.x, y: originY, z: start.z };
  const goal = { x: target.x, y: goalY, z: target.z };
  if (yield* canWalkStraight(origin, goal)) return [goal];
  const portalsX: number[] = [],
    portalsZ: number[] = [];
  for (const [box, door] of doors) {
    if (!canUseBuildingDoor(door)) continue;
    // A marked spot beside a swung door may sit in a slot narrower than a
    // grid interval. Sample its exact approach line on the destination floor.
    if (inSwingArea(door, goal, door.triggerRadius)) {
      portalsX.push(goal.x);
      portalsZ.push(goal.z);
    }
    const width = 2 * (box.halfW ?? (box.maxX - box.minX) / 2),
      depth = 2 * (box.halfD ?? (box.maxZ - box.minZ) / 2);
    const opening = Math.max(width, depth) - 2 * radius;
    if (opening <= 0 || opening > step * 1.2) continue;
    const angle = (box.rotY ?? 0) + (depth > width ? Math.PI / 2 : 0);
    if (Math.abs(Math.cos(angle)) > 0.99) portalsX.push(box.cx ?? (box.minX + box.maxX) / 2);
    if (Math.abs(Math.sin(angle)) > 0.99) portalsZ.push(box.cz ?? (box.minZ + box.maxZ) / 2);
  }
  const xs = gridAxis(
    area.bounds.minX,
    area.bounds.maxX,
    start.x,
    step,
    portalsX,
    lifts.map((l) => l.x),
  );
  const zs = gridAxis(
    area.bounds.minZ,
    area.bounds.maxZ,
    start.z,
    step,
    portalsZ,
    lifts.map((l) => l.hallZ),
  );
  const root: SearchNode = {
    x: start.x,
    z: start.z,
    y: originY,
    ix: xs.indexOf(start.x),
    iz: zs.indexOf(start.z),
    cost: 0,
  };
  // Integer priority buckets avoid sorting the frontier on every step.
  const frontier = new Map<number, SearchNode[]>(),
    best = new Map<string, number>();
  let lowest = Infinity;
  function key(n: SearchNode) {
    return n.ix + ',' + n.iz + ',' + Math.round(n.y * 10);
  }
  function enqueue(n: SearchNode) {
    const k = key(n);
    if ((best.get(k) ?? Infinity) <= n.cost + 0.0001) return;
    best.set(k, n.cost);
    const priority = Math.round((n.cost + Math.hypot(n.x - target.x, n.z - target.z, n.y - goalY)) * 10);
    const group = frontier.get(priority);
    if (group) group.push(n);
    else frontier.set(priority, [n]);
    lowest = Math.min(lowest, priority);
  }
  enqueue(root);
  while (frontier.size) {
    if (performance.now() > budget) {
      yield;
      budget = performance.now() + 4;
    }
    while (!frontier.has(lowest)) lowest++;
    const group = frontier.get(lowest)!,
      node = group.pop()!;
    if (!group.length) frontier.delete(lowest);
    if (node.cost > best.get(key(node))! + 0.0001) continue;
    if (Math.hypot(node.x - target.x, node.z - target.z) < step && Math.abs(node.y - goalY) < rise) {
      const y = edge(node, target.x, target.z);
      if (y !== undefined && Math.abs(y - goalY) < 0.1) {
        const path: RoutePoint[] = [{ x: target.x, z: target.z, y }];
        for (let n: SearchNode | undefined = node; n?.previous; n = n.previous)
          path.push({ x: n.x, y: n.y, z: n.z, trip: n.trip });
        path.push(origin);
        path.reverse();
        return yield* straighten(path);
      }
    }
    // Each served landing joins the same car at its hall-side waypoint.
    if (useLiftEdges) for (const spec of lifts) {
      if (node.x !== spec.x || node.z !== spec.hallZ) continue;
      const from = spec.stopAt(node.y);
      if (from < 0) continue;
      for (const [to, stop] of spec.stops.entries()) {
        if (from === to) continue;
        const y = support(node.x, node.z, stop.y);
        if (Math.abs(y - stop.y) >= 0.15 || !clear(node.x, node.z, y)) continue;
        const travel = Math.abs(y-node.y) + Math.abs(spec.getHeight()-node.y);
        const seconds = spec.rideSeconds * travel / 8 + 1;
        enqueue({...node, y, previous:node, trip:{spec,from,to,action:'ride'},
          cost:node.cost + 2 * Math.abs(spec.hallZ-spec.z) + seconds * walkSpeed / model.scale.x});
      }
    }
    for (const [dx, dz] of directions) {
      const ix = node.ix + dx,
        iz = node.iz + dz;
      if (ix < 0 || ix >= xs.length || iz < 0 || iz >= zs.length) continue;
      const x = xs[ix],
        z = zs[iz],
        y = edge(node, x, z);
      if (y === undefined) continue;
      enqueue({
        x,
        y,
        z,
        ix,
        iz,
        previous: node,
        cost: node.cost + Math.hypot(x - node.x, z - node.z, y - node.y),
      });
    }
  }
  return null;
}

function nearDoor(d: ProximityAutoDoor3D, a: Point3, b: Point3, pad: number) {
  const c = d.collider!;
  return colliderEntry(a, b, c, (c.minY ?? d.worldY) - 0.4, (c.maxY ?? d.worldY + 3) - 0.2, pad) < 1;
}

function inSwingArea(door: ProximityAutoDoor3D, p: Point3, pad: number) {
  const leaf = door.swingLeafCollider, frame = door.collider;
  if (!leaf || leaf.disabled || !frame) return false;
  return p.y + 1.55 >= (leaf.minY ?? -Infinity) && p.y + .25 <= (leaf.maxY ?? Infinity)
    && p.x + pad >= Math.min(frame.minX, leaf.minX) && p.x - pad <= Math.max(frame.maxX, leaf.maxX)
    && p.z + pad >= Math.min(frame.minZ, leaf.minZ) && p.z - pad <= Math.max(frame.maxZ, leaf.maxZ);
}

export function createDemoNavigator(report: (text: string) => void, lifts: LiftControls) {
  let destination: MapDestination | undefined, search: ReturnType<typeof planDemoRoute> | undefined;
  let liftPhase: 'wait' | 'board' | 'ride' | 'finish' = 'wait';
  let liftElapsed = 0;
  let path: RoutePoint[] | undefined,
    index = 0,
    stalled = 0,
    doors: ProximityAutoDoor3D[] = [];
  const previous = new Vector3(),
    local = new Vector3();
  let openingSwingDoor: ProximityAutoDoor3D | undefined;
  let onArrival: (() => void) | undefined;
  const opened = new Map<ProximityAutoDoor3D, Object3D>();
  function cancel() {
    destination = undefined;
    search = undefined;
    path = undefined;
    index = 0;
    openingSwingDoor = undefined;
    onArrival = undefined;
    liftPhase = 'wait';
    liftElapsed = 0;
  }
  function start(target: MapDestination, hero: Vector3, arrived?: () => void) {
    cancel();
    destination = target;
    onArrival = arrived;
    const origin = target.model.worldToLocal(hero.clone());
    doors = passageDoors(target.model);
    previous.copy(origin);
    stalled = 0;
    report('正在寻路至' + target.label);
  }
  function stop(text: string) {
    cancel();
    report(text);
  }
  function step(model: Object3D | null, hero: Vector3, dt: number, manual: boolean) {
    if (!destination && !opened.size) return;
    if (!model) {
      cancel();
      for (const door of opened.keys()) door.isOpen = false;
      opened.clear();
      return;
    }
    model.worldToLocal(local.copy(hero));
    const radius = 0.88 / model.scale.x;
    const doorLookahead = Math.max(0.45, (walkSpeed * dt) / model.scale.x);
    // Even after cancellation, leave the door open until the player's body is clear.
    for (const [door, owner] of opened) {
      const clearance = destination?.model === model && !manual ? doorLookahead : 0;
      if (owner !== model || (!inSwingArea(door, local, radius) && !nearDoor(door, local, local, radius + clearance + 0.15))) {
        door.isOpen = false;
        opened.delete(door);
      }
    }
    if (!destination) return;
    if (manual || destination.model !== model) {
      cancel();
      return;
    }
    if (openingSwingDoor) {
      // The folded leaf is now part of this room's walkable layout. Rebuild
      // the route once with its real bounds before passing the threshold.
      if (openingSwingDoor.isOpen && openingSwingDoor.openT < .99) return;
      openingSwingDoor = undefined;
      path = undefined;
      index = 0;
      stalled = 0;
    }
    if (!path) {
      // A new map pin can be set mid-ride. Plan from the actual landing once movement resumes.
      search ??= planDemoRoute(local.clone(), destination);
      const result = search.next();
      if (!result.done) return;
      search = undefined;
      if (!result.value) {
        stop('无法抵达标点，请选择有通路且有权限的位置。');
        return;
      }
      path = result.value;
    }
    while (index < path.length) {
      const waypoint = path[index],
        tolerance = index === path.length - 1 ? 0.05 : 0.11;
      if (waypoint.trip || Math.hypot(waypoint.x - local.x, waypoint.z - local.z) >= tolerance) break;
      index++;
    }
    if (index === path.length) {
      const arrived=destination.outdoor || Math.abs(local.y - destination.y) < 0.9;
      const callback=arrived ? onArrival : undefined;
      stop(arrived ? '已抵达' + destination.label : '未能抵达目标楼层。');
      callback?.();
      return;
    }
    let next: Point3 = path[index];
    const trip = path[index].trip;
    if (trip) {
      const { spec, from, to } = trip;
      const up = from === to ? from === 0 : to > from;
      liftElapsed += dt;
      if (liftElapsed > 30 + 2 * spec.rideSeconds * (spec.topY-spec.bottomY)/8) {
        stop('客梯暂时无法通行，自动导航已停止。');
        return;
      }
      if (liftPhase === 'wait') {
        if (!spec.available(from)) {
          if (spec.parkedAt(from) && spec.inside(local.x, local.z)) spec.openDoors(from);
          else if (spec.canCall(from)) lifts.call(spec, up, from);
          return;
        }
        liftPhase = 'board';
      }
      if (liftPhase === 'board') {
        if (!spec.available(from)) {
          liftPhase = 'wait';
          return;
        }
        next = { x: spec.x, y: local.y, z: spec.z };
        if (Math.hypot(next.x - local.x, next.z - local.z) < 0.08 && spec.inside(local.x, local.z)) {
          if (trip.action === 'ride') {
            lifts.depart(spec, up, from, to);
            liftPhase = 'ride';
          } else liftPhase = 'finish';
          return;
        }
      }
      if (liftPhase === 'ride') {
        if (!spec.available(to)) return;
        liftPhase = 'finish';
      }
      if (liftPhase === 'finish' && Math.hypot(next.x - local.x, next.z - local.z) < 0.05) {
        index++;
        liftPhase = 'wait';
        liftElapsed = 0;
        previous.copy(local);
        stalled = 0;
        return;
      }
    }
    const distance = Math.hypot(next.x - local.x, next.z - local.z);
    stalled = previous.distanceToSquared(local) < 0.00004 ? stalled + dt : 0;
    previous.copy(local);
    if (stalled > 2.5) {
      stop('前方无法通行，自动导航已停止。');
      return;
    }
    const fraction = Math.min(1, doorLookahead / distance);
    const ahead = {
      x: local.x + (next.x - local.x) * fraction,
      y: local.y + (next.y - local.y) * fraction,
      z: local.z + (next.z - local.z) * fraction,
    };
    for (const door of doors) {
      if (!nearDoor(door, local, ahead, radius + 0.03)) continue;
      if (!canUseBuildingDoor(door)) {
        stop('这扇门需要对应房卡，自动导航已停止。');
        return;
      }
      if (door.mode && door.mode !== 'auto' && !door.isOpen) {
        orientDoorSwingAwayFromActor(door, local.x, local.z);
        door.isOpen = true;
        opened.set(door, model);
      }
      if (door.isOpen && door.swingLeafCollider && door.openT < .99) {
        openingSwingDoor = door;
        return;
      }
      if (!door.collider!.disabled) return;
    }
    const amount = Math.min(model.scale.x, (walkSpeed * dt) / distance);
    return new Vector3((next.x - local.x) * amount, 0, (next.z - local.z) * amount);
  }
  return { start, step, cancel, get destination(){return destination} };
}
