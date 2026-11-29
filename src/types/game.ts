export type WeaponId = 'assault' | 'sniper' | 'shotgun' | 'pistol';

export type GameMode = 'story' | 'survival' | 'sniper' | 'zombie';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  code: string;
  category: string;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  range: number;
  spread: number; // radians base hip spread
  adsSpread: number; // radians aimed spread
  adsFov: number;
  pellets: number;
  automatic: boolean;
  recoilPitch: number;
  recoilKick: number;
  tracerColor: number;
  description: string;
}

export interface WeaponAmmoState {
  mag: number;
  reserve: number;
}

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  mode: GameMode;
  briefing: string;
  targetKills: number;
  hasExtraction: boolean;
  enemyTypes: ('grunt' | 'heavy' | 'sniper' | 'zombie' | 'brute')[];
  timeOfDay: 'dusk' | 'overcast' | 'night';
}

export interface GameSettings {
  graphics: GraphicsQuality;
  sensitivity: number; // 0.4 - 2.0
  soundVolume: number; // 0 - 1
  muted: boolean;
  autoFire: boolean;
  invertY: boolean;
}

export interface RadarBlip {
  dx: number; // normalized -1..1 relative to player facing
  dz: number; // normalized -1..1 relative to player facing
  kind: 'enemy' | 'extract' | 'pickup';
}

export interface HUDState {
  phase: GamePhase;
  mode: GameMode;
  missionIndex: number;
  missionTitle: string;
  health: number;
  maxHealth: number;
  stamina: number;
  activeWeapon: WeaponId;
  ammo: Record<WeaponId, WeaponAmmoState>;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  isAiming: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  kills: number;
  targetKills: number;
  wave: number;
  score: number;
  objectiveText: string;
  extractionActive: boolean;
  extractionDistance: number;
  enemiesRemaining: number;
  hitMarkerTimer: number;
  hitMarkerCrit: boolean;
  damageFlashTimer: number;
  targetInCrosshair: boolean;
  crosshairSpread: number;
  radarBlips: RadarBlip[];
  elapsedSeconds: number;
  headshots: number;
  notificationText: string | null;
}
