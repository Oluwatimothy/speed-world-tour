import * as THREE from 'three';

import { bakeShading, basic, blobShadowMaterial, toon } from './materials.js';
import { faceTexture, jerseyBackTexture, jerseyFrontTexture } from './textures.js';

const SKIN = 0x7a4a2c;
const HAIR = 0x141012;
const SHORTS = 0xf4f4f4;
const SHOE = 0xffffff;
const SHOE_ACCENT = 0xd8132b;

export type PlayerPose = 'run' | 'air' | 'slide' | 'celebrate' | 'caught' | 'idle';

interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
}

/** Stylised low-poly runner: red #7 jersey, big hype face, procedural animation. */
export class PlayerModel {
  readonly root = new THREE.Group();
  /** rotates for backflips/spins; pivot at body centre */
  private readonly flip = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly torso: THREE.Mesh;
  private readonly head = new THREE.Group();
  private readonly face: THREE.Mesh;
  private readonly armL: Limb;
  private readonly armR: Limb;
  private readonly legL: Limb;
  private readonly legR: Limb;
  private readonly shadow: THREE.Mesh;
  private readonly aura: THREE.Mesh;
  private readonly auraRing: THREE.Mesh;
  private phase = 0;
  private faceMode: 'hype' | 'focus' = 'focus';

