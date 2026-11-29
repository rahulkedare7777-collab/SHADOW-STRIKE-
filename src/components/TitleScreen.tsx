import React from 'react';
import { Crosshair, Play, Settings, Shield, Skull, Swords } from 'lucide-react';
import { MODE_MISSIONS, STORY_MISSIONS, WEAPONS } from '../data/weapons';
import { GameMode, WeaponId } from '../types/game';
import { WeaponSilhouette } from './WeaponIcons';

interface TitleScreenProps {
  selectedMode: GameMode;
  selectedMissionIndex: number;
  selectedWeapon: WeaponId;
  onSelectMode: (mode: GameMode) => void;
  onSelectMission: (idx: number) => void;
  onPlay: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
}

const MODES: { id: GameMode; label: string; icon: React.ReactNode }[] = [
  { id: 'story', label: 'Story Mode', icon: <Shield className="w-4 h-4" /> },
  { id: 'survival', label: 'Survival', icon: <Swords className="w-4 h-4" /> },
  { id: 'sniper', label: 'Sniper Ops', icon: <Crosshair className="w-4 h-4" /> },
  { id: 'zombie', label: 'Zombie Mode', icon: <Skull className="w-4 h-4" /> },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedMode,
  selectedMissionIndex,
  selectedWeapon,
  onSelectMode,
  onSelectMission,
  onPlay,
  onOpenArmory,
  onOpenSettings,
}) => {
  const activeMission =
    selectedMode === 'story' ? STORY_MISSIONS[selectedMissionIndex] : MODE_MISSIONS[selectedMode];
  const weapon = WEAPONS[selectedWeapon];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7 pointer-events-none">
      {/* Top Scrim for legibility */}
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div className="max-w-xl bg-[#0b0e12]/80 border border-white/10 rounded-xl px-5 py-4">
          <div className="flex items-center gap-3 mb-1.5">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle cx="16" cy="16" r="13" stroke="#F59E0B" strokeWidth="2" />
              <path d="M16 3V9M16 23V29M3 16H9M23 16H29" stroke="#F59E0B" strokeWidth="2" />
              <circle cx="16" cy="16" r="3" fill="#F59E0B" />
            </svg>
            <span className="text-xs font-medium tracking-[0.2em] uppercase text-amber-400">
              Tactical Third-Person Shooter
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-none">
            SHADOW STRIKE
          </h1>
          <p className="font-display text-sm sm:text-base font-semibold tracking-[0.24em] text-slate-300 mt-1">
            LAST SURVIVOR
          </p>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenArmory}
            className="min-h-[44px] px-4 py-2 bg-[#0e1217]/90 hover:bg-[#181f28] border border-white/15 rounded-lg text-sm font-medium text-slate-100 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <WeaponSilhouette weapon={selectedWeapon} className="w-9 h-4 text-amber-400" />
            <span className="whitespace-nowrap">Loadout: {weapon.code}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="min-h-[44px] min-w-[44px] px-3.5 py-2 bg-[#0e1217]/90 hover:bg-[#181f28] border border-white/15 rounded-lg text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline text-sm font-medium">Settings</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock: Mode & Mission Selection + Primary Deploy CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pointer-events-auto">
        <div className="bg-[#0b0e12]/88 border border-white/12 rounded-xl p-4 max-w-2xl w-full">
          {/* Mode Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-white/10">
            {MODES.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {m.icon}
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Story Mission Selector */}
          {selectedMode === 'story' && (
            <div className="grid grid-cols-3 gap-2 mt-3">
              {STORY_MISSIONS.map((mission, idx) => {
                const active = selectedMissionIndex === idx;
                return (
                  <button
                    key={mission.id}
                    type="button"
                    onClick={() => onSelectMission(idx)}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400/70 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-amber-400">
                      Mission 0{mission.number}
                    </div>
                    <div className="text-xs sm:text-sm font-semibold truncate mt-0.5">
                      {mission.title}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mission Briefing */}
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                {activeMission.title}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-snug max-w-xl">
                {activeMission.briefing}
              </p>
            </div>
          </div>
        </div>

        {/* Right Primary Play CTA & Control Hint */}
        <div className="flex flex-col items-stretch sm:items-end gap-2.5">
          <button
            type="button"
            onClick={onPlay}
            className="min-h-[56px] px-8 py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display text-lg sm:text-xl font-bold tracking-wider uppercase rounded-xl flex items-center justify-center gap-3 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
          >
            <Play className="w-5 h-5 fill-current" />
            Play Mission
          </button>
          <div className="text-[11px] sm:text-xs text-slate-300 bg-[#0b0e12]/80 border border-white/10 rounded-lg px-3 py-1.5 text-center whitespace-nowrap">
            Touch: Left Joystick Move · Right Drag Look | Desktop: WASD · Drag Look · F Shoot · Q Aim · R Reload · 1-4 Weapons
          </div>
        </div>
      </div>
    </div>
  );
};
