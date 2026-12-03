import { Volume2, VolumeX } from 'lucide-react';
import { LOADOUT_CLASSES, MAP_LIST, MODE_LIST, WEAPON_SPECS } from '../data/weapons';
import { BotDifficulty, GameModeId, GameSettings, LoadoutClassId, MapId } from '../types/game';
import { WeaponSilhouette } from './WeaponSilhouette';

interface LobbyOverlayProps {
  selectedMap: MapId;
  selectedMode: GameModeId;
  selectedClass: LoadoutClassId;
  settings: GameSettings;
  onSelectMap: (map: MapId) => void;
  onSelectMode: (mode: GameModeId) => void;
  onSelectClass: (cls: LoadoutClassId) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onDeploy: () => void;
}

const DIFFICULTIES: { id: BotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Recruit' },
  { id: 'normal', label: 'Veteran' },
  { id: 'hard', label: 'Apex' },
];

export function LobbyOverlay({
  selectedMap,
  selectedMode,
  selectedClass,
  settings,
  onSelectMap,
  onSelectMode,
  onSelectClass,
  onUpdateSettings,
  onDeploy,
}: LobbyOverlayProps) {
  const activeMap = MAP_LIST.find((m) => m.id === selectedMap) || MAP_LIST[0];
  const activeMode = MODE_LIST.find((m) => m.id === selectedMode) || MODE_LIST[0];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-8 pointer-events-none bg-gradient-to-t from-[#080b11]/90 via-[#080b11]/45 to-[#080b11]/70">
      {/* Top Bar: Clean 3-zone header */}
      <header className="flex items-center justify-between gap-8 max-w-6xl w-full mx-auto pointer-events-auto">
        <div className="font-display text-2xl md:text-3xl font-bold tracking-wider text-white whitespace-nowrap shrink-0">
          STRIKESHOT
        </div>

        <div className="hidden md:flex items-center gap-4 text-xs text-slate-300">
          <span>WASD Move</span>
          <span aria-hidden="true">·</span>
          <span>Shift Dash</span>
          <span aria-hidden="true">·</span>
          <span>Space Jump</span>
          <span aria-hidden="true">·</span>
          <span>Right-Click Aim</span>
          <span aria-hidden="true">·</span>
          <span>R Reload</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <input
            type="text"
            maxLength={14}
            value={settings.playerName}
            onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
            aria-label="Player Callsign"
            placeholder="Callsign"
            className="w-32 md:w-36 px-3 py-1.5 text-sm bg-[#121722]/95 border border-white/15 rounded-md text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            onClick={() => onUpdateSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-md bg-[#121722]/95 border border-white/15 text-slate-200 hover:border-amber-400/60 hover:text-white transition-colors cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Deployment Panel */}
      <main className="max-w-5xl w-full mx-auto my-auto pointer-events-auto bg-[#0d1119]/92 border border-white/12 rounded-xl p-5 md:p-7 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <div className="text-xs font-medium tracking-wider text-amber-400 uppercase mb-1">
              Tactical Arena Combat
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white">
              Choose Loadout & Arena
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {activeMap.name} · {activeMode.name} · {activeMode.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={onDeploy}
            className="font-display px-8 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-base tracking-wide transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-amber-500/20"
          >
            Deploy Into Match
          </button>
        </div>

        {/* Class Loadouts */}
        <section className="mt-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Combat Class
            </h2>
            <span className="text-xs text-slate-400">
              Includes P220 Tactical Sidearm (Key 2)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LOADOUT_CLASSES.map((cls) => {
              const weapon = WEAPON_SPECS[cls.primary];
              const active = selectedClass === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => onSelectClass(cls.id)}
                  className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    active
                      ? 'bg-amber-500/12 border-amber-400 text-white'
                      : 'bg-[#141a26]/90 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-bold tracking-wide">
                      {cls.label}
                    </span>
                    <span className="font-mono-num text-xs text-slate-400">
                      {cls.maxHealth} HP
                    </span>
                  </div>
                  <div className={`py-1 ${active ? 'text-amber-400' : 'text-slate-300'}`}>
                    <WeaponSilhouette weaponId={cls.primary} className="w-28 h-9" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">{weapon.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {weapon.damage} DMG · {weapon.magSize} Rd Mag
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Map, Mode, & Settings Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-5 pt-5 border-t border-white/10">
          {/* Maps */}
          <div className="lg:col-span-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2.5">
              Arena Map
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {MAP_LIST.map((m) => {
                const active = selectedMap === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMap(m.id)}
                    className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/10 border-amber-400 text-white'
                        : 'bg-[#141a26]/85 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{m.name}</span>
                      <span className="text-[11px] text-slate-400">{m.setting}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modes */}
          <div className="lg:col-span-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2.5">
              Game Mode
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {MODE_LIST.map((mode) => {
                const active = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectMode(mode.id)}
                    className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/10 border-amber-400 text-white'
                        : 'bg-[#141a26]/85 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-semibold text-xs whitespace-nowrap">{mode.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {mode.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty & Controls */}
          <div className="lg:col-span-3 flex flex-col justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Bot Skill
              </h2>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#141a26] border border-white/10 rounded-lg">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateSettings({ difficulty: d.id })}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      settings.difficulty === d.id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Mouse Sensitivity</span>
                <span className="font-mono-num text-amber-400">{settings.sensitivity.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={settings.sensitivity}
                onChange={(e) => onUpdateSettings({ sensitivity: parseFloat(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Field of View</span>
                <span className="font-mono-num text-amber-400">{settings.fov}°</span>
              </div>
              <input
                type="range"
                min={65}
                max={100}
                step={1}
                value={settings.fov}
                onChange={(e) => onUpdateSettings({ fov: parseInt(e.target.value, 10) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Quiet bottom keybind footer */}
      <footer className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Click Deploy to lock mouse cursor and enter combat</span>
        <span>1 / 2 Switch Weapons · Tab Scoreboard · Esc Pause</span>
      </footer>
    </div>
  );
}
