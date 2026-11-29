import * as THREE from 'three';
import { WeaponId } from '../types/game';
import { GameTextures } from './textures';

export interface ArticulatedCharacter {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  hitMeshes: THREE.Mesh[];
  headMesh: THREE.Mesh;
}

export function buildWeaponModel(weaponId: WeaponId): { group: THREE.Group; muzzle: THREE.Object3D } {
  const group = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.85, roughness: 0.28 });
  const darkPolymer = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.15, roughness: 0.72 });
  const accentBrass = new THREE.MeshStandardMaterial({ color: 0x8f7443, metalness: 0.75, roughness: 0.3 });
  const glassOptic = new THREE.MeshStandardMaterial({ color: 0x1f6b8a, metalness: 0.9, roughness: 0.12 });

  const muzzle = new THREE.Object3D();

  if (weaponId === 'assault') {
    // Receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.44), gunMetal);
    receiver.position.set(0, 0.04, 0.12);
    // Barrel & shroud
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.52);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.26), darkPolymer);
    handguard.position.set(0, 0.05, 0.42);
    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), darkPolymer);
    stock.position.set(0, 0.025, -0.2);
    // Curved Magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.075), gunMetal);
    mag.position.set(0, -0.1, 0.18);
    mag.rotation.x = 0.22;
    // Pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.06), darkPolymer);
    grip.position.set(0, -0.06, -0.02);
    grip.rotation.x = -0.28;
    // Holo Sight
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.09), darkPolymer);
    optic.position.set(0, 0.125, 0.1);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.032), glassOptic);
    lens.position.set(0, 0.125, 0.146);

    muzzle.position.set(0, 0.055, 0.74);
    group.add(receiver, barrel, handguard, stock, mag, grip, optic, lens, muzzle);
  } else if (weaponId === 'sniper') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.48), darkPolymer);
    receiver.position.set(0, 0.04, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.76, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.68);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.08), gunMetal);
    muzzleBrake.position.set(0, 0.06, 1.07);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.3), darkPolymer);
    stock.position.set(0, 0.02, -0.24);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.34, 10), gunMetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.13, 0.14);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.08, 10), gunMetal);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.13, 0.33);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.09), gunMetal);
    mag.position.set(0, -0.05, 0.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.055), darkPolymer);
    grip.position.set(0, -0.06, -0.04);
    grip.rotation.x = -0.25;

    muzzle.position.set(0, 0.06, 1.12);
    group.add(receiver, barrel, muzzleBrake, stock, scopeTube, scopeBell, mag, grip, muzzle);
  } else if (weaponId === 'shotgun') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.36), gunMetal);
    receiver.position.set(0, 0.04, 0.1);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.5, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.065, 0.5);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), darkPolymer);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.025, 0.47);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.065, 0.19), accentBrass);
    pump.position.set(0, 0.02, 0.42);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.11, 0.25), darkPolymer);
    stock.position.set(0, 0.01, -0.18);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.12, 0.06), darkPolymer);
    grip.position.set(0, -0.06, -0.02);
    grip.rotation.x = -0.3;

    muzzle.position.set(0, 0.065, 0.76);
    group.add(receiver, barrel, magTube, pump, stock, grip, muzzle);
  } else {
    // Pistol
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.065, 0.24), gunMetal);
    slide.position.set(0, 0.055, 0.08);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.045, 0.21), darkPolymer);
    frame.position.set(0, 0.018, 0.07);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.06), darkPolymer);
    grip.position.set(0, -0.055, -0.01);
    grip.rotation.x = -0.24;
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.052, 0.26);

    muzzle.position.set(0, 0.052, 0.34);
    group.add(slide, frame, grip, suppressor, muzzle);
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
    }
  });

  return { group, muzzle };
}

