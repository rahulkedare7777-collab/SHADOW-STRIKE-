import React from 'react';
import { Check, X } from 'lucide-react';
import { WEAPON_ORDER, WEAPONS } from '../data/weapons';
import { WeaponId } from '../types/game';
import { WeaponSilhouette } from './WeaponIcons';

interface ArmoryModalProps {
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  selectedWeapon,
  onSelectWeapon,
  onClose,
}) => {
  const activeSpec = WEAPONS[selectedWeapon];

  const statRows = [
    { label: 'Damage', value: Math.min(100, Math.round((activeSpec.damage * activeSpec.pellets) / 1.35)) },
    { label: 'Fire Rate', value: Math.min(100, Math.round((activeSpec.fireRate / 9) * 100)) },
    { label: 'Range', value: Math.min(100, Math.round((activeSpec.range / 220) * 100)) },
    { label: 'Accuracy', value: Math.min(100, Math.round((1 - activeSpec.adsSpread * 14) * 100)) },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-2xl bg-[#10141a] border border-white/15 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white tracking-wide">
              WEAPON SELECTION
            </h2>
            <p className="text-xs text-slate-400">
              Choose your primary combat firearm. All 4 weapons remain accessible via quick-switch during missions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Weapon Selection"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {WEAPON_ORDER.map((id) => {
            const w = WEAPONS[id];
            const isSelected = selectedWeapon === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectWeapon(id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/12 border-amber-400 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono-tabular text-amber-400 uppercase">
                    {w.category}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-amber-400" />}
                </div>
                <WeaponSilhouette
                  weapon={id}
                  className={`w-24 h-10 my-1 ${isSelected ? 'text-amber-400' : 'text-slate-300'}`}
                />
                <div className="font-display text-base font-bold mt-1">{w.name}</div>
                <div className="text-xs text-slate-400 mt-1 line-clamp-2">{w.description}</div>
                <div className="mt-2.5 text-xs font-mono-tabular text-slate-300">
                  Mag {w.magSize} · Reserve {w.reserveMax} · Reload {w.reloadTime}s
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Weapon Ballistics */}
        <div className="px-5 pb-5">
          <div className="bg-black/35 border border-white/10 rounded-xl p-4">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
              {activeSpec.name} Ballistics Profile
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {statRows.map((s) => (
                <div key={s.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">{s.label}</span>
                    <span className="font-mono-tabular text-amber-400">{s.value}</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{ width: `${s.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg text-sm cursor-pointer"
            >
              Confirm Loadout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
