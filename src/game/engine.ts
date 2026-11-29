import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import { MODE_MISSIONS, STORY_MISSIONS, WEAPON_ORDER, WEAPONS } from '../data/weapons';
import {
  GameMode,
  GamePhase,
  GameSettings,
  HUDState,
  MissionDef,
  RadarBlip,
  WeaponAmmoState,
  WeaponId,
} from '../types/game';
import { ArticulatedCharacter, buildSoldierModel, buildWeaponModel, buildZombieModel } from './models';
import { createGameTextures, GameTextures } from './textures';
import { BattlefieldWorld, BoxCollider, createBattlefieldWorld } from './world';

type EnemyKind = 'grunt' | 'heavy' | 'sniper' | 'zombie' | 'brute';

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  model: ArticulatedCharacter;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  fireCooldown: number;
  burstRemaining: number;
  strafeDir: number;
  strafeTimer: number;
  patrolTarget: THREE.Vector3;
  alerted: boolean;
  hitFlash: number;
  dead: boolean;
  deathTimer: number;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  walkPhase: number;
}

interface TracerFX {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  active: boolean;
  life: number;
  maxLife: number;
}

// Module-scope reusable math helpers (Zero-GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _centerNdc = new THREE.Vector2(0, 0);
const _raycaster = new THREE.Raycaster();

