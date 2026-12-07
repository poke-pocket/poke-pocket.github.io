import * as THREE from 'three';

export interface ProceduralCartoonCharacterAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

function makeToonBaseMat(colorHex: number, roughness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness: 0.04,
  });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  opts?: {
    rx?: number;
    ry?: number;
    rz?: number;
    sx?: number;
    sy?: number;
    sz?: number;
    name?: string;
    noOutline?: boolean;
  },
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts?.rx) m.rotation.x = opts.rx;
  if (opts?.ry) m.rotation.y = opts.ry;
  if (opts?.rz) m.rotation.z = opts.rz;
  if (opts?.sx !== undefined || opts?.sy !== undefined || opts?.sz !== undefined) {
    m.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
  }
  if (opts?.name) m.name = opts.name;
  if (opts?.noOutline) m.userData.noCartoonOutline = true;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds an authentic Nintendo / Pokémon-style 2.5-head Chibi 3D Trainer (`🧢 Q版训练家`)
 * with expressive 3D anime eyes, rosy cheeks, red-and-white Poké-cap, jacket, backpack,
 * sneakers, and articulated `Walk`, `Wave`, `Cheer`, and `Idle` animation clips.
 * Designed so ALL 4 rendering routes (Original 3D, Cartoon Toon+Outline, Skeletal Splat Cloud,
 * and Live 3D Voxel) preserve every adorable detail cleanly!
 */
