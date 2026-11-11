import * as THREE from 'three';

let gradient: THREE.DataTexture | null = null;

/** Three-band ramp so characters read as cel-shaded on every renderer. */
function toonRamp(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const toonCache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: number, map?: THREE.Texture): THREE.MeshToonMaterial {
  const key = `${color}:${map?.uuid ?? ''}`;
  const hit = toonCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), map: map ?? null });
  toonCache.set(key, m);
  return m;
}

const lambertCache = new Map<string, THREE.MeshLambertMaterial>();

export function lambert(color: number, map?: THREE.Texture, emissive = 0x000000): THREE.MeshLambertMaterial {
  const key = `${color}:${map?.uuid ?? ''}:${emissive}`;
  const hit = lambertCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshLambertMaterial({ color, map: map ?? null, emissive });
  lambertCache.set(key, m);
  return m;
}

const basicCache = new Map<string, THREE.MeshBasicMaterial>();

export function basic(color: number, opts: Partial<THREE.MeshBasicMaterialParameters> = {}): THREE.MeshBasicMaterial {
  const key = `${color}:${JSON.stringify(opts, (_k, v) => (v instanceof THREE.Texture ? v.uuid : v))}`;
  const hit = basicCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshBasicMaterial({ color, ...opts });
  basicCache.set(key, m);
  return m;
}

/** Shared soft blob shadow texture (radial gradient). */
let blobTex: THREE.CanvasTexture | null = null;
export function blobShadowMaterial(): THREE.MeshBasicMaterial {
  if (!blobTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  return basic(0xffffff, { map: blobTex, transparent: true, depthWrite: false });
}
