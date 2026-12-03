import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { LobbyOverlay } from './components/LobbyOverlay';
import { StrikeShotEngine } from './game/engine';
import { GameHudState, GameModeId, GameSettings, LoadoutClassId, MapId } from './types/game';

const INITIAL_HUD: GameHudState = {
  phase: 'lobby',
  pointerLocked: false,
  health: 220,
  maxHealth: 220,
  stamina: 100,
  weaponId: 'ar47',
  weaponName: 'AR-47 Vanguard',
  activeSlot: 0,
  slots: [
    { id: 'ar47', name: 'AR-47 Vanguard', ammo: 30, reserve: 120 },
    { id: 'p220', name: 'P220 Tactical', ammo: 14, reserve: 56 },
  ],
  ammo: 30,
  reserve: 120,
  reloading: false,
  reloadProgress: 0,
  isAds: false,
  hasScopeOverlay: false,
  crosshairSpreadPx: 8,
  hitmarkerActive: false,
  hitmarkerHeadshot: false,
  damageVignette: 0,
  damageArcAngle: null,
  damageArcAlpha: 0,
  matchTimeLeft: 180,
  blueScore: 0,
  redScore: 0,
  targetScore: 25,
  playerKills: 0,
  playerDeaths: 0,
  playerStreak: 0,
  accuracyPct: 0,
  headshotPct: 0,
  respawnTimer: 0,
  killedBy: '',
  killedByWeapon: '',
  winnerText: '',
  killfeed: [],
  scoreboard: [],
  damageNumbers: [],
  radarBlips: [],
  playerYaw: 0,
  playerPos: { x: 0, z: 0 },
  bannerMessage: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StrikeShotEngine | null>(null);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [selectedMap, setSelectedMap] = useState<MapId>('cargo');
  const [selectedMode, setSelectedMode] = useState<GameModeId>('ffa');
  const [selectedClass, setSelectedClass] = useState<LoadoutClassId>('assault');
  const [contextLost, setContextLost] = useState(false);
  const [settings, setSettings] = useState<GameSettings>({
    sensitivity: 1.0,
    fov: 76,
    volume: 0.65,
    muted: false,
    difficulty: 'normal',
    playerName: 'Striker',
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new StrikeShotEngine(
      el,
      (nextHud) => setHud(nextHud),
      (lost) => setContextLost(lost)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMap = (map: MapId) => {
    setSelectedMap(map);
    engineRef.current?.previewMap(map);
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(next);
      return next;
    });
  };

  const handleDeploy = () => {
    engineRef.current?.startMatch(selectedMap, selectedMode, selectedClass, settings.difficulty);
  };

  const handleChangeClass = (cls: LoadoutClassId) => {
    setSelectedClass(cls);
    engineRef.current?.changeClassInMatch(cls);
  };

  return (
    <div className="relative w-full h-full bg-[#0b0e14] overflow-hidden">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e14]/95 text-center p-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Graphics Context Interrupted</h2>
            <p className="text-sm text-slate-400 mt-2">
              Restoring 3D rendering context automatically.
            </p>
          </div>
        </div>
      )}

      {hud.phase === 'lobby' ? (
        <LobbyOverlay
          selectedMap={selectedMap}
          selectedMode={selectedMode}
          selectedClass={selectedClass}
          settings={settings}
          onSelectMap={handleSelectMap}
          onSelectMode={setSelectedMode}
          onSelectClass={setSelectedClass}
          onUpdateSettings={handleUpdateSettings}
          onDeploy={handleDeploy}
        />
      ) : (
        <GameHUD
          hud={hud}
          modeId={selectedMode}
          selectedClass={selectedClass}
          settings={settings}
          onResume={() => engineRef.current?.resumeMatch()}
          onChangeClass={handleChangeClass}
          onUpdateSettings={handleUpdateSettings}
          onRestartMatch={handleDeploy}
          onExitToLobby={() => engineRef.current?.returnToLobby()}
        />
      )}
    </div>
  );
}
