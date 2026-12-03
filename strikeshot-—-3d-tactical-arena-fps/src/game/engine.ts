import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import { CLASS_BY_ID, MODE_LIST, WEAPON_SPECS } from '../data/weapons';
import {
  BotDifficulty,
  DamageNumber,
  GameHudState,
  GameModeId,
  GameSettings,
  KillfeedEntry,
  LoadoutClassId,
  MapId,
  MatchPhase,
  RadarBlip,
  ScoreboardEntry,
  TeamId,
  WeaponId,
} from '../types/game';
import { ArenaData, buildArena, BoxCollider } from './maps';
import { buildDogTagMesh, buildSoldierRig, buildWeaponViewModel, SoldierRig, WeaponViewModel } from './models';
import { createTextureBundle, TextureBundle } from './textures';

const BOT_NAMES = ['Kestrel', 'Viper', 'Nomad', 'Atlas', 'Cobalt', 'Rook', 'Riptide', 'Mirage', 'Talon'];

// Reusable module-scope math helpers to avoid per-frame GC
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface WeaponSlotState {
  id: WeaponId;
  ammo: number;
  reserve: number;
}

interface BotActor {
  id: string;
  name: string;
  team: TeamId;
  weaponId: WeaponId;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  score: number;
  rig: SoldierRig;
  waypointIdx: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  reactionTimer: number;
  walkPhase: number;
  firingFlashTimer: number;
  deathTilt: number;
  practiceOrigin: THREE.Vector3;
  practicePhase: number;
}

