import * as THREE from 'three';

import { GameAudio } from './audio.js';
import { ChatFeed, type ChatEvent } from './chat.js';
import { CITIES, LANES, LANE_WIDTH, TUNING } from './config.js';
import { Crowd } from './crowd.js';
import { Environment } from './environment.js';
import { Effects } from './fx.js';
import { Hud } from './hud.js';
import { Input, type Action } from './input.js';
import { PlayerModel, type PlayerPose } from './player.js';
import { Track, type Obstacle, type TutorialStep } from './track.js';
import { Autopilot } from './autopilot.js';

export interface GameHost {
  /** parent for every 3D object the game creates */
  root: THREE.Object3D;
  /** receives fog + background colour */
  scene: { fog: THREE.Fog | THREE.FogExp2 | null; background: THREE.Color | THREE.Texture | null };
  camera: THREE.PerspectiveCamera;
  /** element the HTML HUD mounts into */
  container: HTMLElement;
  /** page link used by the share button */
  shareUrl?: string;
}

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

type State = 'menu' | 'intro' | 'playing' | 'paused' | 'over';

const STORE_BEST = 'swt-best';
const STORE_TUTORIAL = 'swt-tutorial-done';

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, v: string): void {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* storage blocked: fine */
  }
}

export class SpeedGame {
  private readonly env: Environment;
  private readonly track = new Track();
  private readonly player = new PlayerModel();
  private readonly crowd = new Crowd();
  private readonly fx = new Effects();
  private readonly hud: Hud;
  private readonly input: Input;
  private readonly audio = new GameAudio();
  private readonly chat = new ChatFeed();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly camPos = new THREE.Vector3(3, 2.2, -6);
  private readonly camLook = new THREE.Vector3(0, 1.2, 0);
  private aspect = 1;

  private state: State = 'menu';
  private clock = 0;
  private stateTime = 0;
  private timeScale = 1;

  // run state
  private speed: number = TUNING.startSpeed;
  private distance = 0;
  private score = 0;
  private balls = 0;
  private flips = 0;
  private combo = 0;
  private mult = 1;
  private meter = 0;
  private viewers = 48213;
  private viewerTarget = 48213;
  private peakViewers = 0;
  private cityIdx = 0;
  private archSpawnedFor = 0;
  private lane = 1;
  private prevLane = 1;
  private x = 0;
  private y = 0;
  private vy = 0;
  private airTime = 0;
  private airTotal = 1;
  private grounded = true;
  private slideTimer = 0;
  private stumbleTimer = 0;
  private seweyTimer = 0;
  private spinTimer = -1;
  private shake = 0;
  private overReason: 'caught' | 'crash' = 'caught';
  private best = 0;
  private tutorial = false;
  private activeHint: TutorialStep | null = null;
  private hintsShown = 0;
  private lastHudScore = -1;
  private seweyAnnounced = false;
  private readonly pilot = params.has('autopilot') ? new Autopilot() : null;

  constructor(private readonly host: GameHost) {
    this.camera = host.camera;
    this.env = new Environment(host.scene);
    host.root.add(this.env.root, this.track.root, this.player.root, this.player.shadowMesh, this.crowd.root, this.fx.root);

    this.hud = new Hud(host.container);
    this.best = Number(load(STORE_BEST) ?? 0) || 0;
    this.tutorial = load(STORE_TUTORIAL) !== '1';

    this.input = new Input(host.container, a => this.onAction(a));
    this.track.onHint = step => this.showHint(step);

    this.hud.onStart = () => this.start();
    this.hud.onRestart = () => this.start();
    this.hud.onPower = () => this.onAction('power');
    this.hud.onPause = () => this.setPaused(true);
    this.hud.onResume = () => this.setPaused(false);
    this.hud.onMenu = () => this.toMenu();
    this.hud.onShare = () => void this.share();
    this.hud.onMute = () => {
      this.audio.setMuted(!this.audio.isMuted);
      this.hud.setMuted(this.audio.isMuted);
      save('swt-muted', this.audio.isMuted ? '1' : '0');
    };
    if (load('swt-muted') === '1') {
      this.audio.setMuted(true);
      this.hud.setMuted(true);
    }
    // the first touch anywhere unlocks WebAudio (browser autoplay rule)
    const unlock = () => this.audio.unlock();
    host.container.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    document.addEventListener('visibilitychange', this.onVisibility);
    this.toMenu();
  }