  constructor() {
    this.root.add(this.flip);
    this.flip.position.y = 1.0;
    this.flip.add(this.body);
    this.body.position.y = -1.0;

    const jerseyMats = [
      toon(0xd8132b), toon(0xd8132b), toon(0xd8132b), toon(0xd8132b),
      toon(0xffffff, jerseyBackTexture()), // +z faces the camera (back)
      toon(0xffffff, jerseyFrontTexture()),
    ];
    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.38, 1, 1, 1), jerseyMats);
    this.torso.position.y = 1.2;
    this.body.add(this.torso);

    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.36), toon(SHORTS));
    hips.position.y = 0.82;
    this.body.add(hips);

    // head
    this.head.position.y = 1.78;
    this.body.add(this.head);
    // the face is painted onto the skull texture so there is no visible decal edge
    this.face = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 18), toon(0xffffff, faceTexture('focus')));
    this.head.add(this.face);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.355, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), toon(HAIR));
    hair.position.y = 0.03;
    this.head.add(hair);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), toon(SKIN));
      ear.position.set(0.33 * sx, -0.02, 0);
      this.head.add(ear);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.18, 8), toon(SKIN));
    neck.position.y = 1.56;
    this.body.add(neck);

    this.armL = this.makeArm(-1);
    this.armR = this.makeArm(1);
    this.legL = this.makeLeg(-1);
    this.legR = this.makeLeg(1);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), blobShadowMaterial());
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.renderOrder = 1;

    this.aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 20, 14),
      basic(0xffd400, { transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.aura.position.y = 1.05;
    this.aura.visible = false;
    this.body.add(this.aura);
    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.06, 6, 32),
      basic(0xfff3a0, { transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 0.15;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);
    bakeShading(this.root);
  }

  /** The blob shadow must live at ground level, outside the jumping root. */
  get shadowMesh(): THREE.Mesh {
    return this.shadow;
  }

  private makeArm(side: number): Limb {
    const upper = new THREE.Group();
    upper.position.set(0.42 * side, 1.46, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), toon(0xd8132b));
    sleeve.position.y = -0.17;
    upper.add(sleeve);
    const lower = new THREE.Group();
    lower.position.y = -0.36;
    upper.add(lower);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 8), toon(SKIN));
    fore.position.y = -0.15;
    lower.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(SKIN));
    hand.position.y = -0.32;
    lower.add(hand);
    this.body.add(upper);
    return { upper, lower };
  }

  private makeLeg(side: number): Limb {
    const upper = new THREE.Group();
    upper.position.set(0.17 * side, 0.82, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.2, 4, 8), toon(SHORTS));
    thigh.position.y = -0.18;
    upper.add(thigh);
    const lower = new THREE.Group();
    lower.position.y = -0.4;
    upper.add(lower);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 4, 8), toon(SKIN));
    shin.position.y = -0.15;
    lower.add(shin);
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.12, 8), toon(0xffffff));
    sock.position.y = -0.27;
    lower.add(sock);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.34), toon(SHOE));
    shoe.position.set(0, -0.36, -0.06);
    lower.add(shoe);
    const swoosh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.2), toon(SHOE_ACCENT));
    swoosh.position.set(0, -0.36, -0.02);
    lower.add(swoosh);
    this.body.add(upper);
    return { upper, lower };
  }

  setFace(mode: 'hype' | 'focus'): void {
    if (mode === this.faceMode) return;
    this.faceMode = mode;
    this.face.material = toon(0xffffff, faceTexture(mode));
  }

  setAura(on: boolean, t: number): void {
    this.aura.visible = on;
    this.auraRing.visible = on;
    if (on) {
      const p = 1 + Math.sin(t * 18) * 0.06;
      this.aura.scale.setScalar(p);
      this.auraRing.scale.setScalar(1 + ((t * 2.5) % 1) * 0.8);
      (this.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - ((t * 2.5) % 1));
    }
  }

  /**
   * @param airT 0..1 progress through a jump (for the backflip), -1 when grounded
   * @param spinT 0..1 progress through the SEWEY spin, -1 when not spinning
   */
  animate(dt: number, speed: number, pose: PlayerPose, airT: number, spinT: number, height: number): void {
    const runRate = 0.55 + speed * 0.045;
    this.phase += dt * runRate * Math.PI * 2;
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);

    // reset
    this.flip.rotation.set(0, 0, 0);
    this.body.position.y = -1.0;
    this.body.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);

    const L = this.legL, R = this.legR, AL = this.armL, AR = this.armR;
    const set = (limb: Limb, u: number, l: number, uz = 0) => {
      limb.upper.rotation.set(u, 0, uz);
      limb.lower.rotation.set(l, 0, 0);
    };

    switch (pose) {
      case 'run': {
        // forward is -z; negative x rotation swings a limb forward
        set(L, -s * 1.0, Math.max(0, c) * 1.3 + 0.2);
        set(R, s * 1.0, Math.max(0, -c) * 1.3 + 0.2);
        set(AL, s * 1.1, -0.9, -0.08);
        set(AR, -s * 1.1, -0.9, 0.08);
        this.body.rotation.x = -0.22;
        this.body.position.y = -1.0 + Math.abs(s) * 0.09;
        this.head.rotation.x = 0.12;
        break;
      }
      case 'air': {
        const tuck = airT >= 0 ? Math.sin(Math.min(1, airT) * Math.PI) : 0;
        set(L, -1.4 * tuck - 0.2, 2.0 * tuck + 0.3);
        set(R, -1.2 * tuck - 0.1, 1.8 * tuck + 0.3);
        set(AL, -2.6 * tuck - 0.3, -0.6, -0.5);
        set(AR, -2.6 * tuck - 0.3, -0.6, 0.5);
        if (airT >= 0) {
          // full backflip, eased so take-off and landing are upright
          const e = airT < 0.5 ? 2 * airT * airT : 1 - Math.pow(-2 * airT + 2, 2) / 2;
          this.flip.rotation.x = e * Math.PI * 2;
        }
        break;
      }
      case 'slide': {
        set(L, -1.45, 0.25);
        set(R, -1.2, 0.9);
        set(AL, -0.6, -0.4, -0.9);
        set(AR, -0.6, -0.4, 0.9);
        this.body.rotation.x = 0.95;
        this.body.position.y = -1.0 - 0.38;
        this.head.rotation.x = -0.5;
        break;
      }
      case 'celebrate': {
        // jump, spin, land with arms flung down and wide
        const k = spinT < 0 ? 1 : spinT;
        const spin = Math.min(1, k / 0.7);
        this.flip.rotation.y = spin * Math.PI * 2;
        const land = k > 0.7 ? (k - 0.7) / 0.3 : 0;
        const arms = land > 0 ? 0.6 - land * 0.4 : -2.8 * Math.sin(spin * Math.PI);
        set(AL, arms * 0.3, -0.1, -1.1 - land * 0.4);
        set(AR, arms * 0.3, -0.1, 1.1 + land * 0.4);
        set(L, land * 0.2, land * 0.3, -0.25 * land);
        set(R, land * 0.2, land * 0.3, 0.25 * land);
        this.body.rotation.x = land * 0.25;
        break;
      }
      case 'caught': {
        // waving at the fans
        set(AL, -2.9 + Math.sin(this.phase * 0.6) * 0.3, -0.2, -0.3);
        set(AR, -2.9 - Math.sin(this.phase * 0.6) * 0.3, -0.2, 0.3);
        set(L, 0, 0);
        set(R, 0, 0);
        this.body.position.y = -1.0 + Math.abs(Math.sin(this.phase * 0.5)) * 0.15;
        break;
      }
      case 'idle': {
        const b = Math.sin(this.phase * 0.35);
        set(L, 0.05, 0.1);
        set(R, -0.05, 0.1);
        set(AL, -0.2 + b * 0.1, -0.5, -0.2);
        set(AR, -0.2 - b * 0.1, -0.5, 0.2);
        this.body.position.y = -1.0 + b * 0.03;
        break;
      }
    }

    this.shadow.scale.setScalar(Math.max(0.35, 1 - height * 0.18));
  }
}
