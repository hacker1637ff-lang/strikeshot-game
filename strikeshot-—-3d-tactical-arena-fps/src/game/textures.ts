import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  concreteGrid: THREE.CanvasTexture;
  sandstoneFloor: THREE.CanvasTexture;
  foundryFloor: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  containerOrange: THREE.CanvasTexture;
  containerSlate: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  hazardConcrete: THREE.CanvasTexture;
  sandstoneWall: THREE.CanvasTexture;
  steelGrate: THREE.CanvasTexture;
  dispose: () => void;
}

function makeContainerTexture(baseHex: string, darkHex: string, stripeHex: string, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = darkHex;
    ctx.fillRect(x, 0, 7, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 7, 0, 2, 256);
  }

  // Top and bottom structural frame
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 240, 256, 16);

  // Center stencil band
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 118, 256, 20);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(28, 122, 68, 12);
  ctx.fillRect(108, 122, 26, 12);

  return finalizeTexture(canvas, anisotropy, 1, 1);
}

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Concrete Arena Grid (Cargo Yard)
  const [cCanvas, cCtx] = createCanvas(512);
  cCtx.fillStyle = '#5f6875';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const shade = 86 + Math.floor(Math.random() * 24);
    cCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    cCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(30, 38, 48, 0.42)';
  cCtx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, 512);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(512, p);
    cCtx.stroke();
  }
  cCtx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(10, 10, 492, 492);
  const concreteGrid = finalizeTexture(cCanvas, aniso, 16, 16);

  // 2. Sandstone Floor
  const [sCanvas, sCtx] = createCanvas(512);
  sCtx.fillStyle = '#c9ad82';
  sCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const r = 185 + Math.floor(Math.random() * 32);
    const g = 154 + Math.floor(Math.random() * 30);
    const b = 108 + Math.floor(Math.random() * 28);
    sCtx.fillStyle = `rgb(${r},${g},${b})`;
    sCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  sCtx.strokeStyle = 'rgba(130, 102, 68, 0.28)';
  sCtx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    sCtx.strokeRect(p, 0, 128, 512);
    sCtx.strokeRect(0, p, 512, 128);
  }
  const sandstoneFloor = finalizeTexture(sCanvas, aniso, 14, 14);

  // 3. Foundry Floor (Dark industrial tiles)
  const [fCanvas, fCtx] = createCanvas(512);
  fCtx.fillStyle = '#242b36';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3500; i++) {
    const v = 30 + Math.floor(Math.random() * 18);
    fCtx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    fCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  fCtx.strokeStyle = 'rgba(15, 20, 28, 0.75)';
  fCtx.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    fCtx.beginPath();
    fCtx.moveTo(p, 0);
    fCtx.lineTo(p, 512);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(0, p);
    fCtx.lineTo(512, p);
    fCtx.stroke();
  }
  fCtx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  fCtx.fillRect(0, 250, 512, 12);
  const foundryFloor = finalizeTexture(fCanvas, aniso, 14, 14);

  // 4. Shipping Containers
  const containerBlue = makeContainerTexture('#265b88', '#1a3f60', '#e2e8f0', aniso);
  const containerOrange = makeContainerTexture('#c85a22', '#903d14', '#fef3c7', aniso);
  const containerSlate = makeContainerTexture('#475569', '#2e3846', '#f59e0b', aniso);

  // 5. Wood Crate
  const [wCanvas, wCtx] = createCanvas(256);
  wCtx.fillStyle = '#a87844';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = y % 64 === 0 ? '#996b3a' : '#b2814c';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#624221';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  // Outer frame + diagonal brace
  wCtx.strokeStyle = '#7b522a';
  wCtx.lineWidth = 22;
  wCtx.strokeRect(11, 11, 234, 234);
  wCtx.beginPath();
  wCtx.moveTo(16, 16);
  wCtx.lineTo(240, 240);
  wCtx.lineWidth = 18;
  wCtx.stroke();
  const woodCrate = finalizeTexture(wCanvas, aniso, 1, 1);

  // 6. Hazard Concrete Barrier
  const [hCanvas, hCtx] = createCanvas(256);
  hCtx.fillStyle = '#7b8491';
  hCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const v = 112 + Math.floor(Math.random() * 24);
    hCtx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    hCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Yellow/black hazard stripe band
  hCtx.save();
  hCtx.beginPath();
  hCtx.rect(0, 180, 256, 44);
  hCtx.clip();
  hCtx.fillStyle = '#f59e0b';
  hCtx.fillRect(0, 180, 256, 44);
  hCtx.fillStyle = '#181c22';
  for (let x = -64; x < 320; x += 40) {
    hCtx.beginPath();
    hCtx.moveTo(x, 224);
    hCtx.lineTo(x + 20, 224);
    hCtx.lineTo(x + 44, 180);
    hCtx.lineTo(x + 24, 180);
    hCtx.closePath();
    hCtx.fill();
  }
  hCtx.restore();
  const hazardConcrete = finalizeTexture(hCanvas, aniso, 1, 1);

  // 7. Sandstone Wall
  const [swCanvas, swCtx] = createCanvas(256);
  swCtx.fillStyle = '#d4b88e';
  swCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 64;
    swCtx.fillStyle = 'rgba(120, 92, 58, 0.25)';
    swCtx.fillRect(0, y, 256, 3);
    for (let x = offset; x < 256; x += 128) {
      swCtx.fillRect(x, y, 3, 64);
    }
  }
  const sandstoneWall = finalizeTexture(swCanvas, aniso, 1, 1);

  // 8. Steel Grate / Catwalk
  const [gCanvas, gCtx] = createCanvas(256);
  gCtx.fillStyle = '#333b48';
  gCtx.fillRect(0, 0, 256, 256);
  gCtx.strokeStyle = '#536073';
  gCtx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 32) {
    gCtx.beginPath();
    gCtx.moveTo(i, 0);
    gCtx.lineTo(i, 256);
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.moveTo(0, i);
    gCtx.lineTo(256, i);
    gCtx.stroke();
  }
  const steelGrate = finalizeTexture(gCanvas, aniso, 4, 4);

  return {
    concreteGrid,
    sandstoneFloor,
    foundryFloor,
    containerBlue,
    containerOrange,
    containerSlate,
    woodCrate,
    hazardConcrete,
    sandstoneWall,
    steelGrate,
    dispose: () => {
      concreteGrid.dispose();
      sandstoneFloor.dispose();
      foundryFloor.dispose();
      containerBlue.dispose();
      containerOrange.dispose();
      containerSlate.dispose();
      woodCrate.dispose();
      hazardConcrete.dispose();
      sandstoneWall.dispose();
      steelGrate.dispose();
    },
  };
}