  private readonly onVisibility = () => {
    if (document.hidden) {
      if (this.state === 'playing') this.setPaused(true);
      this.audio.suspend();
    } else if (this.state !== 'paused') {
      this.audio.resume();
    }
  };

  // ------------------------------------------------------------ flow

  private toMenu(): void {
    this.state = 'menu';
    this.stateTime = 0;
    this.resetRun();
    this.hud.setPlaying(false);
    this.hud.showMenu(this.best);
    this.hud.clearChat();
    this.audio.intensity = 0;
    this.audio.city = 0;
    this.audio.resume();
  }

  private resetRun(): void {
    this.speed = TUNING.startSpeed;
    this.distance = this.score = this.balls = this.flips = this.combo = 0;
    this.mult = 1;
    this.meter = 0;
    this.viewers = this.viewerTarget = 40000 + Math.floor(Math.random() * 15000);
    this.peakViewers = this.viewers;
    this.cityIdx = 0;
    this.archSpawnedFor = 0;
    this.lane = this.prevLane = 1;
    this.x = this.y = this.vy = 0;
    this.grounded = true;
    this.slideTimer = this.stumbleTimer = this.seweyTimer = 0;
    this.spinTimer = -1;
    this.timeScale = 1;
    this.activeHint = null;
    this.hud.hint(null);
    this.env.snapToCity(0);
    this.track.reset(this.tutorial);
    this.track.setCity(0);
    this.crowd.reset();
    this.hud.setCity(1, CITIES[0]);
    this.hud.setMeter(0, false, false);
    this.hud.setDanger(0);
    this.lastHudScore = -1;
  }

  private start(): void {
    this.audio.unlock();
    this.resetRun();
    this.hud.hideMenu();
    this.hud.hideGameOver();
    this.hud.clearChat();
    this.hud.setPlaying(true);
    const skip = Number(params.get('d') ?? 0);
    if (skip > 0) {
      this.distance = skip;
      this.archSpawnedFor = Math.floor(skip / TUNING.cityLength);
      this.cityIdx = this.archSpawnedFor;
      this.env.snapToCity(this.cityIdx);
      this.track.setCity(this.cityIdx);
      this.track.reset(false);
      this.track.setCity(this.cityIdx);
      this.hud.setCity(this.cityIdx + 1, CITIES[this.cityIdx % CITIES.length]);
      this.tutorial = false;
    }
    const meter = Number(params.get('meter') ?? 0);
    if (meter > 0) this.meter = Math.min(TUNING.seweyBallsNeeded, meter);
    this.state = 'intro';
    this.stateTime = 0;
    this.audio.intensity = 1;
    this.audio.cheer(1.2);
    this.say('start');
    this.say('start');
  }

  private setPaused(p: boolean): void {
    if (p && this.state === 'playing') {
      this.state = 'paused';
      this.hud.showPause(true);
      this.audio.suspend();
    } else if (!p && this.state === 'paused') {
      this.state = 'playing';
      this.hud.showPause(false);
      this.audio.resume();
    }
  }