export function buildSoldierModel(
  textures: GameTextures,
  variant: 'player' | 'grunt' | 'heavy' | 'sniper'
): ArticulatedCharacter {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isPlayer = variant === 'player';
  const isHeavy = variant === 'heavy';
  const isSniper = variant === 'sniper';

  const clothMat = new THREE.MeshStandardMaterial({
    map: isPlayer ? textures.camo : undefined,
    color: isPlayer ? 0xb7c2b0 : isHeavy ? 0x3b2a2a : isSniper ? 0x323b34 : 0x453b37,
    roughness: 0.85,
    metalness: 0.05,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x2b3330 : isHeavy ? 0x6b2020 : isSniper ? 0x262e29 : 0x542929,
    roughness: 0.42,
    metalness: 0.48,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d20,
    roughness: 0.65,
    metalness: 0.18,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb98c6f,
    roughness: 0.72,
    metalness: 0.02,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x1d8fb8 : 0xd93829,
    emissive: isPlayer ? 0x0b3a4d : 0x61130b,
    emissiveIntensity: 0.8,
    roughness: 0.14,
    metalness: 0.9,
  });

  const hitMeshes: THREE.Mesh[] = [];

  // Torso (Pelvis + Chest Rig + Backpack + Shoulder Pads)
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  bodyPivot.add(torso);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.24), clothMat);
  pelvis.position.set(0, 0.02, 0);

  const chestScale = isHeavy ? 1.18 : 1.0;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42 * chestScale, 0.46, 0.26 * chestScale), clothMat);
  chest.position.set(0, 0.3, 0);

  const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.38 * chestScale, 0.36, 0.3 * chestScale), armorMat);
  plateCarrier.position.set(0, 0.32, 0.01);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.16), armorMat);
  backpack.position.set(0, 0.33, -0.18);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.27), bootMat);
  belt.position.set(0, 0.1, 0);

  torso.add(pelvis, chest, plateCarrier, backpack, belt);
  hitMeshes.push(chest, plateCarrier, pelvis);

  // Head & Tactical Helmet + Visor
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 8), skinMat);
  neck.position.set(0, 0.03, 0);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.23, 0.22), skinMat);
  headMesh.position.set(0, 0.16, 0);
  headMesh.userData.isHead = true;

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat);
  helmet.position.set(0, 0.19, -0.01);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, 0.06), visorMat);
  visor.position.set(0, 0.18, 0.11);

  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.08), bootMat);
  mask.position.set(0, 0.1, 0.09);

  head.add(neck, headMesh, helmet, visor, mask);
  hitMeshes.push(headMesh);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.28 * chestScale, 0.48, 0);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.18), armorMat);
    pauldron.position.set(0, -0.04, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), clothMat);
    upper.position.set(0, -0.18, 0);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.24, 0.105), armorMat);
    forearm.position.set(0, -0.39, 0.04);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.1), bootMat);
    glove.position.set(0, -0.52, 0.06);
    armGroup.add(pauldron, upper, forearm, glove);
    hitMeshes.push(upper, forearm);
    return armGroup;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Weapon mount attached to right hand / chest aim space
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.18, 0.26, 0.26);
  torso.add(weaponMount);

  const defaultWeapon = buildWeaponModel(isSniper ? 'sniper' : 'assault');
  weaponMount.add(defaultWeapon.group);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.12, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.18), clothMat);
    thigh.position.set(0, -0.2, 0);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.17), armorMat);
    kneePad.position.set(0, -0.42, 0.02);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.34, 0.15), clothMat);
    shin.position.set(0, -0.6, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.24), bootMat);
    boot.position.set(0, -0.81, 0.04);
    legGroup.add(thigh, kneePad, shin, boot);
    hitMeshes.push(thigh, shin);
    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== shadowDisc) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    muzzlePoint: defaultWeapon.muzzle,
    hitMeshes,
    headMesh,
  };
}

