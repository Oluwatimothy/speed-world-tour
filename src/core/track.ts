import * as THREE from 'three';

import { CITIES, LANES, LANE_WIDTH, TUNING, type CityTheme, type ObstacleKind } from './config.js';
import { bakeShading, basic, lambert, toon } from './materials.js';
import { ballTexture, labelTexture, stripeTexture, windowTexture } from './textures.js';

export interface Obstacle {
  kind: ObstacleKind;
  lane: number;
  mesh: THREE.Object3D;
  /** half extents and vertical span of the hitbox */
  halfW: number;
  halfL: number;
  yMin: number;
  yMax: number;
  /** extra speed toward the player (oncoming traffic) */
  vel: number;
  passed: boolean;
  smashed: boolean;
  spin: THREE.Vector3;
  fly: THREE.Vector3;
  life: number;
  hinted: boolean;
}

export interface Pickup {
  kind: 'ball' | 'trophy';
  mesh: THREE.Object3D;
  lane: number;
  baseY: number;
  taken: boolean;
  t: number;
}

export type TutorialStep = 'jump' | 'slide' | 'dodge';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

// shared geometry
const G = {
  ball: new THREE.SphereGeometry(0.32, 14, 10),
  box: new THREE.BoxGeometry(1, 1, 1),
  wheel: new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12),
  pole: new THREE.CylinderGeometry(0.07, 0.07, 1, 6),
  cup: new THREE.CylinderGeometry(0.34, 0.16, 0.5, 12),
  ring: new THREE.TorusGeometry(0.5, 0.05, 6, 24),
};

export class Track {
  readonly root = new THREE.Group();
  readonly obstacles: Obstacle[] = [];
  readonly pickups: Pickup[] = [];
  private cursor = -40;
  private cityIdx = 0;
  private sinceTrophy = 0;
  private tutorialQueue: TutorialStep[] = [];
  private lastPlayerLane = 1;
  /** fired when a tutorial obstacle gets close, so the HUD can show a hint */
  onHint: ((step: TutorialStep) => void) | null = null;
  private readonly hintSteps = new WeakMap<Obstacle, TutorialStep>();

  reset(tutorial: boolean): void {
    for (const o of this.obstacles) this.root.remove(o.mesh);
    for (const p of this.pickups) this.root.remove(p.mesh);
    this.obstacles.length = 0;
    this.pickups.length = 0;
    this.cursor = -45;
    this.sinceTrophy = 0;
    this.cityIdx = 0;
    this.tutorialQueue = tutorial ? ['dodge', 'jump', 'slide'] : [];
  }

  setCity(idx: number): void {
    this.cityIdx = idx % CITIES.length;
  }

  setPlayerLane(lane: number): void {
    this.lastPlayerLane = lane;
  }

  /** Leave a clean stretch of road (used at city boundaries and after revives). */
  clearAhead(distance: number): void {
    this.cursor = Math.min(this.cursor, -distance);
    for (const o of this.obstacles) {
      if (o.mesh.position.z > -distance && o.mesh.position.z < 0) {
        o.smashed = true;
        o.life = 0;
      }
    }
  }

  private get city(): CityTheme {
    return CITIES[this.cityIdx];
  }

  // ------------------------------------------------------------ meshes