interface TracerFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkFX {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface DogTagItem {
  id: number;
  team: TeamId;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
}

export class StrikeShotEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: GameHudState) => void;
  private onContextLostChange?: (lost: boolean) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTexture: THREE.Texture;
  private textures: TextureBundle;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private arena: ArenaData | null = null;
  private currentMapId: MapId = 'cargo';
  private currentModeId: GameModeId = 'ffa';
  private currentClassId: LoadoutClassId = 'assault';
  private settings: GameSettings = {
    sensitivity: 1.0,
    fov: 76,
    volume: 0.65,
    muted: false,
    difficulty: 'normal',
    playerName: 'Striker',
  };

  private phase: MatchPhase = 'lobby';
  private pointerLocked = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private orbitAngle = 0;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 20);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private grounded = true;
  private playerHealth = 220;
  private playerMaxHealth = 220;
  private timeSinceLastDamage = 99;
  private stamina = 100;
  private dashTimer = 0;
  private dashCooldown = 0;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerScore = 0;
  private playerStreak = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private headshots = 0;
  private respawnTimer = 0;
  private killedBy = '';
  private killedByWeapon = '';
  private footstepTimer = 0;

  // Weapons & viewmodel
  private slots: [WeaponSlotState, WeaponSlotState] = [
    { id: 'ar47', ammo: 30, reserve: 120 },
    { id: 'p220', ammo: 14, reserve: 56 },
  ];
  private activeSlot: 0 | 1 = 0;
  private viewModel: WeaponViewModel | null = null;
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private bloom = 0;
  private recoilPitch = 0;
  private recoilZ = 0;
  private muzzleFlashTimer = 0;
  private isAds = false;
  private mouseDownLeft = false;
  private triggerReleased = true;
  private bobPhase = 0;
  private currentFov = 76;

  // Match state
  private matchTimeLeft = 180;
  private targetScore = 25;
  private blueScore = 0;
  private redScore = 0;
  private winnerText = '';
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  // FX & HUD Feedback
  private bots: BotActor[] = [];
  private tracers: TracerFX[] = [];
  private sparks: SparkFX[] = [];
  private dogTags: DogTagItem[] = [];
  private killfeed: KillfeedEntry[] = [];
  private damageNumbers: DamageNumber[] = [];
  private nextId = 1;
  private hitmarkerTimer = 0;
  private hitmarkerHeadshot = false;
  private damageVignette = 0;
  private damageArcAngle: number | null = null;
  private damageArcAlpha = 0;
  private hudSyncAccum = 0;

  // Input
  private keys: Record<string, boolean> = {};

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: GameHudState) => void,
    onContextLostChange?: (lost: boolean) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostChange = onContextLostChange;

    this.isSoftwareGl = StrikeShotEngine.detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.08,
      260
    );
    this.scene.add(this.camera);

    // Mandatory studio environment reflection
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;

    // Warm key + cool sky/ground hemisphere rig
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f372f, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.keyLight.position.set(42, 64, 34);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 180;
    const d = 56;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.48);
    rimLight.position.set(-40, 32, -45);
    this.scene.add(rimLight);

    this.textures = createTextureBundle(this.renderer.capabilities.getMaxAnisotropy());

    this.loadMap('cargo');
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.scheduleNextTick();
  }

  private static detectSoftwareGl(): boolean {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param));
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebglLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebglRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebglLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebglRestored);
  }

  private onWebglLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLostChange?.(true);
  };

  private onWebglRestored = (): void => {
    this.onContextLostChange?.(false);
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing' || this.pointerLocked) {
      e.preventDefault();
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (!locked && this.phase === 'playing') {
      this.phase = 'paused';
      this.isAds = false;
      this.mouseDownLeft = false;
      Object.keys(this.keys).forEach((k) => {
        this.keys[k] = false;
      });
    } else if (locked && this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.emitHud();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    this.keys[e.code] = true;

    if (e.code === 'KeyR') {
      this.startReload();
    } else if (e.code === 'Digit1') {
      this.switchSlot(0);
    } else if (e.code === 'Digit2') {
      this.switchSlot(1);
    } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
      this.switchSlot(this.activeSlot === 0 ? 1 : 0);
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.tryDash();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked || this.phase !== 'playing') return;
    const sens = 0.0021 * this.settings.sensitivity * (this.isAds ? 0.52 : 1.0);
    this.playerYaw -= e.movementX * sens;
    this.playerPitch -= e.movementY * sens;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch, -Math.PI * 0.47, Math.PI * 0.47);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.triggerReleased = true;
    } else if (e.button === 2) {
      this.isAds = false;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) > 4) {
      this.switchSlot(this.activeSlot === 0 ? 1 : 0);
    }
  };

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Ignore pointer lock rejection in restricted contexts
    }
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    soundEngine.setConfig(this.settings.volume, this.settings.muted);
    if (!this.isAds && this.dashTimer <= 0) {
      this.currentFov = this.settings.fov;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
    this.emitHud();
  }

  public previewMap(mapId: MapId): void {
    if (this.currentMapId === mapId && this.arena) return;
    this.loadMap(mapId);
    this.emitHud();
  }

  public startMatch(mapId: MapId, modeId: GameModeId, classId: LoadoutClassId, difficulty: BotDifficulty): void {
    this.currentModeId = modeId;
    this.currentClassId = classId;
    this.settings.difficulty = difficulty;
    if (this.currentMapId !== mapId || !this.arena) {
      this.loadMap(mapId);
    }
    this.clearFxAndTags();
    this.clearBots();

    const modeMeta = MODE_LIST.find((m) => m.id === modeId) || MODE_LIST[0];
    this.matchTimeLeft = modeMeta.duration;
    this.targetScore = modeMeta.target;
    this.blueScore = 0;
    this.redScore = 0;
    this.winnerText = '';
    this.killfeed = [];
    this.damageNumbers = [];
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerScore = 0;
    this.playerStreak = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;

    this.setupPlayerLoadout(classId);
    this.spawnPlayer();
    this.spawnBotsForMode(modeId);

    this.phase = 'playing';
    this.showBanner(modeMeta.name.toUpperCase(), 2.4);
    this.requestPointerLock();
    this.emitHud();
  }

  public resumeMatch(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.requestPointerLock();
      this.emitHud();
    }
  }

  public changeClassInMatch(classId: LoadoutClassId): void {
    this.currentClassId = classId;
    this.setupPlayerLoadout(classId);
    this.emitHud();
  }

  public returnToLobby(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.phase = 'lobby';
    this.isAds = false;
    this.mouseDownLeft = false;
    this.clearViewModel();
    this.clearFxAndTags();
    this.clearBots();
    this.emitHud();
  }

  private loadMap(mapId: MapId): void {
    this.currentMapId = mapId;
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.dispose();
    }
    this.arena = buildArena(mapId, this.textures, this.isSoftwareGl);
    this.scene.add(this.arena.group);
    this.scene.background = new THREE.Color(this.arena.skyColor);
    this.scene.fog = new THREE.FogExp2(this.arena.skyColor, this.arena.fogDensity);

    if (mapId === 'factory') {
      this.keyLight.color.setHex(0xffd08a);
      this.keyLight.intensity = 1.45;
      this.hemiLight.color.setHex(0x526588);
      this.hemiLight.groundColor.setHex(0x1f1914);
      this.hemiLight.intensity = 0.78;
    } else if (mapId === 'sandstone') {
      this.keyLight.color.setHex(0xffe7bd);
      this.keyLight.intensity = 2.05;
      this.hemiLight.color.setHex(0xffe9cc);
      this.hemiLight.groundColor.setHex(0x6b5235);
      this.hemiLight.intensity = 0.72;
    } else {
      this.keyLight.color.setHex(0xfff4df);
      this.keyLight.intensity = 1.9;
      this.hemiLight.color.setHex(0xcbe2fa);
      this.hemiLight.groundColor.setHex(0x3a404a);
      this.hemiLight.intensity = 0.76;
    }
  }

  private setupPlayerLoadout(classId: LoadoutClassId): void {
    const cls = CLASS_BY_ID[classId];
    const pSpec = WEAPON_SPECS[cls.primary];
    const sSpec = WEAPON_SPECS[cls.secondary];
    this.playerMaxHealth = cls.maxHealth;
    this.playerHealth = cls.maxHealth;
    this.slots = [
      { id: cls.primary, ammo: pSpec.magSize, reserve: pSpec.reserveSize },
      { id: cls.secondary, ammo: sSpec.magSize, reserve: sSpec.reserveSize },
    ];
    this.activeSlot = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.bloom = 0;
    this.buildActiveViewModel();
  }

  private clearViewModel(): void {
    if (this.viewModel) {
      this.camera.remove(this.viewModel.root);
      this.viewModel.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.viewModel = null;
    }
  }

  private buildActiveViewModel(): void {
    this.clearViewModel();
    const spec = this.getActiveSpec();
    this.viewModel = buildWeaponViewModel(spec.id);
    this.camera.add(this.viewModel.root);
  }

  private getActiveSlot(): WeaponSlotState {
    return this.slots[this.activeSlot];
  }

  private getActiveSpec() {
    return WEAPON_SPECS[this.slots[this.activeSlot].id];
  }

  private switchSlot(slot: 0 | 1): void {
    if (this.activeSlot === slot || this.phase !== 'playing') return;
    this.activeSlot = slot;
    this.reloading = false;
    this.reloadTimer = 0;
    this.isAds = false;
    this.bloom = 0;
    this.fireCooldown = 0.16;
    this.buildActiveViewModel();
  }

  private startReload(): void {
    if (this.reloading) return;
    const slot = this.getActiveSlot();
    const spec = this.getActiveSpec();
    if (slot.ammo >= spec.magSize || slot.reserve <= 0) return;
    this.reloading = true;
    this.isAds = false;
    this.reloadTimer = spec.reloadTime;
    soundEngine.playReload();
  }

  private tryDash(): void {
    if (this.dashCooldown > 0 || this.stamina < 32 || this.phase !== 'playing') return;
    this.stamina -= 34;
    this.dashTimer = 0.22;
    this.dashCooldown = 0.85;
    soundEngine.playDash();

    // Compute dash direction from WASD or forward
    const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const wish = new THREE.Vector3();
    if (this.keys['KeyW']) wish.add(fwd);
    if (this.keys['KeyS']) wish.sub(fwd);
    if (this.keys['KeyD']) wish.add(right);
    if (this.keys['KeyA']) wish.sub(right);
    if (wish.lengthSq() < 0.01) wish.copy(fwd);
    wish.normalize();
    this.playerVel.x = wish.x * 19.5;
    this.playerVel.z = wish.z * 19.5;
  }

  private spawnPlayer(): void {
    if (!this.arena) return;
    const isTeamMode = this.currentModeId === 'tdm' || this.currentModeId === 'kc';
    const candidates = isTeamMode
      ? this.arena.spawnPoints.filter((s) => s.team === 'blue')
      : this.arena.spawnPoints;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || this.arena.spawnPoints[0];

    this.playerPos.set(pick.x, pick.y, pick.z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = pick.yaw;
    this.playerPitch = 0;
    this.playerHealth = this.playerMaxHealth;
    this.timeSinceLastDamage = 99;
    this.stamina = 100;
    this.grounded = true;
    this.reloading = false;
    this.isAds = false;
    this.slots.forEach((s) => {
      const sp = WEAPON_SPECS[s.id];
      s.ammo = sp.magSize;
      s.reserve = sp.reserveSize;
    });
    if (this.viewModel) this.viewModel.root.visible = true;
  }

  private clearBots(): void {
    this.bots.forEach((b) => {
      this.scene.remove(b.rig.root);
      b.rig.dispose();
    });
    this.bots = [];
  }

  private clearFxAndTags(): void {
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    });
    this.tracers = [];
    this.sparks.forEach((s) => {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    });
    this.sparks = [];
    this.dogTags.forEach((d) => {
      this.scene.remove(d.mesh);
      d.mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    });
    this.dogTags = [];
  }

  private spawnBotsForMode(modeId: GameModeId): void {
    if (!this.arena) return;
    const isPractice = modeId === 'practice';
    const isTeam = modeId === 'tdm' || modeId === 'kc';
    const count = isPractice ? 6 : 7;
    const weapons: WeaponId[] = ['ar47', 'mpx', 'm870', 'awp90'];

    for (let i = 0; i < count; i++) {
      const team: TeamId = isPractice
        ? 'red'
        : isTeam
          ? i < 3
            ? 'blue'
            : 'red'
          : 'red';

      const rig = buildSoldierRig(team, isPractice);
      const wpIdx = (i * 2 + 1) % this.arena.waypoints.length;
      const startWp = this.arena.waypoints[wpIdx];

      const bot: BotActor = {
        id: `bot-${i}`,
        name: isPractice ? `Target-0${i + 1}` : BOT_NAMES[i % BOT_NAMES.length],
        team,
        weaponId: weapons[i % weapons.length],
        pos: startWp.clone(),
        vel: new THREE.Vector3(),
        yaw: Math.random() * Math.PI * 2,
        health: 100,
        maxHealth: 100,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        score: 0,
        rig,
        waypointIdx: (wpIdx + 3) % this.arena.waypoints.length,
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.2 + Math.random(),
        fireCooldown: 0.4 + Math.random() * 0.6,
        reactionTimer: 0.25,
        walkPhase: Math.random() * Math.PI * 2,
        firingFlashTimer: 0,
        deathTilt: 0,
        practiceOrigin: startWp.clone(),
        practicePhase: i * 1.1,
      };

      this.placeBotAtSpawn(bot);
      this.scene.add(rig.root);
      this.bots.push(bot);
    }
  }

  private placeBotAtSpawn(bot: BotActor): void {
    if (!this.arena) return;
    const isTeam = this.currentModeId === 'tdm' || this.currentModeId === 'kc';
    const pool = isTeam
      ? this.arena.spawnPoints.filter((s) => s.team === bot.team)
      : this.arena.spawnPoints;
    const sp = pool[Math.floor(Math.random() * pool.length)] || this.arena.spawnPoints[0];
    const jitterX = (Math.random() - 0.5) * 3.0;
    const jitterZ = (Math.random() - 0.5) * 3.0;
    bot.pos.set(sp.x + jitterX, sp.y, sp.z + jitterZ);
    bot.practiceOrigin.copy(bot.pos);
    bot.vel.set(0, 0, 0);
    bot.health = bot.maxHealth;
    bot.alive = true;
    bot.deathTilt = 0;
    bot.rig.root.rotation.set(0, bot.yaw, 0);
    bot.rig.root.position.copy(bot.pos);
    bot.rig.root.visible = true;
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase === 'lobby' || this.phase === 'ended') {
      this.updateOrbitCamera(dt);
    } else if (this.phase === 'playing' || this.phase === 'dead') {
      this.updateMatchLoop(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateOrbitCamera(dt: number): void {
    this.orbitAngle += dt * 0.14;
    const radius = 34;
    this.camera.position.set(Math.cos(this.orbitAngle) * radius, 17, Math.sin(this.orbitAngle) * radius);
    this.camera.lookAt(0, 2.5, 0);
  }

  private updateMatchLoop(dt: number): void {
    // Match countdown
    if (this.currentModeId !== 'practice') {
      this.matchTimeLeft -= dt;
      if (this.matchTimeLeft <= 0) {
        this.matchTimeLeft = 0;
        this.finishMatch();
        return;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    if (this.damageVignette > 0) this.damageVignette = Math.max(0, this.damageVignette - dt * 1.8);
    if (this.damageArcAlpha > 0) this.damageArcAlpha = Math.max(0, this.damageArcAlpha - dt * 0.9);

    if (this.phase === 'playing') {
      this.timeSinceLastDamage += dt;
      if (this.timeSinceLastDamage >= 3.0 && this.playerHealth < this.playerMaxHealth) {
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 22 * dt);
      }
      this.updatePlayerMovement(dt);
      this.updatePlayerWeapon(dt);
      this.updateDogTags(dt);
    } else if (this.phase === 'dead') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.spawnPlayer();
        this.phase = 'playing';
      }
    }

    this.updateBots(dt);
    this.updateFx(dt);

    // Prune killfeed & floating damage numbers
    const now = performance.now();
    this.killfeed = this.killfeed.filter((k) => now - k.timestamp < 5200);
    if (this.damageNumbers.length > 0 && this.hudSyncAccum > 0.08) {
      this.damageNumbers = this.damageNumbers.filter((d) => now - d.id < 720);
    }

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.045) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(dt: number): void {
    const cls = CLASS_BY_ID[this.currentClassId];
    const spec = this.getActiveSpec();

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 22);
    }

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    let wishX = 0;
    let wishZ = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) {
      wishX += fwdX;
      wishZ += fwdZ;
    }
    if (this.keys['KeyS'] || this.keys['ArrowDown']) {
      wishX -= fwdX;
      wishZ -= fwdZ;
    }
    if (this.keys['KeyD'] || this.keys['ArrowRight']) {
      wishX += rightX;
      wishZ += rightZ;
    }
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) {
      wishX -= rightX;
      wishZ -= rightZ;
    }

    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0.001) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const adsMult = this.isAds ? 0.65 : 1.0;
    const baseSpeed = 9.0 * cls.speedBonus * spec.moveSpeedMult * adsMult;

    if (this.dashTimer <= 0) {
      const accel = this.grounded ? 15 : 5.5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX * baseSpeed, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ * baseSpeed, accel, dt);
    }

    if (this.keys['Space'] && this.grounded) {
      this.playerVel.y = 8.4;
      this.grounded = false;
    }

    this.playerVel.y -= 23.0 * dt;

    // Integrate & collide
    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const resolved = this.resolveHorizontalCollision(nextX, nextZ, this.playerPos.y, 0.48);
    this.playerPos.x = resolved.x;
    this.playerPos.z = resolved.z;

    this.playerPos.y += this.playerVel.y * dt;
    const supportY = this.getSupportHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= supportY) {
      this.playerPos.y = supportY;
      this.playerVel.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Footstep bob & subtle sound
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpeed > 1.8) {
      this.bobPhase += dt * horizSpeed * 1.45;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.36;
      }
    } else {
      this.bobPhase = THREE.MathUtils.damp(this.bobPhase, 0, 8, dt);
    }

    // Camera placement + FOV
    const eyeDip = this.dashTimer > 0 ? -0.35 : 0;
    const bobOffset = this.grounded && horizSpeed > 1.8 && !this.isAds ? Math.sin(this.bobPhase) * 0.045 : 0;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.65 + eyeDip + bobOffset, this.playerPos.z);

    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 14, dt);
    _euler.set(
      THREE.MathUtils.clamp(this.playerPitch + this.recoilPitch, -Math.PI * 0.48, Math.PI * 0.48),
      this.playerYaw,
      0,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(_euler);

    const targetFov = this.isAds
      ? spec.adsFov
      : this.dashTimer > 0
        ? this.settings.fov + 9
        : this.settings.fov;
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 14, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private updatePlayerWeapon(dt: number): void {
    const spec = this.getActiveSpec();
    const slot = this.getActiveSlot();

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.bloom = Math.max(0, this.bloom - spec.bloomDecay * dt);
    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 16, dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0 && this.viewModel) {
        this.viewModel.muzzleFlash.visible = false;
      }
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = spec.magSize - slot.ammo;
        const load = Math.min(needed, slot.reserve);
        slot.ammo += load;
        slot.reserve -= load;
        this.reloading = false;
      }
    } else if (this.mouseDownLeft && this.fireCooldown <= 0) {
      if (spec.auto || this.triggerReleased) {
        if (slot.ammo > 0) {
          this.firePlayerWeapon();
          this.triggerReleased = false;
        } else if (slot.reserve > 0) {
          this.startReload();
        }
      }
    }

    // Animate viewmodel
    if (this.viewModel) {
      const vm = this.viewModel;
      const hideForScope = this.isAds && spec.hasScopeOverlay;
      vm.root.visible = !hideForScope;

      const targetPos = this.isAds ? vm.adsOffset : vm.hipOffset;
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      const swayX = !this.isAds && horizSpeed > 1.5 ? Math.cos(this.bobPhase * 0.5) * 0.012 : 0;
      const swayY = !this.isAds && horizSpeed > 1.5 ? Math.abs(Math.sin(this.bobPhase * 0.5)) * -0.012 : 0;
      const reloadDip = this.reloading ? -0.14 : 0;

      vm.root.position.x = THREE.MathUtils.damp(vm.root.position.x, targetPos.x + swayX, 18, dt);
      vm.root.position.y = THREE.MathUtils.damp(vm.root.position.y, targetPos.y + swayY + reloadDip, 18, dt);
      vm.root.position.z = THREE.MathUtils.damp(vm.root.position.z, targetPos.z + this.recoilZ, 22, dt);

      const targetRotX = this.reloading ? -0.45 : this.recoilZ * 0.9;
      const targetRotZ = this.dashTimer > 0 && !this.isAds ? 0.22 : 0;
      vm.root.rotation.x = THREE.MathUtils.damp(vm.root.rotation.x, targetRotX, 16, dt);
      vm.root.rotation.z = THREE.MathUtils.damp(vm.root.rotation.z, targetRotZ, 12, dt);
    }
  }

  private firePlayerWeapon(): void {
    const spec = this.getActiveSpec();
    const slot = this.getActiveSlot();
    slot.ammo -= 1;
    this.fireCooldown = spec.fireInterval;
    this.shotsFired += 1;

    soundEngine.playGunshot(spec.id, 1);

    // Muzzle flash
    if (this.viewModel) {
      this.viewModel.muzzleFlash.visible = true;
      (this.viewModel.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = 0.9;
      this.viewModel.muzzleFlash.rotation.z = Math.random() * Math.PI;
      this.muzzleFlashTimer = 0.045;
      this.viewModel.muzzlePoint.getWorldPosition(_vecA);
    } else {
      _vecA.copy(this.camera.position);
    }

    this.recoilPitch += spec.recoilKick;
    this.recoilZ = Math.min(0.11, this.recoilZ + spec.recoilKick * 2.2);

    const spread = (this.isAds ? spec.adsSpread : spec.baseSpread) + this.bloom;
    this.bloom = Math.min(spec.bloomMax, this.bloom + spec.bloomPerShot);

    const levelTargets = this.arena ? this.arena.raycastMeshes : [];
    const enemyHitMeshes: THREE.Object3D[] = [];
    const meshToBot = new Map<THREE.Object3D, BotActor>();
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if ((this.currentModeId === 'tdm' || this.currentModeId === 'kc') && bot.team === 'blue') continue;
      for (const m of bot.rig.hitMeshes) {
        enemyHitMeshes.push(m);
        meshToBot.set(m, bot);
      }
    }

    let anyHit = false;
    let anyHeadshot = false;

    for (let p = 0; p < spec.pellets; p++) {
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _rayDir.x += (Math.random() - 0.5) * 2 * spread;
      _rayDir.y += (Math.random() - 0.5) * 2 * spread;
      _rayDir.z += (Math.random() - 0.5) * 2 * spread;
      _rayDir.normalize();

      _raycaster.set(this.camera.position, _rayDir);
      _raycaster.far = spec.range;

      const wallHits = _raycaster.intersectObjects(levelTargets, false);
      const wallDist = wallHits.length > 0 ? wallHits[0].distance : spec.range;

      const botHits = _raycaster.intersectObjects(enemyHitMeshes, false);
      if (botHits.length > 0 && botHits[0].distance < wallDist) {
        const hit = botHits[0];
        const bot = meshToBot.get(hit.object);
        if (bot && bot.alive) {
          const isHs = hit.object.userData.hitZone === 'head';
          const dmg = Math.round(spec.damage * (isHs ? spec.headMultiplier : 1));
          anyHit = true;
          if (isHs) anyHeadshot = true;
          this.spawnTracer(_vecA, hit.point, 0xfbbf24);
          this.spawnSparks(hit.point, isHs ? 0xef4444 : 0xfbbf24, 5);
          this.projectDamageNumber(hit.point, dmg, isHs);
          this.damageBot(bot, dmg, spec.name, isHs);
        }
      } else {
        const endPt =
          wallHits.length > 0
            ? wallHits[0].point
            : _vecB.copy(this.camera.position).addScaledVector(_rayDir, spec.range);
        this.spawnTracer(_vecA, endPt, 0xfde68a);
        if (wallHits.length > 0) {
          this.spawnSparks(wallHits[0].point, 0x94a3b8, 3);
        }
      }
    }

    if (anyHit) {
      this.shotsHit += 1;
      if (anyHeadshot) this.headshots += 1;
      this.hitmarkerTimer = 0.16;
      this.hitmarkerHeadshot = anyHeadshot;
      soundEngine.playHitmarker(anyHeadshot);
    }

    if (slot.ammo === 0 && slot.reserve > 0) {
      this.startReload();
    }
  }

  private damageBot(bot: BotActor, dmg: number, weaponName: string, headshot: boolean): void {
    bot.health -= dmg;
    if (bot.health <= 0 && bot.alive) {
      bot.alive = false;
      bot.health = 0;
      bot.deaths += 1;
      bot.respawnTimer = this.currentModeId === 'practice' ? 1.5 : 3.6;

      this.playerKills += 1;
      this.playerStreak += 1;
      this.playerScore += headshot ? 125 : 100;
      soundEngine.playKillChime();

      if (this.currentModeId === 'ffa') {
        this.blueScore = Math.max(this.blueScore, this.playerKills);
      } else if (this.currentModeId === 'tdm') {
        this.blueScore += 1;
      } else if (this.currentModeId === 'kc') {
        this.spawnDogTag(bot.pos, bot.team);
      }

      this.pushKillfeed(this.settings.playerName || 'Striker', bot.name, weaponName, headshot, true, false);
      this.checkWinCondition();
    }
  }

  private spawnDogTag(pos: THREE.Vector3, team: TeamId): void {
    const mesh = buildDogTagMesh(team);
    mesh.position.set(pos.x, pos.y, pos.z);
    this.scene.add(mesh);
    this.dogTags.push({
      id: this.nextId++,
      team,
      pos: pos.clone(),
      mesh,
      life: 16,
    });
  }

  private updateDogTags(dt: number): void {
    for (let i = this.dogTags.length - 1; i >= 0; i--) {
      const tag = this.dogTags[i];
      tag.life -= dt;
      tag.mesh.rotation.y += dt * 2.4;
      const dist = Math.hypot(this.playerPos.x - tag.pos.x, this.playerPos.z - tag.pos.z);
      if (dist < 1.9) {
        soundEngine.playPickup();
        if (tag.team === 'red') {
          this.blueScore += 1;
          this.playerScore += 50;
          this.showBanner('TAG CONFIRMED +1', 1.1);
        } else {
          this.playerScore += 25;
          this.showBanner('TAG DENIED', 1.1);
        }
        this.scene.remove(tag.mesh);
        this.dogTags.splice(i, 1);
        this.checkWinCondition();
        continue;
      }
      if (tag.life <= 0) {
        this.scene.remove(tag.mesh);
        this.dogTags.splice(i, 1);
      }
    }
  }

  private updateBots(dt: number): void {
    if (!this.arena) return;
    const isPractice = this.currentModeId === 'practice';
    const isTeam = this.currentModeId === 'tdm' || this.currentModeId === 'kc';

    const diffSpread =
      this.settings.difficulty === 'easy' ? 0.14 : this.settings.difficulty === 'hard' ? 0.04 : 0.08;
    const diffCadence =
      this.settings.difficulty === 'easy' ? 1.55 : this.settings.difficulty === 'hard' ? 0.8 : 1.15;

    for (const bot of this.bots) {
      if (!bot.alive) {
        bot.deathTilt = Math.min(Math.PI / 2, bot.deathTilt + dt * 5.5);
        bot.rig.root.rotation.x = bot.deathTilt;
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          this.placeBotAtSpawn(bot);
        }
        continue;
      }

      if (isPractice) {
        // Strafe smoothly side-to-side around practice spawn
        bot.practicePhase += dt * 1.45;
        const targetX = bot.practiceOrigin.x + Math.sin(bot.practicePhase) * 4.5;
        const dx = targetX - bot.pos.x;
        bot.pos.x += dx * Math.min(1, dt * 4);
        bot.pos.y = this.getSupportHeight(bot.pos.x, bot.pos.z, bot.pos.y);
        bot.rig.root.position.copy(bot.pos);
        bot.rig.root.lookAt(this.playerPos.x, bot.pos.y, this.playerPos.z);
        const walk = Math.sin(bot.practicePhase * 2.5) * 0.45;
        bot.rig.leftLeg.rotation.x = walk;
        bot.rig.rightLeg.rotation.x = -walk;
        continue;
      }

      // Find nearest visible enemy target (player or rival bot)
      let targetPos: THREE.Vector3 | null = null;
      let targetIsPlayer = false;
      let targetBot: BotActor | null = null;
      let bestDist = 48;

      if (this.phase === 'playing' && (!isTeam || bot.team === 'red')) {
        const dp = bot.pos.distanceTo(this.playerPos);
        if (dp < bestDist && this.hasLineOfSight(bot.pos, this.playerPos)) {
          bestDist = dp;
          targetPos = this.playerPos;
          targetIsPlayer = true;
        }
      }

      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        if (isTeam && other.team === bot.team) continue;
        const d = bot.pos.distanceTo(other.pos);
        if (d < bestDist && this.hasLineOfSight(bot.pos, other.pos)) {
          bestDist = d;
          targetPos = other.pos;
          targetIsPlayer = false;
          targetBot = other;
        }
      }

      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeDir *= -1;
        bot.strafeTimer = 0.9 + Math.random() * 1.3;
      }

      let moveX = 0;
      let moveZ = 0;

      if (targetPos) {
        const dx = targetPos.x - bot.pos.x;
        const dz = targetPos.z - bot.pos.z;
        const desiredYaw = Math.atan2(dx, dz);
        bot.yaw = this.lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * 8));

        // Strafe and maintain ideal combat range
        const perpX = Math.cos(bot.yaw) * bot.strafeDir;
        const perpZ = -Math.sin(bot.yaw) * bot.strafeDir;
        const forwardWeight = bestDist > 18 ? 0.65 : bestDist < 8 ? -0.4 : 0;
        moveX = perpX * 0.75 + Math.sin(bot.yaw) * forwardWeight;
        moveZ = perpZ * 0.75 + Math.cos(bot.yaw) * forwardWeight;

        // Shoot
        if (bot.fireCooldown <= 0) {
          const wSpec = WEAPON_SPECS[bot.weaponId];
          bot.fireCooldown = Math.max(0.16, wSpec.fireInterval * 2.1 * diffCadence);
          this.fireBotWeapon(bot, targetPos, targetIsPlayer, targetBot, diffSpread);
        }
      } else {
        const wp = this.arena.waypoints[bot.waypointIdx];
        const dx = wp.x - bot.pos.x;
        const dz = wp.z - bot.pos.z;
        const distWp = Math.hypot(dx, dz);
        if (distWp < 2.2) {
          bot.waypointIdx = (bot.waypointIdx + 1 + Math.floor(Math.random() * 3)) % this.arena.waypoints.length;
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          bot.yaw = this.lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * 6));
          moveX = dx / distWp;
          moveZ = dz / distWp;
        }
      }

      const len = Math.hypot(moveX, moveZ);
      const botSpeed = 5.4;
      if (len > 0.01) {
        moveX = (moveX / len) * botSpeed;
        moveZ = (moveZ / len) * botSpeed;
      }

      const prevX = bot.pos.x;
      const prevZ = bot.pos.z;
      const resolved = this.resolveHorizontalCollision(bot.pos.x + moveX * dt, bot.pos.z + moveZ * dt, bot.pos.y, 0.46);
      bot.pos.x = resolved.x;
      bot.pos.z = resolved.z;

      // Unstick if blocked on patrol
      if (!targetPos && Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) < botSpeed * dt * 0.2) {
        bot.waypointIdx = Math.floor(Math.random() * this.arena.waypoints.length);
      }

      const supY = this.getSupportHeight(bot.pos.x, bot.pos.z, bot.pos.y);
      bot.pos.y = THREE.MathUtils.damp(bot.pos.y, supY, 12, dt);

      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.set(0, bot.yaw, 0);

      // Leg & arm walk cycle
      const moved = Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) / Math.max(0.001, dt);
      if (moved > 0.5) {
        bot.walkPhase += dt * moved * 1.9;
        const swing = Math.sin(bot.walkPhase) * 0.55;
        bot.rig.leftLeg.rotation.x = swing;
        bot.rig.rightLeg.rotation.x = -swing;
      } else {
        bot.rig.leftLeg.rotation.x = 0;
        bot.rig.rightLeg.rotation.x = 0;
      }
    }
  }

  private fireBotWeapon(
    bot: BotActor,
    targetPos: THREE.Vector3,
    targetIsPlayer: boolean,
    targetBot: BotActor | null,
    spread: number
  ): void {
    const spec = WEAPON_SPECS[bot.weaponId];
    const start = _vecA.set(bot.pos.x, bot.pos.y + 1.38, bot.pos.z);
    const aimTarget = _vecB.set(targetPos.x, targetPos.y + 1.25, targetPos.z);
    _rayDir.copy(aimTarget).sub(start).normalize();
    _rayDir.x += (Math.random() - 0.5) * spread;
    _rayDir.y += (Math.random() - 0.5) * spread * 0.65;
    _rayDir.z += (Math.random() - 0.5) * spread;
    _rayDir.normalize();

    const distToPlayer = bot.pos.distanceTo(this.playerPos);
    if (distToPlayer < 48) {
      soundEngine.playGunshot(bot.weaponId, Math.max(0.08, 1 - distToPlayer / 50));
    }

    const endPt = _vecC.copy(start).addScaledVector(_rayDir, Math.min(48, start.distanceTo(aimTarget) + 4));
    this.spawnTracer(start, endPt, bot.team === 'blue' ? 0x38bdf8 : 0xf97316);

    // Check line-of-ray accuracy
    const toTarget = _origin.copy(aimTarget).sub(start);
    const proj = toTarget.dot(_rayDir);
    if (proj <= 0) return;
    const closestDistSq = toTarget.lengthSq() - proj * proj;
    if (closestDistSq > 0.38 * 0.38) return;

    // Verify no wall between bot and target
    if (!this.hasLineOfSight(bot.pos, targetPos)) return;

    if (targetIsPlayer && this.phase === 'playing') {
      const playerHitDamage = Math.round(spec.damage * (bot.weaponId === 'awp90' ? 0.42 : 0.55));
      this.applyDamageToPlayer(playerHitDamage, bot);
    } else if (targetBot && targetBot.alive) {
      const hitDamage = Math.round(spec.damage * (bot.weaponId === 'awp90' ? 0.55 : 0.72));
      targetBot.health -= hitDamage;
      if (targetBot.health <= 0) {
        targetBot.alive = false;
        targetBot.deaths += 1;
        targetBot.respawnTimer = 3.8;
        bot.kills += 1;
        bot.score += 100;
        if (this.currentModeId === 'ffa') {
          this.redScore = Math.max(this.redScore, bot.kills);
        } else if (this.currentModeId === 'tdm') {
          if (bot.team === 'blue') this.blueScore += 1;
          else this.redScore += 1;
        } else if (this.currentModeId === 'kc') {
          if (bot.team === 'blue') this.blueScore += 1;
          else this.redScore += 1;
        }
        this.pushKillfeed(bot.name, targetBot.name, spec.name, false, false, false);
        this.checkWinCondition();
      }
    }
  }

  private applyDamageToPlayer(dmg: number, attacker: BotActor): void {
    this.playerHealth = Math.max(0, this.playerHealth - dmg);
    this.timeSinceLastDamage = 0;
    this.damageVignette = 0.85;
    soundEngine.playDamageThud();

    // Compute relative angle for directional indicator
    const dx = attacker.pos.x - this.playerPos.x;
    const dz = attacker.pos.z - this.playerPos.z;
    const worldAngle = Math.atan2(dx, -dz);
    const rel = worldAngle + this.playerYaw;
    this.damageArcAngle = (rel * 180) / Math.PI;
    this.damageArcAlpha = 1.0;

    if (this.playerHealth <= 0) {
      this.playerDeaths += 1;
      this.playerStreak = 0;
      attacker.kills += 1;
      attacker.score += 100;

      if (this.currentModeId === 'tdm' || this.currentModeId === 'kc') {
        this.redScore += 1;
      } else if (this.currentModeId === 'ffa') {
        this.redScore = Math.max(this.redScore, attacker.kills);
      }

      this.killedBy = attacker.name;
      this.killedByWeapon = WEAPON_SPECS[attacker.weaponId].name;
      this.respawnTimer = 3.2;
      this.phase = 'dead';
      this.isAds = false;
      this.mouseDownLeft = false;
      if (this.viewModel) this.viewModel.root.visible = false;

      this.pushKillfeed(
        attacker.name,
        this.settings.playerName || 'Striker',
        this.killedByWeapon,
        false,
        false,
        true
      );
      this.checkWinCondition();
      this.emitHud();
    }
  }

  private checkWinCondition(): void {
    if (this.currentModeId === 'practice') return;
    if (this.currentModeId === 'ffa') {
      if (this.playerKills >= this.targetScore) {
        this.finishMatch();
        return;
      }
      for (const b of this.bots) {
        if (b.kills >= this.targetScore) {
          this.finishMatch();
          return;
        }
      }
    } else if (this.blueScore >= this.targetScore || this.redScore >= this.targetScore) {
      this.finishMatch();
    }
  }

  private finishMatch(): void {
    this.phase = 'ended';
    this.isAds = false;
    this.mouseDownLeft = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    if (this.currentModeId === 'ffa') {
      const board = this.buildScoreboard();
      this.winnerText = board[0]?.isPlayer ? 'VICTORY — MATCH LEADER' : `${board[0]?.name.toUpperCase()} WINS`;
    } else {
      this.winnerText =
        this.blueScore >= this.redScore ? 'BLUE SQUAD VICTORY' : 'RED SQUAD VICTORY';
    }
    this.emitHud();
  }

  private hasLineOfSight(fromPos: THREE.Vector3, toPos: THREE.Vector3): boolean {
    if (!this.arena) return true;
    const start = new THREE.Vector3(fromPos.x, fromPos.y + 1.4, fromPos.z);
    const end = new THREE.Vector3(toPos.x, toPos.y + 1.35, toPos.z);
    const dir = end.clone().sub(start);
    const dist = dir.length();
    if (dist < 0.1) return true;
    dir.divideScalar(dist);
    _raycaster.set(start, dir);
    _raycaster.far = dist;
    const hits = _raycaster.intersectObjects(this.arena.raycastMeshes, false);
    return hits.length === 0;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    const dist = start.distanceTo(end);
    if (dist < 0.4) return;
    const geo = new THREE.CylinderGeometry(0.018, 0.018, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.085, maxLife: 0.085 });
  }

  private spawnSparks(pos: THREE.Vector3, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.06),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
      );
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          Math.random() * 4.5 + 1,
          (Math.random() - 0.5) * 6
        ),
        life: 0.25 + Math.random() * 0.12,
      });
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = (t.life / t.maxLife) * 0.8;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      } else {
        s.vel.y -= 15 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = s.life * 3;
      }
    }
  }

  private projectDamageNumber(worldPos: THREE.Vector3, amount: number, headshot: boolean): void {
    _vecC.copy(worldPos).project(this.camera);
    if (_vecC.z > 1) return;
    const x = ((_vecC.x + 1) / 2) * window.innerWidth;
    const y = (-(_vecC.y - 1) / 2) * window.innerHeight;
    this.damageNumbers.push({
      id: performance.now() + Math.random(),
      x,
      y,
      amount,
      headshot,
    });
    if (this.damageNumbers.length > 8) this.damageNumbers.shift();
  }

  private pushKillfeed(
    killer: string,
    victim: string,
    weapon: string,
    headshot: boolean,
    killerIsPlayer: boolean,
    victimIsPlayer: boolean
  ): void {
    this.killfeed.unshift({
      id: this.nextId++,
      killer,
      victim,
      weapon,
      headshot,
      killerIsPlayer,
      victimIsPlayer,
      timestamp: performance.now(),
    });
    if (this.killfeed.length > 5) this.killfeed.pop();
  }

  private showBanner(msg: string, duration: number): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  private getSupportHeight(x: number, z: number, currentY: number): number {
    if (!this.arena) return 0;
    let bestY = 0;

    // Check ramps
    for (const r of this.arena.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.axis === 'z') {
          t = (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ);
        } else {
          t = (x - r.minX) / Math.max(0.01, r.maxX - r.minX);
        }
        if (r.dir === -1) t = 1 - t;
        const rampY = THREE.MathUtils.lerp(r.lowY, r.highY, THREE.MathUtils.clamp(t, 0, 1));
        if (rampY <= currentY + 0.85 && rampY > bestY) {
          bestY = rampY;
        }
      }
    }

    // Check walkable box tops
    for (const c of this.arena.colliders) {
      if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) {
        if (c.maxY <= currentY + 0.65 && c.maxY > bestY) {
          bestY = c.maxY;
        }
      }
    }

    return bestY;
  }

  private resolveHorizontalCollision(
    nx: number,
    nz: number,
    footY: number,
    radius: number
  ): { x: number; z: number } {
    if (!this.arena) return { x: nx, z: nz };
    let x = THREE.MathUtils.clamp(nx, -this.arena.arenaHalfSize + radius, this.arena.arenaHalfSize - radius);
    let z = THREE.MathUtils.clamp(nz, -this.arena.arenaHalfSize + radius, this.arena.arenaHalfSize - radius);

    for (const c of this.arena.colliders as BoxCollider[]) {
      if (c.maxY <= footY + 0.55 || c.minY >= footY + 1.8) continue;
      const closestX = THREE.MathUtils.clamp(x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(z, c.minZ, c.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Inside box center fallback: push out along shallowest axis
          const penLeft = Math.abs(x - c.minX);
          const penRight = Math.abs(c.maxX - x);
          const penTop = Math.abs(z - c.minZ);
          const penBottom = Math.abs(c.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) x = c.minX - radius;
          else if (minPen === penRight) x = c.maxX + radius;
          else if (minPen === penTop) z = c.minZ - radius;
          else z = c.maxZ + radius;
        }
      }
    }
    return { x, z };
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private buildScoreboard(): ScoreboardEntry[] {
    const isTeam = this.currentModeId === 'tdm' || this.currentModeId === 'kc';
    const list: ScoreboardEntry[] = [
      {
        id: 'player',
        name: this.settings.playerName || 'Striker',
        team: isTeam ? 'blue' : 'none',
        kills: this.playerKills,
        deaths: this.playerDeaths,
        score: this.playerScore,
        isPlayer: true,
      },
      ...this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: isTeam ? b.team : ('none' as TeamId),
        kills: b.kills,
        deaths: b.deaths,
        score: b.score,
        isPlayer: false,
      })),
    ];
    list.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.score - a.score);
    return list;
  }

  private emitHud(): void {
    const spec = this.getActiveSpec();
    const slot = this.getActiveSlot();
    const isTeam = this.currentModeId === 'tdm' || this.currentModeId === 'kc';

    const radarBlips: RadarBlip[] = this.bots
      .filter((b) => b.alive)
      .map((b) => ({
        x: b.pos.x,
        z: b.pos.z,
        team: b.team,
        isEnemy: !isTeam || b.team === 'red',
        firing: b.fireCooldown > spec.fireInterval * 0.6,
      }));

    const spreadRad = (this.isAds ? spec.adsSpread : spec.baseSpread) + this.bloom;
    const crosshairSpreadPx = Math.round(THREE.MathUtils.clamp(spreadRad * 420, 4, 34));

    this.onHudUpdate({
      phase: this.phase,
      pointerLocked: this.pointerLocked,
      health: Math.ceil(this.playerHealth),
      maxHealth: this.playerMaxHealth,
      stamina: Math.round(this.stamina),
      weaponId: spec.id,
      weaponName: spec.name,
      activeSlot: this.activeSlot,
      slots: this.slots.map((s) => ({
        id: s.id,
        name: WEAPON_SPECS[s.id].name,
        ammo: s.ammo,
        reserve: s.reserve,
      })),
      ammo: slot.ammo,
      reserve: slot.reserve,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer) / spec.reloadTime : 0,
      isAds: this.isAds,
      hasScopeOverlay: spec.hasScopeOverlay,
      crosshairSpreadPx,
      hitmarkerActive: this.hitmarkerTimer > 0,
      hitmarkerHeadshot: this.hitmarkerHeadshot,
      damageVignette: this.damageVignette,
      damageArcAngle: this.damageArcAngle,
      damageArcAlpha: this.damageArcAlpha,
      matchTimeLeft: Math.max(0, Math.ceil(this.matchTimeLeft)),
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.targetScore,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      playerStreak: this.playerStreak,
      accuracyPct: this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0,
      headshotPct: this.shotsHit > 0 ? Math.round((this.headshots / this.shotsHit) * 100) : 0,
      respawnTimer: Math.max(0, this.respawnTimer),
      killedBy: this.killedBy,
      killedByWeapon: this.killedByWeapon,
      winnerText: this.winnerText,
      killfeed: [...this.killfeed],
      scoreboard: this.buildScoreboard(),
      damageNumbers: [...this.damageNumbers],
      radarBlips,
      playerYaw: this.playerYaw,
      playerPos: { x: this.playerPos.x, z: this.playerPos.z },
      bannerMessage: this.bannerMessage,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.clearViewModel();
    this.clearFxAndTags();
    this.clearBots();
    if (this.arena) {
      this.arena.dispose();
      this.arena = null;
    }
    this.textures.dispose();
    this.envTexture.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
