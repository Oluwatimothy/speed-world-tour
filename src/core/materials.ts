import * as THREE from 'three';

/**
 * Every surface uses MeshBasicMaterial (unlit) and the cel-shading is baked into vertex colours.
 *
 * Why: lit materials go through the host engine's lighting/shadow pipeline, and some mobile GPUs
 * (e.g. Mali on Galaxy S10) fail to draw them at all. Unlit shaders are the simplest program there
 * is, render on every device, and are cheaper on phones.
 */

const SHADED = 'swtShaded';
// key light: upper-left, angled toward the camera so the faces we see get the bright band
const LIGHT = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();

function shaded(color: number, map?: THREE.Texture): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, map: map ?? null, vertexColors: true });
  m.userData[SHADED] = true;
  return m;
}

/** A shaded material that is NOT shared, for surfaces whose colour animates (road, sidewalks). */
export function uniqueShaded(color: number, map?: THREE.Texture): THREE.MeshBasicMaterial {
  return shaded(color, map);
}

const toonCache = new Map<string, THREE.MeshBasicMaterial>();

/** Cel-shaded look (baked). Name kept from the original lit version. */
export function toon(color: number, map?: THREE.Texture): THREE.MeshBasicMaterial {
  const key = `${color}:${map?.uuid ?? ''}`;
  const hit = toonCache.get(key);
  if (hit) return hit;
  const m = shaded(color, map);
  toonCache.set(key, m);
  return m;
}

/** Same baked shading, used for the world. */
export function lambert(color: number, map?: THREE.Texture, _emissive = 0x000000): THREE.MeshBasicMaterial {
  return toon(color, map);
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

/** Bake three shading bands into a geometry's vertex colours (once per geometry). */
export function shadeGeometry(g: THREE.BufferGeometry): void {
  if (g.userData[SHADED] || g.getAttribute('color')) return;
  const normal = g.getAttribute('normal');
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let v = 0.8;
    if (normal) {
      n.fromBufferAttribute(normal, i);
      const d = n.dot(LIGHT);
      v = d > 0.55 ? 1.0 : d > 0.1 ? 0.86 : d > -0.35 ? 0.72 : 0.6;
      if (n.y > 0.7) v = Math.max(v, 0.95); // tops catch the sky
    }
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.userData[SHADED] = true;
}

/** Give every mesh under root that uses a shaded material the baked colours it needs. */
export function bakeShading(root: THREE.Object3D): void {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some(m => m && (m as THREE.Material).userData?.[SHADED])) shadeGeometry(mesh.geometry);
  });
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