  private gameOver(reason: 'caught' | 'crash'): void {
    this.state = 'over';
    this.stateTime = 0;
    this.overReason = reason;
    this.seweyTimer = 0;
    this.timeScale = 1;
    this.hud.hint(null);
    this.hud.setDanger(0);
    this.audio.intensity = 0;
    this.crowd.swarm();
    this.track.clearNear();
    const newBest = Math.floor(this.score) > this.best;
    if (newBest) {
      this.best = Math.floor(this.score);
      save(STORE_BEST, String(this.best));
    }
    if (reason === 'crash') {
      this.audio.crash();
      this.shake = 1;
      this.say('crash');
    } else {
      this.audio.cheer(2);
      this.say('caught');
    }
    this.fx.burst(new THREE.Vector3(this.x, 2, 0), 70, [0xffd400, 0xff4f8b, 0x2ec5ff, 0xffffff], 8);
    window.setTimeout(() => {
      if (this.state !== 'over') return;
      if (newBest) this.say('record');
      this.hud.setPlaying(false);
      this.hud.showGameOver({
        score: this.score,
        distance: this.distance,
        balls: this.balls,
        flips: this.flips,
        peakViewers: this.peakViewers,
        cities: Math.floor(this.distance / TUNING.cityLength) + 1,
        best: this.best,
        newBest,
        reason,
        cityName: CITIES[this.cityIdx % CITIES.length].name,
      });
    }, 1500);
  }

