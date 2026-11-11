import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function finish(key: string, c: HTMLCanvasElement, repeat = false): THREE.Texture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  cache.set(key, t);
  return t;
}

/** Facade texture: a grid of windows, some lit. Tinted by the material colour. */
export function windowTexture(lit: string, dark: string, seed: number): THREE.Texture {
  const key = `win:${lit}:${dark}:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(128, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 256);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let y = 10; y < 250; y += 22) {
    for (let x = 10; x < 120; x += 27) {
      ctx.fillStyle = rnd() > 0.45 ? lit : dark;
      ctx.fillRect(x, y, 17, 13);
    }
  }
  return finish(key, c, true);
}

/** Back of the jersey: name + number. */
export function jerseyBackTexture(): THREE.Texture {
  const key = 'jersey-back';
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#d8132b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#0b7a3b';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Archivo Black", Impact, sans-serif';
  ctx.fillText('SPEED', 128, 78);
  ctx.font = '900 128px "Archivo Black", Impact, sans-serif';
  ctx.fillText('7', 128, 210);
  return finish(key, c);
}

export function jerseyFrontTexture(): THREE.Texture {
  const key = 'jersey-front';
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#d8132b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#0b7a3b';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = '#ffd400';
  ctx.beginPath();
  ctx.arc(80, 80, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px "Archivo Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', 128, 190);
  return finish(key, c);
}

/**
 * Whole-head wrap (equirectangular for SphereGeometry): skin everywhere, face drawn at u=0.75,
 * which is the side of the sphere facing -z (the running direction).
 */
export function faceTexture(mode: 'hype' | 'focus'): THREE.Texture {
  const key = `face:${mode}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(1024, 512);
  ctx.fillStyle = '#7a4a2c';
  ctx.fillRect(0, 0, 1024, 512);
  // face block is drawn in a 256x256 local frame centred on u=0.75, slightly below the equator
  ctx.save();
  ctx.translate(768 - 128, 256 - 150);
  ctx.scale(1, 1.15);
  drawFace(ctx, mode);
  ctx.restore();
  return finish(key, c);
}

function drawFace(ctx: CanvasRenderingContext2D, mode: 'hype' | 'focus'): void {
  // eyebrows
  ctx.strokeStyle = '#1a0f0a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mode === 'hype') {
    ctx.moveTo(62, 78); ctx.lineTo(108, 66);
    ctx.moveTo(148, 66); ctx.lineTo(194, 78);
  } else {
    ctx.moveTo(62, 76); ctx.lineTo(108, 86);
    ctx.moveTo(148, 86); ctx.lineTo(194, 76);
  }
  ctx.stroke();
  // eyes
  for (const x of [86, 170]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, 112, 22, mode === 'hype' ? 24 : 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0f0a';
    ctx.beginPath();
    ctx.arc(x + 2, 114, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + 6, 109, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // mouth
  ctx.fillStyle = '#2a0c0c';
  ctx.beginPath();
  if (mode === 'hype') {
    ctx.ellipse(128, 184, 40, 30, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(128, 182, 30, 12, 0, 0, Math.PI);
  }
  ctx.fill();
  if (mode === 'hype') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(98, 160, 60, 12);
    ctx.fillStyle = '#e0586a';
    ctx.beginPath();
    ctx.ellipse(128, 200, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Transparent lane-marking overlay (dashes between lanes, solid yellow edges). */
export function laneLineTexture(): THREE.Texture {
  const key = 'lanelines';
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(256 / 3 - 3, 0, 6, 120);
  ctx.fillRect((256 * 2) / 3 - 3, 0, 6, 120);
  ctx.fillStyle = 'rgba(255,212,0,0.95)';
  ctx.fillRect(3, 0, 7, 256);
  ctx.fillRect(246, 0, 7, 256);
  return finish(key, c, true);
}

/** Lane markings on the road, tiles along z. */
export function roadTexture(base: string): THREE.Texture {
  const key = `road:${base}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  // subtle asphalt grain
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const laneLine = (x: number) => {
    ctx.fillRect(x - 3, 0, 6, 110);
  };
  // road spans 3 lanes; lines between lanes at 1/3 and 2/3
  laneLine(256 / 3);
  laneLine((256 * 2) / 3);
  ctx.fillStyle = 'rgba(255,214,0,0.9)';
  ctx.fillRect(4, 0, 7, 256);
  ctx.fillRect(245, 0, 7, 256);
  return finish(key, c, true);
}

/** Text on a coloured panel — banners, vehicle sides, arch signs. */
export function labelTexture(text: string, bg: string, fg: string, w = 512, h = 128): THREE.Texture {
  const key = `label:${text}:${bg}:${fg}:${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = Math.floor(h * 0.62);
  ctx.font = `900 ${size}px "Archivo Black", Impact, sans-serif`;
  while (ctx.measureText(text).width > w * 0.9 && size > 10) {
    size -= 2;
    ctx.font = `900 ${size}px "Archivo Black", Impact, sans-serif`;
  }
  ctx.fillText(text, w / 2, h / 2 + 2);
  return finish(key, c);
}

/** Black/colour hazard stripes for barriers. */
export function stripeTexture(a: string, b: string): THREE.Texture {
  const key = `stripe:${a}:${b}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(128, 32);
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = b;
  for (let x = -32; x < 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 16, 32);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 16, 0);
    ctx.closePath();
    ctx.fill();
  }
  return finish(key, c);
}

/** Football panel pattern. */
export function ballTexture(): THREE.Texture {
  const key = 'ball';
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#16161c';
  const pts: [number, number][] = [[32, 30], [96, 64], [160, 30], [224, 64], [32, 98], [160, 98]];
  for (const [x, y] of pts) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * 15;
      const py = y + Math.sin(a) * 15;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  return finish(key, c, true);
}
