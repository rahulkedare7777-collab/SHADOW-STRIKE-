import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const GRAPHICS_OPTIONS: { id: GraphicsQuality; label: string; note: string }[] = [
  { id: 'low', label: 'Low (Battery)', note: '1x DPR · Fast shadows off' },
  { id: 'medium', label: 'Medium (Balanced)', note: '1.4x DPR · Soft shadows' },
  { id: 'high', label: 'High (Ultra)', note: 'Up to 2x DPR · Full detail' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-lg bg-[#10141a] border border-white/15 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="font-display text-xl font-bold text-white tracking-wide">
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Graphics Quality (Android / GPU Scaling)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {GRAPHICS_OPTIONS.map((opt) => {
                const active = settings.graphics === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ ...settings, graphics: opt.id })}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{opt.note}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Sensitivity */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              <span>Camera Sensitivity</span>
              <span className="font-mono-tabular text-amber-400">
                {settings.sensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.2"
              step="0.05"
              value={settings.sensitivity}
              onChange={(e) => onChange({ ...settings, sensitivity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Sound Volume & Mute */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              <span>Sound Effects Volume</span>
              <button
                type="button"
                onClick={() => onChange({ ...settings, muted: !settings.muted })}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
              >
                {settings.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
                <span>{settings.muted ? 'Muted' : `${Math.round(settings.soundVolume * 100)}%`}</span>
              </button>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.soundVolume}
              onChange={(e) => onChange({ ...settings, soundVolume: parseFloat(e.target.value), muted: false })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => onChange({ ...settings, autoFire: !settings.autoFire })}
              className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-sm font-medium cursor-pointer ${
                settings.autoFire
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-300'
              }`}
            >
              <span>Mobile Auto-Fire</span>
              <span className="text-xs font-mono-tabular uppercase">
                {settings.autoFire ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...settings, invertY: !settings.invertY })}
              className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-sm font-medium cursor-pointer ${
                settings.invertY
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-300'
              }`}
            >
              <span>Invert Y-Axis</span>
              <span className="text-xs font-mono-tabular uppercase">
                {settings.invertY ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        <div className="px-5 pb-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg text-sm cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
