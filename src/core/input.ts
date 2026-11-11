export type Action = 'left' | 'right' | 'up' | 'down' | 'power' | 'pause' | 'confirm';

/** Swipes fire as soon as the finger travels far enough, not on release — that is what makes it feel instant. */
export class Input {
  private startX = 0;
  private startY = 0;
  private tracking = false;
  private fired = false;
  private pointerId = -1;
  private readonly off: (() => void)[] = [];

  constructor(target: HTMLElement, private readonly emit: (a: Action) => void) {
    target.style.touchAction = 'none';
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      this.tracking = true;
      this.fired = false;
      this.pointerId = e.pointerId;
      this.startX = e.clientX;
      this.startY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!this.tracking || e.pointerId !== this.pointerId || this.fired) return;
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      const th = Math.max(22, Math.min(window.innerWidth, window.innerHeight) * 0.045);
      if (Math.abs(dx) < th && Math.abs(dy) < th) return;
      this.fired = true;
      if (Math.abs(dx) > Math.abs(dy)) this.emit(dx > 0 ? 'right' : 'left');
      else this.emit(dy > 0 ? 'down' : 'up');
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.tracking = false;
    };
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const map: Record<string, Action> = {
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down',
        KeyE: 'power', ShiftLeft: 'power', ShiftRight: 'power', Escape: 'pause', KeyP: 'pause', Enter: 'confirm',
      };
      const a = map[e.code];
      if (!a) return;
      e.preventDefault();
      this.emit(a);
    };
    const noScroll = (e: TouchEvent) => {
      if (!(e.target as HTMLElement).closest('button')) e.preventDefault();
    };
    target.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    target.addEventListener('touchmove', noScroll, { passive: false });
    this.off.push(
      () => target.removeEventListener('pointerdown', down),
      () => window.removeEventListener('pointermove', move),
      () => window.removeEventListener('pointerup', up),
      () => window.removeEventListener('pointercancel', up),
      () => window.removeEventListener('keydown', key),
      () => target.removeEventListener('touchmove', noScroll),
    );
  }

  dispose(): void {
    for (const f of this.off) f();
  }
}
