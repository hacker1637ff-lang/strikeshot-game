import * as THREE from 'three';
import { TeamId, WeaponId } from '../types/game';

export interface WeaponViewModel {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  adsOffset: THREE.Vector3;
  hipOffset: THREE.Vector3;
}

export function buildWeaponViewModel(weaponId: WeaponId): WeaponViewModel {
  const root = new THREE.Group();

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    metalness: 0.78,
    roughness: 0.3,
  });
  const darkPolymerMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    metalness: 0.15,
    roughness: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color:
      weaponId === 'awp90'
        ? 0x2a4e3b
        : weaponId === 'mpx'
          ? 0x3b4859
          : weaponId === 'm870'
            ? 0x5c3e28
            : weaponId === 'p220'
              ? 0x383f4a
              : 0x2f3744,
    metalness: 0.3,
    roughness: 0.62,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x454e5d,
    metalness: 0.85,
    roughness: 0.25,
  });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  // Glove / Forearm sleeve hint
  const sleeve = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.09, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.85, metalness: 0.05 })
  );
  sleeve.position.set(0.02, -0.1, 0.26);
  sleeve.rotation.x = 0.28;
  root.add(sleeve);

  let muzzleZ = -0.62;
  let muzzleY = 0.03;

  if (weaponId === 'ar47') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.082, 0.38), gunmetalMat);
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.34), railMat);
    upperRail.position.set(0, 0.048, -0.02);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.064, 0.24), accentMat);
    handguard.position.set(0, 0.008, -0.28);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.28, 12), gunmetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.49);
    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.06, 12), railMat);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.018, -0.64);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.115, 0.052), darkPolymerMat);
    grip.position.set(0, -0.082, 0.08);
    grip.rotation.x = 0.28;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.068), darkPolymerMat);
    mag.position.set(0, -0.105, -0.07);
    mag.rotation.x = -0.18;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.088, 0.22), darkPolymerMat);
    stock.position.set(0, -0.01, 0.28);
    // Holographic Red Dot Optic
    const opticHousing = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.044, 0.075), railMat);
    opticHousing.position.set(0, 0.075, 0.02);
    const opticLens = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.026), opticGlassMat);
    opticLens.position.set(0, 0.077, 0.059);

    root.add(receiver, upperRail, handguard, barrel, muzzleBrake, grip, mag, stock, opticHousing, opticLens);
    muzzleZ = -0.68;
    muzzleY = 0.018;
  } else if (weaponId === 'awp90') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.078, 0.46), accentMat);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.34), gunmetalMat);
    receiver.position.set(0, 0.042, -0.02);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.56, 12), gunmetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.042, -0.45);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 12), railMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.042, -0.76);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.28, 14), gunmetalMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.098, -0.04);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.09, 14), railMat);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.098, -0.19);
    const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), opticGlassMat);
    scopeLens.position.set(0, 0.098, 0.101);
    const boltHandle = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), railMat);
    boltHandle.position.set(0.042, 0.042, 0.08);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.09, 0.075), darkPolymerMat);
    mag.position.set(0, -0.06, -0.08);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.09, 0.24), accentMat);
    stock.position.set(0, -0.008, 0.3);

    root.add(chassis, receiver, barrel, suppressor, scopeTube, scopeBell, scopeLens, boltHandle, mag, stock);
    muzzleZ = -0.85;
    muzzleY = 0.042;
  } else if (weaponId === 'mpx') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.076, 0.3), gunmetalMat);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.16), accentMat);
    shroud.position.set(0, 0.004, -0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 12), railMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.33);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.048), darkPolymerMat);
    grip.position.set(0, -0.078, 0.05);
    grip.rotation.x = 0.24;
    const extMag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.044), darkPolymerMat);
    extMag.position.set(0, -0.11, -0.11);
    extMag.rotation.x = -0.12;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.06), railMat);
    sight.position.set(0, 0.056, -0.02);
    const sightLens = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.022), opticGlassMat);
    sightLens.position.set(0, 0.058, 0.011);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.062, 0.18), darkPolymerMat);
    brace.position.set(0, 0, 0.22);

    root.add(body, shroud, barrel, grip, extMag, sight, sightLens, brace);
    muzzleZ = -0.41;
    muzzleY = 0.012;
  } else if (weaponId === 'm870') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.28), gunmetalMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.44, 12), gunmetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.34);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 12), railMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.008, -0.3);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.17, 10), accentMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.01, -0.26);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.26), accentMat);
    stock.position.set(0, -0.035, 0.22);
    stock.rotation.x = -0.14;
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.02), opticGlassMat);
    frontSight.position.set(0, 0.05, -0.53);

    root.add(receiver, barrel, tube, pump, stock, frontSight);
    muzzleZ = -0.57;
    muzzleY = 0.028;
  } else {
    // p220 sidearm
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.044, 0.24), railMat);
    slide.position.set(0, 0.026, -0.04);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.21), darkPolymerMat);
    frame.position.set(0, -0.006, -0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.05), darkPolymerMat);
    grip.position.set(0, -0.068, 0.045);
    grip.rotation.x = 0.26;
    const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.04, 10), gunmetalMat);
    barrelTip.rotation.x = Math.PI / 2;
    barrelTip.position.set(0, 0.024, -0.17);
    const ironSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.01, 0.014), opticGlassMat);
    ironSight.position.set(0, 0.052, -0.14);

    root.add(slide, frame, grip, barrelTip, ironSight);
    muzzleZ = -0.2;
    muzzleY = 0.024;
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, muzzleY, muzzleZ);
  root.add(muzzlePoint);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), flashMat);
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  const hipOffset =
    weaponId === 'p220'
      ? new THREE.Vector3(0.22, -0.2, -0.36)
      : new THREE.Vector3(0.24, -0.22, -0.44);

  const adsOffset =
    weaponId === 'p220'
      ? new THREE.Vector3(0, -0.055, -0.32)
      : weaponId === 'awp90'
        ? new THREE.Vector3(0, -0.095, -0.35)
        : new THREE.Vector3(0, -0.075, -0.34);

  root.position.copy(hipOffset);

  return { root, muzzlePoint, muzzleFlash, adsOffset, hipOffset };
}

