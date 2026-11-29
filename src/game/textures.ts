import * as THREE from 'three';

export interface GameTextures {
  asphalt: THREE.CanvasTexture;
  earth: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  corrugated: THREE.CanvasTexture;
  camo: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createGameTextures(maxAnisotropy: number): GameTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Cracked Asphalt Road
  const [asphaltCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#26292e';
  aCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 26);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Faded dashed center stripe
  aCtx.fillStyle = 'rgba(212, 165, 58, 0.55)';
  aCtx.fillRect(248, 24, 16, 160);
  aCtx.fillRect(248, 270, 16, 160);
  // Subtle road cracks
  aCtx.strokeStyle = 'rgba(12, 14, 17, 0.7)';
  aCtx.lineWidth = 2;
  for (let c = 0; c < 6; c++) {
    aCtx.beginPath();
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 60;
      cy += (Math.random() - 0.5) * 60;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }
  const asphalt = finalizeTexture(asphaltCanvas, aniso, 1, 1);

  // 2. Scorched Earth & Grit Terrain
  const [earthCanvas, eCtx] = makeCanvas(512, 512);
  eCtx.fillStyle = '#38362e';
  eCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 42 + Math.floor(Math.random() * 28);
    const g = 40 + Math.floor(Math.random() * 24);
    const b = 33 + Math.floor(Math.random() * 20);
    eCtx.fillStyle = `rgb(${r},${g},${b})`;
    eCtx.fillRect(x, y, 3, 3);
  }
  // Dark scorch patches
  for (let p = 0; p < 10; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 25 + Math.random() * 45;
    const grad = eCtx.createRadialGradient(px, py, 2, px, py, rad);
    grad.addColorStop(0, 'rgba(22, 20, 18, 0.45)');
    grad.addColorStop(1, 'rgba(22, 20, 18, 0)');
    eCtx.fillStyle = grad;
    eCtx.beginPath();
    eCtx.arc(px, py, rad, 0, Math.PI * 2);
    eCtx.fill();
  }
  const earth = finalizeTexture(earthCanvas, aniso, 24, 24);

  // 3. Weathered Concrete Building Facade
  const [concCanvas, cCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#6d7073';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 86 + Math.floor(Math.random() * 42);
    cCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    cCtx.fillRect(x, y, 2, 2);
  }
  // Panel seam lines & grime drips
  cCtx.strokeStyle = 'rgba(34, 37, 41, 0.5)';
  cCtx.lineWidth = 2;
  for (let y = 64; y < 512; y += 128) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(512, y);
    cCtx.stroke();
  }
  for (let x = 64; x < 512; x += 128) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, 512);
    cCtx.stroke();
  }
  const concrete = finalizeTexture(concCanvas, aniso, 2, 2);

  // 4. Corrugated Warehouse Steel
  const [corrCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#474f56';
  wCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const grad = wCtx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#2e343a');
    grad.addColorStop(0.5, '#68737d');
    grad.addColorStop(1, '#2a3035');
    wCtx.fillStyle = grad;
    wCtx.fillRect(x, 0, 16, 256);
  }
  // Rust streaks
  wCtx.fillStyle = 'rgba(115, 58, 28, 0.24)';
  for (let r = 0; r < 14; r++) {
    wCtx.fillRect(Math.random() * 240, Math.random() * 180, 10 + Math.random() * 16, 40 + Math.random() * 80);
  }
  const corrugated = finalizeTexture(corrCanvas, aniso, 3, 2);

  // 5. Tactical Urban Camo Fabric
  const [camoCanvas, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#3c4338';
  mCtx.fillRect(0, 0, 256, 256);
  const camoColors = ['#2b3029', '#4f5748', '#222622', '#5b5645'];
  for (let i = 0; i < 65; i++) {
    mCtx.fillStyle = camoColors[i % camoColors.length];
    mCtx.fillRect(Math.random() * 230, Math.random() * 230, 18 + Math.random() * 34, 12 + Math.random() * 26);
  }
  const camo = finalizeTexture(camoCanvas, aniso, 1, 1);

  // 6. Military Supply Crate
  const [crateCanvas, kCtx] = makeCanvas(256, 256);
  kCtx.fillStyle = '#49523a';
  kCtx.fillRect(0, 0, 256, 256);
  kCtx.strokeStyle = '#292f21';
  kCtx.lineWidth = 14;
  kCtx.strokeRect(7, 7, 242, 242);
  kCtx.lineWidth = 8;
  kCtx.beginPath();
  kCtx.moveTo(14, 14);
  kCtx.lineTo(242, 242);
  kCtx.moveTo(242, 14);
  kCtx.lineTo(14, 242);
  kCtx.stroke();
  kCtx.fillStyle = '#d6a43b';
  kCtx.fillRect(88, 114, 80, 28);
  const crate = finalizeTexture(crateCanvas, aniso, 1, 1);

  // 7. Military Extraction Helipad
  const [heliCanvas, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#33373d';
  hCtx.fillRect(0, 0, 512, 512);
  hCtx.strokeStyle = '#eab308';
  hCtx.lineWidth = 18;
  hCtx.beginPath();
  hCtx.arc(256, 256, 210, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.fillStyle = '#eab308';
  hCtx.fillRect(164, 146, 36, 220);
  hCtx.fillRect(312, 146, 36, 220);
  hCtx.fillRect(164, 238, 184, 36);
  const helipad = finalizeTexture(heliCanvas, aniso, 1, 1);

  // 8. Soft Contact Shadow Sprite
  const [shadCanvas, sCtx] = makeCanvas(128, 128);
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  sGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shadCanvas, 1, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphalt,
    earth,
    concrete,
    corrugated,
    camo,
    crate,
    helipad,
    contactShadow,
    dispose: () => {
      asphalt.dispose();
      earth.dispose();
      concrete.dispose();
      corrugated.dispose();
      camo.dispose();
      crate.dispose();
      helipad.dispose();
      contactShadow.dispose();
    },
  };
}