  private async share(): Promise<void> {
    const text = `I scored ${Math.floor(this.score).toLocaleString('en-US')} on SPEED: World Tour Run 🏃‍♂️💨⚽ Can you outrun the fans? @IShowSpeed @TheSandboxGame`;
    const url = this.host.shareUrl ?? window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'SPEED: World Tour Run', text, url });
        return;
      }
    } catch {
      /* user cancelled */
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      this.hud.showToast('Copied! Paste it on X or TikTok');
    } catch {
      this.hud.showToast('Screenshot your score and tag @IShowSpeed!');
    }
  }

  // ------------------------------------------------------------ input

  private onAction(a: Action): void {
    if (a === 'pause') {
      if (this.state === 'playing') this.setPaused(true);
      else if (this.state === 'paused') this.setPaused(false);
      return;
    }
    if (a === 'confirm') {
      if (this.state === 'menu' || this.state === 'over') this.start();
      else if (this.state === 'paused') this.setPaused(false);
      return;
    }
    if (this.state !== 'playing' && this.state !== 'intro') return;

    switch (a) {
      case 'left':
      case 'right': {
        const next = THREE.MathUtils.clamp(this.lane + (a === 'left' ? -1 : 1), 0, 2);
        if (next !== this.lane) {
          this.prevLane = this.lane;
          this.lane = next;
          this.audio.lane();
        }
        this.track.setPlayerLane(this.lane);
        if (this.activeHint === 'dodge') this.clearHint();
        break;
      }
      case 'up':
        if (this.grounded) {
          this.vy = TUNING.jumpVelocity;
          this.grounded = false;
          this.airTime = 0;
          this.airTotal = (2 * TUNING.jumpVelocity) / TUNING.gravity;
          this.slideTimer = 0;
          this.audio.jump();
        }
        if (this.activeHint === 'jump') this.clearHint();
        break;
      case 'down':
        if (!this.grounded) {
          this.vy = -22; // dive, then slide on landing
        }
        this.slideTimer = TUNING.slideTime;
        this.audio.slide();
        if (this.activeHint === 'slide') this.clearHint();
        break;
      case 'power':
        this.trySewey();
        break;
    }
  }

  private showHint(step: TutorialStep): void {
    this.activeHint = step;
    this.hud.hint(step);
    this.timeScale = 0.3;
    this.hintsShown++;
  }

  private clearHint(): void {
    this.activeHint = null;
    this.hud.hint(null);
    this.timeScale = 1;
    if (this.hintsShown >= 3) {
      this.tutorial = false;
      save(STORE_TUTORIAL, '1');
    }
  }

  private trySewey(): void {
    if (this.state !== 'playing' || this.seweyTimer > 0) return;
    if (this.meter < TUNING.seweyBallsNeeded) {
      this.hud.showToast(`Collect ${TUNING.seweyBallsNeeded - this.meter} more ⚽ for SEWEY`);
      return;
    }
    this.meter = 0;
    this.seweyAnnounced = false;
    this.seweyTimer = TUNING.seweyDuration;
    this.spinTimer = 0;
    this.stumbleTimer = 0;
    this.crowd.relax();
    this.audio.sewey();
    this.audio.intensity = 2;
    this.hud.flash();
    this.hud.pop('SEWEEEY!', 'huge');
    this.shake = 0.5;
    this.fx.burst(new THREE.Vector3(this.x, 1.2, 0), 60, [0xffd400, 0xffffff, 0xff9d00], 9);
    for (let i = 0; i < 4; i++) window.setTimeout(() => this.say('sewey', true), i * 160);
    this.viewerTarget += 25000;
  }

  // ------------------------------------------------------------ chat + viewers

  private say(e: ChatEvent, force = false, gap = 0.9): void {
    if (!force && !this.chat.allow(e, this.clock, gap)) return;
    this.hud.pushChat(this.chat.make(e));
  }

  // ------------------------------------------------------------ main update

  /** For trailer capture: the game's audio output as a stream. */
  audioStream(): MediaStream | null {
    return this.audio.tapStream();
  }

  resize(width: number, height: number): void {
    this.aspect = width / Math.max(1, height);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  update(rawDt: number): void {
    const dt0 = Math.min(rawDt, 1 / 20);
    this.clock += dt0;
    this.stateTime += dt0;
    if (this.state === 'paused') return;
    const dt = dt0 * this.timeScale;

    let runSpeed = 0;
    switch (this.state) {
      case 'menu':
        runSpeed = 6;
        break;
      case 'intro':
        runSpeed = THREE.MathUtils.lerp(6, this.speed, Math.min(1, this.stateTime / 1.1));
        if (this.stateTime > 1.1) {
          this.state = 'playing';
          this.hud.pop('GO!', 'gold');
          this.audio.beep(true);
        }
        break;
      case 'playing':
        this.speed = THREE.MathUtils.lerp(TUNING.startSpeed, TUNING.maxSpeed, Math.min(1, Math.pow(this.distance / TUNING.rampDistance, 0.8)));
        runSpeed = this.speed * (this.seweyTimer > 0 ? 1.35 : 1);
        break;
      case 'over':
        runSpeed = Math.max(0, 8 - this.stateTime * 16);
        break;
    }
    const dz = runSpeed * dt;
    const difficulty = Math.min(1, this.distance / (TUNING.cityLength * 3.2));

    if (this.pilot && this.state === 'playing') {
      const a = this.pilot.step(dt, {
        lane: this.lane, x: this.x, grounded: this.grounded, sliding: this.slideTimer > 0, speed: runSpeed,
        meterFull: this.meter >= TUNING.seweyBallsNeeded && this.seweyTimer <= 0,
        obstacles: this.track.obstacles, pickups: this.track.pickups,
      });
      if (a) this.onAction(a);
    }
    if (this.state === 'playing' || this.state === 'intro') this.updateRun(dt, dz, runSpeed);
    if (this.state !== 'menu') this.track.update(dt, dz, runSpeed, difficulty);

    // player motion
    this.x += (LANES[this.lane] - this.x) * (1 - Math.exp(-dt / (TUNING.laneSwitchTime * 0.45)));
    if (!this.grounded) {
      this.vy -= TUNING.gravity * dt;
      this.y += this.vy * dt;
      this.airTime += dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.grounded = true;
        this.audio.land();
        this.fx.burst(new THREE.Vector3(this.x, 0.1, 0.2), 6, [0xdddddd, 0xffffff], 2.5, 8, 0.7);
      }
    }
    if (this.slideTimer > 0 && this.grounded) this.slideTimer -= dt;
    if (this.spinTimer >= 0) {
      this.spinTimer += dt;
      if (this.spinTimer > 0.9) this.spinTimer = -1;
    }

    let pose: PlayerPose = 'run';
    if (this.state === 'menu') pose = 'idle';
    else if (this.state === 'over') pose = this.stateTime < 0.35 && this.overReason === 'crash' ? 'slide' : 'caught';
    else if (this.spinTimer >= 0) pose = 'celebrate';
    else if (!this.grounded) pose = 'air';
    else if (this.slideTimer > 0) pose = 'slide';

    this.player.root.position.set(this.x, this.y, 0);
    this.player.root.rotation.z = (this.x - LANES[this.lane]) * 0.12;
    this.player.root.rotation.y = this.state === 'over' ? Math.PI * Math.min(1, this.stateTime * 2) : 0;
    this.player.shadowMesh.position.set(this.x, 0.03, 0);
    this.player.animate(dt, runSpeed, pose, this.grounded ? -1 : this.airTime / this.airTotal, this.spinTimer, this.y);
    this.player.setFace(this.state === 'menu' || this.state === 'over' || this.seweyTimer > 0 || pose === 'air' ? 'hype' : 'focus');
    this.player.setAura(this.seweyTimer > 0, this.clock);

    this.crowd.update(dt, Math.max(runSpeed, this.state === 'over' ? 6 : 0), this.x, this.state === 'over' ? 'swarm' : 'chase');
    this.fx.lineStrength += ((this.seweyTimer > 0 ? 1 : Math.max(0, (runSpeed - 24) / 14)) - this.fx.lineStrength) * Math.min(1, dt * 4);
    this.fx.update(dt, dz, runSpeed / TUNING.maxSpeed);
    this.env.update(dt, dz, this.camera.position);
    this.updateCamera(dt0, runSpeed);
    this.updateHud(dt0);
  }

  private updateRun(dt: number, dz: number, runSpeed: number): void {
    this.distance += dz;
    this.score += dz * 0.5 * this.mult;

    // city progression: the arch is spawned ahead so it arrives at the boundary
    const nextBoundary = (this.archSpawnedFor + 1) * TUNING.cityLength;
    if (this.distance > nextBoundary - 120) {
      this.archSpawnedFor++;
      const idx = this.archSpawnedFor % CITIES.length;
      this.env.spawnArch(idx, -(nextBoundary - this.distance));
      this.track.setCity(idx);
    }
    const ci = Math.floor(this.distance / TUNING.cityLength);
    if (ci !== this.cityIdx) {
      this.cityIdx = ci;
      const city = CITIES[ci % CITIES.length];
      this.env.setCity(ci);
      this.audio.city = ci % CITIES.length;
      this.audio.cheer(1.8);
      this.hud.cityCard(ci + 1, city);
      this.hud.setCity(ci + 1, city);
      this.hud.flash();
      this.score += 500 * this.mult;
      this.viewerTarget += 30000;
      this.say('city', true);
      this.hud.pushChat({ ...this.chat.make('city'), text: city.chat[Math.floor(Math.random() * city.chat.length)] });
      this.hud.pushChat(this.chat.gift());
      this.fx.burst(new THREE.Vector3(this.x, 4, -6), 90, [...city.neon, 0xffffff], 10);
      if (ci === CITIES.length) this.hud.pop('WORLD TOUR 2 🔁', 'gold');
    }

    if (this.seweyTimer > 0) {
      this.seweyTimer -= dt;
      if (this.seweyTimer <= 0) {
        this.audio.intensity = 1;
        this.hud.pop('SEWEY OVER', 'small');
      }
    }
    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
      if (this.stumbleTimer <= 0) this.crowd.relax();
    }

    this.collide(runSpeed);
    if (this.state !== 'playing' && this.state !== 'intro') return;
    this.collect(dt);

    // viewers drift up with score; random gifted subs
    this.viewerTarget += dt * (60 + this.combo * 40) * (this.seweyTimer > 0 ? 4 : 1);
    if (Math.random() < dt * 0.06) {
      this.hud.pushChat(this.chat.gift());
      this.viewerTarget += 5000;
    }
    if (this.chat.idleDue(this.clock)) this.say('idle', true);
  }

  private playerBox() {
    const sliding = this.slideTimer > 0 && this.grounded;
    return { x: this.x, yMin: this.y, yMax: this.y + (sliding ? 0.95 : 1.85) };
  }

  private collide(runSpeed: number): void {
    const p = this.playerBox();
    for (const o of this.track.obstacles) {
      if (o.smashed) continue;
      const oz = o.mesh.position.z;
      const ox = o.mesh.position.x;
      // scoring for things we cleared
      if (!o.passed && oz - o.halfL > 0.4) {
        o.passed = true;
        if (Math.abs(ox - this.x) < o.halfW + 0.4) {
          if (o.kind === 'barrier' && !this.grounded) this.style('BACKFLIP!', 50, 'flip');
          else if (o.kind === 'banner' && this.slideTimer > 0) this.style('SLIDE!', 30, 'slide');
        } else if ((o.kind === 'vehicle' || o.kind === 'bigVehicle') && Math.abs(ox - this.x) < LANE_WIDTH * 1.15) {
          if (Math.random() < 0.35) this.say('nearMiss');
        }
        if (this.activeHint) this.clearHint();
        continue;
      }
      const dx = Math.abs(ox - p.x);
      if (dx > o.halfW + 0.3) continue;
      if (Math.abs(oz) > o.halfL + 0.3) continue;
      if (p.yMax <= o.yMin || p.yMin >= o.yMax) continue;
      this.hit(o, dx, runSpeed);
      if (this.state !== 'playing' && this.state !== 'intro') return;
    }
  }

  private hit(o: Obstacle, dx: number, runSpeed: number): void {
    if (this.seweyTimer > 0) {
      this.track.smash(o);
      this.audio.smash();
      this.score += 40 * this.mult;
      this.shake = Math.max(this.shake, 0.35);
      this.fx.burst(o.mesh.position.clone().setY(1.2), 18, [0xffd400, 0xffffff], 7);
      if (o.kind === 'bigVehicle' || o.kind === 'vehicle') this.say('smash', false, 1.5);
      return;
    }
    const isCar = o.kind === 'vehicle' || o.kind === 'bigVehicle';
    const glancing = dx > o.halfW - 0.25 && this.lane !== this.prevLane && Math.abs(this.x - LANES[this.lane]) > 0.2;
    if (isCar && !glancing && o.mesh.position.z - o.halfL < 0.9) {
      // ran face-first into it
      this.gameOver('crash');
      return;
    }
    if (isCar && glancing) {
      // bounced off the side: back to the lane we came from
      const back = this.prevLane;
      this.prevLane = this.lane;
      this.lane = back;
      this.track.setPlayerLane(this.lane);
    } else {
      this.track.smash(o);
    }
    this.stumble(runSpeed);
  }

  private stumble(_runSpeed: number): void {
    if (this.stumbleTimer > 0) {
      this.gameOver('caught');
      return;
    }
    this.stumbleTimer = TUNING.stumbleWindow;
    this.crowd.surge();
    this.combo = 0;
    this.mult = 1;
    this.shake = 0.6;
    this.audio.stumble();
    this.hud.pop('WATCH OUT!', 'pink');
    this.say('stumble', true);
    this.say('stumble', true);
  }

  private style(text: string, pts: number, e: ChatEvent): void {
    this.score += pts * this.mult;
    if (e === 'flip') this.flips++;
    this.hud.pop(`${text} +${pts * this.mult}`, 'small gold');
    this.say(e, false, 2);
  }

  private collect(dt: number): void {
    const magnet = this.seweyTimer > 0;
    const py = this.y + 0.9;
    for (const pk of this.track.pickups) {
      if (pk.taken) continue;
      const m = pk.mesh.position;
      if (magnet && m.z > -14 && m.z < 1.5) {
        const k = 1 - Math.exp(-dt * 10);
        m.x += (this.x - m.x) * k;
        pk.baseY += (py - pk.baseY) * k;
      }
      const dx = m.x - this.x;
      const dy = m.y - py;
      const dzz = m.z;
      if (dx * dx + dy * dy * 0.6 + dzz * dzz > (pk.kind === 'trophy' ? 1.4 : 1.0)) continue;
      pk.taken = true;
      if (pk.kind === 'ball') {
        this.balls++;
        this.combo++;
        if (this.seweyTimer <= 0) this.meter = Math.min(TUNING.seweyBallsNeeded, this.meter + 1);
        const newMult = Math.min(5, 1 + Math.floor(this.combo / 15));
        if (newMult > this.mult) {
          this.hud.pop(`COMBO x${newMult}`, 'small pink');
          this.say('combo', true);
        }
        this.mult = newMult;
        this.score += 10 * this.mult;
        this.audio.ball(this.combo % 13);
        if (this.combo % 5 === 0) this.say('ball', false, 1.2);
        if (this.meter === TUNING.seweyBallsNeeded && this.seweyTimer <= 0 && !this.seweyAnnounced) {
          this.seweyAnnounced = true;
          this.hud.pop('SEWEY READY ⚽', 'small gold');
          this.hud.showToast(matchMedia('(pointer: coarse)').matches ? 'Tap SEWEY to go gold!' : 'Press E (or click SEWEY) to go gold!');
        }
        this.fx.burst(m.clone(), 5, [0xffffff, 0xffd400], 3, 6, 0.6);
      } else {
        this.score += 250 * this.mult;
        this.audio.trophy();
        this.hud.pop(`🏆 +${250 * this.mult}`, 'gold');
        this.say('trophy', true);
        this.hud.pushChat(this.chat.gift());
        this.viewerTarget += 20000;
        this.fx.burst(m.clone(), 40, [0xffc928, 0xffffff, 0xffe680], 8);
      }
    }
  }

  // ------------------------------------------------------------ camera + hud

  private updateCamera(dt: number, runSpeed: number): void {
    const portrait = this.aspect < 0.85;
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    let rate = 5;
    let fov = portrait ? 74 : 62;

    if (this.state === 'menu') {
      const a = this.clock * 0.25;
      desiredPos.set(Math.sin(a) * 1.6 + 1.6, 1.9, -4.6 - Math.cos(a) * 0.4);
      desiredLook.set(0, 1.25, 1.5);
      if (portrait) desiredPos.multiplyScalar(1.25).setY(2.1);
      rate = 3;
    } else if (this.state === 'over') {
      const a = this.stateTime * 0.3;
      desiredPos.set(this.x + Math.sin(a) * 2.5 + 1.5, 2.4, -5.2);
      desiredLook.set(this.x, 1.1, 0.5);
      if (portrait) desiredPos.z -= 1.5;
      rate = 2.5;
    } else {
      desiredPos.set(this.x * 0.55, (portrait ? 3.5 : 3.2) + this.y * 0.3, portrait ? 5.6 : 5.6);
      desiredLook.set(this.x * 0.7, 1.1 + this.y * 0.25, -10);
      rate = this.state === 'intro' ? 3.2 : 9;
      fov += this.seweyTimer > 0 ? 9 : (runSpeed - TUNING.startSpeed) * 0.25;
    }

    const k = 1 - Math.exp(-dt * rate);
    this.camPos.lerp(desiredPos, k);
    this.camLook.lerp(desiredLook, k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
      const s = this.shake * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateHud(dt: number): void {
    if (this.state !== 'playing' && this.state !== 'intro') return;
    this.viewers += (this.viewerTarget - this.viewers) * Math.min(1, dt * 2);
    this.peakViewers = Math.max(this.peakViewers, this.viewers);
    const s = Math.floor(this.score);
    if (s !== this.lastHudScore) {
      this.lastHudScore = s;
      this.hud.setScore(s, this.distance, this.mult);
    }
    this.hud.setViewers(this.viewers);
    const active = this.seweyTimer > 0;
    this.hud.setMeter(active ? 1 - this.seweyTimer / TUNING.seweyDuration : this.meter / TUNING.seweyBallsNeeded, this.meter >= TUNING.seweyBallsNeeded, active);
    const close = this.stumbleTimer > 0 ? Math.min(1, this.stumbleTimer / 2) : 0;
    this.hud.setDanger(close);
  }

  dispose(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.input.dispose();
    this.hud.dispose();
    this.audio.dispose();
    this.host.root.remove(this.env.root, this.track.root, this.player.root, this.player.shadowMesh, this.crowd.root, this.fx.root);
  }
}
