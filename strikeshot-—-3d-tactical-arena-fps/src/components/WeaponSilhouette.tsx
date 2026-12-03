import { WeaponId } from '../types/game';

interface Props {
  weaponId: WeaponId;
  className?: string;
}

export function WeaponSilhouette({ weaponId, className = 'w-28 h-10' }: Props) {
  if (weaponId === 'awp90') {
    return (
      <svg viewBox="0 0 180 56" fill="none" className={className} aria-hidden="true">
        <rect x="44" y="21" width="66" height="9" rx="1.5" fill="currentColor" />
        <rect x="110" y="22.5" width="46" height="4" fill="currentColor" opacity="0.9" />
        <rect x="154" y="21" width="18" height="7" rx="1" fill="currentColor" />
        <rect x="58" y="11" width="44" height="6.5" rx="2" fill="currentColor" opacity="0.85" />
        <rect x="68" y="17.5" width="4" height="4" fill="currentColor" />
        <rect x="90" y="17.5" width="4" height="4" fill="currentColor" />
        <path d="M12 24 L44 21 L44 31 L20 35 L10 35 Z" fill="currentColor" opacity="0.9" />
        <rect x="74" y="30" width="14" height="12" rx="1" fill="currentColor" opacity="0.8" />
        <path d="M52 30 L60 30 L56 44 L48 44 Z" fill="currentColor" />
      </svg>
    );
  }

  if (weaponId === 'mpx') {
    return (
      <svg viewBox="0 0 180 56" fill="none" className={className} aria-hidden="true">
        <rect x="48" y="19" width="66" height="12" rx="2" fill="currentColor" />
        <rect x="114" y="21.5" width="22" height="6" fill="currentColor" opacity="0.9" />
        <rect x="72" y="12" width="18" height="6" rx="1" fill="currentColor" opacity="0.8" />
        <path d="M22 22 L48 20 L48 29 L22 30 Z" fill="currentColor" opacity="0.8" />
        <path d="M58 31 L67 31 L62 46 L53 46 Z" fill="currentColor" />
        <path d="M88 31 L97 31 L93 49 L84 49 Z" fill="currentColor" opacity="0.85" />
      </svg>
    );
  }

  if (weaponId === 'm870') {
    return (
      <svg viewBox="0 0 180 56" fill="none" className={className} aria-hidden="true">
        <rect x="52" y="20" width="44" height="11" rx="1.5" fill="currentColor" />
        <rect x="96" y="20" width="62" height="5" fill="currentColor" />
        <rect x="96" y="26.5" width="52" height="4" fill="currentColor" opacity="0.8" />
        <rect x="106" y="25" width="26" height="8" rx="1.5" fill="currentColor" opacity="0.92" />
        <path d="M14 28 L52 21 L52 31 L20 39 L12 37 Z" fill="currentColor" opacity="0.9" />
      </svg>
    );
  }

  // ar47 default
  return (
    <svg viewBox="0 0 180 56" fill="none" className={className} aria-hidden="true">
      <rect x="46" y="20" width="76" height="10" rx="1.5" fill="currentColor" />
      <rect x="122" y="22" width="32" height="4.5" fill="currentColor" opacity="0.9" />
      <rect x="154" y="21" width="10" height="6.5" rx="1" fill="currentColor" />
      <rect x="68" y="13" width="22" height="6" rx="1" fill="currentColor" opacity="0.85" />
      <path d="M14 22 L46 21 L46 30 L14 34 Z" fill="currentColor" opacity="0.88" />
      <path d="M56 30 L64 30 L59 45 L51 45 Z" fill="currentColor" />
      <path d="M84 30 L94 30 L98 47 L88 47 Z" fill="currentColor" opacity="0.85" />
    </svg>
  );
}
