import { useEffect, useState } from 'react';
import { Crosshair, RotateCcw, Shield, Skull } from 'lucide-react';
import { LOADOUT_CLASSES } from '../data/weapons';
import { GameHudState, GameModeId, GameSettings, LoadoutClassId } from '../types/game';

interface GameHUDProps {
  hud: GameHudState;
  modeId: GameModeId;
  selectedClass: LoadoutClassId;
  settings: GameSettings;
  onResume: () => void;
  onChangeClass: (cls: LoadoutClassId) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onRestartMatch: () => void;
  onExitToLobby: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function GameHUD({
  hud,
  modeId,
  selectedClass,
  settings,
  onResume,
  onChangeClass,
  onUpdateSettings,
  onRestartMatch,
  onExitToLobby,
}: GameHUDProps) {
  const [showScoreboard, setShowScoreboard] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Tab' && (hud.phase === 'playing' || hud.phase === 'dead')) {
        e.preventDefault();
        setShowScoreboard(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        setShowScoreboard(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [hud.phase]);

  const isPlaying = hud.phase === 'playing';
  const showScope = isPlaying && hud.isAds && hud.hasScopeOverlay;
  const isTeamMode = modeId === 'tdm' || modeId === 'kc';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Damage Vignette */}
      {hud.damageVignette > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 140px 36px rgba(220, 38, 38, ${hud.damageVignette * 0.65})`,
          }}
        />
      )}

      {/* Directional Hit Arc */}
      {hud.damageArcAlpha > 0.02 && hud.damageArcAngle !== null && (
        <div
          className="fixed left-1/2 top-1/2 w-44 h-44 -ml-22 -mt-22 rounded-full border-4 border-transparent border-t-red-500 pointer-events-none"
          style={{
            opacity: hud.damageArcAlpha,
            transform: `rotate(${hud.damageArcAngle}deg)`,
          }}
        />
      )}

      {/* Sniper 4x Scope Overlay */}
      {showScope && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 28%, rgba(5, 8, 12, 0.96) 36%, rgba(5, 8, 12, 0.99) 100%)',
            }}
          />
          <div className="fixed inset-y-0 left-1/2 w-px bg-white/45" />
          <div className="fixed inset-x-0 top-1/2 h-px bg-white/45" />
          <div className="fixed left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-red-500" />
        </div>
      )}

      {/* Dynamic Crosshair + Hitmarker */}
      {isPlaying && !showScope && (
        <div className="fixed left-1/2 top-1/2 pointer-events-none">
          <div className="w-1 h-1 -ml-0.5 -mt-0.5 rounded-full bg-white shadow" />
          <div
            className="absolute left-[-1px] w-[2px] h-[7px] bg-white shadow"
            style={{ bottom: `${hud.crosshairSpreadPx}px` }}
          />
          <div
            className="absolute left-[-1px] w-[2px] h-[7px] bg-white shadow"
            style={{ top: `${hud.crosshairSpreadPx}px` }}
          />
          <div
            className="absolute top-[-1px] h-[2px] w-[7px] bg-white shadow"
            style={{ right: `${hud.crosshairSpreadPx}px` }}
          />
          <div
            className="absolute top-[-1px] h-[2px] w-[7px] bg-white shadow"
            style={{ left: `${hud.crosshairSpreadPx}px` }}
          />

          {hud.hitmarkerActive && (
            <div className="absolute left-0 top-0">
              {[
                'translate(-8px, -9px) rotate(-45deg)',
                'translate(6px, -9px) rotate(45deg)',
                'translate(-8px, 5px) rotate(45deg)',
                'translate(6px, 5px) rotate(-45deg)',
              ].map((tf, i) => (
                <span
                  key={i}
                  className={`absolute w-[2px] h-[10px] ${
                    hud.hitmarkerHeadshot ? 'bg-red-500' : 'bg-white'
                  }`}
                  style={{ transform: tf }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Damage Numbers */}
      {hud.damageNumbers.map((dn) => (
        <div
          key={dn.id}
          className={`fixed font-display font-bold pointer-events-none animate-damage-float ${
            dn.headshot ? 'text-xl text-red-400' : 'text-base text-amber-300'
          }`}
          style={{ left: dn.x, top: dn.y, textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}
        >
          {dn.amount}
          {dn.headshot ? '!' : ''}
        </div>
      ))}

      {/* Top-Left Tactical Radar */}
      {(isPlaying || hud.phase === 'dead') && (
        <div className="fixed top-4 left-4 w-32 h-32 rounded-full bg-[#0b0f17]/80 border border-white/15 overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-20 h-20 rounded-full border border-white/10" />
            <div className="w-2 h-2 rounded-full bg-amber-400 z-10" />
          </div>
          {hud.radarBlips.map((blip, idx) => {
            const dx = blip.x - hud.playerPos.x;
            const dz = blip.z - hud.playerPos.z;
            // Rotate relative to playerYaw
            const cos = Math.cos(hud.playerYaw);
            const sin = Math.sin(hud.playerYaw);
            const rx = dx * cos - dz * sin;
            const rz = dx * sin + dz * cos;
            const scale = 1.45;
            const px = Math.max(-54, Math.min(54, rx * scale));
            const py = Math.max(-54, Math.min(54, rz * scale));
            return (
              <div
                key={idx}
                className={`absolute w-2 h-2 -ml-1 -mt-1 rounded-full ${
                  blip.isEnemy ? 'bg-red-500' : 'bg-sky-400'
                }`}
                style={{ left: 64 + px, top: 64 + py }}
              />
            );
          })}
        </div>
      )}

      {/* Top-Center Match Score & Clock */}
      {(isPlaying || hud.phase === 'dead') && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 flex items-center gap-4 px-5 py-2 rounded-lg bg-[#0b0f17]/85 border border-white/12">
          {modeId === 'practice' ? (
            <div className="flex items-center gap-4 text-xs font-medium text-slate-200">
              <span>AIM RANGE</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-amber-400">{hud.playerKills} Hits</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{hud.accuracyPct}% Acc</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-sky-400">
                  {isTeamMode ? 'BLUE' : 'YOU'}
                </span>
                <span className="font-mono-num text-xl font-bold text-white">
                  {isTeamMode ? hud.blueScore : hud.playerKills}
                </span>
              </div>
              <div className="px-3 py-0.5 rounded bg-white/8 font-mono-num text-sm font-bold text-amber-400">
                {formatClock(hud.matchTimeLeft)}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xl font-bold text-white">
                  {hud.redScore}
                </span>
                <span className="text-xs font-semibold text-red-400">
                  {isTeamMode ? 'RED' : 'TOP BOT'}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Center Match Banner */}
      {hud.bannerMessage && isPlaying && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded bg-[#0b0f17]/88 border border-amber-400/50 font-display text-sm font-bold tracking-widest text-amber-300">
          {hud.bannerMessage}
        </div>
      )}

      {/* Top-Right Killfeed */}
      <div className="fixed top-4 right-4 flex flex-col items-end gap-1.5">
        {hud.killfeed.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-2 px-3 py-1 rounded bg-[#0b0f17]/82 border border-white/10 text-xs"
          >
            <span className={item.killerIsPlayer ? 'font-bold text-amber-400' : 'text-slate-200'}>
              {item.killer}
            </span>
            <span className="text-slate-400">{item.weapon}</span>
            {item.headshot && <Crosshair className="w-3.5 h-3.5 text-red-400" />}
            <span className={item.victimIsPlayer ? 'font-bold text-red-400' : 'text-slate-300'}>
              {item.victim}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom-Left Health & Dash Stamina */}
      {(isPlaying || hud.phase === 'dead') && (
        <div className="fixed left-5 bottom-5 w-64 p-3.5 rounded-lg bg-[#0b0f17]/85 border border-white/12">
          <div className="flex items-baseline justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>ARMOR & HP</span>
            </div>
            <span className="font-mono-num text-2xl font-bold text-white">
              {hud.health}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mb-2.5">
            <div
              className={`h-full transition-all duration-100 ${
                hud.health / Math.max(1, hud.maxHealth) > 0.35 ? 'bg-emerald-400' : 'bg-red-500'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Dash Stamina (Shift)</span>
            <span className="font-mono-num">{hud.stamina}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{ width: `${hud.stamina}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Right Weapon & Ammo */}
      {(isPlaying || hud.phase === 'dead') && (
        <div className="fixed right-5 bottom-5 p-3.5 rounded-lg bg-[#0b0f17]/85 border border-white/12 text-right min-w-56">
          <div className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
            {hud.weaponName}
          </div>
          {hud.reloading ? (
            <div className="my-2">
              <div className="text-xs font-semibold text-slate-200 mb-1">RELOADING...</div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.min(100, hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-baseline justify-end gap-1.5 my-1">
              <span className="font-mono-num text-3xl font-bold text-white">{hud.ammo}</span>
              <span className="font-mono-num text-sm text-slate-400">/ {hud.reserve}</span>
            </div>
          )}
          <div className="flex items-center justify-end gap-3 text-[11px] text-slate-400 mt-1">
            {hud.slots.map((s, idx) => (
              <span
                key={s.id}
                className={hud.activeSlot === idx ? 'text-white font-semibold' : 'text-slate-500'}
              >
                {idx + 1}. {s.name.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Death / Respawn Overlay */}
      {hud.phase === 'dead' && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#080b11]/72">
          <div className="text-center px-8 py-6 rounded-xl bg-[#0d1119]/95 border border-red-500/40">
            <div className="flex items-center justify-center gap-2 text-red-400 text-xs font-semibold uppercase tracking-widest mb-2">
              <Skull className="w-4 h-4" />
              <span>Eliminated</span>
            </div>
            <div className="font-display text-2xl font-bold text-white">
              Eliminated by {hud.killedBy}
            </div>
            <div className="text-xs text-slate-400 mt-1">{hud.killedByWeapon}</div>
            <div className="font-mono-num text-4xl font-bold text-amber-400 mt-4">
              {hud.respawnTimer.toFixed(1)}s
            </div>
            <div className="text-xs text-slate-400 mt-1">Deploying back into arena...</div>
          </div>
        </div>
      )}

      {/* Tab Scoreboard Overlay */}
      {showScoreboard && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#080b11]/65 z-30">
          <div className="w-full max-w-lg rounded-xl bg-[#0d1119]/95 border border-white/15 p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                Match Standings
              </h2>
              <span className="text-xs text-slate-400">
                K {hud.playerKills} · D {hud.playerDeaths} · {hud.accuracyPct}% Acc
              </span>
            </div>
            <div className="grid grid-cols-12 text-[11px] uppercase tracking-wider text-slate-400 pb-2">
              <span className="col-span-6">Combatant</span>
              <span className="col-span-2 text-right">Kills</span>
              <span className="col-span-2 text-right">Deaths</span>
              <span className="col-span-2 text-right">Score</span>
            </div>
            <div className="flex flex-col gap-1">
              {hud.scoreboard.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 items-center px-2.5 py-1.5 rounded text-sm ${
                    row.isPlayer
                      ? 'bg-amber-500/15 text-amber-300 font-semibold'
                      : 'text-slate-200'
                  }`}
                >
                  <span className="col-span-6 truncate">
                    {row.name}
                    {row.team !== 'none' && (
                      <span
                        className={`ml-2 text-[10px] uppercase ${
                          row.team === 'blue' ? 'text-sky-400' : 'text-red-400'
                        }`}
                      >
                        {row.team}
                      </span>
                    )}
                  </span>
                  <span className="col-span-2 text-right font-mono-num">{row.kills}</span>
                  <span className="col-span-2 text-right font-mono-num">{row.deaths}</span>
                  <span className="col-span-2 text-right font-mono-num">{row.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pause Menu Overlay (pointer unlocked) */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#080b11]/78 pointer-events-auto p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0d1119]/96 border border-white/15 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Match Paused</h2>
            <p className="text-xs text-slate-400 mt-1">
              Click Resume to lock cursor and continue fighting
            </p>

            <div className="mt-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Switch Class
              </div>
              <div className="grid grid-cols-2 gap-2">
                {LOADOUT_CLASSES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onChangeClass(c.id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                      selectedClass === c.id
                        ? 'bg-amber-500/15 border-amber-400 text-white font-semibold'
                        : 'bg-[#141a26] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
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
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Volume</span>
                  <span className="font-mono-num text-amber-400">
                    {settings.muted ? 'Muted' : `${Math.round(settings.volume * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) =>
                    onUpdateSettings({ volume: parseFloat(e.target.value), muted: false })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2.5 mt-6">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer"
              >
                Resume Match
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="w-full py-2.5 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-white/10 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Ended / Summary Overlay */}
      {hud.phase === 'ended' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#080b11]/82 pointer-events-auto p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#0d1119]/96 border border-white/15 p-6 shadow-2xl">
            <div className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Match Complete
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-1">
              {hud.winnerText}
            </h2>

            <div className="grid grid-cols-4 gap-3 my-5 p-3.5 rounded-lg bg-[#141a26] border border-white/10 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Kills</div>
                <div className="font-mono-num text-xl font-bold text-white">{hud.playerKills}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Deaths</div>
                <div className="font-mono-num text-xl font-bold text-white">{hud.playerDeaths}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Accuracy</div>
                <div className="font-mono-num text-xl font-bold text-amber-400">
                  {hud.accuracyPct}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Headshots</div>
                <div className="font-mono-num text-xl font-bold text-red-400">
                  {hud.headshotPct}%
                </div>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-white/8 mb-5">
              {hud.scoreboard.slice(0, 6).map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between py-1.5 text-xs ${
                    row.isPlayer ? 'text-amber-300 font-semibold' : 'text-slate-300'
                  }`}
                >
                  <span>{row.name}</span>
                  <span className="font-mono-num">
                    {row.kills} K · {row.deaths} D · {row.score} PTS
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onRestartMatch}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="flex-1 py-2.5 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-white/10 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
