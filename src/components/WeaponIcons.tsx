import React from 'react';
import { WeaponId } from '../types/game';

export const WeaponSilhouette: React.FC<{ weapon: WeaponId; className?: string }> = ({
  weapon,
  className = 'w-14 h-7',
}) => {
  if (weapon === 'assault') {
    return (
      <svg viewBox="0 0 120 44" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 21H22L28 16H48L51 12H66L68 16H88V18H112V22H88V24H71L66 36H58L61 24H48L43 34H36L39 24H25L12 31H6V21H8Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (weapon === 'sniper') {
    return (
      <svg viewBox="0 0 140 44" fill="none" className={className} aria-hidden="true">
        <path
          d="M6 22H24L30 18H44V12H74V18H92V19H134V22H92V24H66V31H56V24H44L39 34H32L35 24H22L10 31H6V22Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (weapon === 'shotgun') {
    return (
      <svg viewBox="0 0 120 44" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 25L24 19H50L54 16H112V20H88V24H60L54 27H40L28 34H10L8 25Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 44" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 14H56V21H68V25H54V23H42L36 37H25L29 23H16L14 14Z"
        fill="currentColor"
      />
    </svg>
  );
};
