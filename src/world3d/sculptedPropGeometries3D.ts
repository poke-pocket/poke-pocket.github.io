import * as THREE from 'three';

/**
 * Unified HD-2D Sculpted 3D Prop Geometry Library (`sculptedPropGeometries3D.ts`)
 *
 * Replaces crude stacked primitives (e.g. jagged `rockSlabGeo` on a cylinder stick,
 * flat discs for coins/gears, bare cones for swords) with crisp, beveled, multi-part
 * closed 3D meshes built procedurally once and shared across all 865 skill VFX actors.
 *
 * Every exported geometry is:
 * - Closed, volumetric 3D (ZERO `PlaneGeometry`, ZERO flat paper quads)
 * - Cleanly normalized around the origin with deterministic orientation
 * - Pre-merged into a single draw call with valid `position`, `normal`, and `uv` attributes
 * - Owned by `PhysicalSkillVfx3D`'s `sharedGeos` list and cleanly disposed on `vfx.dispose()`.
 */

function mergeGeometriesAndDispose(parts: THREE.BufferGeometry[], recomputeFlatNormals = false): THREE.BufferGeometry {
  const nonIndexed: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const part of parts) {
    const src = part.index ? part.toNonIndexed() : part;
    if (recomputeFlatNormals || !src.getAttribute('normal')) {
      src.computeVertexNormals();
    }
    const pos = src.getAttribute('position');
    if (pos) totalVerts += pos.count;
    nonIndexed.push(src);
    if (src !== part) part.dispose();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const src of nonIndexed) {
    const pos = src.getAttribute('position');
    if (!pos) {
      src.dispose();
      continue;
    }
    const norm = src.getAttribute('normal');
    const uv = src.getAttribute('uv');
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const i3 = (vOffset + i) * 3;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);

      if (norm) {
        normals[i3] = norm.getX(i);
        normals[i3 + 1] = norm.getY(i);
        normals[i3 + 2] = norm.getZ(i);
      } else {
        normals[i3 + 1] = 1;
      }

      const i2 = (vOffset + i) * 2;
      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }

    vOffset += count;
    src.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/**
 * 1. Sculpted Prehistoric Femur Bone (`bone_club`, `shadow_bone`, `bonemerang`, `bone_rush`)
 * Oriented along Y from y ≈ -1.05 to +1.05, featuring an organically concave fluted shaft
 * and unmistakable twin bulbous condyle knuckles at BOTH ends.
 */
export function createSculptedBoneGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Concave fluted bone shaft via LatheGeometry (slightly ovalized along Z for anatomy)
  const shaftProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.84),
    new THREE.Vector2(0.24, -0.78),
    new THREE.Vector2(0.19, -0.56),
    new THREE.Vector2(0.145, -0.22),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.148, 0.24),
    new THREE.Vector2(0.205, 0.56),
    new THREE.Vector2(0.265, 0.78),
    new THREE.Vector2(0.01, 0.85),
  ];
  const shaft = new THREE.LatheGeometry(shaftProfile, 12);
  shaft.scale(1.0, 1.0, 0.82);
  parts.push(shaft);

  // Twin rounded top condyle knobs (larger club-head end at +Y)
  const topLeft = new THREE.IcosahedronGeometry(0.255, 2);
  topLeft.scale(1.02, 0.92, 0.86);
  topLeft.translate(-0.195, 0.86, 0.0);
  parts.push(topLeft);

  const topRight = new THREE.IcosahedronGeometry(0.245, 2);
  topRight.scale(1.0, 0.94, 0.86);
  topRight.translate(0.195, 0.83, 0.0);
  parts.push(topRight);

  // Bridge cartilage crest between top knuckles so there's zero pinch gap
  const topBridge = new THREE.IcosahedronGeometry(0.2, 1);
  topBridge.scale(1.1, 0.72, 0.82);
  topBridge.translate(0, 0.77, 0);
  parts.push(topBridge);

  // Twin rounded bottom condyle knobs (grip pommel end at -Y)
  const botLeft = new THREE.IcosahedronGeometry(0.215, 2);
  botLeft.scale(1.0, 0.9, 0.84);
  botLeft.translate(-0.165, -0.85, 0.0);
  parts.push(botLeft);

  const botRight = new THREE.IcosahedronGeometry(0.21, 2);
  botRight.scale(1.0, 0.92, 0.84);
  botRight.translate(0.165, -0.83, 0.0);
  parts.push(botRight);

  const botBridge = new THREE.IcosahedronGeometry(0.17, 1);
  botBridge.scale(1.05, 0.68, 0.8);
  botBridge.translate(0, -0.76, 0);
  parts.push(botBridge);

  return mergeGeometriesAndDispose(parts, false);
}

