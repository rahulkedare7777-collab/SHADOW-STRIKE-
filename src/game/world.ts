import * as THREE from 'three';
import { buildVehicleModel } from './models';
import { GameTextures } from './textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WorldPickups {
  mesh: THREE.Group;
  position: THREE.Vector3;
  kind: 'ammo' | 'medkit';
  active: boolean;
  respawnTimer: number;
}

export interface BattlefieldWorld {
  worldGroup: THREE.Group;
  colliders: BoxCollider[];
  raycastTargets: THREE.Object3D[];
  extractionPos: THREE.Vector3;
  extractionBeacon: THREE.Group;
  extractionRing: THREE.Mesh;
  enemySpawns: THREE.Vector3[];
  sniperSpawns: THREE.Vector3[];
  patrolPoints: THREE.Vector3[];
  pickups: WorldPickups[];
  barrelLights: THREE.PointLight[];
  arenaRadius: number;
  dispose: () => void;
}

export function createBattlefieldWorld(textures: GameTextures): BattlefieldWorld {
  const worldGroup = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const barrelLights: THREE.PointLight[] = [];

  const registerBox = (
    mesh: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    addRay = true
  ) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy - h / 2,
      maxY: cy + h / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
    if (addRay) {
      raycastTargets.push(mesh);
    }
  };

  // Materials
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.earth,
    roughness: 0.94,
    metalness: 0.04,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughness: 0.85,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    roughness: 0.86,
    metalness: 0.08,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    color: 0x62666b,
    roughness: 0.9,
    metalness: 0.08,
  });
  const corrugatedMat = new THREE.MeshStandardMaterial({
    map: textures.corrugated,
    roughness: 0.52,
    metalness: 0.62,
  });
  const containerBlueMat = new THREE.MeshStandardMaterial({
    map: textures.corrugated,
    color: 0x3b5875,
    roughness: 0.56,
    metalness: 0.5,
  });
  const containerRedMat = new THREE.MeshStandardMaterial({
    map: textures.corrugated,
    color: 0x733a33,
    roughness: 0.58,
    metalness: 0.45,
  });
  const rebarMat = new THREE.MeshStandardMaterial({
    color: 0x382820,
    roughness: 0.72,
    metalness: 0.78,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0x7c7258,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tarpMat = new THREE.MeshStandardMaterial({
    color: 0x3a4734,
    roughness: 0.88,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // 1. Continuous Ground Plane extending to horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);
  raycastTargets.push(ground);

  // 2. Main Roads & Intersection (Offset slightly above ground)
  const nsRoadTex = textures.asphalt.clone();
  nsRoadTex.needsUpdate = true;
  nsRoadTex.repeat.set(1, 14);
  const nsRoadMat = roadMat.clone();
  nsRoadMat.map = nsRoadTex;

  const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 175), nsRoadMat);
  nsRoad.rotation.x = -Math.PI / 2;
  nsRoad.position.set(0, 0.03, -8);
  nsRoad.receiveShadow = true;
  worldGroup.add(nsRoad);

  const ewRoadTex = textures.asphalt.clone();
  ewRoadTex.needsUpdate = true;
  ewRoadTex.repeat.set(1, 12);
  const ewRoadMat = roadMat.clone();
  ewRoadMat.map = ewRoadTex;

  const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(13, 150), ewRoadMat);
  ewRoad.rotation.x = -Math.PI / 2;
  ewRoad.rotation.z = Math.PI / 2;
  ewRoad.position.set(0, 0.04, 4);
  ewRoad.receiveShadow = true;
  worldGroup.add(ewRoad);

  // 3. Helper to build Destroyed Multi-Part Buildings
  const addRuinedBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    brokenCorner: 1 | 2 | 3 | 4
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, 0, z);
    const floorH = 3.8;
    const totalH = floors * floorH;

    // Main core block (slightly recessed from full footprint)
    const wallT = 0.65;
    // Left & Right walls
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, totalH, d), concreteMat);
    leftWall.position.set(-w / 2 + wallT / 2, totalH / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, totalH * (brokenCorner === 2 ? 0.65 : 1), d), concreteMat);
    rightWall.position.set(w / 2 - wallT / 2, (totalH * (brokenCorner === 2 ? 0.65 : 1)) / 2, 0);

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, wallT), darkConcreteMat);
    backWall.position.set(0, totalH / 2, -d / 2 + wallT / 2);

    // Front wall with doorway gap
    const frontSegW = w * 0.34;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, totalH * 0.85, wallT), concreteMat);
    frontL.position.set(-w / 2 + frontSegW / 2, (totalH * 0.85) / 2, d / 2 - wallT / 2);
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, totalH * (brokenCorner === 1 ? 0.52 : 0.9), wallT), concreteMat);
    frontR.position.set(w / 2 - frontSegW / 2, (totalH * (brokenCorner === 1 ? 0.52 : 0.9)) / 2, d / 2 - wallT / 2);

    bGroup.add(leftWall, rightWall, backWall, frontL, frontR);

    // Floor slabs & exposed rebar
    for (let f = 1; f <= floors; f++) {
      const slabW = f === floors ? w * 0.68 : w - 0.3;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.35, d - 0.3), darkConcreteMat);
      slab.position.set(f === floors ? -w * 0.14 : 0, f * floorH, 0);
      bGroup.add(slab);
    }

    // Exposed steel rebar / jagged beams
    for (let r = 0; r < 4; r++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), rebarMat);
      bar.position.set(-w * 0.25 + r * 0.8, totalH * 0.72, d * 0.2);
      bar.rotation.z = (Math.random() - 0.5) * 0.8;
      bar.rotation.x = (Math.random() - 0.5) * 0.6;
      bGroup.add(bar);
    }

    // Rubble pile at broken edge
    const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), darkConcreteMat);
    rubble.scale.set(1.5, 0.55, 1.3);
    rubble.position.set(w * 0.32, 0.45, d * 0.42);
    bGroup.add(rubble);

    bGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    worldGroup.add(bGroup);

    // Register individual wall colliders so player can even step inside doorway!
    registerBox(leftWall, x - w / 2 + wallT / 2, totalH / 2, z, wallT, totalH, d);
    registerBox(rightWall, x + w / 2 - wallT / 2, totalH / 2, z, wallT, totalH, d);
    registerBox(backWall, x, totalH / 2, z - d / 2 + wallT / 2, w, totalH, wallT);
    registerBox(frontL, x - w / 2 + frontSegW / 2, totalH / 2, z + d / 2 - wallT / 2, frontSegW, totalH, wallT);
    registerBox(frontR, x + w / 2 - frontSegW / 2, totalH / 2, z + d / 2 - wallT / 2, frontSegW, totalH, wallT);
  };

  // Place 4 Destroyed Urban Buildings framing the streets
  addRuinedBuilding(-22, 22, 12, 12, 2, 1);
  addRuinedBuilding(24, 24, 13, 11, 3, 2);
  addRuinedBuilding(-24, -18, 12, 14, 3, 1);
  addRuinedBuilding(26, -16, 11, 13, 2, 2);

  // 4. Industrial Warehouses (West & East flanks)
  const addWarehouse = (x: number, z: number, w: number, h: number, d: number) => {
    const wh = new THREE.Group();
    wh.position.set(x, 0, z);
    const wallT = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), corrugatedMat);
    back.position.set(0, h / 2, -d / 2 + wallT / 2);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), corrugatedMat);
    sideL.position.set(-w / 2 + wallT / 2, h / 2, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), corrugatedMat);
    sideR.position.set(w / 2 - wallT / 2, h / 2, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.35, d + 0.6), darkConcreteMat);
    roof.position.set(0, h + 0.15, 0);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.32, wallT), corrugatedMat);
    frontHeader.position.set(0, h * 0.84, d / 2 - wallT / 2);
    wh.add(back, sideL, sideR, roof, frontHeader);

    wh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    worldGroup.add(wh);
    registerBox(back, x, h / 2, z - d / 2 + wallT / 2, w, h, wallT);
    registerBox(sideL, x - w / 2 + wallT / 2, h / 2, z, wallT, h, d);
    registerBox(sideR, x + w / 2 - wallT / 2, h / 2, z, wallT, h, d);
  };

  addWarehouse(-44, 18, 15, 6.2, 20);
  addWarehouse(45, -24, 16, 6.4, 20);

  // 5. Shipping Containers & Supply Yards
  const addContainer = (x: number, z: number, rotY: number, mat: THREE.Material) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 6.2), mat);
    c.position.set(x, 1.35, z);
    c.rotation.y = rotY;
    c.castShadow = true;
    c.receiveShadow = true;
    worldGroup.add(c);
    const approxW = Math.abs(Math.cos(rotY)) * 2.6 + Math.abs(Math.sin(rotY)) * 6.2;
    const approxD = Math.abs(Math.sin(rotY)) * 2.6 + Math.abs(Math.cos(rotY)) * 6.2;
    registerBox(c, x, 1.35, z, approxW * 0.9, 2.7, approxD * 0.9);
  };

  addContainer(-34, -4, 0.15, containerBlueMat);
  addContainer(-37, 2, 1.4, containerRedMat);
  addContainer(34, -4, -0.2, containerRedMat);
  addContainer(37, 14, 0, containerBlueMat);
  addContainer(-15, -36, 1.57, containerBlueMat);
  addContainer(16, -38, 1.57, containerRedMat);

  // 6. Military Base & Extraction Helipad (North Sector: z = -56)
  const extractionPos = new THREE.Vector3(0, 0, -56);
  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.4, 0.18, 24), new THREE.MeshStandardMaterial({
    map: textures.helipad,
    roughness: 0.78,
    metalness: 0.12,
  }));
  helipad.position.set(0, 0.09, -56);
  helipad.receiveShadow = true;
  worldGroup.add(helipad);

  // Extraction Beacon (turns bright emerald when active)
  const extractionBeacon = new THREE.Group();
  extractionBeacon.position.copy(extractionPos);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const extractionRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.7, 32), ringMat);
  extractionRing.rotation.x = -Math.PI / 2;
  extractionRing.position.y = 0.24;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beaconBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 22, 16, 1, true), beamMat);
  beaconBeam.position.y = 11;
  extractionBeacon.add(extractionRing, beaconBeam);
  extractionBeacon.visible = false;
  worldGroup.add(extractionBeacon);

  // Military Guard Towers (2 flanking the base)
  const addWatchTower = (x: number, z: number) => {
    const tower = new THREE.Group();
    tower.position.set(x, 0, z);
    const legOffsets = [
      [-1.3, -1.3],
      [1.3, -1.3],
      [-1.3, 1.3],
      [1.3, 1.3],
    ];
    for (const [lx, lz] of legOffsets) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.8, 0.28), rebarMat);
      post.position.set(lx, 2.9, lz);
      tower.add(post);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 3.4), darkConcreteMat);
    deck.position.set(0, 5.7, 0);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 3.4), corrugatedMat);
    parapet.position.set(0, 6.3, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 3.8), darkConcreteMat);
    roof.position.set(0, 8.2, 0);
    tower.add(deck, parapet, roof);
    tower.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    worldGroup.add(tower);
    registerBox(deck, x, 3.2, z, 3.2, 6.4, 3.2);
  };
  addWatchTower(-18, -54);
  addWatchTower(18, -54);

  // Military Base Comms Bunker & Radar
  const bunker = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 7), darkConcreteMat);
  bunker.position.set(-28, 1.8, -52);
  bunker.castShadow = true;
  bunker.receiveShadow = true;
  worldGroup.add(bunker);
  registerBox(bunker, -28, 1.8, -52, 10, 3.6, 7);

  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 4.2, 8), rebarMat);
  radarMast.position.set(-28, 5.7, -52);
  const radarDish = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.8, 14, 1, true), corrugatedMat);
  radarDish.position.set(-28, 7.6, -51.4);
  radarDish.rotation.x = Math.PI * 0.35;
  worldGroup.add(radarMast, radarDish);

  // 7. Enemy Camps (Tents + Sandbag Barricades + Burning Barrels)
  const addSandbagBarricade = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    for (let row = 0; row < 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.55), sandbagMat);
        bag.position.set(col * 0.86 + (row % 2) * 0.2, 0.21 + row * 0.4, 0);
        bag.castShadow = true;
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
    worldGroup.add(g);
    const w = Math.abs(Math.cos(rotY)) * 4.4 + Math.abs(Math.sin(rotY)) * 0.7;
    const d = Math.abs(Math.sin(rotY)) * 4.4 + Math.abs(Math.cos(rotY)) * 0.7;
    registerBox(g, x, 0.45, z, w, 0.9, d);
  };

  addSandbagBarricade(-8, 10, 0.25);
  addSandbagBarricade(9, -6, -0.35);
  addSandbagBarricade(-9, -28, 0.15);
  addSandbagBarricade(10, -44, 0.2);
  addSandbagBarricade(-10, -44, -0.2);
  addSandbagBarricade(0, 32, 0);

  const addCampTent = (x: number, z: number, rotY: number) => {
    const tent = new THREE.Group();
    tent.position.set(x, 0, z);
    tent.rotation.y = rotY;
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 5.2), rebarMat);
    frameL.position.set(-2.1, 1.25, 0);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 5.2), rebarMat);
    frameR.position.set(2.1, 1.25, 0);
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 5.4, 3, 1, true, 0, Math.PI), tarpMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(0, 2.3, 0);
    tent.add(frameL, frameR, canopy);
    tent.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    worldGroup.add(tent);
  };
  addCampTent(28, -42, 0.4);
  addCampTent(-32, -28, -0.5);

  const addFireBarrel = (x: number, z: number) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), rebarMat);
    barrel.position.set(x, 0.55, z);
    barrel.castShadow = true;
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff7b29 })
    );
    ember.position.set(x, 1.1, z);
    const light = new THREE.PointLight(0xff6b24, 5.5, 16, 1.8);
    light.position.set(x, 1.6, z);
    worldGroup.add(barrel, ember, light);
    barrelLights.push(light);
    registerBox(barrel, x, 0.55, z, 0.9, 1.1, 0.9);
  };
  addFireBarrel(-11, 14);
  addFireBarrel(24, -38);
  addFireBarrel(-13, -46);

  // 8. Abandoned Vehicles along the roads
  const placeVehicle = (type: 'humvee' | 'truck' | 'sedan', x: number, z: number, rotY: number) => {
    const v = buildVehicleModel(type);
    v.position.set(x, 0, z);
    v.rotation.y = rotY;
    worldGroup.add(v);
    const bw = type === 'truck' ? 2.6 : 2.3;
    const bd = type === 'truck' ? 6.2 : 4.5;
    const approxW = Math.abs(Math.cos(rotY)) * bw + Math.abs(Math.sin(rotY)) * bd;
    const approxD = Math.abs(Math.sin(rotY)) * bw + Math.abs(Math.cos(rotY)) * bd;
    registerBox(v, x, 1.1, z, approxW * 0.92, 2.2, approxD * 0.92);
  };

  placeVehicle('humvee', -4.2, 20, 0.28);
  placeVehicle('truck', 4.6, -10, -0.4);
  placeVehicle('sedan', 16, 5, 1.3);
  placeVehicle('humvee', -18, 2, -1.2);
  placeVehicle('truck', 14, -50, 0.7);

  // 9. Sniper Overlook Deck (South-West edge for Sniper Mode / cover)
  const sniperDeck = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 8), darkConcreteMat);
  sniperDeck.position.set(0, 2.1, 46);
  sniperDeck.castShadow = true;
  sniperDeck.receiveShadow = true;
  worldGroup.add(sniperDeck);
  registerBox(sniperDeck, 0, 2.1, 46, 10, 4.2, 8);

  // 10. Natural Perimeter Barriers (Rock Outcrops + Concrete Jersey Perimeter)
  const arenaRadius = 68;
  const rockGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x41403b, roughness: 0.92, metalness: 0.05 });
  const rockCount = 44;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2;
    const dist = arenaRadius + 4 + (i % 3) * 3.5;
    dummy.position.set(Math.cos(angle) * dist, 0.9, Math.sin(angle) * dist);
    dummy.rotation.set(i * 0.7, i * 1.1, 0);
    const s = 0.85 + (i % 4) * 0.28;
    dummy.scale.set(s * 1.4, s * 0.85, s * 1.3);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  rockInst.receiveShadow = true;
  worldGroup.add(rockInst);

  // 11. Tactical Pickups (Ammo & Medkit crates)
  const pickups: WorldPickups[] = [];
  const pickupLocations: { x: number; z: number; kind: 'ammo' | 'medkit' }[] = [
    { x: -14, z: 26, kind: 'ammo' },
    { x: 15, z: 16, kind: 'medkit' },
    { x: -28, z: 6, kind: 'ammo' },
    { x: 24, z: -8, kind: 'medkit' },
    { x: -12, z: -32, kind: 'ammo' },
    { x: 14, z: -34, kind: 'medkit' },
  ];
  for (const loc of pickupLocations) {
    const g = new THREE.Group();
    g.position.set(loc.x, 0.38, loc.z);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.75),
      new THREE.MeshStandardMaterial({
        map: textures.crate,
        color: loc.kind === 'medkit' ? 0xdbeafe : 0xfef08a,
        roughness: 0.55,
        metalness: 0.25,
      })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.14, 0.78),
      new THREE.MeshStandardMaterial({
        color: loc.kind === 'medkit' ? 0x10b981 : 0xf59e0b,
        emissive: loc.kind === 'medkit' ? 0x059669 : 0xd97706,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    g.add(box, stripe);
    worldGroup.add(g);
    pickups.push({
      mesh: g,
      position: new THREE.Vector3(loc.x, 0.38, loc.z),
      kind: loc.kind,
      active: true,
      respawnTimer: 0,
    });
  }

  // Spawn & Patrol Coordinates
  const enemySpawns = [
    new THREE.Vector3(-12, 0, 8),
    new THREE.Vector3(14, 0, 4),
    new THREE.Vector3(-14, 0, -14),
    new THREE.Vector3(16, 0, -22),
    new THREE.Vector3(-4, 0, -34),
    new THREE.Vector3(24, 0, -36),
    new THREE.Vector3(-28, 0, -22),
    new THREE.Vector3(8, 0, -48),
    new THREE.Vector3(-10, 0, -48),
    new THREE.Vector3(32, 0, 12),
    new THREE.Vector3(-32, 0, 12),
    new THREE.Vector3(0, 0, -24),
  ];

  const sniperSpawns = [
    new THREE.Vector3(-18, 6.0, -54), // Watchtower L
    new THREE.Vector3(18, 6.0, -54),  // Watchtower R
    new THREE.Vector3(-26, 0, -16),
    new THREE.Vector3(26, 0, -16),
    new THREE.Vector3(0, 0, -42),
    new THREE.Vector3(-34, 0, -28),
    new THREE.Vector3(34, 0, -28),
    new THREE.Vector3(12, 0, -28),
  ];

  const patrolPoints = [
    new THREE.Vector3(-6, 0, 12),
    new THREE.Vector3(8, 0, 12),
    new THREE.Vector3(10, 0, -8),
    new THREE.Vector3(-10, 0, -10),
    new THREE.Vector3(-12, 0, -30),
    new THREE.Vector3(12, 0, -30),
    new THREE.Vector3(0, 0, -44),
  ];

  return {
    worldGroup,
    colliders,
    raycastTargets,
    extractionPos,
    extractionBeacon,
    extractionRing,
    enemySpawns,
    sniperSpawns,
    patrolPoints,
    pickups,
    barrelLights,
    arenaRadius,
    dispose: () => {
      worldGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    },
  };
}