export function createChibiTrainerModel3D(): ProceduralCartoonCharacterAsset {
  const root = new THREE.Group();
  root.name = 'ChibiTrainerRoot';

  // Vibrant GBA/Switch Pokémon-style cartoon palette
  const skinMat = makeToonBaseMat(0xffd6b3, 0.78);
  const blushMat = makeToonBaseMat(0xff7d93, 0.85);
  const hairMat = makeToonBaseMat(0x3a241b, 0.72);
  const eyeDarkMat = makeToonBaseMat(0x1b1e36, 0.35);
  const eyeIrisMat = makeToonBaseMat(0x2d7ef7, 0.35);
  const whiteMat = makeToonBaseMat(0xffffff, 0.65);
  const capRedMat = makeToonBaseMat(0xe83b42, 0.68);
  const jacketRedMat = makeToonBaseMat(0xf0484c, 0.72);
  const goldMat = makeToonBaseMat(0xffca3a, 0.55);
  const shortsBlueMat = makeToonBaseMat(0x2f5da8, 0.78);
  const packTealMat = makeToonBaseMat(0x2bb6a8, 0.72);
  const packTrimMat = makeToonBaseMat(0xf6b93b, 0.62);
  const shoeRedMat = makeToonBaseMat(0xd9383a, 0.65);
  const darkTrimMat = makeToonBaseMat(0x262938, 0.75);

  const pelvis = new THREE.Group();
  pelvis.name = 'PelvisJoint';
  pelvis.position.set(0, 0.54, 0);
  root.add(pelvis);

  // Cute stubby hips + shorts
  addPart(pelvis, new THREE.SphereGeometry(0.24, 14, 10), shortsBlueMat, 0, 0.02, 0, {
    sy: 0.78,
    sz: 0.92,
  });

  // Left & Right Legs (articulated at hip)
  const buildLeg = (side: -1 | 1, name: string) => {
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(side * 0.135, -0.04, 0);
    pelvis.add(leg);
    // Shorts cuff
    addPart(leg, new THREE.CylinderGeometry(0.115, 0.11, 0.16, 12), shortsBlueMat, 0, -0.08, 0);
    // Cute rounded leg
    addPart(leg, new THREE.CylinderGeometry(0.082, 0.075, 0.24, 12), skinMat, 0, -0.24, 0);
    // White sock cuff
    addPart(leg, new THREE.CylinderGeometry(0.086, 0.084, 0.08, 12), whiteMat, 0, -0.35, 0);
    // Chunky cartoon sneaker
    addPart(leg, new THREE.SphereGeometry(0.125, 14, 10), shoeRedMat, 0, -0.43, 0.045, {
      sx: 0.96,
      sy: 0.68,
      sz: 1.32,
    });
    // Crisp white sneaker sole + toe cap
    addPart(leg, new THREE.BoxGeometry(0.22, 0.055, 0.31), whiteMat, 0, -0.475, 0.045, {
      noOutline: true,
    });
    addPart(leg, new THREE.SphereGeometry(0.085, 10, 8), whiteMat, 0, -0.42, 0.16, {
      sx: 1.0,
      sy: 0.62,
      sz: 0.65,
      noOutline: true,
    });
    return leg;
  };
  buildLeg(-1, 'LegL');
  buildLeg(1, 'LegR');

  // Torso (articulated above pelvis)
  const torso = new THREE.Group();
  torso.name = 'TorsoJoint';
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  // Inner white t-shirt core
  addPart(torso, new THREE.CylinderGeometry(0.21, 0.24, 0.44, 14), whiteMat, 0, 0.22, 0);
  // Open red adventure jacket halves + collar
  addPart(torso, new THREE.SphereGeometry(0.265, 14, 12), jacketRedMat, 0, 0.22, -0.025, {
    sx: 1.04,
    sy: 0.94,
    sz: 0.92,
  });
  // Crisp white shirt front placket + yellow zipper emblem
  addPart(torso, new THREE.BoxGeometry(0.16, 0.36, 0.08), whiteMat, 0, 0.21, 0.21, {
    noOutline: true,
  });
  addPart(torso, new THREE.TorusGeometry(0.18, 0.048, 8, 16), whiteMat, 0, 0.42, 0.0, {
    rx: Math.PI / 2,
  });
  // Sunny gold belt + buckle
  addPart(torso, new THREE.CylinderGeometry(0.252, 0.254, 0.065, 16), darkTrimMat, 0, 0.03, 0);
  addPart(torso, new THREE.BoxGeometry(0.11, 0.08, 0.06), goldMat, 0, 0.03, 0.24, {
    noOutline: true,
  });

  // Adventure Backpack + Pokéball charm
  const backpack = new THREE.Group();
  backpack.name = 'Backpack';
  backpack.position.set(0, 0.23, -0.26);
  torso.add(backpack);
  addPart(backpack, new THREE.BoxGeometry(0.36, 0.4, 0.2), packTealMat, 0, 0, -0.04);
  addPart(backpack, new THREE.SphereGeometry(0.19, 12, 10), packTealMat, 0, 0.17, -0.04, {
    sx: 0.96,
    sy: 0.55,
    sz: 0.62,
  });
  addPart(backpack, new THREE.BoxGeometry(0.32, 0.14, 0.06), packTrimMat, 0, -0.08, -0.14, {
    noOutline: true,
  });
  // Tiny Pokéball clipped to backpack side!
  addPart(backpack, new THREE.SphereGeometry(0.068, 10, 8), capRedMat, 0.21, -0.06, -0.02);
  addPart(backpack, new THREE.SphereGeometry(0.066, 10, 8), whiteMat, 0.21, -0.072, -0.02, {
    sy: 0.52,
    noOutline: true,
  });

  // Articulated Cartoon Arms with cute mittens
  const buildArm = (side: -1 | 1, name: string) => {
    const arm = new THREE.Group();
    arm.name = name;
    arm.position.set(side * 0.28, 0.38, 0);
    torso.add(arm);
    // Puffy jacket shoulder sleeve
    addPart(arm, new THREE.SphereGeometry(0.11, 12, 10), jacketRedMat, side * 0.02, -0.04, 0, {
      sy: 1.15,
    });
    // Forearm
    addPart(arm, new THREE.CylinderGeometry(0.072, 0.066, 0.24, 10), skinMat, side * 0.03, -0.2, 0.02);
    // White wristband
    addPart(arm, new THREE.CylinderGeometry(0.078, 0.078, 0.05, 10), whiteMat, side * 0.03, -0.28, 0.02, {
      noOutline: true,
    });
    // Cute round chibi mitten hand
    addPart(arm, new THREE.SphereGeometry(0.088, 12, 10), skinMat, side * 0.03, -0.35, 0.03);
    return arm;
  };
  buildArm(-1, 'ArmL');
  buildArm(1, 'ArmR');

  // BIG ADORABLE 2.5-HEAD CHIBI HEAD!
  const head = new THREE.Group();
  head.name = 'HeadJoint';
  head.userData.chibiHeadJoint = true;
  head.position.set(0, 0.46, 0);
  torso.add(head);

  // Plump rounded cartoon head
  addPart(head, new THREE.SphereGeometry(0.39, 18, 14), skinMat, 0, 0.34, 0, {
    sx: 1.06,
    sy: 0.96,
    sz: 1.0,
  });
  // Cute little ears
  addPart(head, new THREE.SphereGeometry(0.085, 10, 8), skinMat, -0.4, 0.3, -0.02, { sz: 0.65 });
  addPart(head, new THREE.SphereGeometry(0.085, 10, 8), skinMat, 0.4, 0.3, -0.02, { sz: 0.65 });

  // BIG EXPRESSIVE ANIME EYES (layered 3D ovals so ALL 4 render routes show glossy eyes + catchlights!)
  for (const side of [-1, 1] as const) {
    // White sclera base
    addPart(head, new THREE.SphereGeometry(0.085, 12, 10), whiteMat, side * 0.145, 0.31, 0.345, {
      sx: 0.88,
      sy: 1.08,
      sz: 0.42,
      noOutline: true,
    });
    // Vivid cobalt iris
    addPart(head, new THREE.SphereGeometry(0.068, 12, 10), eyeIrisMat, side * 0.145, 0.305, 0.37, {
      sx: 0.86,
      sy: 1.06,
      sz: 0.35,
      noOutline: true,
    });
    // Deep dark pupil
    addPart(head, new THREE.SphereGeometry(0.048, 10, 8), eyeDarkMat, side * 0.145, 0.315, 0.386, {
      sx: 0.85,
      sy: 1.0,
      sz: 0.25,
      noOutline: true,
    });
    // Twin bright anime catchlight sparkles!
    addPart(head, new THREE.SphereGeometry(0.024, 8, 6), whiteMat, side * 0.145 - 0.024, 0.348, 0.402, {
      sz: 0.4,
      noOutline: true,
    });
    addPart(head, new THREE.SphereGeometry(0.013, 8, 6), whiteMat, side * 0.145 + 0.022, 0.28, 0.4, {
      sz: 0.4,
      noOutline: true,
    });
    // Cute rosy coral blush cheek!
    addPart(head, new THREE.SphereGeometry(0.068, 10, 8), blushMat, side * 0.235, 0.21, 0.31, {
      sx: 1.15,
      sy: 0.62,
      sz: 0.35,
      noOutline: true,
    });
  }
  // Cheerful cartoon smile + tiny button nose
  addPart(head, new THREE.SphereGeometry(0.026, 8, 6), makeToonBaseMat(0xf5b38c), 0, 0.245, 0.39, {
    noOutline: true,
  });
  addPart(head, new THREE.TorusGeometry(0.055, 0.014, 6, 12, Math.PI), makeToonBaseMat(0xc4455a), 0, 0.195, 0.372, {
    rz: Math.PI,
    noOutline: true,
  });

  // Layered spiky cartoon hair locks peeking beneath cap
  addPart(head, new THREE.SphereGeometry(0.405, 16, 12), hairMat, 0, 0.38, -0.05, {
    sx: 1.05,
    sy: 0.96,
    sz: 0.98,
  });
  for (const [bx, by, bz, rz] of [
    [-0.22, 0.44, 0.3, 0.38],
    [-0.08, 0.47, 0.35, 0.12],
    [0.09, 0.47, 0.35, -0.15],
    [0.24, 0.44, 0.3, -0.4],
    [-0.36, 0.28, 0.16, 0.22],
    [0.36, 0.28, 0.16, -0.22],
  ] as const) {
    addPart(head, new THREE.ConeGeometry(0.095, 0.22, 8), hairMat, bx, by, bz, {
      rx: Math.PI * 0.92,
      rz,
    });
  }

  // Iconic Red-and-White Trainer Cap with curved visor & Pokéball badge!
  const cap = new THREE.Group();
  cap.position.set(0, 0.44, -0.01);
  cap.rotation.x = -0.1;
  head.add(cap);
  // Red cap dome
  addPart(
    cap,
    new THREE.SphereGeometry(0.435, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capRedMat,
    0,
    -0.02,
    0,
    { sx: 1.05, sz: 1.04 },
  );
  // Crisp white front panel
  addPart(
    cap,
    new THREE.SphereGeometry(0.442, 14, 10, -Math.PI * 0.24, Math.PI * 0.48, Math.PI * 0.14, Math.PI * 0.42),
    whiteMat,
    0,
    -0.02,
    0.01,
    { ry: Math.PI / 2, noOutline: true },
  );
  // Iconic red arc emblem on white panel
  addPart(cap, new THREE.TorusGeometry(0.082, 0.022, 8, 14, Math.PI), capRedMat, 0, 0.12, 0.435, {
    noOutline: true,
  });
  addPart(cap, new THREE.SphereGeometry(0.026, 8, 6), capRedMat, 0, 0.12, 0.445, {
    noOutline: true,
  });
  // Bold curved red visor brim hugging the cap front
  addPart(
    cap,
    new THREE.CylinderGeometry(0.45, 0.49, 0.048, 18, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
    capRedMat,
    0,
    0.0,
    0.08,
    { rx: 0.14, sz: 1.24 },
  );
  // Cute cap top button
  addPart(cap, new THREE.SphereGeometry(0.048, 8, 6), whiteMat, 0, 0.42, 0);

  // Build genuine Three.js AnimationClips!
  const tWalk = [0, 0.2, 0.4, 0.6, 0.8];
  const walkClip = new THREE.AnimationClip('Walk', 0.8, [
    new THREE.NumberKeyframeTrack('PelvisJoint.position[y]', tWalk, [0.54, 0.6, 0.54, 0.6, 0.54]),
    new THREE.NumberKeyframeTrack('LegL.rotation[x]', tWalk, [0, 0.58, 0, -0.58, 0]),
    new THREE.NumberKeyframeTrack('LegR.rotation[x]', tWalk, [0, -0.58, 0, 0.58, 0]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[x]', tWalk, [0, -0.52, 0, 0.52, 0]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[x]', tWalk, [0, 0.52, 0, -0.52, 0]),
    new THREE.NumberKeyframeTrack('TorsoJoint.rotation[z]', tWalk, [0, 0.07, 0, -0.07, 0]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[z]', tWalk, [0, -0.06, 0, 0.06, 0]),
  ]);

  const tWave = [0, 0.25, 0.5, 0.75, 1.0];
  const waveClip = new THREE.AnimationClip('Wave', 1.0, [
    new THREE.NumberKeyframeTrack('PelvisJoint.position[y]', tWave, [0.54, 0.57, 0.54, 0.57, 0.54]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[z]', tWave, [2.35, 2.75, 2.2, 2.75, 2.35]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[x]', tWave, [-0.25, -0.25, -0.25, -0.25, -0.25]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[z]', tWave, [-0.25, -0.35, -0.25, -0.35, -0.25]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[z]', tWave, [0.1, 0.16, 0.08, 0.16, 0.1]),
  ]);

  const tCheer = [0, 0.22, 0.45, 0.68, 0.9];
  const cheerClip = new THREE.AnimationClip('Cheer', 0.9, [
    new THREE.NumberKeyframeTrack('PelvisJoint.position[y]', tCheer, [0.52, 0.78, 0.52, 0.72, 0.52]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[z]', tCheer, [-0.3, -2.55, -0.3, -2.4, -0.3]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[z]', tCheer, [0.3, 2.55, 0.3, 2.4, 0.3]),
    new THREE.NumberKeyframeTrack('LegL.rotation[x]', tCheer, [0, -0.32, 0, -0.26, 0]),
    new THREE.NumberKeyframeTrack('LegR.rotation[x]', tCheer, [0, 0.28, 0, 0.22, 0]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[x]', tCheer, [0, -0.14, 0, -0.1, 0]),
  ]);

  const tIdle = [0, 0.6, 1.2];
  const idleClip = new THREE.AnimationClip('Idle', 1.2, [
    new THREE.NumberKeyframeTrack('PelvisJoint.position[y]', tIdle, [0.54, 0.575, 0.54]),
    new THREE.NumberKeyframeTrack('ArmL.rotation[z]', tIdle, [-0.12, -0.22, -0.12]),
    new THREE.NumberKeyframeTrack('ArmR.rotation[z]', tIdle, [0.12, 0.22, 0.12]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[y]', tIdle, [-0.08, 0.08, -0.08]),
  ]);

  return { scene: root, animations: [walkClip, waveClip, cheerClip, idleClip] };
}

/**
 * Builds an original super-cute Nintendo/Pokémon-style Chibi Electric Starter Creature (`⚡ Q版电系萌宠`)
 * with plump golden silhouette, long black-tipped bouncing ears, sparkling eyes, rosy electric cheeks,
 * chestnut back stripes, and a wagging lightning-bolt tail!
 */
export function createChibiStarterPetModel3D(): ProceduralCartoonCharacterAsset {
  const root = new THREE.Group();
  root.name = 'ChibiStarterPetRoot';

  const yellowMat = makeToonBaseMat(0xffd43b, 0.74);
  const earTipMat = makeToonBaseMat(0x23212c, 0.7);
  const cheekMat = makeToonBaseMat(0xff4757, 0.68);
  const stripeMat = makeToonBaseMat(0x8d4e2a, 0.75);
  const eyeMat = makeToonBaseMat(0x1b1a24, 0.28);
  const whiteMat = makeToonBaseMat(0xffffff, 0.5);
  const mouthMat = makeToonBaseMat(0xd64550, 0.7);
  const tailBaseMat = makeToonBaseMat(0x9b5626, 0.74);

  const body = new THREE.Group();
  body.name = 'BodyJoint';
  body.position.set(0, 0.44, 0);
  root.add(body);

  // Plump pear-shaped cuddly body
  addPart(body, new THREE.SphereGeometry(0.38, 16, 14), yellowMat, 0, 0.04, 0, {
    sx: 1.0,
    sy: 1.12,
    sz: 0.96,
  });
  // Warm chestnut back stripes
  addPart(body, new THREE.BoxGeometry(0.36, 0.085, 0.12), stripeMat, 0, 0.12, -0.34, {
    noOutline: true,
  });
  addPart(body, new THREE.BoxGeometry(0.32, 0.085, 0.12), stripeMat, 0, -0.05, -0.35, {
    noOutline: true,
  });

  // Cute stubby front paws & bouncy hind feet
  for (const side of [-1, 1] as const) {
    const paw = new THREE.Group();
    paw.name = side < 0 ? 'PawL' : 'PawR';
    paw.position.set(side * 0.27, 0.18, 0.18);
    body.add(paw);
    addPart(paw, new THREE.SphereGeometry(0.098, 12, 10), yellowMat, 0, -0.04, 0.08, {
      sx: 0.85,
      sy: 0.85,
      sz: 1.35,
    });

    const foot = new THREE.Group();
    foot.name = side < 0 ? 'FootL' : 'FootR';
    foot.position.set(side * 0.2, -0.32, 0.04);
    body.add(foot);
    addPart(foot, new THREE.SphereGeometry(0.115, 12, 10), yellowMat, 0, -0.03, 0.08, {
      sx: 0.85,
      sy: 0.56,
      sz: 1.5,
    });
  }

  // Big adorable round Chibi Head
  const head = new THREE.Group();
  head.name = 'HeadJoint';
  head.userData.chibiHeadJoint = true;
  head.position.set(0, 0.4, 0.04);
  body.add(head);

  addPart(head, new THREE.SphereGeometry(0.37, 18, 14), yellowMat, 0, 0.24, 0, {
    sx: 1.1,
    sy: 0.96,
    sz: 1.0,
  });

  // Giant sparkling cartoon eyes + huge white catchlights + bright crimson cheek sparks!
  for (const side of [-1, 1] as const) {
    addPart(head, new THREE.SphereGeometry(0.072, 12, 10), eyeMat, side * 0.155, 0.27, 0.33, {
      sx: 0.95,
      sy: 1.05,
      sz: 0.45,
      noOutline: true,
    });
    addPart(head, new THREE.SphereGeometry(0.028, 8, 6), whiteMat, side * 0.155 - 0.02, 0.3, 0.362, {
      sz: 0.4,
      noOutline: true,
    });
    addPart(head, new THREE.SphereGeometry(0.014, 8, 6), whiteMat, side * 0.155 + 0.024, 0.245, 0.358, {
      sz: 0.4,
      noOutline: true,
    });
    // Iconic bright red cheek pouch!
    addPart(head, new THREE.SphereGeometry(0.088, 12, 10), cheekMat, side * 0.275, 0.15, 0.26, {
      sx: 1.05,
      sy: 0.95,
      sz: 0.45,
      noOutline: true,
    });
  }
  // Tiny dark nose & cute cat smile
  addPart(head, new THREE.SphereGeometry(0.024, 8, 6), eyeMat, 0, 0.22, 0.375, { noOutline: true });
  addPart(head, new THREE.TorusGeometry(0.042, 0.013, 6, 10, Math.PI), mouthMat, -0.036, 0.165, 0.358, {
    rz: Math.PI,
    noOutline: true,
  });
  addPart(head, new THREE.TorusGeometry(0.042, 0.013, 6, 10, Math.PI), mouthMat, 0.036, 0.165, 0.358, {
    rz: Math.PI,
    noOutline: true,
  });

  // Long expressive black-tipped ears!
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Group();
    ear.name = side < 0 ? 'EarL' : 'EarR';
    ear.position.set(side * 0.22, 0.5, -0.02);
    ear.rotation.z = -side * 0.34;
    ear.rotation.x = -0.1;
    head.add(ear);
    addPart(ear, new THREE.CylinderGeometry(0.068, 0.095, 0.42, 12), yellowMat, 0, 0.2, 0);
    addPart(ear, new THREE.ConeGeometry(0.068, 0.24, 12), earTipMat, 0, 0.52, 0);
  }

  // Bold zig-zag lightning bolt tail!
  const tail = new THREE.Group();
  tail.name = 'TailJoint';
  tail.position.set(0, -0.1, -0.34);
  body.add(tail);
  addPart(tail, new THREE.BoxGeometry(0.06, 0.24, 0.11), tailBaseMat, 0, 0.1, -0.08, { rx: -0.55 });
  addPart(tail, new THREE.BoxGeometry(0.065, 0.26, 0.14), yellowMat, 0, 0.25, -0.18, { rx: 0.45 });
  addPart(tail, new THREE.BoxGeometry(0.07, 0.38, 0.22), yellowMat, 0, 0.48, -0.3, { rx: -0.42 });

  const tHop = [0, 0.18, 0.36, 0.54, 0.72];
  const hopClip = new THREE.AnimationClip('Hop', 0.72, [
    new THREE.NumberKeyframeTrack('BodyJoint.position[y]', tHop, [0.44, 0.68, 0.44, 0.64, 0.44]),
    new THREE.NumberKeyframeTrack('BodyJoint.rotation[x]', tHop, [0.06, -0.12, 0.08, -0.1, 0.06]),
    new THREE.NumberKeyframeTrack('EarL.rotation[z]', tHop, [0.34, 0.62, 0.28, 0.58, 0.34]),
    new THREE.NumberKeyframeTrack('EarR.rotation[z]', tHop, [-0.34, -0.62, -0.28, -0.58, -0.34]),
    new THREE.NumberKeyframeTrack('TailJoint.rotation[y]', tHop, [-0.45, 0.48, -0.45, 0.48, -0.45]),
    new THREE.NumberKeyframeTrack('PawL.rotation[x]', tHop, [0.1, -0.55, 0.1, -0.45, 0.1]),
    new THREE.NumberKeyframeTrack('PawR.rotation[x]', tHop, [0.1, -0.45, 0.1, -0.55, 0.1]),
    new THREE.NumberKeyframeTrack('FootL.rotation[x]', tHop, [0, 0.45, 0, 0.38, 0]),
    new THREE.NumberKeyframeTrack('FootR.rotation[x]', tHop, [0, 0.38, 0, 0.45, 0]),
  ]);

  const tHappy = [0, 0.2, 0.4, 0.6, 0.8];
  const happyClip = new THREE.AnimationClip('Happy', 0.8, [
    new THREE.NumberKeyframeTrack('BodyJoint.position[y]', tHappy, [0.44, 0.76, 0.44, 0.76, 0.44]),
    new THREE.NumberKeyframeTrack('HeadJoint.rotation[z]', tHappy, [-0.14, 0.14, -0.14, 0.14, -0.14]),
    new THREE.NumberKeyframeTrack('EarL.rotation[z]', tHappy, [0.22, 0.7, 0.22, 0.7, 0.22]),
    new THREE.NumberKeyframeTrack('EarR.rotation[z]', tHappy, [-0.22, -0.7, -0.22, -0.7, -0.22]),
    new THREE.NumberKeyframeTrack('TailJoint.rotation[y]', tHappy, [-0.62, 0.62, -0.62, 0.62, -0.62]),
    new THREE.NumberKeyframeTrack('PawL.rotation[x]', tHappy, [-0.2, -1.1, -0.2, -1.1, -0.2]),
    new THREE.NumberKeyframeTrack('PawR.rotation[x]', tHappy, [-0.2, -1.1, -0.2, -1.1, -0.2]),
  ]);

  const tIdle = [0, 0.55, 1.1];
  const idleClip = new THREE.AnimationClip('Idle', 1.1, [
    new THREE.NumberKeyframeTrack('BodyJoint.position[y]', tIdle, [0.44, 0.475, 0.44]),
    new THREE.NumberKeyframeTrack('EarL.rotation[z]', tIdle, [0.34, 0.44, 0.34]),
    new THREE.NumberKeyframeTrack('EarR.rotation[z]', tIdle, [-0.34, -0.26, -0.34]),
    new THREE.NumberKeyframeTrack('TailJoint.rotation[y]', tIdle, [-0.24, 0.24, -0.24]),
  ]);

  return { scene: root, animations: [hopClip, happyClip, idleClip] };
}
