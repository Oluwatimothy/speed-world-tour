/**
 * SPEED: World Tour Run — Sandbox Studio entry point.
 *
 * The engine owns the renderer, the frame loop and the world. Our game lives in one
 * SceneNode (SpeedRunNode) that ticks the shared game core (src/core) every frame
 * and renders through a camera pushed onto the world's view-target stack.
 */

import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { SpeedGame, loadFonts } from './core/index.js';

@ENGINE.GameClass()
export class SpeedRunNode extends ENGINE.SceneNode {
  private game: SpeedGame | null = null;
  private readonly camera = new THREE.PerspectiveCamera(62, 1, 0.1, 800);
  private readonly content = new THREE.Group();
  /** the core writes fog/background here; we mirror it onto the engine's render scene every tick */
  private readonly sceneProxy: { fog: THREE.Fog | THREE.FogExp2 | null; background: THREE.Color | THREE.Texture | null } = {
    fog: null,
    background: null,
  };
  private resizeObserver: ResizeObserver | null = null;

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const world = this.getWorld();
    if (!world) return true;
    // the project's default scene ships a ground, sky, light and player start; the run builds its own world
    for (const child of world.children) {
      if (child instanceof ENGINE.SceneNode && child !== this) child.visible = false;
    }
    world.add(this.content);
    world.pushViewTargetCamera(this.camera);
    void this.boot(world);
    return true;
  }

  private async boot(world: ENGINE.World): Promise<void> {
    const container = world.gameContainer;
    if (!container) return;
    await loadFonts();
    this.game = new SpeedGame({
      root: this.content,
      scene: this.sceneProxy,
      camera: this.camera,
      container,
      shareUrl: window.location.href,
    });
    const resize = () => this.game?.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(container);
    resize();
    this.setTickEnabled(true);
  }

  public override tickPrePhysics(deltaTime: number): void {
    super.tickPrePhysics(deltaTime);
    if (!this.game) return;
    this.game.update(deltaTime);
    const world = this.getWorld();
    if (world) {
      const renderScene = world.getRenderScene();
      renderScene.fog = this.sceneProxy.fog;
      if (this.sceneProxy.background) renderScene.background = this.sceneProxy.background;
    }
  }

  public override endPlay(): boolean {
    if (!super.endPlay()) return false;
    this.resizeObserver?.disconnect();
    this.game?.dispose();
    this.game = null;
    this.content.removeFromParent();
    return true;
  }
}

@ENGINE.GameClass()
class SpeedRunGameMode extends ENGINE.GameMode {
  constructor() {
    super();
  }

  public override initialize(options?: ENGINE.GameModeOptions): void {
    super.initialize({
      ...options,
    });
  }

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const world = this.getWorld();
    if (world && !world.children.some(c => c instanceof SpeedRunNode)) {
      world.add(SpeedRunNode.create({ isRoot: true }));
    }
    return true;
  }

  /** The runner is not an engine pawn: never spawn the default character. */
  public override playerCanRestart(_controller: ENGINE.PlayerController): boolean {
    return false;
  }
}

class SpeedRunGame extends ENGINE.BaseGameLoop {
}

export function main(container: HTMLElement, options?: Partial<ENGINE.BaseGameLoopOptions>): ENGINE.IGameLoop {
  const mergedOptions: Partial<ENGINE.BaseGameLoopOptions> = {
    ...options,
    defaultGameModeClass: SpeedRunGameMode,
    backgroundColor: 0x120a2e,
    debugUIMode: 'none',
    // our own swipe controls replace the engine's on-screen sticks
    virtualJoystickOptions: { enabled: false },
  };
  return new SpeedRunGame(container, mergedOptions);
}
