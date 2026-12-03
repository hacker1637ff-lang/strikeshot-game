import * as THREE from 'three';
import { MapId, TeamId } from '../types/game';
import { TextureBundle } from './textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface RampCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  axis: 'x' | 'z';
  dir: 1 | -1; // 1 means height increases as axis increases
}

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  team: TeamId;
}

export interface ArenaData {
  group: THREE.Group;
  colliders: BoxCollider[];
  ramps: RampCollider[];
  raycastMeshes: THREE.Mesh[];
  spawnPoints: SpawnPoint[];
  waypoints: THREE.Vector3[];
  arenaHalfSize: number;
  skyColor: number;
  fogDensity: number;
  dispose: () => void;
}

export function buildArena(mapId: MapId, textures: TextureBundle, isSoftwareGl: boolean): ArenaData {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const ramps: RampCollider[] = [];
  const raycastMeshes: THREE.Mesh[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const addBox = (
    x: number,
    yCenter: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow = true,
    solid = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, yCenter, z);
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = true;
    mesh.userData.isLevel = true;
    group.add(mesh);
    raycastMeshes.push(mesh);
    if (solid) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: yCenter - h / 2,
        maxY: yCenter + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  };

  const addRamp = (
    x: number,
    z: number,
    w: number,
    d: number,
    lowY: number,
    highY: number,
    axis: 'x' | 'z',
    dir: 1 | -1,
    mat: THREE.Material
  ) => {
    const rise = highY - lowY;
    const run = axis === 'z' ? d : w;
    const len = Math.sqrt(run * run + rise * rise);
    const angle = Math.atan2(rise, run);
    const thickness = 0.35;

    const geo = trackGeo(
      new THREE.BoxGeometry(axis === 'x' ? len : w, thickness, axis === 'z' ? len : d)
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, (lowY + highY) / 2 - thickness * 0.45, z);
    if (axis === 'z') {
      mesh.rotation.x = dir === 1 ? -angle : angle;
    } else {
      mesh.rotation.z = dir === 1 ? angle : -angle;
    }
    mesh.receiveShadow = true;
    mesh.castShadow = !isSoftwareGl;
    mesh.userData.isLevel = true;
    group.add(mesh);
    raycastMeshes.push(mesh);

    ramps.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      lowY,
      highY,
      axis,
      dir,
    });
  };

  const half = 42;
  let skyColor = 0x9eb9d4;
  let fogDensity = 0.0085;

  if (mapId === 'cargo') {
    skyColor = 0xa7c4df;
    fogDensity = 0.008;

    // Extended ground plane beyond arena perimeter
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteGrid,
        roughness: 0.88,
        metalness: 0.08,
      })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(300, 300)), groundMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.isLevel = true;
    group.add(floor);
    raycastMeshes.push(floor);

    const blueMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.containerBlue, roughness: 0.48, metalness: 0.45 })
    );
    const orangeMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.containerOrange, roughness: 0.48, metalness: 0.45 })
    );
    const slateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.containerSlate, roughness: 0.5, metalness: 0.5 })
    );
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.82, metalness: 0.05 })
    );
    const hazardMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.hazardConcrete, roughness: 0.85, metalness: 0.1 })
    );
    const grateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.steelGrate, roughness: 0.45, metalness: 0.72 })
    );

    // Natural perimeter container walls + surrounding dock structures
    const wallH = 6.5;
    addBox(0, wallH / 2, -half - 2, half * 2 + 8, wallH, 4, slateMat);
    addBox(0, wallH / 2, half + 2, half * 2 + 8, wallH, 4, slateMat);
    addBox(-half - 2, wallH / 2, 0, 4, wallH, half * 2 + 8, slateMat);
    addBox(half + 2, wallH / 2, 0, 4, wallH, half * 2 + 8, slateMat);

    // Outer dockyard cranes & distant cargo stacks (outside playable area for horizon richness)
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      addBox(i * 22, 4.5, -58, 12, 9, 5, i % 2 === 0 ? blueMat : orangeMat, false, false);
      addBox(i * 22, 4.5, 58, 12, 9, 5, i % 2 === 0 ? orangeMat : slateMat, false, false);
    }

    // Central Elevated Catwalk & Bridge
    addBox(0, 2.75, 0, 12, 0.5, 14, grateMat);
    addBox(-5.6, 1.35, -6.4, 0.6, 2.7, 0.6, slateMat);
    addBox(5.6, 1.35, -6.4, 0.6, 2.7, 0.6, slateMat);
    addBox(-5.6, 1.35, 6.4, 0.6, 2.7, 0.6, slateMat);
    addBox(5.6, 1.35, 6.4, 0.6, 2.7, 0.6, slateMat);
    // Low guardrails on catwalk sides
    addBox(-5.8, 3.45, 0, 0.35, 0.9, 13.5, hazardMat);
    addBox(5.8, 3.45, 0, 0.35, 0.9, 13.5, hazardMat);
    // Walkable ramps up to central catwalk
    addRamp(0, -11.5, 4.4, 9, 0, 2.95, 'z', 1, grateMat);
    addRamp(0, 11.5, 4.4, 9, 0, 2.95, 'z', -1, grateMat);

    // Lane Shipping Containers
    addBox(-15, 1.85, -14, 4.2, 3.7, 10.5, blueMat);
    addBox(-15, 5.55, -15, 4.2, 3.7, 8.2, orangeMat);
    addBox(15, 1.85, 14, 4.2, 3.7, 10.5, orangeMat);
    addBox(15, 5.55, 15, 4.2, 3.7, 8.2, blueMat);

    addBox(-16, 1.85, 15, 10.5, 3.7, 4.2, slateMat);
    addBox(16, 1.85, -15, 10.5, 3.7, 4.2, blueMat);

    // Side Flank Containers
    addBox(-29, 1.85, 0, 4.2, 3.7, 12, orangeMat);
    addBox(29, 1.85, 0, 4.2, 3.7, 12, blueMat);
    addBox(-27, 1.85, -24, 9, 3.7, 4.2, slateMat);
    addBox(27, 1.85, 24, 9, 3.7, 4.2, slateMat);

    // Jumpable Crate Stacks & Hazard Barriers
    addBox(-7.5, 0.9, -22, 2.2, 1.8, 2.2, crateMat);
    addBox(-9.8, 0.9, -22, 2.2, 1.8, 2.2, crateMat);
    addBox(-8.6, 2.7, -22, 2.0, 1.8, 2.0, crateMat);

    addBox(7.5, 0.9, 22, 2.2, 1.8, 2.2, crateMat);
    addBox(9.8, 0.9, 22, 2.2, 1.8, 2.2, crateMat);
    addBox(8.6, 2.7, 22, 2.0, 1.8, 2.0, crateMat);

    addBox(-9, 0.75, 4, 4.5, 1.5, 1.2, hazardMat);
    addBox(9, 0.75, -4, 4.5, 1.5, 1.2, hazardMat);
    addBox(-22, 0.75, -8, 1.2, 1.5, 5.0, hazardMat);
    addBox(22, 0.75, 8, 1.2, 1.5, 5.0, hazardMat);

    addBox(-22, 1.1, 27, 2.4, 2.2, 2.4, crateMat);
    addBox(22, 1.1, -27, 2.4, 2.2, 2.4, crateMat);

    // Overhead crane arch (high visual landmark)
    addBox(-34, 7.5, -2, 1.4, 15, 1.4, orangeMat, false, true);
    addBox(34, 7.5, -2, 1.4, 15, 1.4, orangeMat, false, true);
    addBox(0, 14.5, -2, 70, 1.6, 2.2, orangeMat, false, false);
  } else if (mapId === 'sandstone') {
    skyColor = 0xe5cca8;
    fogDensity = 0.0075;

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.sandstoneFloor, roughness: 0.92, metalness: 0.03 })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(320, 320)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.isLevel = true;
    group.add(floor);
    raycastMeshes.push(floor);

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.sandstoneWall, roughness: 0.88, metalness: 0.04 })
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8c6d46, roughness: 0.85, metalness: 0.08 })
    );
    const crateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.woodCrate, roughness: 0.82, metalness: 0.05 })
    );
    const bunkerMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.hazardConcrete, roughness: 0.8, metalness: 0.12 })
    );

    // Perimeter sandstone fortification walls + distant canyon mesas
    addBox(0, 3.2, -half - 2, half * 2 + 8, 6.4, 4, wallMat);
    addBox(0, 3.2, half + 2, half * 2 + 8, 6.4, 4, wallMat);
    addBox(-half - 2, 3.2, 0, 4, 6.4, half * 2 + 8, wallMat);
    addBox(half + 2, 3.2, 0, 4, 6.4, half * 2 + 8, wallMat);

    // Distant desert mesas
    [
      [-75, 10, -70, 36, 20, 28],
      [80, 13, -65, 42, 26, 30],
      [-78, 9, 68, 32, 18, 26],
      [74, 11, 72, 38, 22, 24],
    ].forEach(([x, y, z, w, h, d]) => addBox(x, y, z, w, h, d, trimMat, false, false));

    // Central Elevated Sniper Terrace
    addBox(0, 2.2, 0, 14, 0.6, 10, wallMat);
    addBox(-6.4, 1.1, -4.4, 1.2, 2.2, 1.2, trimMat);
    addBox(6.4, 1.1, -4.4, 1.2, 2.2, 1.2, trimMat);
    addBox(-6.4, 1.1, 4.4, 1.2, 2.2, 1.2, trimMat);
    addBox(6.4, 1.1, 4.4, 1.2, 2.2, 1.2, trimMat);
    // Battlement cover on terrace
    addBox(0, 3.1, -4.6, 5.5, 1.2, 0.7, trimMat);
    addBox(0, 3.1, 4.6, 5.5, 1.2, 0.7, trimMat);
    addRamp(-11.5, 0, 9, 4.2, 0, 2.45, 'x', 1, trimMat);
    addRamp(11.5, 0, 9, 4.2, 0, 2.45, 'x', -1, trimMat);

    // Courtyard Ruins & Archway Pillars
    addBox(-18, 2.2, -16, 8, 4.4, 2.2, wallMat);
    addBox(18, 2.2, 16, 8, 4.4, 2.2, wallMat);
    addBox(-18, 2.2, 16, 2.2, 4.4, 8, wallMat);
    addBox(18, 2.2, -16, 2.2, 4.4, 8, wallMat);

    // Side Watchtowers / Bunkers
    addBox(0, 1.8, -26, 10, 3.6, 4.2, bunkerMat);
    addBox(0, 1.8, 26, 10, 3.6, 4.2, bunkerMat);
    addBox(-29, 2.0, 0, 4.5, 4.0, 11, wallMat);
    addBox(29, 2.0, 0, 4.5, 4.0, 11, wallMat);

    // Crate Cover
    addBox(-10, 0.9, -11, 2.2, 1.8, 2.2, crateMat);
    addBox(10, 0.9, 11, 2.2, 1.8, 2.2, crateMat);
    addBox(-10, 0.9, 11, 2.2, 1.8, 2.2, crateMat);
    addBox(10, 0.9, -11, 2.2, 1.8, 2.2, crateMat);
    addBox(-24, 0.9, -27, 2.4, 1.8, 2.4, crateMat);
    addBox(24, 0.9, 27, 2.4, 1.8, 2.4, crateMat);
  } else {
    // factory
    skyColor = 0x151c27;
    fogDensity = 0.011;

    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.foundryFloor, roughness: 0.72, metalness: 0.25 })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(260, 260)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.userData.isLevel = true;
    group.add(floor);
    raycastMeshes.push(floor);

    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.containerSlate, roughness: 0.42, metalness: 0.65 })
    );
    const hazardMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.hazardConcrete, roughness: 0.78, metalness: 0.18 })
    );
    const grateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.steelGrate, roughness: 0.4, metalness: 0.75 })
    );
    const amberGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      })
    );

    // Perimeter Foundry Walls
    addBox(0, 4.5, -half - 2, half * 2 + 8, 9, 4, steelMat);
    addBox(0, 4.5, half + 2, half * 2 + 8, 9, 4, steelMat);
    addBox(-half - 2, 4.5, 0, 4, 9, half * 2 + 8, steelMat);
    addBox(half + 2, 4.5, 0, 4, 9, half * 2 + 8, steelMat);

    // Overhead industrial rafters + glowing amber strip lights
    for (let z = -30; z <= 30; z += 20) {
      addBox(0, 10.5, z, half * 2, 1.0, 1.2, steelMat, false, false);
      addBox(0, 9.9, z, 18, 0.2, 0.4, amberGlowMat, false, false);
    }

    // Two Large Cylindrical Cooling Silos (using multi-part cylinder + cap + collision box)
    const siloPositions = [
      [-14, -14],
      [14, 14],
    ];
    siloPositions.forEach(([sx, sz]) => {
      const silo = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.3, 3.5, 8.5, 20)), steelMat);
      silo.position.set(sx, 4.25, sz);
      silo.castShadow = !isSoftwareGl;
      silo.receiveShadow = true;
      silo.userData.isLevel = true;
      group.add(silo);
      raycastMeshes.push(silo);

      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.65, 3.65, 0.55, 20)), amberGlowMat);
      collar.position.set(sx, 7.6, sz);
      group.add(collar);

      colliders.push({
        minX: sx - 3.3,
        maxX: sx + 3.3,
        minY: 0,
        maxY: 8.5,
        minZ: sz - 3.3,
        maxZ: sz + 3.3,
      });
    });

    // Elevated Steel Walkway Network
    addBox(0, 2.9, 0, 10, 0.5, 16, grateMat);
    addBox(0, 3.5, 0, 1.8, 0.8, 4.5, hazardMat);
    addRamp(0, -12.5, 4.2, 9, 0, 3.1, 'z', 1, grateMat);
    addRamp(0, 12.5, 4.2, 9, 0, 3.1, 'z', -1, grateMat);

    // Cover Bunkers & Machined Blocks
    addBox(-16, 1.8, 15, 7, 3.6, 3.2, hazardMat);
    addBox(16, 1.8, -15, 7, 3.6, 3.2, hazardMat);
    addBox(-28, 2.2, 0, 4, 4.4, 12, steelMat);
    addBox(28, 2.2, 0, 4, 4.4, 12, steelMat);
    addBox(-10, 0.9, 6, 3.6, 1.8, 1.4, hazardMat);
    addBox(10, 0.9, -6, 3.6, 1.8, 1.4, hazardMat);
    addBox(-22, 1.0, -24, 3.0, 2.0, 3.0, hazardMat);
    addBox(22, 1.0, 24, 3.0, 2.0, 3.0, hazardMat);
  }

  const spawnPoints: SpawnPoint[] = [
    { x: -34, y: 0, z: -34, yaw: -Math.PI * 0.75, team: 'blue' },
    { x: -24, y: 0, z: -35, yaw: Math.PI, team: 'blue' },
    { x: -35, y: 0, z: -20, yaw: -Math.PI * 0.5, team: 'blue' },
    { x: -12, y: 0, z: -34, yaw: Math.PI, team: 'blue' },
    { x: 34, y: 0, z: 34, yaw: Math.PI * 0.25, team: 'red' },
    { x: 24, y: 0, z: 35, yaw: 0, team: 'red' },
    { x: 35, y: 0, z: 20, yaw: Math.PI * 0.5, team: 'red' },
    { x: 12, y: 0, z: 34, yaw: 0, team: 'red' },
    { x: -34, y: 0, z: 34, yaw: -Math.PI * 0.25, team: 'none' },
    { x: 34, y: 0, z: -34, yaw: Math.PI * 0.75, team: 'none' },
  ];

  const waypoints: THREE.Vector3[] = [
    new THREE.Vector3(0, 3.1, 0),
    new THREE.Vector3(0, 0, -20),
    new THREE.Vector3(0, 0, 20),
    new THREE.Vector3(-22, 0, 0),
    new THREE.Vector3(22, 0, 0),
    new THREE.Vector3(-24, 0, -22),
    new THREE.Vector3(24, 0, 22),
    new THREE.Vector3(-24, 0, 22),
    new THREE.Vector3(24, 0, -22),
    new THREE.Vector3(-10, 0, 0),
    new THREE.Vector3(10, 0, 0),
    new THREE.Vector3(-34, 0, -14),
    new THREE.Vector3(34, 0, 14),
  ];

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  };

  return {
    group,
    colliders,
    ramps,
    raycastMeshes,
    spawnPoints,
    waypoints,
    arenaHalfSize: half,
    skyColor,
    fogDensity,
    dispose,
  };
}
