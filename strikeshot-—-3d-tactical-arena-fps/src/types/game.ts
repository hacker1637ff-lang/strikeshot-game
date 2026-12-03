export type WeaponId = 'ar47' | 'awp90' | 'mpx' | 'm870' | 'p220';

export type LoadoutClassId = 'assault' | 'sniper' | 'smg' | 'shotgun';

export type MapId = 'cargo' | 'sandstone' | 'factory';

export type GameModeId = 'ffa' | 'tdm' | 'kc' | 'practice';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export type MatchPhase = 'lobby' | 'playing' | 'paused' | 'dead' | 'ended';

export type TeamId = 'blue' | 'red' | 'none';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: string;
  auto: boolean;
  damage: number;
  headMultiplier: number;
  pellets: number;
  fireInterval: number;
  magSize: number;
  reserveSize: number;
  reloadTime: number;
  baseSpread: number;
  adsSpread: number;
  bloomPerShot: number;
  bloomMax: number;
  bloomDecay: number;
  recoilKick: number;
  adsFov: number;
  hasScopeOverlay: boolean;
  moveSpeedMult: number;
  range: number;
}

export interface LoadoutClass {
  id: LoadoutClassId;
  label: string;
  role: string;
  primary: WeaponId;
  secondary: WeaponId;
  maxHealth: number;
  speedBonus: number;
  accentHex: string;
}

export interface KillfeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  killerIsPlayer: boolean;
  victimIsPlayer: boolean;
  timestamp: number;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  team: TeamId;
  kills: number;
  deaths: number;
  score: number;
  isPlayer: boolean;
}

export interface DamageNumber {
  id: number;
  x: number;
  y: number;
  amount: number;
  headshot: boolean;
}

export interface RadarBlip {
  x: number;
  z: number;
  team: TeamId;
  isEnemy: boolean;
  firing: boolean;
}

export interface GameHudState {
  phase: MatchPhase;
  pointerLocked: boolean;
  health: number;
  maxHealth: number;
  stamina: number;
  weaponId: WeaponId;
  weaponName: string;
  activeSlot: 0 | 1;
  slots: { id: WeaponId; name: string; ammo: number; reserve: number }[];
  ammo: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  hasScopeOverlay: boolean;
  crosshairSpreadPx: number;
  hitmarkerActive: boolean;
  hitmarkerHeadshot: boolean;
  damageVignette: number;
  damageArcAngle: number | null;
  damageArcAlpha: number;
  matchTimeLeft: number;
  blueScore: number;
  redScore: number;
  targetScore: number;
  playerKills: number;
  playerDeaths: number;
  playerStreak: number;
  accuracyPct: number;
  headshotPct: number;
  respawnTimer: number;
  killedBy: string;
  killedByWeapon: string;
  winnerText: string;
  killfeed: KillfeedEntry[];
  scoreboard: ScoreboardEntry[];
  damageNumbers: DamageNumber[];
  radarBlips: RadarBlip[];
  playerYaw: number;
  playerPos: { x: number; z: number };
  bannerMessage: string | null;
}

export interface GameSettings {
  sensitivity: number;
  fov: number;
  volume: number;
  muted: boolean;
  difficulty: BotDifficulty;
  playerName: string;
}