/**
 * 2. Forged Beveled Octagonal Warhammer Head (`gigaton_hammer`, `ice_hammer`, `dragon_hammer`)
 * Heavy chamfered octagonal body along X (x ∈ [-0.98, +0.98]) with flared twin hexagonal
 * strike plates and central reinforced collar ring.
 */
export function createBeveledWarhammerHeadGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const makeOctShape = (r: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  };

  // Core octagonal forged block along X
  const core = new THREE.ExtrudeGeometry(makeOctShape(0.46), {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  core.translate(0, 0, -0.66);
  core.rotateY(Math.PI * 0.5);
  parts.push(core);

  // Twin flared heavy strike plates at x = ±0.78
  for (const sign of [-1, 1]) {
    const face = new THREE.ExtrudeGeometry(makeOctShape(0.56), {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    face.translate(0, 0, -0.11);
    face.rotateY(Math.PI * 0.5);
    face.translate(sign * 0.78, 0, 0);
    parts.push(face);
  }

  // Central reinforced mounting collar wrapping the haft socket
  const collar = new THREE.CylinderGeometry(0.57, 0.57, 0.34, 8, 1);
  collar.rotateZ(Math.PI * 0.5);
  parts.push(collar);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 3. Sculpted Crustacean Pincer Blade (`crabhammer`)
 * Thick curved crescent crab claw with 4 serrated triangular teeth along the inner edge,
 * pivoted cleanly near `(0, 0, 0)` and sweeping outward along `+X` / `+Y`.
 */
export function createCrustaceanPincerGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Start at hinge base
  shape.moveTo(-0.18, -0.18);
  // Outer sweeping convex carapace ridge up to pointed pincer tip
  shape.bezierCurveTo(0.18, 0.58, 0.92, 0.72, 1.56, 0.16);
  // Sharp curved tip hook
  shape.quadraticCurveTo(1.42, -0.02, 1.18, 0.02);
  // 4 crisp serrated inner biting teeth back toward the hinge
  shape.lineTo(1.04, 0.12);
  shape.lineTo(0.92, -0.04);
  shape.lineTo(0.76, 0.11);
  shape.lineTo(0.62, -0.06);
  shape.lineTo(0.45, 0.09);
  shape.lineTo(0.3, -0.09);
  shape.lineTo(0.14, 0.04);
  shape.lineTo(-0.06, -0.18);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.18);
  return mergeGeometriesAndDispose([geo], false);
}

/**
 * 4. Crisp 45°-Chamfered Cube (`present`, `salt_cure`, `brick_break`, `conversion`, `transform`)
 * Unit span ≈ [-0.5, +0.5] on all 3 axes with clean beveled catchlight edges.
 */
export function createBeveledCubeGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const h = 0.38;
  s.moveTo(-h, -h);
  s.lineTo(h, -h);
  s.lineTo(h, h);
  s.lineTo(-h, h);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.76,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.38);
  return mergeGeometriesAndDispose([geo], true);
}

/**
 * 5. Sculpted Smooth Ovoid 3D Egg (`egg_bomb`)
 * Authentic narrower top crown (+Y) and fuller rounded bottom (-Y), centered at origin.
 */
export function createSculptedEggGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = bottom pole, 1 = top pole
    const theta = t * Math.PI;
    // Asymmetric ovoid curve: fuller below equator, gently tapered toward crown
    const y = -Math.cos(theta) * 0.62;
    const taper = 1.0 - 0.18 * Math.pow(t, 1.35);
    const r = Math.max(0.004, Math.sin(theta) * 0.48 * taper);
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 16);
  return mergeGeometriesAndDispose([geo], false);
}

/**
 * 6. Curved Eggshell / Armor Shards (`egg_bomb` shatter fragments)
 * Thick beveled curved triangular-pentagonal shell piece so explosions scatter real eggshells,
 * not grey rocks.
 */
export function createCurvedShellShardGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, -0.22);
  shape.lineTo(0.08, -0.36);
  shape.lineTo(0.38, -0.06);
  shape.lineTo(0.18, 0.34);
  shape.lineTo(-0.26, 0.24);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.04);

  // Gently bow vertices along Z to give authentic curved eggshell camber
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - (x * x + y * y) * 0.55);
  }
  pos.needsUpdate = true;
  return mergeGeometriesAndDispose([geo], true);
}