export class ShadowStrikeEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: GameTextures;
  private world: BattlefieldWorld;
  private isSoftwareGl: boolean;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;

  // Player
  private playerModel: ArticulatedCharacter;
  private playerWeaponGroup: THREE.Group | null = null;
  private playerMuzzleObj: THREE.Object3D | null = null;
  private playerPos = new THREE.Vector3(0, 0, 36);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0; // 0 faces -Z
  private camYaw = 0;
  private camPitch = 0.14;
  private onGround = true;
  private coyoteTimer = 0;
  private walkPhase = 0;
  private playerHeight = 1.8;

  // Combat & Stats
  private phase: GamePhase = 'menu';
  private mode: GameMode = 'story';
  private missionIndex = 0;
  private activeMission: MissionDef = STORY_MISSIONS[0];
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private activeWeapon: WeaponId = 'assault';
  private preferredWeapon: WeaponId = 'assault';
  private ammo: Record<WeaponId, WeaponAmmoState> = {
    assault: { mag: 30, reserve: 150 },
    sniper: { mag: 5, reserve: 30 },
    shotgun: { mag: 6, reserve: 36 },
    pistol: { mag: 12, reserve: 96 },
  };
  private fireTimer = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private recoilOffset = 0;
  private cameraShake = 0;
  private hitstopTimer = 0;
  private hitMarkerTimer = 0;
  private hitMarkerCrit = false;
  private damageFlashTimer = 0;
  private targetInCrosshair = false;
  private notificationText: string | null = null;
  private notificationTimer = 0;

  // Mission / Wave progress
  private kills = 0;
  private headshots = 0;
  private wave = 1;
  private score = 0;
  private waveBreakTimer = 0;
  private elapsedSeconds = 0;
  private extractionActive = false;

  // Enemies & FX pools
  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private tracers: TracerFX[] = [];
  private particles: ParticleFX[] = [];

  // Input state
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyY = 0;
  private touchFiring = false;
  private touchAiming = false;
  private mouseFiring = false;
  private mouseAiming = false;
  private isCrouching = false;

  // Settings & Callbacks
  private settings: GameSettings;
  private onHudUpdate: (hud: HUDState) => void;
  private hudSyncTimer = 0;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private menuOrbitAngle = 0.4;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HUDState) => void
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;

    // 1. Detect Software WebGL
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphics !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2630);
    this.scene.fog = new THREE.FogExp2(0x1f2630, 0.011);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 280);

    // 4. Studio Environment Map (PMREM + RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 5. Three-Point + Hemisphere Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x8fa9c4, 0x3b352c, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb8, 2.2);
    this.sunLight.position.set(42, 62, 34);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 165;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7ca2cc, 0.55);
    this.rimLight.position.set(-45, 28, -45);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 9, 2);
    this.scene.add(this.muzzleLight);

    // 6. Textures & World
    this.textures = createGameTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = createBattlefieldWorld(this.textures);
    this.scene.add(this.world.worldGroup);

    // 7. Player 3D Soldier
    this.playerModel = buildSoldierModel(this.textures, 'player');
    this.playerModel.root.position.copy(this.playerPos);
    this.scene.add(this.playerModel.root);
    this.equipWeaponMesh('assault');

    // 8. Pooled FX (Tracers & Particles)
    this.initFxPools();

    // 9. Apply initial graphics settings & compile shaders
    this.applySettings(this.settings);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 10. Events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.emitHud();
    this.clock.start();
    this.tick();
  }

  private initFxPools(): void {
    const tracerGeo = new THREE.BoxGeometry(0.04, 0.04, 2.2);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd078, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, active: false, life: 0, maxLife: 0.09 });
    }

    const partGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3(), active: false, life: 0, maxLife: 0.35 });
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public applySettings(newSettings: GameSettings): void {
    this.settings = { ...newSettings };
    soundEngine.configure(this.settings.soundVolume, this.settings.muted);

    let dpr = 1;
    let shadowEnabled = false;
    let fogDensity = 0.011;

    if (!this.isSoftwareGl) {
      if (this.settings.graphics === 'high') {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        shadowEnabled = true;
        fogDensity = 0.009;
      } else if (this.settings.graphics === 'medium') {
        dpr = Math.min(window.devicePixelRatio || 1, 1.4);
        shadowEnabled = true;
        fogDensity = 0.012;
      } else {
        dpr = 1;
        shadowEnabled = false;
        fogDensity = 0.015;
      }
    }

    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = shadowEnabled;
    this.sunLight.castShadow = shadowEnabled;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.activeMission.timeOfDay === 'night' ? fogDensity * 1.45 : fogDensity;
    }
  }

  public setPreferredWeapon(weapon: WeaponId): void {
    this.preferredWeapon = weapon;
    if (this.phase === 'menu') {
      this.activeWeapon = weapon;
      this.equipWeaponMesh(weapon);
    }
  }

  public startGame(mode: GameMode, missionIndex = 0, weapon?: WeaponId): void {
    soundEngine.unlock();
    this.mode = mode;
    this.missionIndex = missionIndex;
    this.activeMission =
      mode === 'story'
        ? STORY_MISSIONS[Math.min(missionIndex, STORY_MISSIONS.length - 1)]
        : MODE_MISSIONS[mode];

    this.configureAtmosphere(this.activeMission.timeOfDay);

    // Reset ammo
    for (const wId of WEAPON_ORDER) {
      this.ammo[wId] = {
        mag: WEAPONS[wId].magSize,
        reserve: WEAPONS[wId].reserveMax,
      };
    }

    // Equip starting weapon
    const startWeapon: WeaponId =
      mode === 'sniper' ? 'sniper' : weapon || this.preferredWeapon || 'assault';
    this.activeWeapon = startWeapon;
    this.equipWeaponMesh(startWeapon);

    // Reset player transform & stats
    this.health = 100;
    this.maxHealth = 100;
    this.stamina = 100;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isCrouching = false;
    this.recoilOffset = 0;
    this.cameraShake = 0;
    this.hitstopTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.wave = 1;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.extractionActive = false;
    this.world.extractionBeacon.visible = false;

    if (mode === 'sniper') {
      // Elevated Sniper Overlook Deck
      this.playerPos.set(0, 4.2, 45);
      this.camYaw = 0;
      this.camPitch = 0.08;
    } else {
      this.playerPos.set(0, 0, 36);
      this.camYaw = 0;
      this.camPitch = 0.14;
    }
    this.playerYaw = this.camYaw;
    this.playerVel.set(0, 0, 0);
    this.playerModel.root.position.copy(this.playerPos);

    // Reset pickups
    for (const p of this.world.pickups) {
      p.active = true;
      p.mesh.visible = true;
      p.respawnTimer = 0;
    }

    // Clear & spawn enemies
    this.clearEnemies();
    this.spawnMissionWave();

    this.phase = 'playing';
    this.showNotification(this.activeMission.title.toUpperCase());
    this.emitHud();
  }

  private configureAtmosphere(timeOfDay: MissionDef['timeOfDay']): void {
    if (timeOfDay === 'night') {
      this.scene.background = new THREE.Color(0x0b1017);
      this.scene.fog = new THREE.FogExp2(0x0b1017, 0.017);
      this.sunLight.color.setHex(0x88a8cc);
      this.sunLight.intensity = 1.05;
      this.hemiLight.color.setHex(0x28384d);
      this.hemiLight.groundColor.setHex(0x121417);
      this.hemiLight.intensity = 0.52;
    } else if (timeOfDay === 'overcast') {
      this.scene.background = new THREE.Color(0x2d353f);
      this.scene.fog = new THREE.FogExp2(0x2d353f, 0.011);
      this.sunLight.color.setHex(0xdce6f2);
      this.sunLight.intensity = 1.75;
      this.hemiLight.color.setHex(0x9fb0c2);
      this.hemiLight.groundColor.setHex(0x3a3730);
      this.hemiLight.intensity = 0.8;
    } else {
      // dusk tactical amber-slate
      this.scene.background = new THREE.Color(0x232933);
      this.scene.fog = new THREE.FogExp2(0x232933, 0.0105);
      this.sunLight.color.setHex(0xffd7ad);
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.setHex(0x8ea7c4);
      this.hemiLight.groundColor.setHex(0x3b352c);
      this.hemiLight.intensity = 0.72;
    }
  }

  public setPhase(next: GamePhase): void {
    if (next === 'menu') {
      this.clearEnemies();
      this.world.extractionBeacon.visible = false;
      this.playerPos.set(0, 0, 36);
      this.playerModel.root.position.copy(this.playerPos);
      this.configureAtmosphere('dusk');
    }
    this.phase = next;
    this.keys = {};
    this.touchFiring = false;
    this.mouseFiring = false;
    this.touchAiming = false;
    this.mouseAiming = false;
    this.emitHud();
  }

  public setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public rotateCamera(deltaX: number, deltaY: number): void {
    if (this.phase !== 'playing') return;
    const isSniperAds = (this.touchAiming || this.mouseAiming) && this.activeWeapon === 'sniper';
    const sens = this.settings.sensitivity * (isSniperAds ? 0.35 : 1.0) * 0.0042;
    const ySign = this.settings.invertY ? -1 : 1;
    this.camYaw -= deltaX * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + deltaY * sens * ySign, -0.55, 0.78);
  }

  public setTouchFire(active: boolean): void {
    if (active) soundEngine.unlock();
    this.touchFiring = active;
    if (active && !WEAPONS[this.activeWeapon].automatic) {
      this.tryShoot();
    }
  }

  public setMouseFire(active: boolean): void {
    if (active) soundEngine.unlock();
    this.mouseFiring = active;
    if (active && !WEAPONS[this.activeWeapon].automatic) {
      this.tryShoot();
    }
  }

  public setTouchAim(active: boolean): void {
    this.touchAiming = active;
  }

  public setMouseAim(active: boolean): void {
    this.mouseAiming = active;
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    if (this.onGround || this.coyoteTimer > 0) {
      this.isCrouching = false;
      this.playerVel.y = 7.4;
      this.onGround = false;
      this.coyoteTimer = 0;
    }
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing') return;
    this.isCrouching = !this.isCrouching;
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || this.isReloading) return;
    const spec = WEAPONS[this.activeWeapon];
    const state = this.ammo[this.activeWeapon];
    if (state.mag >= spec.magSize || state.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    soundEngine.playReload();
  }

  public switchWeapon(weaponId: WeaponId): void {
    if (this.activeWeapon === weaponId) return;
    this.activeWeapon = weaponId;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.equipWeaponMesh(weaponId);
    soundEngine.playUiClick();
    this.emitHud();
  }

  private equipWeaponMesh(weaponId: WeaponId): void {
    if (this.playerWeaponGroup) {
      this.playerModel.weaponMount.remove(this.playerWeaponGroup);
    }
    const { group, muzzle } = buildWeaponModel(weaponId);
    this.playerWeaponGroup = group;
    this.playerMuzzleObj = muzzle;
    this.playerModel.weaponMount.add(group);
  }

  private showNotification(text: string): void {
    this.notificationText = text;
    this.notificationTimer = 2.6;
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.model.root);
      this.scene.remove(e.hpBarBg);
    }
    this.enemies = [];
  }

  private spawnMissionWave(): void {
    if (this.mode === 'story') {
      const count = this.activeMission.targetKills;
      for (let i = 0; i < count; i++) {
        const sp = this.world.enemySpawns[i % this.world.enemySpawns.length];
        const types = this.activeMission.enemyTypes;
        const kind = types[i % types.length];
        this.spawnEnemy(kind, sp.x + (i > 11 ? 2 : 0), sp.y, sp.z);
      }
    } else if (this.mode === 'sniper') {
      const count = this.activeMission.targetKills;
      for (let i = 0; i < count; i++) {
        const sp = this.world.sniperSpawns[i % this.world.sniperSpawns.length];
        const kind = i < 4 ? 'sniper' : 'grunt';
        this.spawnEnemy(kind, sp.x, sp.y, sp.z);
      }
    } else if (this.mode === 'survival') {
      const count = 4 + this.wave * 2;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const dist = 36 + (i % 3) * 8;
        const kind: EnemyKind = i % 4 === 3 && this.wave >= 2 ? 'heavy' : 'grunt';
        this.spawnEnemy(kind, Math.cos(angle) * dist, 0, Math.sin(angle) * dist - 8);
      }
    } else if (this.mode === 'zombie') {
      const count = 6 + this.wave * 3;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const dist = 34 + (i % 3) * 9;
        const kind: EnemyKind = i % 5 === 4 && this.wave >= 2 ? 'brute' : 'zombie';
        this.spawnEnemy(kind, Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, z: number): void {
    const isZombie = kind === 'zombie' || kind === 'brute';
    const model = isZombie
      ? buildZombieModel(this.textures, kind === 'brute')
      : buildSoldierModel(this.textures, kind === 'heavy' ? 'heavy' : kind === 'sniper' ? 'sniper' : 'grunt');

    const pos = new THREE.Vector3(x, y, z);
    model.root.position.copy(pos);
    this.scene.add(model.root);

    // Floating overhead 3D health bar (only visible when damaged)
    const hpBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x0f1216, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    const hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    hpBarFill.position.z = 0.01;
    hpBarBg.add(hpBarFill);
    hpBarBg.position.set(x, y + 2.2, z);
    hpBarBg.visible = false;
    this.scene.add(hpBarBg);

    const maxHp =
      kind === 'heavy' ? 180 : kind === 'brute' ? 210 : kind === 'sniper' ? 95 : kind === 'zombie' ? 85 : 100;
    const speed =
      kind === 'zombie' ? 4.4 + Math.min(1.8, this.wave * 0.25) : kind === 'brute' ? 3.5 : kind === 'heavy' ? 2.8 : 3.4;
    const damage =
      kind === 'sniper' ? 26 : kind === 'heavy' ? 14 : kind === 'brute' ? 22 : kind === 'zombie' ? 13 : 9;
    const attackRange = kind === 'sniper' ? 95 : isZombie ? 2.1 : 44;

    const patrolTarget = this.world.patrolPoints[Math.floor(Math.random() * this.world.patrolPoints.length)].clone();

    const entity: EnemyEntity = {
      id: this.nextEnemyId++,
      kind,
      model,
      position: pos,
      velocity: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      attackRange,
      fireCooldown: 0.8 + Math.random() * 1.2,
      burstRemaining: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5 + Math.random() * 2,
      patrolTarget,
      alerted: this.mode === 'survival' || this.mode === 'zombie',
      hitFlash: 0,
      dead: false,
      deathTimer: 0,
      hpBarBg,
      hpBarFill,
      walkPhase: Math.random() * 6,
    };

    // Tag hit meshes with enemy ID for fast raycasting
    for (const m of model.hitMeshes) {
      m.userData.enemyId = entity.id;
    }

    this.enemies.push(entity);
  }

  private tryShoot(): void {
    if (this.phase !== 'playing' || this.isReloading || this.fireTimer > 0) return;
    const spec = WEAPONS[this.activeWeapon];
    const ammoState = this.ammo[this.activeWeapon];

    if (ammoState.mag <= 0) {
      soundEngine.playDryFire();
      this.fireTimer = 0.25;
      if (ammoState.reserve > 0) this.triggerReload();
      return;
    }

    ammoState.mag -= 1;
    this.fireTimer = 1 / spec.fireRate;
    soundEngine.playGunshot(this.activeWeapon);

    // Muzzle flash & recoil
    if (this.playerMuzzleObj) {
      this.playerMuzzleObj.getWorldPosition(_v1);
      this.muzzleLight.position.copy(_v1);
      this.muzzleLight.intensity = 6.5;
    }
    this.recoilOffset = Math.min(0.45, this.recoilOffset + spec.recoilKick);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + spec.recoilPitch, -0.55, 0.78);
    this.cameraShake = Math.min(0.18, this.cameraShake + spec.recoilPitch * 1.4);

    // Cast pellet rays from camera crosshair
    const aiming = this.touchAiming || this.mouseAiming;
    const spread = aiming ? spec.adsSpread : spec.spread;

    const enemyHitMeshes: THREE.Object3D[] = [];
    for (const e of this.enemies) {
      if (!e.dead) {
        for (const hm of e.model.hitMeshes) enemyHitMeshes.push(hm);
      }
    }
    const allTargets = [...enemyHitMeshes, ...this.world.raycastTargets];

    let anyHitEnemy = false;
    let anyCrit = false;

    for (let p = 0; p < spec.pellets; p++) {
      _raycaster.setFromCamera(_centerNdc, this.camera);
      // Apply spread
      _raycaster.ray.direction.x += (Math.random() - 0.5) * spread * 2;
      _raycaster.ray.direction.y += (Math.random() - 0.5) * spread * 2;
      _raycaster.ray.direction.z += (Math.random() - 0.5) * spread * 2;
      _raycaster.ray.direction.normalize();
      _raycaster.far = spec.range;

      const hits = _raycaster.intersectObjects(allTargets, false);
      let endPoint = _v2.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, spec.range);

      if (hits.length > 0) {
        const hit = hits[0];
        endPoint.copy(hit.point);
        const enemyId = hit.object.userData.enemyId as number | undefined;
        if (enemyId !== undefined) {
          const enemy = this.enemies.find((e) => e.id === enemyId && !e.dead);
          if (enemy) {
            const isHead = Boolean(hit.object.userData.isHead);
            const dmg = Math.round(spec.damage * (isHead ? 1.8 : 1.0));
            this.damageEnemy(enemy, dmg, isHead);
            this.spawnParticles(hit.point, 0xef4444, 5);
            anyHitEnemy = true;
            if (isHead) anyCrit = true;
          }
        } else {
          this.spawnParticles(hit.point, 0xf59e0b, 4);
        }
      }

      if (this.playerMuzzleObj) {
        this.playerMuzzleObj.getWorldPosition(_v1);
        this.spawnTracer(_v1, endPoint, spec.tracerColor);
      }
    }

    if (anyHitEnemy) {
      this.hitMarkerTimer = 0.14;
      this.hitMarkerCrit = anyCrit;
      soundEngine.playHitmarker(anyCrit);
    }

    // Auto-reload when mag hits 0
    if (ammoState.mag === 0 && ammoState.reserve > 0) {
      this.triggerReload();
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, isHead: boolean): void {
    enemy.hp -= dmg;
    enemy.alerted = true;
    enemy.hitFlash = 0.14;

    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      enemy.hp = 0;
      enemy.hpBarBg.visible = false;
      this.kills += 1;
      if (isHead) this.headshots += 1;
      this.score += (isHead ? 180 : 100) + (enemy.kind === 'heavy' || enemy.kind === 'brute' ? 100 : 0);

      // Brief 40ms hitstop on heavy/headshot kill for crisp game feel
      if (isHead || this.activeWeapon === 'sniper' || this.activeWeapon === 'shotgun') {
        this.hitstopTimer = 0.038;
      }

      this.checkMissionProgress();
    } else {
      enemy.hpBarBg.visible = true;
      const ratio = Math.max(0.02, enemy.hp / enemy.maxHp);
      enemy.hpBarFill.scale.x = ratio;
      enemy.hpBarFill.position.x = -(1 - ratio) * 0.43;
    }
  }

  private checkMissionProgress(): void {
    const aliveCount = this.enemies.filter((e) => !e.dead).length;
    if (this.mode === 'story') {
      if (aliveCount === 0 && !this.extractionActive) {
        this.extractionActive = true;
        this.world.extractionBeacon.visible = true;
        this.showNotification('ALL HOSTILES ELIMINATED — REACH EXTRACTION');
        soundEngine.playExtractionChime();
      }
    } else if (this.mode === 'sniper') {
      if (aliveCount === 0) {
        this.phase = 'victory';
        soundEngine.playExtractionChime();
        this.emitHud();
      }
    } else if (this.mode === 'survival' || this.mode === 'zombie') {
      if (aliveCount === 0 && this.waveBreakTimer <= 0) {
        this.waveBreakTimer = 3.2;
        this.showNotification(`WAVE ${this.wave} CLEARED`);
        soundEngine.playExtractionChime();
      }
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    const t = this.tracers.find((x) => !x.active);
    if (!t) return;
    t.active = true;
    t.life = t.maxLife;
    t.mesh.visible = true;
    (t.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    t.mesh.position.copy(start).lerp(end, 0.45);
    t.mesh.lookAt(end);
    const dist = Math.min(18, start.distanceTo(end) * 0.55);
    t.mesh.scale.set(1, 1, Math.max(0.5, dist * 0.4));
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = p.maxLife;
      p.mesh.visible = true;
      p.mesh.position.copy(pos);
      p.mesh.scale.setScalar(1);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      p.vel.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 6);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private resolveCollisions(pos: THREE.Vector3, radius: number, height: number): void {
    // Clamp inside outer natural perimeter
    const distSq = pos.x * pos.x + pos.z * pos.z;
    const maxR = this.world.arenaRadius - radius;
    if (distSq > maxR * maxR) {
      const dist = Math.sqrt(distSq);
      pos.x = (pos.x / dist) * maxR;
      pos.z = (pos.z / dist) * maxR;
    }

    // Resolve horizontal AABB collisions
    for (const c of this.world.colliders) {
      if (pos.y >= c.maxY - 0.15 || pos.y + height <= c.minY) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        if (dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const overlap = radius - d;
          pos.x += (dx / d) * overlap;
          pos.z += (dz / d) * overlap;
        } else {
          // Inside box center fallback: push out along shallowest axis
          const penX = Math.min(pos.x - c.minX, c.maxX - pos.x);
          const penZ = Math.min(pos.z - c.minZ, c.maxZ - pos.z);
          if (penX < penZ) {
            pos.x += pos.x < (c.minX + c.maxX) / 2 ? -penX - radius : penX + radius;
          } else {
            pos.z += pos.z < (c.minZ + c.maxZ) / 2 ? -penZ - radius : penZ + radius;
          }
        }
      }
    }
  }

  private getFloorHeight(x: number, z: number, currentY: number): number {
    let floorY = 0;
    for (const c of this.world.colliders) {
      if (x >= c.minX - 0.2 && x <= c.maxX + 0.2 && z >= c.minZ - 0.2 && z <= c.maxZ + 0.2) {
        if (currentY >= c.maxY - 0.5 && c.maxY > floorY) {
          floorY = c.maxY;
        }
      }
    }
    return floorY;
  }

  private hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    _dir.copy(to).sub(from);
    const dist = _dir.length();
    if (dist < 0.5) return true;
    _dir.divideScalar(dist);
    _raycaster.set(from, _dir);
    _raycaster.far = dist - 0.4;
    const hits = _raycaster.intersectObjects(this.world.raycastTargets, false);
    return hits.length === 0;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.phase === 'menu') {
      this.updateMenuCamera(dt);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
    }

    // Flicker burning barrel lights gently
    const t = this.clock.elapsedTime;
    for (let i = 0; i < this.world.barrelLights.length; i++) {
      this.world.barrelLights[i].intensity = 4.8 + Math.sin(t * 11 + i * 2.1) * 1.1;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMenuCamera(dt: number): void {
    this.menuOrbitAngle += dt * 0.14;
    // Cinematic slow pan showing the 3D tactical soldier overlooking the abandoned city street
    this.playerModel.root.position.set(0, 0, 36);
    this.playerModel.root.rotation.y = Math.PI; // facing city (-Z)
    this.playerModel.torso.rotation.x = 0;
    this.playerModel.leftLeg.rotation.x = 0;
    this.playerModel.rightLeg.rotation.x = 0;

    const camX = Math.sin(this.menuOrbitAngle) * 3.4 + 1.2;
    const camZ = 36 + Math.cos(this.menuOrbitAngle) * 3.2 + 1.6;
    this.camera.position.set(camX, 2.05, camZ);
    this.camera.lookAt(0, 1.35, 22);
  }

  private updatePlaying(dt: number): void {
    this.elapsedSeconds += dt;
    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer -= dt;
    if (this.damageFlashTimer > 0) this.damageFlashTimer -= dt;
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notificationText = null;
    }
    this.muzzleLight.intensity = THREE.MathUtils.damp(this.muzzleLight.intensity, 0, 22, dt);
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPONS[this.activeWeapon];
        const st = this.ammo[this.activeWeapon];
        const needed = spec.magSize - st.mag;
        const take = Math.min(needed, st.reserve);
        st.mag += take;
        st.reserve -= take;
        this.isReloading = false;
        this.reloadTimer = 0;
      }
    }

    // 1. Movement Input (Joystick + Keyboard)
    let moveRight = this.joyX;
    let moveFwd = -this.joyY; // joystick up is negative Y
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveFwd += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveFwd -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;

    const inputLen = Math.hypot(moveRight, moveFwd);
    if (inputLen > 1) {
      moveRight /= inputLen;
      moveFwd /= inputLen;
    }

    const aiming = this.touchAiming || this.mouseAiming;
    const isMoving = inputLen > 0.08;
    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && isMoving && !aiming && !this.isCrouching && this.stamina > 5;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 16);
    }

    const baseSpeed = this.isCrouching ? 3.4 : aiming ? 4.1 : sprinting ? 8.8 : 6.2;

    // Camera-relative movement on XZ plane
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    // Forward direction is (-sinY, -cosY), Right direction is (cosY, -sinY)
    const worldMoveX = -sinY * moveFwd + cosY * moveRight;
    const worldMoveZ = -cosY * moveFwd - sinY * moveRight;

    this.playerPos.x += worldMoveX * baseSpeed * dt;
    this.playerPos.z += worldMoveZ * baseSpeed * dt;

    // Gravity & Jump
    const floorY = this.getFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.onGround) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    this.playerVel.y -= 20.5 * dt;
    this.playerPos.y += this.playerVel.y * dt;
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.playerHeight = this.isCrouching ? 1.22 : 1.8;
    this.resolveCollisions(this.playerPos, 0.45, this.playerHeight);

    // Update Soldier Visual Model & Articulated Pose
    this.playerYaw = this.camYaw;
    this.playerModel.root.position.copy(this.playerPos);
    this.playerModel.root.rotation.y = this.playerYaw + Math.PI; // Model forward is +Z locally

    const crouchDrop = this.isCrouching ? -0.36 : 0;
    this.playerModel.bodyPivot.position.y = THREE.MathUtils.damp(this.playerModel.bodyPivot.position.y, crouchDrop, 14, dt);

    if (isMoving && this.onGround) {
      this.walkPhase += dt * (sprinting ? 14 : 9.5);
      const swing = Math.sin(this.walkPhase) * 0.55;
      this.playerModel.leftLeg.rotation.x = swing;
      this.playerModel.rightLeg.rotation.x = -swing;
    } else {
      this.playerModel.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerModel.leftLeg.rotation.x, 0, 12, dt);
      this.playerModel.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerModel.rightLeg.rotation.x, 0, 12, dt);
    }

    // Aim arms & weapon mount
    this.playerModel.torso.rotation.x = this.camPitch * 0.35 + (this.isCrouching ? 0.12 : 0);
    this.playerModel.rightArm.rotation.x = -1.2 + this.camPitch * 0.65;
    this.playerModel.leftArm.rotation.x = -1.15 + this.camPitch * 0.65;
    this.playerModel.leftArm.rotation.z = -0.35;
    this.playerModel.weaponMount.position.z = 0.28 - this.recoilOffset * 0.25;
    this.playerModel.weaponMount.rotation.x = -this.recoilOffset * 0.35 - this.camPitch * 0.65;

    // 2. Smooth Third-Person Over-Shoulder Camera + Wall Collision Check
    const spec = WEAPONS[this.activeWeapon];
    const targetFov = aiming ? spec.adsFov : sprinting ? 68 : 60;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
    this.camera.updateProjectionMatrix();

    const isSniperScope = aiming && this.activeWeapon === 'sniper';
    // Hide player mesh in 4x sniper scope so it never occludes scope
    this.playerModel.bodyPivot.visible = !isSniperScope;

    const shoulderRight = isSniperScope ? 0.0 : aiming ? 0.58 : 0.68;
    const camBack = isSniperScope ? 0.25 : aiming ? 1.85 : 3.45;
    const shoulderUp = (this.isCrouching ? 1.15 : 1.58) + (isSniperScope ? 0.08 : 0);

    // Pivot point at soldier shoulder
    _camTarget.set(
      this.playerPos.x + cosY * shoulderRight,
      this.playerPos.y + shoulderUp,
      this.playerPos.z - sinY * shoulderRight
    );

    // Desired camera position behind & pitched
    const horizDist = Math.cos(this.camPitch) * camBack;
    const vertOffset = Math.sin(-this.camPitch) * camBack;
    _v1.set(
      _camTarget.x + sinY * horizDist,
      Math.max(0.35, _camTarget.y - vertOffset),
      _camTarget.z + cosY * horizDist
    );

    // Raycast from pivot to desired camera to prevent clipping inside walls
    _dir.copy(_v1).sub(_camTarget);
    const desiredDist = _dir.length();
    if (desiredDist > 0.1) {
      _dir.divideScalar(desiredDist);
      _raycaster.set(_camTarget, _dir);
      _raycaster.far = desiredDist;
      const wallHits = _raycaster.intersectObjects(this.world.raycastTargets, false);
      if (wallHits.length > 0 && wallHits[0].distance < desiredDist) {
        _v1.copy(_camTarget).addScaledVector(_dir, Math.max(0.35, wallHits[0].distance - 0.22));
      }
    }

    // Apply decaying camera shake
    if (this.cameraShake > 0.002) {
      _v1.x += (Math.random() - 0.5) * this.cameraShake;
      _v1.y += (Math.random() - 0.5) * this.cameraShake;
    }

    this.camera.position.lerp(_v1, 1 - Math.exp(-20 * dt));
    // Look forward along camera view ray
    _v2.set(
      _camTarget.x - sinY * Math.cos(this.camPitch) * 28,
      _camTarget.y + Math.sin(this.camPitch) * 28,
      _camTarget.z - cosY * Math.cos(this.camPitch) * 28
    );
    this.camera.lookAt(_v2);

    // 3. Crosshair Enemy Detection & Auto-Fire
    this.targetInCrosshair = this.checkCrosshairTarget();
    const wantsAutoFire = this.settings.autoFire && this.targetInCrosshair && !this.isReloading;
    if ((this.touchFiring || this.mouseFiring || wantsAutoFire) && (WEAPONS[this.activeWeapon].automatic || wantsAutoFire)) {
      this.tryShoot();
    }

    // 4. Update Pickups
    for (const p of this.world.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }
      p.mesh.rotation.y += dt * 1.4;
      if (p.position.distanceTo(this.playerPos) < 1.8) {
        if (p.kind === 'medkit' && this.health < this.maxHealth) {
          this.health = Math.min(this.maxHealth, this.health + 40);
          this.showNotification('+40 HEALTH RESTORED');
          soundEngine.playPickup();
          p.active = false;
          p.mesh.visible = false;
          p.respawnTimer = 22;
        } else if (p.kind === 'ammo') {
          for (const wId of WEAPON_ORDER) {
            this.ammo[wId].reserve = Math.min(WEAPONS[wId].reserveMax, this.ammo[wId].reserve + WEAPONS[wId].magSize * 2);
          }
          this.showNotification('AMMO RESUPPLIED');
          soundEngine.playPickup();
          p.active = false;
          p.mesh.visible = false;
          p.respawnTimer = 18;
        }
      }
    }

    // 5. Update Enemies & AI
    this.updateEnemies(dt);

    // 6. Wave progression in Survival / Zombie
    if ((this.mode === 'survival' || this.mode === 'zombie') && this.waveBreakTimer > 0) {
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.wave += 1;
        this.health = Math.min(this.maxHealth, this.health + 20);
        this.spawnMissionWave();
        this.showNotification(`WAVE ${this.wave} INCOMING`);
      }
    }

    // 7. Extraction Zone Check
    if (this.extractionActive) {
      this.world.extractionRing.rotation.z += dt * 1.2;
      const dist = Math.hypot(
        this.playerPos.x - this.world.extractionPos.x,
        this.playerPos.z - this.world.extractionPos.z
      );
      if (dist < 5.0) {
        this.phase = 'victory';
        soundEngine.playExtractionChime();
        this.emitHud();
        return;
      }
    }

    // 8. Update FX pools
    for (const tFX of this.tracers) {
      if (!tFX.active) continue;
      tFX.life -= dt;
      if (tFX.life <= 0) {
        tFX.active = false;
        tFX.mesh.visible = false;
      } else {
        (tFX.mesh.material as THREE.MeshBasicMaterial).opacity = tFX.life / tFX.maxLife;
      }
    }

    for (const pFX of this.particles) {
      if (!pFX.active) continue;
      pFX.life -= dt;
      if (pFX.life <= 0) {
        pFX.active = false;
        pFX.mesh.visible = false;
      } else {
        pFX.vel.y -= 12 * dt;
        pFX.mesh.position.addScaledVector(pFX.vel, dt);
        pFX.mesh.scale.setScalar(pFX.life / pFX.maxLife);
      }
    }

    // 9. Throttled HUD sync (~25Hz to keep React ultra-fast)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.04) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private checkCrosshairTarget(): boolean {
    const enemyMeshes: THREE.Object3D[] = [];
    for (const e of this.enemies) {
      if (!e.dead) {
        for (const m of e.model.hitMeshes) enemyMeshes.push(m);
      }
    }
    if (enemyMeshes.length === 0) return false;
    _raycaster.setFromCamera(_centerNdc, this.camera);
    _raycaster.far = WEAPONS[this.activeWeapon].range;
    const hits = _raycaster.intersectObjects(enemyMeshes, false);
    if (hits.length === 0) return false;
    // Ensure no wall is closer
    const wallHits = _raycaster.intersectObjects(this.world.raycastTargets, false);
    if (wallHits.length > 0 && wallHits[0].distance < hits[0].distance) return false;
    return true;
  }

  private updateEnemies(dt: number): void {
    const playerEye = _v3.set(this.playerPos.x, this.playerPos.y + 1.35, this.playerPos.z);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        e.deathTimer += dt;
        e.model.bodyPivot.rotation.x = THREE.MathUtils.damp(e.model.bodyPivot.rotation.x, -Math.PI / 2, 10, dt);
        e.model.bodyPivot.position.y = THREE.MathUtils.damp(e.model.bodyPivot.position.y, 0.22, 10, dt);
        if (e.deathTimer > 3.5) {
          this.scene.remove(e.model.root);
          this.scene.remove(e.hpBarBg);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Hit flash decay
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
      }

      const enemyEye = _v4.set(e.position.x, e.position.y + 1.45, e.position.z);
      const distToPlayer = enemyEye.distanceTo(playerEye);

      // Detection logic
      const detectRange = this.mode === 'sniper' ? 110 : 48;
      if (!e.alerted && distToPlayer < detectRange && this.hasLineOfSight(enemyEye, playerEye)) {
        e.alerted = true;
      }

      const isZombie = e.kind === 'zombie' || e.kind === 'brute';

      if (e.alerted) {
        // Face player
        const dx = this.playerPos.x - e.position.x;
        const dz = this.playerPos.z - e.position.z;
        const targetYaw = Math.atan2(dx, dz);
        e.yaw = targetYaw;

        const hasLos = distToPlayer < e.attackRange && this.hasLineOfSight(enemyEye, playerEye);

        if (isZombie) {
          // Zombies chase relentlessly & melee lunge
          if (distToPlayer > 1.55) {
            const moveStep = e.speed * dt;
            e.position.x += (dx / distToPlayer) * moveStep;
            e.position.z += (dz / distToPlayer) * moveStep;
            e.walkPhase += dt * 11;
          }
          e.fireCooldown -= dt;
          if (distToPlayer <= 2.15 && e.fireCooldown <= 0) {
            e.fireCooldown = 1.05;
            this.damagePlayer(e.damage);
          }
        } else {
          // Tactical soldier AI
          if (e.kind === 'sniper' && this.mode === 'sniper') {
            // Snipers hold vantage positions
          } else if (!hasLos || distToPlayer > e.attackRange * 0.72) {
            // Advance toward player
            const moveStep = e.speed * dt;
            e.position.x += (dx / distToPlayer) * moveStep;
            e.position.z += (dz / distToPlayer) * moveStep;
            e.walkPhase += dt * 8.5;
          } else if (distToPlayer < 10) {
            // Backpedal slightly + strafe
            e.strafeTimer -= dt;
            if (e.strafeTimer <= 0) {
              e.strafeDir *= -1;
              e.strafeTimer = 1.4 + Math.random() * 1.8;
            }
            const perpX = (-dz / distToPlayer) * e.strafeDir;
            const perpZ = (dx / distToPlayer) * e.strafeDir;
            e.position.x += (perpX - (dx / distToPlayer) * 0.35) * e.speed * 0.75 * dt;
            e.position.z += (perpZ - (dz / distToPlayer) * 0.35) * e.speed * 0.75 * dt;
            e.walkPhase += dt * 7;
          } else {
            // Tactical lateral strafe
            e.strafeTimer -= dt;
            if (e.strafeTimer <= 0) {
              e.strafeDir *= -1;
              e.strafeTimer = 1.6 + Math.random() * 2.0;
            }
            const perpX = (-dz / distToPlayer) * e.strafeDir;
            const perpZ = (dx / distToPlayer) * e.strafeDir;
            e.position.x += perpX * e.speed * 0.65 * dt;
            e.position.z += perpZ * e.speed * 0.65 * dt;
            e.walkPhase += dt * 6;
          }

          // Enemy firing burst
          e.fireCooldown -= dt;
          if (hasLos && e.fireCooldown <= 0) {
            this.enemyFireAtPlayer(e, enemyEye, playerEye, distToPlayer);
            e.fireCooldown = e.kind === 'sniper' ? 2.6 : e.kind === 'heavy' ? 0.25 : 0.42;
            e.burstRemaining = (e.burstRemaining + 1) % (e.kind === 'sniper' ? 1 : 3);
            if (e.burstRemaining === 0 && e.kind !== 'sniper') {
              e.fireCooldown = 1.35 + Math.random() * 0.9;
            }
          }
        }
      } else {
        // Patrol waypoints
        const pdx = e.patrolTarget.x - e.position.x;
        const pdz = e.patrolTarget.z - e.position.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < 1.5) {
          e.patrolTarget.copy(this.world.patrolPoints[Math.floor(Math.random() * this.world.patrolPoints.length)]);
        } else if (e.kind !== 'sniper') {
          e.yaw = Math.atan2(pdx, pdz);
          e.position.x += (pdx / pdist) * (e.speed * 0.5) * dt;
          e.position.z += (pdz / pdist) * (e.speed * 0.5) * dt;
          e.walkPhase += dt * 5;
        }
      }

      // Resolve enemy collisions against walls (skip elevated watchtower snipers so they stay on deck)
      if (e.position.y < 1.0) {
        this.resolveCollisions(e.position, 0.45, 1.8);
      }

      // Apply transform & limb walk animation
      e.model.root.position.copy(e.position);
      e.model.root.rotation.y = e.yaw;
      const swing = Math.sin(e.walkPhase) * 0.45;
      e.model.leftLeg.rotation.x = swing;
      e.model.rightLeg.rotation.x = -swing;

      if (!isZombie) {
        e.model.rightArm.rotation.x = e.alerted ? -1.25 : -0.35;
        e.model.leftArm.rotation.x = e.alerted ? -1.15 : -0.35;
      } else {
        e.model.rightArm.rotation.x = -1.2 + Math.sin(e.walkPhase * 0.8) * 0.25;
        e.model.leftArm.rotation.x = -1.2 - Math.sin(e.walkPhase * 0.8) * 0.25;
      }

      // Update floating HP bar billboard
      if (e.hpBarBg.visible) {
        e.hpBarBg.position.set(e.position.x, e.position.y + 2.2, e.position.z);
        e.hpBarBg.lookAt(this.camera.position);
      }
    }
  }

  private enemyFireAtPlayer(
    enemy: EnemyEntity,
    from: THREE.Vector3,
    target: THREE.Vector3,
    dist: number
  ): void {
    soundEngine.playGunshot(enemy.kind === 'sniper' ? 'sniper' : 'assault', Math.max(0.15, 1 - dist / 65));

    // Accuracy scales with distance and crouch/cover
    const inaccuracy = (this.isCrouching ? 0.14 : 0.09) + dist * 0.0025;
    _v1.copy(target).add(
      _v2.set((Math.random() - 0.5) * inaccuracy * 14, (Math.random() - 0.5) * inaccuracy * 10, (Math.random() - 0.5) * inaccuracy * 14)
    );
    enemy.model.muzzlePoint.getWorldPosition(_v2);
    this.spawnTracer(_v2, _v1, 0xff5252);

    // Hit probability check
    const hitChance = THREE.MathUtils.clamp(0.55 - dist * 0.006 - (this.isCrouching ? 0.12 : 0), 0.12, 0.65);
    if (Math.random() < hitChance) {
      this.damagePlayer(enemy.damage);
    }
  }

  private damagePlayer(amount: number): void {
    if (this.phase !== 'playing') return;
    this.health = Math.max(0, this.health - amount);
    this.damageFlashTimer = 0.28;
    this.cameraShake = Math.min(0.24, this.cameraShake + 0.1);
    soundEngine.playPlayerHurt();
    if (this.health <= 0) {
      this.phase = 'gameover';
      this.emitHud();
    }
  }

  private emitHud(): void {
    const aliveEnemies = this.enemies.filter((e) => !e.dead);
    const radarRange = 55;
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    const radarBlips: RadarBlip[] = [];
    for (const e of aliveEnemies) {
      const wx = e.position.x - this.playerPos.x;
      const wz = e.position.z - this.playerPos.z;
      // Rotate world offset into player-local radar frame (up = -Z forward)
      const lx = (wx * cosY - wz * sinY) / radarRange;
      const lz = (wx * sinY + wz * cosY) / radarRange;
      const mag = Math.hypot(lx, lz);
      const clampScale = mag > 1 ? 1 / mag : 1;
      radarBlips.push({ dx: lx * clampScale, dz: lz * clampScale, kind: 'enemy' });
    }

    if (this.extractionActive) {
      const wx = this.world.extractionPos.x - this.playerPos.x;
      const wz = this.world.extractionPos.z - this.playerPos.z;
      const lx = (wx * cosY - wz * sinY) / radarRange;
      const lz = (wx * sinY + wz * cosY) / radarRange;
      const mag = Math.hypot(lx, lz);
      const clampScale = mag > 1 ? 1 / mag : 1;
      radarBlips.push({ dx: lx * clampScale, dz: lz * clampScale, kind: 'extract' });
    }

    const extractDist = Math.round(
      Math.hypot(
        this.playerPos.x - this.world.extractionPos.x,
        this.playerPos.z - this.world.extractionPos.z
      )
    );

    let objectiveText = '';
    if (this.mode === 'story') {
      objectiveText = this.extractionActive
        ? `Reach Extraction Point (${extractDist}m)`
        : `Eliminate Hostiles (${Math.min(this.kills, this.activeMission.targetKills)} / ${this.activeMission.targetKills})`;
    } else if (this.mode === 'sniper') {
      objectiveText = `Eliminate Marksmen (${this.kills} / ${this.activeMission.targetKills})`;
    } else if (this.mode === 'survival') {
      objectiveText = `Wave ${this.wave} · ${aliveEnemies.length} Hostiles Left`;
    } else {
      objectiveText = `Wave ${this.wave} · ${aliveEnemies.length} Infected Left`;
    }

    const spec = WEAPONS[this.activeWeapon];
    const reloadProgress = this.isReloading
      ? Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTime))
      : 0;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      missionIndex: this.missionIndex,
      missionTitle: this.activeMission.title,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      activeWeapon: this.activeWeapon,
      ammo: {
        assault: { ...this.ammo.assault },
        sniper: { ...this.ammo.sniper },
        shotgun: { ...this.ammo.shotgun },
        pistol: { ...this.ammo.pistol },
      },
      isReloading: this.isReloading,
      reloadProgress,
      isAiming: this.touchAiming || this.mouseAiming,
      isCrouching: this.isCrouching,
      isSprinting: Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']),
      kills: this.kills,
      targetKills: this.activeMission.targetKills,
      wave: this.wave,
      score: this.score,
      objectiveText,
      extractionActive: this.extractionActive,
      extractionDistance: extractDist,
      enemiesRemaining: aliveEnemies.length,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerCrit: this.hitMarkerCrit,
      damageFlashTimer: this.damageFlashTimer,
      targetInCrosshair: this.targetInCrosshair,
      crosshairSpread: (this.touchAiming || this.mouseAiming ? 6 : 16) + this.recoilOffset * 45,
      radarBlips,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      headshots: this.headshots,
      notificationText: this.notificationText,
    });
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (e.code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
    }
    if (this.phase !== 'playing') return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.toggleCrouch();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyQ') {
      this.setMouseAim(!this.mouseAiming);
    } else if (e.code === 'KeyF') {
      this.setMouseFire(true);
    } else if (e.code === 'Digit1') {
      this.switchWeapon('assault');
    } else if (e.code === 'Digit2') {
      this.switchWeapon('sniper');
    } else if (e.code === 'Digit3') {
      this.switchWeapon('shotgun');
    } else if (e.code === 'Digit4') {
      this.switchWeapon('pistol');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyF') {
      this.setMouseFire(false);
    }
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.touchFiring = false;
    this.mouseFiring = false;
    this.touchAiming = false;
    this.mouseAiming = false;
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.clearEnemies();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