  private barrierMesh(): THREE.Object3D {
    const c = this.city;
    const g = new THREE.Group();
    const stripe = stripeTexture(hex(c.barrier[0]), hex(c.barrier[1]));
    const board = new THREE.Mesh(G.box, lambert(0xffffff, stripe));
    board.scale.set(LANE_WIDTH * 0.9, 0.42, 0.18);
    board.position.y = 0.78;
    g.add(board);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(G.box, lambert(c.barrier[1] === 0xffffff ? 0x333333 : c.barrier[1]));
      leg.scale.set(0.12, 0.95, 0.5);
      leg.position.set(sx * LANE_WIDTH * 0.38, 0.47, 0);
      g.add(leg);
    }
    return g;
  }

  private bannerMesh(lanes: number): THREE.Object3D {
    const c = this.city;
    const g = new THREE.Group();
    const w = LANE_WIDTH * lanes;
    const tex = labelTexture(c.bannerText, hex(c.neon[0]), '#ffffff', 1024, 160);
    const face = basic(0xffffff, { map: tex });
    const edge = lambert(c.neon[0]);
    const board = new THREE.Mesh(G.box, [edge, edge, edge, edge, face, face]);
    board.scale.set(w - 0.2, 0.95, 0.2);
    board.position.y = 1.35 + 0.475;
    g.add(board);
    for (const sx of [-1, 1]) {
      const pole = new THREE.Mesh(G.pole, lambert(0x2a2a30));
      pole.scale.y = 2.4;
      pole.position.set(sx * (w / 2 - 0.05), 1.2, 0);
      g.add(pole);
    }
    return g;
  }

  private vehicleMesh(big: boolean): THREE.Object3D {
    const c = this.city;
    const spec = big ? c.bigVehicle : c.vehicle;
    const g = new THREE.Group();
    const L = big ? 8.5 : 4.0;
    const H = big ? 3.0 : 1.15;
    const W = big ? 2.1 : 1.85;
    const bodyMat = lambert(spec.body);
    const body = new THREE.Mesh(G.box, bodyMat);
    body.scale.set(W, H, L);
    body.position.y = 0.4 + H / 2;
    g.add(body);
    const stripe = new THREE.Mesh(G.box, lambert(spec.stripe));
    stripe.scale.set(W + 0.02, big ? 0.25 : 0.14, L + 0.02);
    stripe.position.y = 0.4 + H * (big ? 0.45 : 0.55);
    g.add(stripe);
    if (big) {
      // window band on the sides and windscreen facing the player
      const win = windowTexture('#bfe6ff', '#6aa6c9', 77);
      win.repeat.set(3, 1);
      const band = new THREE.Mesh(G.box, lambert(0xffffff, win));
      band.scale.set(W + 0.03, 0.9, L - 1.0);
      band.position.y = 0.4 + H * 0.72;
      g.add(band);
      if (c.id === 'london') {
        const deck = new THREE.Mesh(G.box, lambert(0xffffff, win));
        deck.scale.set(W + 0.03, 0.7, L - 1.0);
        deck.position.y = 0.4 + H * 0.32;
        g.add(deck);
      }
    } else {
      const cabin = new THREE.Mesh(G.box, lambert(0x9fd4ff));
      cabin.scale.set(W * 0.86, 0.62, L * 0.5);
      cabin.position.set(0, 0.4 + H + 0.31, 0.15);
      g.add(cabin);
      const roof = new THREE.Mesh(G.box, bodyMat);
      roof.scale.set(W * 0.88, 0.08, L * 0.5);
      roof.position.set(0, 0.4 + H + 0.64, 0.15);
      g.add(roof);
    }
    // windscreen sign (front faces +z toward the runner)
    const signTex = labelTexture(spec.label, hex(spec.stripe), spec.stripe === 0x111111 || spec.stripe === 0x2b2b33 ? '#ffd400' : '#111111', 512, 128);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.8, big ? 0.6 : 0.36), basic(0xffffff, { map: signTex }));
    sign.position.set(0, big ? 0.4 + H - 0.4 : 0.4 + H + 0.95, L / 2 + 0.02);
    if (!big) {
      const post = new THREE.Mesh(G.box, lambert(spec.stripe));
      post.scale.set(W * 0.6, 0.36, 0.3);
      post.position.set(0, 0.4 + H + 0.85, 0.2);
      g.add(post);
      sign.position.z = 0.36;
    }
    g.add(sign);
    // headlights
    for (const sx of [-1, 1]) {
      const light = new THREE.Mesh(G.box, basic(0xfff6c8));
      light.scale.set(0.35, 0.2, 0.05);
      light.position.set(sx * (W / 2 - 0.3), 0.75, L / 2 + 0.01);
      g.add(light);
    }
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(G.wheel, lambert(0x141414));
        w.rotation.z = Math.PI / 2;
        w.position.set(sx * (W / 2 - 0.05), 0.42, sz * (L / 2 - 1.0));
        g.add(w);
      }
    }
    g.userData.length = L;
    g.userData.height = 0.4 + H + (big ? 0 : 0.7);
    return g;
  }

  private ballMesh(): THREE.Object3D {
    const m = new THREE.Mesh(G.ball, toon(0xffffff, ballTexture()));
    return m;
  }

  private trophyMesh(): THREE.Object3D {
    const g = new THREE.Group();
    const gold = basic(0xffc928);
    const cup = new THREE.Mesh(G.cup, toon(0xffc928));
    cup.position.y = 0.2;
    const base = new THREE.Mesh(G.box, toon(0x8a5a1a));
    base.scale.set(0.4, 0.16, 0.4);
    base.position.y = -0.18;
    const stem = new THREE.Mesh(G.pole, toon(0xffc928));
    stem.scale.set(1, 0.3, 1);
    const halo = new THREE.Mesh(G.ring, gold);
    halo.position.y = 0.1;
    g.add(cup, base, stem, halo);
    return g;
  }

  // ------------------------------------------------------------ spawning

  private addObstacle(kind: ObstacleKind, lane: number, z: number, opts: { lanes?: number; vel?: number } = {}): Obstacle {
    let mesh: THREE.Object3D;
    let halfW = LANE_WIDTH * 0.42;
    let halfL = 0.2;
    let yMin = 0;
    let yMax = 1.0;
    let x = LANES[lane];
    switch (kind) {
      case 'barrier':
        mesh = this.barrierMesh();
        yMax = 1.0;
        break;
      case 'banner': {
        const n = opts.lanes ?? 1;
        mesh = this.bannerMesh(n);
        halfW = (LANE_WIDTH * n) / 2 - 0.15;
        if (n === 3) x = 0;
        yMin = 1.35;
        yMax = 2.4;
        break;
      }
      case 'vehicle':
      case 'bigVehicle':
        mesh = this.vehicleMesh(kind === 'bigVehicle');
        halfW = kind === 'bigVehicle' ? 1.05 : 0.92;
        halfL = (mesh.userData.length as number) / 2;
        yMax = mesh.userData.height as number;
        break;
    }
    bakeShading(mesh);
    mesh.position.set(x, 0, z);
    this.root.add(mesh);
    const o: Obstacle = {
      kind, lane, mesh, halfW, halfL, yMin, yMax, vel: opts.vel ?? 0,
      passed: false, smashed: false, spin: new THREE.Vector3(), fly: new THREE.Vector3(), life: 1, hinted: false,
    };
    this.obstacles.push(o);
    return o;
  }

  private addBall(lane: number, z: number, y = 0.85): void {
    const mesh = this.ballMesh();
    bakeShading(mesh);
    mesh.position.set(LANES[lane], y, z);
    this.root.add(mesh);
    this.pickups.push({ kind: 'ball', mesh, lane, baseY: y, taken: false, t: Math.random() * 6 });
  }

  private ballLine(lane: number, z: number, n: number, spacing = 2.6): void {
    for (let i = 0; i < n; i++) this.addBall(lane, z - i * spacing);
  }

  /** arc over a jump obstacle at z */
  private ballArc(lane: number, z: number): void {
    for (let i = -3; i <= 3; i++) {
      const t = (i + 3) / 6;
      this.addBall(lane, z - i * 1.6, 0.85 + Math.sin(t * Math.PI) * 1.4);
    }
  }

  private spawnRow(z: number, difficulty: number): number {
    const r = Math.random;
    const lanes = [0, 1, 2];
    const shuffle = () => lanes.sort(() => r() - 0.5);

    // scripted first-run tutorial
    const step = this.tutorialQueue.shift();
    if (step) {
      let o: Obstacle;
      if (step === 'jump') {
        for (const l of [0, 1, 2]) o = this.addObstacle('barrier', l, z);
        this.ballArc(1, z);
        o = this.obstacles[this.obstacles.length - 1];
      } else if (step === 'slide') {
        o = this.addObstacle('banner', 1, z, { lanes: 3 });
        this.ballLine(1, z + 3, 3, 2.2);
      } else {
        o = this.addObstacle('bigVehicle', this.lastPlayerLane, z);
        const free = this.lastPlayerLane === 1 ? 0 : 1;
        this.ballLine(free, z + 6, 5);
      }
      this.hintSteps.set(o, step);
      return 34;
    }

    this.sinceTrophy++;
    const w = (base: number, scale: number) => base + scale * difficulty;
    const table: [number, () => void][] = [
      [w(3, -1), () => { // single barrier
        shuffle();
        this.addObstacle('barrier', lanes[0], z);
        this.ballArc(lanes[0], z);
        if (r() < 0.5) this.ballLine(lanes[1], z + 4, 4);
      }],
      [w(1.5, 1), () => { // jump wall
        for (const l of [0, 1, 2]) this.addObstacle('barrier', l, z);
        this.ballArc(Math.floor(r() * 3), z);
      }],
      [w(1.5, 1), () => { // slide under
        const n = r() < 0.6 ? 3 : 1;
        shuffle();
        this.addObstacle('banner', lanes[0], z, { lanes: n });
        this.ballLine(n === 3 ? 1 : lanes[0], z + 3, 3, 2.0);
      }],
      [w(3, 0), () => { // one car
        shuffle();
        this.addObstacle(r() < 0.5 ? 'vehicle' : 'bigVehicle', lanes[0], z);
        this.ballLine(lanes[1], z + 4, 5);
      }],
      [w(1.5, 2), () => { // two buses, one gap
        shuffle();
        this.addObstacle('bigVehicle', lanes[0], z);
        this.addObstacle(r() < 0.5 ? 'bigVehicle' : 'vehicle', lanes[1], z - (r() < 0.5 ? 0 : 3));
        this.ballLine(lanes[2], z + 5, 6);
      }],
      [w(0.3, 2.2), () => { // oncoming traffic
        shuffle();
        this.addObstacle('vehicle', lanes[0], z - 10, { vel: 7 + difficulty * 6 });
        this.addObstacle('barrier', lanes[1], z);
        this.ballLine(lanes[2], z + 4, 5);
      }],
      [w(0, 2.5), () => { // every lane needs a different answer
        shuffle();
        this.addObstacle('barrier', lanes[0], z);
        this.addObstacle('banner', lanes[1], z);
        this.addObstacle('bigVehicle', lanes[2], z - 2);
        this.ballArc(lanes[0], z);
      }],
      [w(1.6, -0.8), () => { // breather: zigzag balls
        const path = r() < 0.5 ? [0, 1, 2, 1] : [2, 1, 0, 1];
        for (let i = 0; i < 12; i++) this.addBall(path[Math.floor(i / 3) % 4], z - i * 2.4);
      }],
    ];

    if (this.sinceTrophy > 28 && r() < 0.2) {
      this.sinceTrophy = 0;
      const lane = Math.floor(r() * 3);
      const mesh = this.trophyMesh();
      bakeShading(mesh);
      mesh.position.set(LANES[lane], 1.1, z);
      this.root.add(mesh);
      this.pickups.push({ kind: 'trophy', mesh, lane, baseY: 1.1, taken: false, t: 0 });
      return 18;
    }

    const total = table.reduce((s, [wt]) => s + Math.max(0, wt), 0);
    let pick = r() * total;
    for (const [wt, fn] of table) {
      pick -= Math.max(0, wt);
      if (pick <= 0) {
        fn();
        break;
      }
    }
    return 0;
  }

  update(dt: number, dz: number, speed: number, difficulty: number): void {
    // spawn
    this.cursor += dz;
    while (this.cursor > -TUNING.spawnAhead) {
      const extra = this.spawnRow(this.cursor, difficulty);
      const gapTime = THREE.MathUtils.lerp(1.25, 0.82, difficulty);
      this.cursor -= Math.max(15, speed * gapTime) + extra;
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.smashed) {
        o.life -= dt;
        o.mesh.position.addScaledVector(o.fly, dt);
        o.fly.y -= 30 * dt;
        o.mesh.rotation.x += o.spin.x * dt;
        o.mesh.rotation.y += o.spin.y * dt;
        o.mesh.rotation.z += o.spin.z * dt;
        o.mesh.position.z += dz;
      } else {
        o.mesh.position.z += dz + o.vel * dt;
      }
      const step = this.hintSteps.get(o);
      if (step && !o.hinted && o.mesh.position.z > -speed * 1.25) {
        o.hinted = true;
        this.onHint?.(step);
      }
      if (o.mesh.position.z - o.halfL > TUNING.despawnBehind || o.life <= 0) {
        this.root.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      p.mesh.position.z += dz;
      if (p.taken) {
        p.mesh.position.y += dt * 9;
        p.mesh.scale.multiplyScalar(Math.max(0, 1 - dt * 7));
      } else {
        p.mesh.rotation.y += dt * (p.kind === 'trophy' ? 2.5 : 5);
        p.mesh.rotation.x += dt * 3;
        if (p.kind === 'trophy') p.mesh.rotation.x = 0;
        p.mesh.position.y = p.baseY + Math.sin(p.t * 4) * 0.08;
      }
      if (p.mesh.position.z > TUNING.despawnBehind || p.mesh.scale.x < 0.05) {
        this.root.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  /** blast everything near the player out of shot (end-of-run camera stays clean) */
  clearNear(range = 18): void {
    for (const o of this.obstacles) {
      const z = o.mesh.position.z;
      if (!o.smashed && z - o.halfL < range && z + o.halfL > -range) this.smash(o);
      o.vel = 0;
    }
    for (const p of this.pickups) {
      if (p.mesh.position.z < range && p.mesh.position.z > -range) p.taken = true;
    }
  }

  smash(o: Obstacle): void {
    o.smashed = true;
    o.life = 1.2;
    const side = o.mesh.position.x === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(o.mesh.position.x);
    o.fly.set(side * (9 + Math.random() * 6), 8 + Math.random() * 5, -38);
    o.spin.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, side * 6);
  }
}