/**
 * 7. Precision Beveled 8-Tooth 3D Mechanical Cogwheel (`gear_grind`, `shift_gear`, `gear_up`)
 * Real trapezoidal involute teeth + hollow central axle bore + metallic chamfers,
 * oriented flat in the XZ plane (spindle axis = Y) with outer radius ≈ 1.0.
 */
export function createBeveledCogwheelGeometry(): THREE.BufferGeometry {
  const teeth = 8;
  const rRoot = 0.72;
  const rTip = 0.98;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const step = (Math.PI * 2) / teeth;
    const base = i * step;
    const a0 = base;
    const a1 = base + step * 0.2;
    const a2 = base + step * 0.3;
    const a3 = base + step * 0.6;
    const a4 = base + step * 0.7;

    const pts: [number, number][] = [
      [Math.cos(a0) * rRoot, Math.sin(a0) * rRoot],
      [Math.cos(a1) * rRoot, Math.sin(a1) * rRoot],
      [Math.cos(a2) * rTip, Math.sin(a2) * rTip],
      [Math.cos(a3) * rTip, Math.sin(a3) * rTip],
      [Math.cos(a4) * rRoot, Math.sin(a4) * rRoot],
    ];
    if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
    else shape.lineTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      shape.lineTo(pts[k][0], pts[k][1]);
    }
  }
  shape.closePath();

  // Central hollow axle bore
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.28, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const gear = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 12,
  });
  gear.translate(0, 0, -0.09);
  gear.rotateX(Math.PI * 0.5);

  // Raised machined inner hub collar ring around the axle bore
  const hubRing = new THREE.TorusGeometry(0.37, 0.055, 6, 16);
  hubRing.rotateX(Math.PI * 0.5);
  hubRing.scale(1, 2.2, 1);

  return mergeGeometriesAndDispose([gear, hubRing], true);
}

/**
 * 8. Authentic Pokémon Koban Oval Gold Coin (`make_it_rain`, `pay_day`, `happy_hour`)
 * Beveled elongated oval Koban silhouette lying flat in XZ with raised central plaque bar.
 */
