import * as THREE from 'three';

const MAX = 260;
const LINES = 26;

interface Particle {
  alive: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  max: number;
  size: number;
  gravity: number;
}

/** Instanced confetti / sparkle particles plus speed lines. Instancing keeps it to two draw calls. */
export class Effects {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly parts: Particle[] = [];
  private readonly lines: THREE.InstancedMesh;
  private readonly lineData: { x: number; y: number; z: number; len: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private cursor = 0;
  lineStrength = 0;

  constructor() {
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.22, 0.14),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }),
      MAX,
    );
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) {
      this.parts.push({
        alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(),
        spin: new THREE.Vector3(), life: 0, max: 1, size: 1, gravity: 0,
      });
      this.mesh.setColorAt(i, this.c.set(0xffffff));
      this.m.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.root.add(this.mesh);

    this.lines = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.03, 0.03, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false, depthWrite: false }),
      LINES,
    );
    this.lines.frustumCulled = false;
    for (let i = 0; i < LINES; i++) this.lineData.push(this.newLine(Math.random() * -40));
    this.root.add(this.lines);
  }

  private newLine(z: number) {
    const side = Math.random() < 0.5 ? -1 : 1;
    return { x: side * (2.5 + Math.random() * 4), y: 0.4 + Math.random() * 4.5, z, len: 2 + Math.random() * 4 };
  }

  burst(at: THREE.Vector3, count: number, colors: number[], power = 6, gravity = 14, size = 1): void {
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      const p = this.parts[idx];
      this.cursor = (this.cursor + 1) % MAX;
      p.alive = true;
      p.pos.copy(at);
      const a = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random();
      p.vel.set(Math.cos(a) * power * Math.random(), up * power, Math.sin(a) * power * Math.random());
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      p.max = p.life = 0.7 + Math.random() * 0.8;
      p.size = size * (0.6 + Math.random() * 0.8);
      p.gravity = gravity;
      this.mesh.setColorAt(idx, this.c.set(colors[i % colors.length]));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number, dz: number, speedFactor: number): void {
    for (let i = 0; i < MAX; i++) {
      const p = this.parts[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.m);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(1 - dt * 1.5);
      p.pos.addScaledVector(p.vel, dt);
      p.pos.z += dz * 0.6;
      p.rot.x += p.spin.x * dt;
      p.rot.y += p.spin.y * dt;
      p.rot.z += p.spin.z * dt;
      const k = Math.min(1, p.life / (p.max * 0.4)) * p.size;
      this.q.setFromEuler(p.rot);
      this.s.set(k, k, k);
      this.m.compose(p.pos, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    const strength = this.lineStrength;
    this.lines.visible = strength > 0.02;
    (this.lines.material as THREE.MeshBasicMaterial).opacity = 0.5 * strength;
    if (this.lines.visible) {
      for (let i = 0; i < LINES; i++) {
        const l = this.lineData[i];
        l.z += dz * (1.6 + speedFactor);
        if (l.z > 8) Object.assign(l, this.newLine(-35 - Math.random() * 15));
        this.q.identity();
        this.s.set(1, 1, l.len * (0.6 + strength));
        this.m.compose(new THREE.Vector3(l.x, l.y, l.z), this.q, this.s);
        this.lines.setMatrixAt(i, this.m);
      }
      this.lines.instanceMatrix.needsUpdate = true;
    }
  }
}
