import * as THREE from 'three';

import { CITIES, LANE_WIDTH, ROAD_HALF, type CityTheme } from './config.js';
import { bakeShading, basic, lambert, shadeGeometry, uniqueShaded } from './materials.js';
import { labelTexture, laneLineTexture, roadTexture, windowTexture } from './textures.js';

const ROAD_LEN = 260;
const ROAD_TILE = 9;
const BUILDING_SPACING = 11;
const BUILDINGS_PER_SIDE = 22;
const PROP_SPACING = 16;
const PROPS = 14;

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

/** A box whose UVs repeat the facade texture by real size, so windows never stretch. */
function facadeGeometry(w: number, h: number, d: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // faces in order +x,-x,+y,-y,+z,-z, 4 verts each
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [fu, fv] = dims[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * (fu / 4), uv.getY(idx) * (fv / 7));
    }
  }
  uv.needsUpdate = true;
  g.translate(0, h / 2, 0);
  return g;
}

interface Building {
  group: THREE.Group;
  body: THREE.Mesh;
  sign: THREE.Mesh;
  roof: THREE.Mesh;
  side: number;
  depth: number;
}

interface Prop {
  group: THREE.Group;
  variants: Record<CityTheme['prop'], THREE.Group>;
}

export class Environment {
  readonly root = new THREE.Group();
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly fog: THREE.Fog;
  private readonly sky: THREE.Mesh;
  private readonly skyColors: THREE.BufferAttribute;
  private readonly road: THREE.Mesh;
  private readonly roadMat: THREE.MeshBasicMaterial;
  private readonly lines: THREE.Mesh;
  private readonly walkMat: THREE.MeshBasicMaterial;
  private readonly groundMat: THREE.MeshBasicMaterial;
  private readonly kerbMat: THREE.MeshBasicMaterial;
  private readonly buildings: Building[] = [];
  private readonly props: Prop[] = [];
  private readonly geos: THREE.BoxGeometry[] = [];
  private readonly arches: { group: THREE.Group; z: number }[] = [];
  private readonly rain: THREE.Points;
  private roadOffset = 0;
  private cityIndex = 0;
  /** colours lerp toward the current city */
  private readonly cur = {
    skyTop: new THREE.Color(), skyBottom: new THREE.Color(), fog: new THREE.Color(),
    sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
    road: new THREE.Color(), walk: new THREE.Color(),
  };
  private sunIntensity = 1;
  private hemiIntensity = 1;
  private fogNear = 40;
  private fogFar = 170;

