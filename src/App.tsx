import { useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { ArmoryModal } from './components/ArmoryModal';
import { GameHUD } from './components/GameHUD';
import { EndModal, PauseModal } from './components/PauseAndEndModals';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { ShadowStrikeEngine } from './game/engine';
import { GameMode, GameSettings, HUDState, WeaponId } from './types/game';

const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'medium',
  sensitivity: 1.0,
  soundVolume: 0.75,
  muted: false,
  autoFire: false,
  invertY: false,
};

function loadInitialSettings(): GameSettings {
  try {
    const raw = localStorage.getItem('shadow_strike_settings_v1');
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

const INITIAL_HUD: HUDState = {
  phase: 'menu',
  mode: 'story',
  missionIndex: 0,
  missionTitle: 'Operation Iron Gate',
  health: 100,
  maxHealth: 100,
  stamina: 100,
  activeWeapon: 'assault',
  ammo: {
    assault: { mag: 30, reserve: 150 },
    sniper: { mag: 5, reserve: 30 },
    shotgun: { mag: 6, reserve: 36 },
    pistol: { mag: 12, reserve: 96 },
  },
  isReloading: false,
  reloadProgress: 0,
  isAiming: false,
  isCrouching: false,
  isSprinting: false,
  kills: 0,
  targetKills: 5,
  wave: 1,
  score: 0,
  objectiveText: 'Eliminate Hostiles (0 / 5)',
  extractionActive: false,
  extractionDistance: 92,
  enemiesRemaining: 0,
  hitMarkerTimer: 0,
  hitMarkerCrit: false,
  damageFlashTimer: 0,
  targetInCrosshair: false,
  crosshairSpread: 16,
  radarBlips: [],
  elapsedSeconds: 0,
  headshots: 0,
  notificationText: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShadowStrikeEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [selectedMode, setSelectedMode] = useState<GameMode>('story');
  const [selectedMissionIndex, setSelectedMissionIndex] = useState<number>(0);
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('assault');
  const [showArmory, setShowArmory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Initialize Three.js engine once inside isolated container ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ShadowStrikeEngine(mount, settings, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    const canvas = engine.getCanvas();
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync settings to engine & storage
  useEffect(() => {
    engineRef.current?.applySettings(settings);
    try {
      localStorage.setItem('shadow_strike_settings_v1', JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  // Keyboard start shortcut on Title Screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase === 'menu' && !showArmory && !showSettings && e.code === 'Enter') {
        handlePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.phase, showArmory, showSettings, selectedMode, selectedMissionIndex, selectedWeapon]);

  const handlePlay = () => {
    soundEngine.playUiClick();
    engineRef.current?.startGame(selectedMode, selectedMissionIndex, selectedWeapon);
  };

  const handleSelectWeapon = (w: WeaponId) => {
    soundEngine.playUiClick();
    setSelectedWeapon(w);
    engineRef.current?.setPreferredWeapon(w);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0e12]">
      {/* Isolated WebGL Canvas Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e12] text-slate-200 p-6 text-center">
          <div>
            <h2 className="font-display text-2xl font-bold text-amber-400">
              GRAPHICS CONTEXT INTERRUPTED
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Restoring 3D battlefield renderer...
            </p>
          </div>
        </div>
      )}

      {/* Title Screen / Main Menu */}
      {hud.phase === 'menu' && (
        <TitleScreen
          selectedMode={selectedMode}
          selectedMissionIndex={selectedMissionIndex}
          selectedWeapon={selectedWeapon}
          onSelectMode={(m) => {
            soundEngine.playUiClick();
            setSelectedMode(m);
            if (m === 'sniper') {
              handleSelectWeapon('sniper');
            }
          }}
          onSelectMission={(idx) => {
            soundEngine.playUiClick();
            setSelectedMissionIndex(idx);
          }}
          onPlay={handlePlay}
          onOpenArmory={() => {
            soundEngine.playUiClick();
            setShowArmory(true);
          }}
          onOpenSettings={() => {
            soundEngine.playUiClick();
            setShowSettings(true);
          }}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <GameHUD
          hud={hud}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onRotateCamera={(dx, dy) => engineRef.current?.rotateCamera(dx, dy)}
          onFireChange={(active) => engineRef.current?.setTouchFire(active)}
          onAimChange={(active) => engineRef.current?.setTouchAim(active)}
          onJump={() => engineRef.current?.triggerJump()}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onReload={() => engineRef.current?.triggerReload()}
          onSwitchWeapon={(id) => engineRef.current?.switchWeapon(id)}
          onPause={() => {
            soundEngine.playUiClick();
            engineRef.current?.setPhase('paused');
          }}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && !showSettings && (
        <PauseModal
          hud={hud}
          onResume={() => {
            soundEngine.playUiClick();
            engineRef.current?.setPhase('playing');
          }}
          onRestart={handlePlay}
          onOpenSettings={() => {
            soundEngine.playUiClick();
            setShowSettings(true);
          }}
          onMainMenu={() => {
            soundEngine.playUiClick();
            engineRef.current?.setPhase('menu');
          }}
        />
      )}

      {/* Victory / Game Over Modal */}
      {(hud.phase === 'victory' || hud.phase === 'gameover') && (
        <EndModal
          hud={hud}
          onNextMission={() => {
            const nextIdx = selectedMissionIndex + 1;
            setSelectedMissionIndex(nextIdx);
            engineRef.current?.startGame('story', nextIdx, selectedWeapon);
          }}
          onRetry={handlePlay}
          onMainMenu={() => {
            soundEngine.playUiClick();
            engineRef.current?.setPhase('menu');
          }}
        />
      )}

      {/* Weapon Selection Armory Modal */}
      {showArmory && (
        <ArmoryModal
          selectedWeapon={selectedWeapon}
          onSelectWeapon={handleSelectWeapon}
          onClose={() => {
            soundEngine.playUiClick();
            setShowArmory(false);
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => {
            soundEngine.playUiClick();
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
}