export function createKobanCoinGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Oval Koban coin body
  const oval = new THREE.Shape();
  const segs = 20;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * 0.54;
    const y = Math.sin(a) * 0.86;
    if (i === 0) oval.moveTo(x, y);
    else oval.lineTo(x, y);
  }
  oval.closePath();

  const body = new THREE.ExtrudeGeometry(oval, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  body.translate(0, 0, -0.06);
  body.rotateX(Math.PI * 0.5);
  parts.push(body);

  // Embossed central vertical Koban emblem ridge on both faces
  const barShape = new THREE.Shape();
  barShape.moveTo(-0.14, -0.36);
  barShape.lineTo(0.14, -0.36);
  barShape.lineTo(0.14, 0.36);
  barShape.lineTo(-0.14, 0.36);
  barShape.closePath();

  const bar = new THREE.ExtrudeGeometry(barShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  bar.translate(0, 0, -0.12);
  bar.rotateX(Math.PI * 0.5);
  parts.push(bar);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 9. Sculpted Forged Naval Ship Anchor (`anchor_shot`)
 * Curved crescent anchor arms with barbed arrow flukes, tapered central shank,
 * upper stock crossbar with end balls, and forged top shackle ring.
 * Oriented along Y: crown at y ≈ -0.95, top shackle ring at y ≈ +1.05.
 */
export function createNavalAnchorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved crescent anchor arms + barbed arrow flukes via ExtrudeGeometry
  const armShape = new THREE.Shape();
  armShape.moveTo(0, -0.92);
  // Right outer curve up to barbed tip
  armShape.bezierCurveTo(0.56, -0.92, 0.96, -0.58, 1.06, -0.08);
  // Right arrow fluke outer barb
  armShape.lineTo(1.24, -0.14);
  armShape.lineTo(1.02, 0.24);
  armShape.lineTo(0.72, -0.06);
  armShape.lineTo(0.86, -0.08);
  // Right inner curve down to shank base
  armShape.bezierCurveTo(0.76, -0.46, 0.42, -0.68, 0.14, -0.7);
  // Up right side of shank
  armShape.lineTo(0.11, 0.72);
  // Across shank top
  armShape.lineTo(-0.11, 0.72);
  // Down left side of shank
  armShape.lineTo(-0.14, -0.7);
  // Left inner curve up to left fluke
  armShape.bezierCurveTo(-0.42, -0.68, -0.76, -0.46, -0.86, -0.08);
  armShape.lineTo(-0.72, -0.06);
  armShape.lineTo(-1.02, 0.24);
  armShape.lineTo(-1.24, -0.14);
  armShape.lineTo(-1.06, -0.08);
  // Left outer curve back to crown
  armShape.bezierCurveTo(-0.96, -0.58, -0.56, -0.92, 0, -0.92);
  armShape.closePath();

  const body = new THREE.ExtrudeGeometry(armShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 10,
  });
  body.translate(0, 0, -0.09);
  parts.push(body);

  // Horizontal forged stock crossbar near top of shank
  const stock = new THREE.CylinderGeometry(0.085, 0.085, 1.18, 8, 1);
  stock.rotateZ(Math.PI * 0.5);
  stock.translate(0, 0.46, 0);
  parts.push(stock);

  // Twin spherical stock end caps
  for (const sign of [-1, 1]) {
    const cap = new THREE.IcosahedronGeometry(0.135, 1);
    cap.translate(sign * 0.62, 0.46, 0);
    parts.push(cap);
  }

  // Forged top shackle ring
  const shackle = new THREE.TorusGeometry(0.22, 0.065, 6, 14);
  shackle.translate(0, 0.88, 0);
  parts.push(shackle);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 10. Forged Elongated Steel Chain Link (`anchor_shot`, `malignant_chain`)
 * Heavy stadium-oval torus link oriented along Y (length ≈ 1.0, width ≈ 0.56).
 * Alternating links rotated 90° around Y interlock cleanly into authentic 3D chains!
 */
export function createChainLinkGeometry(): THREE.BufferGeometry {
  const torus = new THREE.TorusGeometry(0.36, 0.105, 7, 16);
  torus.scale(0.76, 1.38, 0.88);
  return mergeGeometriesAndDispose([torus], false);
}

/**
 * 11. Obsidian Stone Tomahawk / Double-Bitted Axe Head (`stone_axe`, `mighty_cleave`)
 * Sculpted flared cutting blade with beveled central spine & haft eye, oriented in XY
 * with cutting edges on ±X and haft axis along Y.
 */
export function createBeveledAxeHeadGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const bladeShape = new THREE.Shape();
  // Symmetric double-bitted battle axe silhouette with dramatic flared crescent edges
  bladeShape.moveTo(0.0, 0.24);
  bladeShape.quadraticCurveTo(0.46, 0.34, 0.98, 0.66);
  bladeShape.bezierCurveTo(1.16, 0.26, 1.16, -0.26, 0.98, -0.66);
  bladeShape.quadraticCurveTo(0.46, -0.34, 0.0, -0.24);
  bladeShape.quadraticCurveTo(-0.46, -0.34, -0.98, -0.66);
  bladeShape.bezierCurveTo(-1.16, -0.26, -1.16, 0.26, -0.98, 0.66);
  bladeShape.quadraticCurveTo(-0.46, 0.34, 0.0, 0.24);
  bladeShape.closePath();

  const blade = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 8,
  });
  blade.translate(0, 0, -0.06);
  // Pinch outer cutting edges slightly thinner along Z for authentic sharpened axe bevel
  const pos = blade.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(pos.getX(i));
    const edgePinch = Math.max(0.18, 1.0 - Math.max(0, ax - 0.32) * 0.92);
    pos.setZ(i, pos.getZ(i) * edgePinch);
  }
  pos.needsUpdate = true;
  parts.push(blade);

  // Heavy central reinforced haft collar boss
  const boss = new THREE.CylinderGeometry(0.24, 0.24, 0.56, 8, 1);
  parts.push(boss);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 12. Sculpted Broadsword Crossguard & Hilt (`swords_dance`, `behemoth_blade`, `sacred_sword`, `secret_sword`, `psyblade`)
 * Designed to snap directly onto `beveledBladeGeo` (whose blade base sits at y = 0.0 and tip at y = 1.0):
 * swept winged crossguard at y = 0.0, ribbed grip down to y = -0.36, faceted diamond pommel at y = -0.44.
 */
export function createCrossguardHiltGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Swept winged beveled crossguard centered at y = 0
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.46, 0.06);
  guardShape.lineTo(-0.22, -0.07);
  guardShape.lineTo(0.22, -0.07);
  guardShape.lineTo(0.46, 0.06);
  guardShape.lineTo(0.36, 0.12);
  guardShape.lineTo(0.16, 0.03);
  guardShape.lineTo(-0.16, 0.03);
  guardShape.lineTo(-0.36, 0.12);
  guardShape.closePath();

  const guard = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  guard.translate(0, 0, -0.06);
  parts.push(guard);

  // Tapered grip handle
  const grip = new THREE.CylinderGeometry(0.068, 0.056, 0.34, 8, 1);
  grip.translate(0, -0.22, 0);
  parts.push(grip);

  // Faceted diamond pommel
  const pommel = new THREE.OctahedronGeometry(0.115, 0);
  pommel.scale(1.0, 1.15, 0.85);
  pommel.translate(0, -0.44, 0);
  parts.push(pommel);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 13. Sculpted Clenched Martial Gauntlet Fist (`hammer_arm`, `fire_punch`, `ice_punch`, `thunder_punch`, etc.)
 * Oriented punching forward along `+Z`: armored backhand block + 4 curved knuckle plates +
 * tucked side thumb + flared wrist gauntlet cuff at `-Z`.
 */