  constructor(private readonly scene: { fog: THREE.Fog | THREE.FogExp2 | null; background: THREE.Color | THREE.Texture | null }) {
    const city = CITIES[0];
    this.fog = new THREE.Fog(city.fog, city.fogNear, city.fogFar);
    scene.fog = this.fog;
    scene.background = new THREE.Color(city.fog);

    this.hemi = new THREE.HemisphereLight(city.hemiSky, city.hemiGround, city.hemiIntensity);
    this.sun = new THREE.DirectionalLight(city.sun, city.sunIntensity);
    this.sun.position.set(-6, 14, 6);
    // lights are kept for colour bookkeeping but not added: all surfaces are unlit with baked shading

    // sky dome with vertex-colour gradient (works on WebGL and WebGPU, no custom shaders)
    const skyGeo = new THREE.SphereGeometry(380, 24, 12);
    const colors = new Float32Array(skyGeo.attributes.position.count * 3);
    this.skyColors = new THREE.BufferAttribute(colors, 3);
    skyGeo.setAttribute('color', this.skyColors);
    this.sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -10;
    this.root.add(this.sky);

    // road
    const roadTex = roadTexture('#ffffff');
    roadTex.repeat.set(1, ROAD_LEN / ROAD_TILE);
    this.roadMat = uniqueShaded(city.road, roadTex);
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(LANE_WIDTH * 3, ROAD_LEN), this.roadMat);
    this.road.rotation.x = -Math.PI / 2;
    this.road.position.z = -ROAD_LEN / 2 + 25;
    this.root.add(this.road);
    const linesTex = laneLineTexture();
    linesTex.repeat.set(1, ROAD_LEN / ROAD_TILE);
    this.lines = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH * 3, ROAD_LEN),
      new THREE.MeshBasicMaterial({ map: linesTex, transparent: true, depthWrite: false }),
    );
    this.lines.rotation.x = -Math.PI / 2;
    this.lines.position.set(0, 0.015, this.road.position.z);
    this.root.add(this.lines);

    this.walkMat = uniqueShaded(city.sidewalk);
    this.kerbMat = uniqueShaded(0xdddddd);
    this.groundMat = uniqueShaded(city.sidewalk);
    for (const side of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, ROAD_LEN), this.walkMat);
      walk.position.set(side * (LANE_WIDTH * 1.5 + 2.5), 0.12, -ROAD_LEN / 2 + 25);
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, ROAD_LEN), this.kerbMat);
      kerb.position.set(side * (LANE_WIDTH * 1.5 + 0.1), 0.15, -ROAD_LEN / 2 + 25);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, ROAD_LEN), this.groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(side * 105, -0.02, -ROAD_LEN / 2 + 25);
      this.root.add(walk, kerb, ground);
    }

    // facade geometry variants
    const sizes: [number, number, number][] = [
      [8, 14, 8], [9, 22, 9], [7, 30, 8], [10, 11, 9], [8, 40, 8], [9, 18, 10], [7, 26, 7],
    ];
    for (const [w, h, d] of sizes) {
      const g = facadeGeometry(w, h, d);
      shadeGeometry(g);
      this.geos.push(g);
    }

    for (const side of [-1, 1]) {
      for (let i = 0; i < BUILDINGS_PER_SIDE; i++) {
        const b = this.makeBuilding(side);
        this.placeBuilding(b, 20 - i * BUILDING_SPACING - (side > 0 ? BUILDING_SPACING / 2 : 0));
        this.buildings.push(b);
      }
    }

    for (let i = 0; i < PROPS; i++) {
      const p = this.makeProp();
      const side = i % 2 === 0 ? -1 : 1;
      p.group.position.set(side * (LANE_WIDTH * 1.5 + 1.3), 0.25, 10 - i * PROP_SPACING);
      p.group.rotation.y = side > 0 ? Math.PI : 0;
      this.applyProp(p);
      this.props.push(p);
      this.root.add(p.group);
    }

    // rain for London (cheap points, hidden elsewhere)
    const rainCount = 900;
    const rp = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rp[i * 3] = (Math.random() - 0.5) * 40;
      rp[i * 3 + 1] = Math.random() * 20;
      rp[i * 3 + 2] = -Math.random() * 80 + 10;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.09, transparent: true, opacity: 0.6, depthWrite: false }));
    this.rain.visible = false;
    this.root.add(this.rain);

    bakeShading(this.root);
    this.snapToCity(0);
  }

  private makeBuilding(side: number): Building {
    const group = new THREE.Group();
    const body = new THREE.Mesh(this.geos[0], lambert(0xffffff));
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 1.6), basic(0xff2e9a));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lambert(0x444444));
    group.add(body, sign, roof);
    this.root.add(group);
    return { group, body, sign, roof, side, depth: 8 };
  }

  private placeBuilding(b: Building, z: number): void {
    const city = CITIES[this.cityIndex];
    const gi = Math.floor(Math.random() * this.geos.length);
    const geo = this.geos[gi];
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const w = bb.max.x - bb.min.x;
    const h = bb.max.y - bb.min.y;
    const d = bb.max.z - bb.min.z;
    b.depth = d;
    b.body.geometry = geo;
    const ci = Math.floor(Math.random() * city.buildingColors.length);
    const tex = windowTexture(city.windowLit, city.windowDark, ci + this.cityIndex * 10);
    b.body.material = lambert(city.buildingColors[ci], tex);
    const setback = 0.3 + Math.random() * 1.5;
    b.group.position.set(b.side * (ROAD_HALF + 5 + w / 2 + setback), 0, z);
    // neon blade sign facing the road
    const neon = city.neon[Math.floor(Math.random() * city.neon.length)];
    b.sign.material = basic(neon);
    b.sign.visible = city.id === 'tokyo' || Math.random() < 0.35;
    b.sign.position.set(-b.side * (w / 2 + 0.3), Math.min(h - 3.5, 5 + Math.random() * 6), (Math.random() - 0.5) * d * 0.5);
    b.sign.scale.y = city.id === 'tokyo' ? 1 : 0.5;
    // rooftop box (water tank / AC unit)
    b.roof.visible = Math.random() < 0.6;
    b.roof.scale.set(w * 0.3, 1.5, d * 0.3);
    b.roof.position.set((Math.random() - 0.5) * w * 0.4, h + 0.75, 0);
  }

  private makeProp(): Prop {
    const group = new THREE.Group();
    const lantern = new THREE.Group();
    {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6), lambert(0x222233));
      pole.position.y = 1.7;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.7, 10), basic(0xff4a6e));
      lamp.position.set(0, 3.2, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 0.12, 10), lambert(0x222233));
      cap.position.y = 3.6;
      lantern.add(pole, lamp, cap);
    }
    const palm = new THREE.Group();
    {
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.015, 0.2 - i * 0.015, 1.3, 7), lambert(0x8a5a33));
        seg.position.set(i * i * 0.04, 0.65 + i * 1.2, 0);
        seg.rotation.z = -i * 0.06;
        palm.add(seg);
      }
      for (let i = 0; i < 7; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.6, 4), lambert(0x2e9e4a));
        const a = (i / 7) * Math.PI * 2;
        leaf.position.set(0.64 + Math.cos(a) * 0.9, 6.0, Math.sin(a) * 0.9);
        leaf.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2 - 0.0);
        palm.add(leaf);
      }
    }
    const keke = new THREE.Group();
    {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 2.2), lambert(0xffc400));
      body.position.y = 0.9;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 2.0), lambert(0x111111));
      roof.position.y = 1.9;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.15, 2.22), lambert(0x111111));
      stripe.position.y = 0.8;
      for (const zz of [-0.8, 0.7]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.36, 10), lambert(0x151515));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(0, 0.28, zz);
        keke.add(wheel);
      }
      for (const sx of [-0.6, 0.6]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), lambert(0x111111));
        post.position.set(sx, 1.6, -0.9);
        keke.add(post);
      }
      keke.add(body, roof, stripe);
      keke.rotation.y = Math.PI / 2;
    }
    const phonebox = new THREE.Group();
    {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1, 2.5, 1), lambert(0xd7261e));
      box.position.y = 1.25;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), lambert(0xb81e18));
      top.position.y = 2.6;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.4), basic(0xfff2b0));
      glass.position.set(0.51, 1.5, 0);
      glass.rotation.y = Math.PI / 2;
      phonebox.add(box, top, glass);
    }
    group.add(lantern, palm, keke, phonebox);
    return { group, variants: { lantern, palm, keke, phonebox } };
  }

  private applyProp(p: Prop): void {
    const city = CITIES[this.cityIndex];
    for (const [k, g] of Object.entries(p.variants)) g.visible = k === city.prop;
  }

  /** Big welcome gate spanning the road at a city boundary. */
  spawnArch(cityIdx: number, z: number): void {
    const city = CITIES[cityIdx];
    const group = new THREE.Group();
    const span = ROAD_HALF * 2 + 3;
    const pillarMat = lambert(city.barrier[0]);
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), pillarMat);
      pillar.position.set(sx * span / 2, 4.5, 0);
      group.add(pillar);
    }
    const signTex = labelTexture(`WELCOME TO ${city.name}`, hex(city.barrier[0]), hex(city.barrier[1] === 0xffffff ? 0x111111 : 0xffffff), 1024, 128);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 2, 0.4), [
      pillarMat, pillarMat, pillarMat, pillarMat, basic(0xffffff, { map: signTex }), basic(0xffffff, { map: signTex }),
    ]);
    sign.position.y = 8.4;
    group.add(sign);
    bakeShading(group);
    group.position.z = z;
    this.root.add(group);
    this.arches.push({ group, z });
  }

  setCity(idx: number): void {
    this.cityIndex = idx % CITIES.length;
    this.rain.visible = CITIES[this.cityIndex].id === 'london';
  }

  /** Jump colours immediately (used on reset). */
  snapToCity(idx: number): void {
    this.setCity(idx);
    const c = CITIES[this.cityIndex];
    this.cur.skyTop.setHex(c.skyTop);
    this.cur.skyBottom.setHex(c.skyBottom);
    this.cur.fog.setHex(c.fog);
    this.cur.sun.setHex(c.sun);
    this.cur.hemiSky.setHex(c.hemiSky);
    this.cur.hemiGround.setHex(c.hemiGround);
    this.cur.road.setHex(c.road);
    this.cur.walk.setHex(c.sidewalk);
    this.sunIntensity = c.sunIntensity;
    this.hemiIntensity = c.hemiIntensity;
    this.fogNear = c.fogNear;
    this.fogFar = c.fogFar;
    for (const b of this.buildings) this.placeBuilding(b, b.group.position.z);
    for (const p of this.props) this.applyProp(p);
    for (const a of this.arches) this.root.remove(a.group);
    this.arches.length = 0;
    this.applyColors();
  }

  private applyColors(): void {
    const pos = this.sky.geometry.attributes.position as THREE.BufferAttribute;
    const col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 380;
      const t = THREE.MathUtils.clamp((y + 0.05) / 0.55, 0, 1);
      col.copy(this.cur.skyBottom).lerp(this.cur.skyTop, Math.pow(t, 0.7));
      this.skyColors.setXYZ(i, col.r, col.g, col.b);
    }
    this.skyColors.needsUpdate = true;
    this.fog.color.copy(this.cur.fog);
    this.fog.near = this.fogNear;
    this.fog.far = this.fogFar;
    if (this.scene.background instanceof THREE.Color) this.scene.background.copy(this.cur.fog);
    this.sun.color.copy(this.cur.sun);
    this.sun.intensity = this.sunIntensity;
    this.hemi.color.copy(this.cur.hemiSky);
    this.hemi.groundColor.copy(this.cur.hemiGround);
    this.hemi.intensity = this.hemiIntensity;
    this.roadMat.color.copy(this.cur.road);
    this.walkMat.color.copy(this.cur.walk);
    this.groundMat.color.copy(this.cur.walk).multiplyScalar(0.85);
  }

  update(dt: number, dz: number, cameraPos: THREE.Vector3): void {
    // scroll road texture
    this.roadOffset = (this.roadOffset + dz / ROAD_TILE) % 1;
    const map = this.roadMat.map;
    if (map) map.offset.y = this.roadOffset;
    const lmap = (this.lines.material as THREE.MeshBasicMaterial).map;
    if (lmap) lmap.offset.y = this.roadOffset;

    this.sky.position.copy(cameraPos);

    const farZ = 20 - BUILDINGS_PER_SIDE * BUILDING_SPACING;
    for (const b of this.buildings) {
      b.group.position.z += dz;
      if (b.group.position.z - b.depth / 2 > 22) this.placeBuilding(b, b.group.position.z - BUILDINGS_PER_SIDE * BUILDING_SPACING);
      if (b.group.position.z < farZ - 40) b.group.position.z += BUILDINGS_PER_SIDE * BUILDING_SPACING;
    }
    for (const p of this.props) {
      p.group.position.z += dz;
      if (p.group.position.z > 16) {
        p.group.position.z -= PROPS * PROP_SPACING;
        this.applyProp(p);
      }
    }
    for (let i = this.arches.length - 1; i >= 0; i--) {
      const a = this.arches[i];
      a.group.position.z += dz;
      if (a.group.position.z > 30) {
        this.root.remove(a.group);
        this.arches.splice(i, 1);
      }
    }
    if (this.rain.visible) {
      const rp = this.rain.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rp.count; i++) {
        let y = rp.getY(i) - dt * 22;
        let z = rp.getZ(i) + dz;
        if (y < 0) y += 20;
        if (z > 12) z -= 90;
        rp.setY(i, y);
        rp.setZ(i, z);
      }
      rp.needsUpdate = true;
    }

    // ease colours toward the target city
    const c = CITIES[this.cityIndex];
    const k = 1 - Math.exp(-dt * 1.2);
    this.cur.skyTop.lerp(new THREE.Color(c.skyTop), k);
    this.cur.skyBottom.lerp(new THREE.Color(c.skyBottom), k);
    this.cur.fog.lerp(new THREE.Color(c.fog), k);
    this.cur.sun.lerp(new THREE.Color(c.sun), k);
    this.cur.hemiSky.lerp(new THREE.Color(c.hemiSky), k);
    this.cur.hemiGround.lerp(new THREE.Color(c.hemiGround), k);
    this.cur.road.lerp(new THREE.Color(c.road), k);
    this.cur.walk.lerp(new THREE.Color(c.sidewalk), k);
    this.sunIntensity += (c.sunIntensity - this.sunIntensity) * k;
    this.hemiIntensity += (c.hemiIntensity - this.hemiIntensity) * k;
    this.fogNear += (c.fogNear - this.fogNear) * k;
    this.fogFar += (c.fogFar - this.fogFar) * k;
    this.applyColors();
  }
}