export interface SoldierRig {
  root: THREE.Group;
  headMesh: THREE.Mesh;
  bodyMesh: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  hitMeshes: THREE.Mesh[];
  dispose: () => void;
}

export function buildSoldierRig(team: TeamId, isPracticeTarget = false): SoldierRig {
  const root = new THREE.Group();

  const primaryColor = isPracticeTarget
    ? 0xf59e0b
    : team === 'blue'
      ? 0x2563eb
      : 0xdc2626;
  const trimColor = isPracticeTarget
    ? 0xfef08a
    : team === 'blue'
      ? 0x38bdf8
      : 0xf97316;

  const armorMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.48,
    metalness: 0.25,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.85,
    metalness: 0.08,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    roughness: 0.42,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: trimColor,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.6,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.35,
    metalness: 0.78,
  });

  // Legs pivoted at hip y = 0.82
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.82, 0);
  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.24), fabricMat);
  leftLegMesh.position.y = -0.41;
  leftLegMesh.castShadow = true;
  leftLegMesh.userData.hitZone = 'body';
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.3), helmetMat);
  leftBoot.position.set(0, -0.74, 0.03);
  leftBoot.userData.hitZone = 'body';
  leftLeg.add(leftLegMesh, leftBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.82, 0);
  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.24), fabricMat);
  rightLegMesh.position.y = -0.41;
  rightLegMesh.castShadow = true;
  rightLegMesh.userData.hitZone = 'body';
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.3), helmetMat);
  rightBoot.position.set(0, -0.74, 0.03);
  rightBoot.userData.hitZone = 'body';
  rightLeg.add(rightLegMesh, rightBoot);

  // Torso
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), armorMat);
  bodyMesh.position.set(0, 1.16, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.userData.hitZone = 'body';

  const chestRig = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.36), helmetMat);
  chestRig.position.set(0, 1.24, 0);
  chestRig.userData.hitZone = 'body';

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.16), fabricMat);
  backpack.position.set(0, 1.18, -0.22);
  backpack.userData.hitZone = 'body';

  // Head + Helmet + Visor
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), helmetMat);
  headMesh.position.set(0, 1.69, 0);
  headMesh.castShadow = true;
  headMesh.userData.hitZone = 'head';

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.06), visorMat);
  visor.position.set(0, 1.7, 0.16);
  visor.userData.hitZone = 'head';

  // Arms + Rifle
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.37, 1.36, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.54, 0.18), fabricMat);
  leftArmMesh.position.set(0, -0.18, 0.12);
  leftArmMesh.rotation.x = -0.75;
  leftArmMesh.userData.hitZone = 'body';
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.37, 1.36, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.54, 0.18), fabricMat);
  rightArmMesh.position.set(0, -0.18, 0.14);
  rightArmMesh.rotation.x = -0.85;
  rightArmMesh.userData.hitZone = 'body';
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.72), gunMat);
  rifleBody.position.set(-0.14, -0.2, 0.42);
  rifleBody.userData.hitZone = 'body';
  rightArm.add(rightArmMesh, rifleBody);

  root.add(leftLeg, rightLeg, bodyMesh, chestRig, backpack, headMesh, visor, leftArm, rightArm);

  const hitMeshes = [
    headMesh,
    visor,
    bodyMesh,
    chestRig,
    backpack,
    leftLegMesh,
    rightLegMesh,
    leftArmMesh,
    rightArmMesh,
  ];

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
      }
    });
    armorMat.dispose();
    fabricMat.dispose();
    helmetMat.dispose();
    visorMat.dispose();
    gunMat.dispose();
  };

  return { root, headMesh, bodyMesh, leftLeg, rightLeg, rightArm, leftArm, hitMeshes, dispose };
}

export function buildDogTagMesh(team: TeamId): THREE.Group {
  const g = new THREE.Group();
  const color = team === 'blue' ? 0x38bdf8 : 0xf97316;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.6,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
  });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.08), mat);
  plate.position.y = 0.65;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 24), ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  g.add(plate, halo);
  return g;
}