export function createSculptedFistGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Main armored palm/metacarpal block
  const palm = createBeveledCubeGeometry();
  palm.scale(0.86, 0.72, 0.82);
  palm.translate(0, 0, 0.02);
  parts.push(palm);

  // 4 distinct sculpted forward knuckle bosses along X
  for (let i = 0; i < 4; i++) {
    const kx = -0.285 + i * 0.19;
    const ky = i === 1 || i === 2 ? 0.13 : 0.09;
    const kn = new THREE.IcosahedronGeometry(0.155, 1);
    kn.scale(0.88, 1.15, 1.05);
    kn.translate(kx, ky, 0.36);
    parts.push(kn);
  }

  // Curled lower fingers block tucked under knuckles
  const fingers = createBeveledCubeGeometry();
  fingers.scale(0.78, 0.34, 0.44);
  fingers.translate(0, -0.2, 0.24);
  parts.push(fingers);

  // Tucked armored thumb wrapping across the side/bottom
  const thumb = createBeveledCubeGeometry();
  thumb.scale(0.32, 0.3, 0.52);
  thumb.rotateY(0.28);
  thumb.translate(-0.4, -0.14, 0.16);
  parts.push(thumb);

  // Flared forearm wrist cuff at -Z
  const cuff = new THREE.CylinderGeometry(0.34, 0.44, 0.36, 8, 1);
  cuff.rotateX(Math.PI * 0.5);
  cuff.translate(0, 0, -0.46);
  parts.push(cuff);

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 14. Hinged Toothed Steel Bear-Trap Jaw (`snap_trap`)
 * Semicircular forged steel jaw with 5 sharp triangular teeth projecting upward along the rim.
 * Hinged along the X axis at `(0, 0, 0)` and extending outward along `+Z` (mount a second jaw
 * rotated `Math.PI` around Y so twin jaws clamp shut symmetrically!).
 */
export function createBearTrapJawGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved semicircular jaw rim arch in XZ plane (0 to PI around +Z)
  const rimShape = new THREE.Shape();
  const rOut = 0.96;
  const rIn = 0.72;
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const x = Math.cos(a) * rOut;
    const y = Math.sin(a) * rOut;
    if (i === 0) rimShape.moveTo(x, y);
    else rimShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * Math.PI;
    rimShape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
  }
  rimShape.closePath();

  const arch = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  arch.rotateX(Math.PI * 0.5);
  arch.translate(0, 0.06, 0);
  parts.push(arch);

  // 5 razor-sharp clamping teeth rising vertically along the semicircular rim
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) / 5) * Math.PI;
    const rMid = (rOut + rIn) * 0.5;
    const tooth = new THREE.ConeGeometry(0.11, 0.36, 4, 1);
    tooth.rotateY(Math.PI * 0.25);
    tooth.translate(Math.cos(a) * rMid, 0.24, Math.sin(a) * rMid);
    parts.push(tooth);
  }

  return mergeGeometriesAndDispose(parts, true);
}

/**
 * 15. Domed Hexagonal Volcanic Turtle-Shell Mine (`shell_trap`)
 * Faceted armored hexagonal carapace dome with beveled rim flange & raised central plate.
 */
export function createShellMineDomeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Lower hexagonal rim skirt
  const skirt = new THREE.CylinderGeometry(0.92, 1.06, 0.24, 6, 1);
  skirt.translate(0, 0.12, 0);
  parts.push(skirt);

  // Mid sloped armored scute tier
  const mid = new THREE.CylinderGeometry(0.64, 0.92, 0.34, 6, 1);
  mid.translate(0, 0.4, 0);
  parts.push(mid);

  // Top hexagonal boss crown plate
  const cap = new THREE.CylinderGeometry(0.44, 0.62, 0.18, 6, 1);
  cap.translate(0, 0.65, 0);
  parts.push(cap);

  return mergeGeometriesAndDispose(parts, true);
}
