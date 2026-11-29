import React from 'react';
import { Home, Play, RotateCcw, Settings, ShieldCheck, Skull } from 'lucide-react';
import { STORY_MISSIONS } from '../data/weapons';
import { HUDState } from '../types/game';

interface PauseModalProps {
  hud: HUDState;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-sm bg-[#10141a] border border-white/15 rounded-2xl p-6 text-center">
        <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400">
          {hud.missionTitle}
        </div>
        <h2 className="font-display text-2xl font-bold text-white mt-1">MISSION PAUSED</h2>
        <div className="mt-2 text-xs text-slate-400 font-mono-tabular">
          Kills: {hud.kills} · Score: {hud.score} · Health: {hud.health}%
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Mission
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[44px] bg-white/8 hover:bg-white/14 text-slate-100 font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Mission
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[44px] bg-white/8 hover:bg-white/14 text-slate-100 font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full min-h-[44px] bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndModalProps {
  hud: HUDState;
  onNextMission: () => void;
  onRetry: () => void;
  onMainMenu: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  hud,
  onNextMission,
  onRetry,
  onMainMenu,
}) => {
  const isVictory = hud.phase === 'victory';
  const hasNextStory =
    hud.mode === 'story' && hud.missionIndex + 1 < STORY_MISSIONS.length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-md bg-[#10141a] border border-white/15 rounded-2xl p-6 text-center">
        <div
          className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-3 ${
            isVictory ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
          }`}
        >
          {isVictory ? <ShieldCheck className="w-7 h-7" /> : <Skull className="w-7 h-7" />}
        </div>

        <h2 className="font-display text-3xl font-bold text-white tracking-wide">
          {isVictory ? 'MISSION COMPLETE' : 'OPERATIVE DOWN'}
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          {isVictory
            ? `${hud.missionTitle} cleared and extraction secured.`
            : `Overrun during ${hud.missionTitle}. Regroup and redeploy.`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 bg-black/40 border border-white/10 rounded-xl p-3.5">
          <div>
            <div className="text-[11px] uppercase text-slate-400">Eliminations</div>
            <div className="font-mono-tabular text-lg font-bold text-white mt-0.5">
              {hud.kills}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-slate-400">Headshots</div>
            <div className="font-mono-tabular text-lg font-bold text-amber-400 mt-0.5">
              {hud.headshots}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase text-slate-400">Score</div>
            <div className="font-mono-tabular text-lg font-bold text-emerald-400 mt-0.5">
              {hud.score}
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          {isVictory && hasNextStory && (
            <button
              type="button"
              onClick={onNextMission}
              className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Next Mission
            </button>
          )}
          <button
            type="button"
            onClick={onRetry}
            className={`w-full min-h-[46px] font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
              isVictory && hasNextStory
                ? 'bg-white/8 hover:bg-white/14 text-slate-100'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {isVictory ? 'Replay Mission' : 'Retry Mission'}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full min-h-[44px] bg-white/5 hover:bg-white/12 text-slate-300 font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
