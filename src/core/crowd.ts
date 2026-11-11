import * as THREE from 'three';

import { LANE_WIDTH } from './config.js';
import { bakeShading, basic, toon } from './materials.js';

const SHIRTS = [0xff3d6e, 0x2ec5ff, 0xffd400, 0x7c4dff, 0x00c853, 0xff7a00, 0xffffff, 0x111111];
const SKINS = [0x7a4a2c, 0x5a3520, 0xc68a5a, 0xe8b48a, 0x9a6a44];

interface Fan {
  group: THREE.Group;
  armPhone: THREE.Group;
  armFree: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  phase: number;
  offset: THREE.Vector3;
  rate: number;
}

/** The mob of fans chasing Speed through every city. */
export class Crowd {
  readonly root = new THREE.Group();
  private readonly fans: Fan[] = [];
  /** distance behind the player (positive z) */
  distance = 14;
  private target = 14;

  constructor(count = 14) {
    const body = new THREE.CapsuleGeometry(0.26, 0.5, 4, 8);
    const head = new THREE.SphereGeometry(0.22, 10, 8);
    const limb = new THREE.CapsuleGeometry(0.08, 0.42, 3, 6);
    const phone = new THREE.BoxGeometry(0.12, 0.2, 0.03);
    const screen = basic(0xbfe8ff);
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const shirt = toon(SHIRTS[i % SHIRTS.length]);
      const skin = toon(SKINS[(i * 3) % SKINS.length]);
      const torso = new THREE.Mesh(body, shirt);
      torso.position.y = 1.15;
      const h = new THREE.Mesh(head, skin);
      h.position.y = 1.75;
      g.add(torso, h);
      const mkLimb = (x: number, y: number, mat: THREE.Material) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, 0);
        const m = new THREE.Mesh(limb, mat);
        m.position.y = -0.26;
        pivot.add(m);
        g.add(pivot);
        return pivot;
      };
      const armPhone = mkLimb(0.32, 1.45, skin);
      const ph = new THREE.Mesh(phone, screen);
      ph.position.set(0, -0.55, -0.04);
      armPhone.add(ph);
      const armFree = mkLimb(-0.32, 1.45, skin);
      const legL = mkLimb(-0.13, 0.75, toon(0x24324a));
      const legR = mkLimb(0.13, 0.75, toon(0x24324a));
      const row = Math.floor(i / 5);
      const offset = new THREE.Vector3(
        ((i % 5) - 2) * (LANE_WIDTH * 0.7) + (Math.random() - 0.5) * 0.6,
        0,
        row * 1.4 + Math.random() * 0.8,
      );
      this.root.add(g);
      this.fans.push({ group: g, armPhone, armFree, legL, legR, phase: Math.random() * 6, offset, rate: 0.9 + Math.random() * 0.25 });
    }
    bakeShading(this.root);
  }

  /** after a stumble the crowd surges in; it falls back over time */
  surge(): void {
    this.target = 3.4;
    this.distance = Math.min(this.distance, 7);
  }

  relax(): void {
    this.target = 14;
  }

  reset(): void {
    this.distance = this.target = 14;
  }

  /** for the end screen: everyone piles around the player */
  swarm(): void {
    this.target = 0.6;
  }

  /** @param close 0..1 how hard the crowd is pressing */
  update(dt: number, speed: number, playerX: number, mode: 'chase' | 'swarm' | 'intro'): void {
    const k = 1 - Math.exp(-dt * (mode === 'swarm' ? 3 : 1.4));
    this.distance += (this.target - this.distance) * k;
    for (const f of this.fans) {
      f.phase += dt * (0.5 + speed * 0.045) * Math.PI * 2 * f.rate;
      const s = Math.sin(f.phase);
      f.legL.rotation.x = s * 0.9;
      f.legR.rotation.x = -s * 0.9;
      f.armFree.rotation.x = -s * 0.8;
      // phone held up, filming
      f.armPhone.rotation.x = -2.6 + Math.sin(f.phase * 0.5) * 0.12;
      let x = f.offset.x + playerX * 0.6;
      let z = this.distance + f.offset.z;
      if (mode === 'swarm') {
        // semicircle BEHIND him (+z); the end camera looks from the front, so he stays in view
        const spread = f.offset.x / (LANE_WIDTH * 1.4); // about -1..1
        const a = spread * 1.45;
        const r = 1.9 + f.offset.z * 0.45;
        x = playerX + Math.sin(a) * r;
        z = Math.cos(a) * r * 0.8 + 0.6;
        f.legL.rotation.x = f.legR.rotation.x = 0;
        f.group.position.y = Math.abs(Math.sin(f.phase * 0.7)) * 0.25;
      } else {
        // when they close in, keep them out of the camera-to-player line (flanks only)
        const close = THREE.MathUtils.clamp((9 - this.distance) / 6, 0, 1);
        if (close > 0) {
          const dx = x - playerX;
          const side = dx === 0 ? (f.offset.x >= 0 ? 1 : -1) : Math.sign(dx);
          const minGap = 1.7 * close;
          if (Math.abs(dx) < minGap) x = playerX + side * (minGap + Math.abs(dx) * 0.4);
        }
        f.group.position.y = Math.abs(s) * 0.08;
      }
      f.group.position.x = x;
      f.group.position.z = z;
      f.group.rotation.y = mode === 'swarm' ? Math.atan2(x - playerX, z) : 0;
    }
  }
}