export function buildZombieModel(textures: GameTextures, isBrute: boolean): ArticulatedCharacter {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scale = isBrute ? 1.28 : 1.0;
  bodyPivot.scale.setScalar(scale);

  const fleshMat = new THREE.MeshStandardMaterial({
    color: isBrute ? 0x4c5947 : 0x5c6b57,
    roughness: 0.78,
    metalness: 0.05,
  });
  const ragMat = new THREE.MeshStandardMaterial({
    color: isBrute ? 0x2e2222 : 0x2b3036,
    roughness: 0.9,
    metalness: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f,
    emissive: 0xff2a00,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const hitMeshes: THREE.Mesh[] = [];

  const torso = new THREE.Group();
  torso.position.set(0, 0.9, 0);
  torso.rotation.x = 0.16; // hunched forward
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.24), ragMat);
  chest.position.set(0, 0.28, 0);
  const ribPatch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), fleshMat);
  ribPatch.position.set(0.03, 0.31, 0.01);
  torso.add(chest, ribPatch);
  hitMeshes.push(chest, ribPatch);

  const head = new THREE.Group();
  head.position.set(0, 0.55, 0.06);
  torso.add(head);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.25, 0.23), fleshMat);
  headMesh.position.set(0, 0.13, 0);
  headMesh.userData.isHead = true;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.03), eyeMat);
  eyeL.position.set(-0.05, 0.15, 0.115);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.03), eyeMat);
  eyeR.position.set(0.05, 0.15, 0.115);
  head.add(headMesh, eyeL, eyeR);
  hitMeshes.push(headMesh);

  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.27, 0.48, 0.04);
    g.rotation.x = -1.15; // outstretched zombie arms
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), fleshMat);
    upper.position.set(0, -0.17, 0);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.1), fleshMat);
    claw.position.set(0, -0.44, 0);
    g.add(upper, claw);
    hitMeshes.push(upper);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.11, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.15), ragMat);
    thigh.position.set(0, -0.22, 0);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.14), fleshMat);
    shin.position.set(0, -0.64, 0);
    g.add(thigh, shin);
    hitMeshes.push(thigh, shin);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  const weaponMount = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  weaponMount.add(muzzlePoint);
  torso.add(weaponMount);

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15 * scale, 1.15 * scale),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== shadowDisc) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyPivot,
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    muzzlePoint,
    hitMeshes,
    headMesh,
  };
}

export function buildVehicleModel(type: 'humvee' | 'truck' | 'sedan'): THREE.Group {
  const group = new THREE.Group();
  const bodyColor = type === 'humvee' ? 0x4b513e : type === 'truck' ? 0x3b4439 : 0x5c3631;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.62, metalness: 0.35 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x3f2b22, roughness: 0.88, metalness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161719, roughness: 0.9, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2932, roughness: 0.15, metalness: 0.85 });

  if (type === 'humvee') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 4.7), bodyMat);
    chassis.position.set(0, 0.76, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 2.3), bodyMat);
    cabin.position.set(0, 1.46, -0.15);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 1.4), rustMat);
    hood.position.set(0, 1.15, 1.55);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.12), glassMat);
    windshield.position.set(0, 1.48, 0.98);
    const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.22, 12), rustMat);
    turretRing.position.set(0, 1.9, -0.2);
    group.add(chassis, cabin, hood, windshield, turretRing);

    const wheelPos: [number, number][] = [
      [-1.12, 1.48],
      [1.12, 1.48],
      [-1.12, -1.48],
      [1.12, -1.48],
    ];
    for (const [wx, wz] of wheelPos) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.48, wz);
      group.add(wheel);
    }
  } else if (type === 'truck') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 4.0), bodyMat);
    bed.position.set(0, 1.5, -1.1);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 6.2), rustMat);
    frame.position.set(0, 0.75, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.35, 1.85), bodyMat);
    cab.position.set(0, 1.45, 1.95);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 0.1), glassMat);
    windshield.position.set(0, 1.65, 2.86);
    group.add(bed, frame, cab, windshield);

    const wheelPos: [number, number][] = [
      [-1.18, 2.05],
      [1.18, 2.05],
      [-1.18, -0.5],
      [1.18, -0.5],
      [-1.18, -2.1],
      [1.18, -2.1],
    ];
    for (const [wx, wz] of wheelPos) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 14), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.52, wz);
      group.add(wheel);
    }
  } else {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.58, 4.2), bodyMat);
    lower.position.set(0, 0.56, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.1), rustMat);
    cabin.position.set(0, 1.1, -0.15);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 1.95), glassMat);
    glass.position.set(0, 1.08, -0.15);
    group.add(lower, cabin, glass);
    const wheelPos: [number, number][] = [
      [-0.95, 1.3],
      [0.95, 1.3],
      [-0.95, -1.3],
      [0.95, -1.3],
    ];
    for (const [wx, wz] of wheelPos) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.36, wz);
      group.add(wheel);
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}
