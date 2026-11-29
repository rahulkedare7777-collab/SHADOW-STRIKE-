import React, { useRef, useState } from 'react';
import { Crosshair, Pause, RotateCw, ArrowUp, ChevronDown } from 'lucide-react';
import { WEAPON_ORDER, WEAPONS } from '../data/weapons';
import { HUDState, WeaponId } from '../types/game';
import { WeaponSilhouette } from './WeaponIcons';

interface GameHUDProps {
  hud: HUDState;
  onJoystick: (x: number, y: number) => void;
  onRotateCamera: (dx: number, dy: number) => void;
  onFireChange: (active: boolean) => void;
  onAimChange: (active: boolean) => void;
  onJump: () => void;
  onCrouch: () => void;
  onReload: () => void;
  onSwitchWeapon: (id: WeaponId) => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onJoystick,
  onRotateCamera,
  onFireChange,
  onAimChange,
  onJump,
  onCrouch,
  onReload,
  onSwitchWeapon,
  onPause,
}) => {
  // Virtual Joystick state
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Camera Look Pad state
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystickFromPointer(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  // Right-side Camera Rotation Drag Zone
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow right mouse button to aim
    if (e.pointerType === 'mouse' && e.button === 2) {
      onAimChange(!hud.isAiming);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onRotateCamera(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  const activeSpec = WEAPONS[hud.activeWeapon];
  const activeAmmo = hud.ammo[hud.activeWeapon];
  const isSniperScoped = hud.isAiming && hud.activeWeapon === 'sniper';
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Damage Screen Vignette */}
      {hud.damageFlashTimer > 0 && (
        <div
          className="absolute inset-0 pointer-events-none border-[18px] border-rose-600/55"
          style={{ opacity: Math.min(1, hud.damageFlashTimer * 3.5) }}
        />
      )}

      {/* 4x Sniper Optical Scope Overlay */}
      {isSniperScoped && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-full h-full bg-[radial-gradient(circle_at_center,transparent_28%,rgba(5,7,10,0.96)_42%)]" />
          <div className="absolute w-[56vh] h-[56vh] rounded-full border-2 border-amber-400/50 flex items-center justify-center">
            <div className="absolute inset-x-0 h-[1px] bg-black/75" />
            <div className="absolute inset-y-0 w-[1px] bg-black/75" />
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            <span className="absolute bottom-4 font-mono-tabular text-[11px] text-amber-400 bg-black/70 px-2 py-0.5 rounded">
              4.0X RECON OPTIC
            </span>
          </div>
        </div>
      )}

      {/* Right-Side Camera Rotation Touch Pad (unobtrusive invisible layer on right 55%) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="absolute top-0 right-0 bottom-0 left-[40%] pointer-events-auto touch-none"
        aria-label="Camera rotation area"
      />

      {/* Center Dynamic Crosshair & Hitmarker */}
      {!isSniperScoped && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative flex items-center justify-center">
            <div
              className={`w-1.5 h-1.5 rounded-full ${
                hud.targetInCrosshair ? 'bg-rose-500' : 'bg-white/90'
              }`}
            />
            {/* Top, Bottom, Left, Right ticks */}
            <div
              className={`absolute w-[2px] h-2.5 ${
                hud.targetInCrosshair ? 'bg-rose-400' : 'bg-white/80'
              }`}
              style={{ transform: `translateY(${-hud.crosshairSpread}px)` }}
            />
            <div
              className={`absolute w-[2px] h-2.5 ${
                hud.targetInCrosshair ? 'bg-rose-400' : 'bg-white/80'
              }`}
              style={{ transform: `translateY(${hud.crosshairSpread}px)` }}
            />
            <div
              className={`absolute h-[2px] w-2.5 ${
                hud.targetInCrosshair ? 'bg-rose-400' : 'bg-white/80'
              }`}
              style={{ transform: `translateX(${-hud.crosshairSpread}px)` }}
            />
            <div
              className={`absolute h-[2px] w-2.5 ${
                hud.targetInCrosshair ? 'bg-rose-400' : 'bg-white/80'
              }`}
              style={{ transform: `translateX(${hud.crosshairSpread}px)` }}
            />

            {/* Hitmarker X */}
            {hud.hitMarkerTimer > 0 && (
              <svg
                width="28"
                height="28"
                viewBox="0 0 28 28"
                className={hud.hitMarkerCrit ? 'text-amber-400' : 'text-white'}
              >
                <path
                  d="M4 4L10 10M24 4L18 10M4 24L10 18M24 24L18 18"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Top Notification Banner */}
      {hud.notificationText && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#0b0e12]/90 border border-amber-400/50 px-4 py-1.5 rounded-lg text-xs sm:text-sm font-display font-semibold tracking-wider text-amber-300 whitespace-nowrap">
          {hud.notificationText}
        </div>
      )}

      {/* TOP-LEFT: Health, Stamina & Mission Objective */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 max-w-[270px]">
        <div className="bg-[#0b0e12]/85 border border-white/12 rounded-xl px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-200 tracking-wide">ARMOR / HP</span>
            <span
              className={`font-mono-tabular font-bold ${
                healthPct <= 30 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {hud.health} / {hud.maxHealth}
            </span>
          </div>
          <div className="h-2 w-44 sm:w-52 bg-white/10 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                healthPct <= 30 ? 'bg-rose-500' : healthPct <= 60 ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              style={{ width: `${healthPct}%` }}
            />
          </div>
        </div>

        <div className="bg-[#0b0e12]/85 border border-white/12 rounded-xl px-3.5 py-2">
          <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-400">
            {hud.missionTitle}
          </div>
          <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 leading-snug">
            {hud.objectiveText}
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: Mini Tactical Radar, Score & Pause Button */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-start gap-2.5">
        <div className="bg-[#0b0e12]/85 border border-white/12 rounded-xl px-3 py-2 text-right">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
          <div className="font-mono-tabular text-sm sm:text-base font-bold text-white">
            {hud.score}
          </div>
          <div className="text-[10px] font-mono-tabular text-amber-400">
            Kills {hud.kills}
          </div>
        </div>

        {/* Mini Circular Tactical Radar */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#0b0e12]/90 border border-white/15 overflow-hidden">
          <div className="absolute inset-2 rounded-full border border-white/10" />
          <div className="absolute left-1/2 top-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
          {hud.radarBlips.map((b, idx) => (
            <div
              key={idx}
              className={`absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                b.kind === 'extract' ? 'bg-emerald-400 w-2.5 h-2.5' : 'bg-rose-500'
              }`}
              style={{
                left: `${50 + b.dx * 42}%`,
                top: `${50 + b.dz * 42}%`,
              }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onPause}
          aria-label="Pause Game"
          className="pointer-events-auto min-w-[44px] min-h-[44px] bg-[#0b0e12]/90 hover:bg-[#19202a] border border-white/15 rounded-xl flex items-center justify-center text-white cursor-pointer"
        >
          <Pause className="w-5 h-5" />
        </button>
      </div>

      {/* BOTTOM-LEFT: Virtual Movement Joystick */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0b0e12]/55 border-2 border-white/20 pointer-events-auto touch-none flex items-center justify-center"
        aria-label="Movement joystick"
      >
        <div
          className="w-12 h-12 rounded-full bg-amber-400/85 border-2 border-white/60 shadow-md"
          style={{
            transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
          }}
        />
      </div>

      {/* BOTTOM-CENTER: Weapon Selector & Ammo Counter */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto">
        {/* Ammo Counter + Reload Progress */}
        <div className="bg-[#0b0e12]/88 border border-white/12 rounded-xl px-4 py-1.5 flex items-center gap-4">
          <div className="text-left">
            <div className="text-[10px] font-mono-tabular uppercase text-amber-400">
              {activeSpec.name}
            </div>
            {hud.isReloading ? (
              <div className="w-28 h-2 bg-white/15 rounded-full overflow-hidden mt-1.5 mb-1">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            ) : (
              <div className="font-mono-tabular text-lg sm:text-xl font-bold text-white leading-tight">
                {activeAmmo.mag}
                <span className="text-xs sm:text-sm text-slate-400 font-normal">
                  {' '}
                  / {activeAmmo.reserve}
                </span>
              </div>
            )}
          </div>
          <WeaponSilhouette weapon={hud.activeWeapon} className="w-14 h-7 text-slate-200 hidden sm:block" />
        </div>

        {/* 4-Weapon Quick Switch Strip */}
        <div className="flex items-center gap-1 bg-[#0b0e12]/85 border border-white/12 rounded-xl p-1">
          {WEAPON_ORDER.map((wId, idx) => {
            const active = hud.activeWeapon === wId;
            return (
              <button
                key={wId}
                type="button"
                onClick={() => onSwitchWeapon(wId)}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-xs font-mono-tabular transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="opacity-70">{idx + 1}</span>
                <span>{WEAPONS[wId].code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM-RIGHT: Mobile Tactical Action Buttons (Fire, Aim, Reload, Jump, Crouch) */}
      <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 pointer-events-auto flex items-end gap-2.5">
        {/* Secondary Actions Column */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCrouch}
              aria-label="Crouch"
              className={`min-w-[46px] min-h-[46px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                hud.isCrouching
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-[#0b0e12]/85 text-slate-200 border-white/20 active:bg-white/20'
              }`}
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onJump}
              aria-label="Jump"
              className="min-w-[46px] min-h-[46px] rounded-full bg-[#0b0e12]/85 border border-white/20 text-slate-200 active:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReload}
              aria-label="Reload"
              className="min-w-[48px] min-h-[48px] rounded-full bg-[#0b0e12]/85 border border-white/20 text-slate-200 active:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <RotateCw className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onAimChange(!hud.isAiming)}
              aria-label="Aim Scope"
              className={`min-w-[52px] min-h-[52px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                hud.isAiming
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-[#0b0e12]/85 text-white border-white/25 active:bg-white/20'
              }`}
            >
              <Crosshair className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Primary Shoot Trigger */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            onFireChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onFireChange(false);
          }}
          onPointerCancel={() => onFireChange(false)}
          aria-label="Fire Weapon"
          className="w-[72px] h-[72px] rounded-full bg-rose-600/90 hover:bg-rose-500 active:scale-95 border-2 border-rose-300/80 text-white font-display font-bold text-xs tracking-wider uppercase flex flex-col items-center justify-center shadow-lg shadow-rose-900/40 touch-none cursor-pointer"
        >
          FIRE
        </button>
      </div>
    </div>
  );
};
