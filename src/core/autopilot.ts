import { LANES, LANE_WIDTH } from './config.js';
import type { Action } from './input.js';
import type { Obstacle, Pickup } from './track.js';

export interface PilotView {
  lane: number;
  x: number;
  grounded: boolean;
  sliding: boolean;
  speed: number;
  meterFull: boolean;
  obstacles: readonly Obstacle[];
  pickups: readonly Pickup[];
}

/** Demo/attract-mode bot. Not used in normal play; enable with ?autopilot for testing and trailer capture. */
export class Autopilot {
  private cooldown = 0;

  step(dt: number, v: PilotView): Action | null {
    this.cooldown -= dt;
    if (this.cooldown > 0) return null;
    if (v.meterFull) return this.act('power', 0.3);

    const horizon = v.speed * 1.1;
    const inLane = (o: Obstacle, lane: number) => Math.abs(o.mesh.position.x - LANES[lane]) < o.halfW + 0.35;
    const threats = (lane: number) =>
      v.obstacles.filter(o => !o.smashed && o.mesh.position.z < 1.5 && o.mesh.position.z + o.halfL > -horizon && inLane(o, lane));

    const here = threats(v.lane);
    const nearest = here.sort((a, b) => b.mesh.position.z - a.mesh.position.z)[0];
    if (nearest) {
      const z = nearest.mesh.position.z + nearest.halfL;
      const t = -z / Math.max(1, v.speed + nearest.vel);
      if (nearest.kind === 'barrier' && t < 0.22 && v.grounded) return this.act('up', 0.25);
      if (nearest.kind === 'banner' && t < 0.3 && !v.sliding) return this.act('down', 0.25);
      if (nearest.kind === 'vehicle' || nearest.kind === 'bigVehicle') {
        const options = [v.lane - 1, v.lane + 1].filter(l => l >= 0 && l <= 2);
        const scored = options
          .map(l => ({ l, bad: threats(l).filter(o => o.kind === 'vehicle' || o.kind === 'bigVehicle').length }))
          .sort((a, b) => a.bad - b.bad);
        const pick = scored[0];
        if (pick && pick.bad === 0) return this.act(pick.l < v.lane ? 'left' : 'right', 0.18);
        if (pick && t < 0.6) return this.act(pick.l < v.lane ? 'left' : 'right', 0.18);
      }
      return null;
    }
    // no threat: drift toward the lane with the nearest balls if it is clear
    const ball = v.pickups
      .filter(p => !p.taken && p.mesh.position.z < -2 && p.mesh.position.z > -v.speed * 0.9)
      .sort((a, b) => b.mesh.position.z - a.mesh.position.z)[0];
    if (ball) {
      const target = Math.round(ball.mesh.position.x / LANE_WIDTH) + 1;
      if (target !== v.lane) {
        const next = target < v.lane ? v.lane - 1 : v.lane + 1;
        if (threats(next).length === 0) return this.act(next < v.lane ? 'left' : 'right', 0.2);
      }
    }
    return null;
  }

  private act(a: Action, cd: number): Action {
    this.cooldown = cd;
    return a;
  }
}
