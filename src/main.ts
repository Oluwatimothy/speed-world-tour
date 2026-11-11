// Standalone web host (Vercel). The Sandbox Studio host lives in sandbox/src/game.ts and drives the same core.
import * as THREE from 'three';

import { SpeedGame, loadFonts } from './core/index.js';

async function boot(): Promise<void> {
  const container = document.getElementById('game') as HTMLDivElement;
  await loadFonts();

  const isMobile = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 800);
  const game = new SpeedGame({ root: scene, scene, camera, container });

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    game.resize(w, h);
  };
  window.addEventListener('resize', resize);
  resize();

  const loading = document.getElementById('loading');
  loading?.classList.add('done');
  setTimeout(() => loading?.remove(), 600);

  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = (now - last) / 1000;
    last = now;
    game.update(dt);
    renderer.render(scene, camera);
  });
  (window as unknown as { __game: SpeedGame }).__game = game;
}

void boot();
