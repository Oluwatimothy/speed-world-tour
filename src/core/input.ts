export type Action = 'left' | 'right' | 'up' | 'down' | 'power' | 'pause' | 'confirm';

/**
 * Swipes fire as soon as the finger travels far enough, not on release, which is what makes it feel instant.
 *
 * Fingers are read from TouchEvents (reliable coordinates on iOS/Android and inside engine canvases);
 * mouse and pen drags use PointerEvents. Listeners run in the capture phase on window because the host
 * engine's canvas can sit outside our container and may stop propagation.
 */
export class Input {
  private startX = 0;
  private startY = 0;
  private tracking = false;
  private fired = false;
  private touchId = -1;
  private pointerId = -1;
  private readonly off: (() => void)[] = [];

  constructor(target: HTMLElement, private readonly emit: (a: Action) => void) {
    target.style.touchAction = 'none';

    const inGame = (el: EventTarget | null): boolean => {
      if (!(el instanceof Element)) return false;
      if (el.closest('button')) return false;
      return target.contains(el) || el.tagName === 'CANVAS';
    };

    const begin = (x: number, y: number) => {
      this.tracking = true;
      this.fired = false;
      this.startX = x;
      this.startY = y;
    };
    const track = (x: number, y: number) => {
      if (!this.tracking || this.fired) return;
      const dx = x - this.startX;
      const dy = y - this.startY;
      const th = Math.max(22, Math.min(window.innerWidth, window.innerHeight) * 0.045);
      if (Math.abs(dx) < th && Math.abs(dy) < th) return;
      this.fired = true;
      if (Math.abs(dx) > Math.abs(dy)) this.emit(dx > 0 ? 'right' : 'left');
      else this.emit(dy > 0 ? 'down' : 'up');
    };

    // ---- touch (fingers)
    const tStart = (e: TouchEvent) => {
      if (!inGame(e.target)) return;
      const t = e.changedTouches[0];
      if (!t) return;
      this.touchId = t.identifier;
      begin(t.clientX, t.clientY);
    };
    const tMove = (e: TouchEvent) => {
      if (!this.tracking) return;
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchId) track(t.clientX, t.clientY);
      }
      if (inGame(e.target) && e.cancelable) e.preventDefault(); // no page scroll / pull-to-refresh
    };
    const tEnd = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchId) {
          this.tracking = false;
          this.touchId = -1;
        }
      }
    };

    // ---- mouse / pen
    const pDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !inGame(e.target)) return;
      this.pointerId = e.pointerId;
      begin(e.clientX, e.clientY);
    };
    const pMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerId !== this.pointerId) return;
      track(e.clientX, e.clientY);
    };
    const pUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerId !== this.pointerId) return;
      this.tracking = false;
      this.pointerId = -1;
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

    const opts = { capture: true, passive: false } as const;
    window.addEventListener('touchstart', tStart, opts);
    window.addEventListener('touchmove', tMove, opts);
    window.addEventListener('touchend', tEnd, opts);
    window.addEventListener('touchcancel', tEnd, opts);
    window.addEventListener('pointerdown', pDown, true);
    window.addEventListener('pointermove', pMove, true);
    window.addEventListener('pointerup', pUp, true);
    window.addEventListener('pointercancel', pUp, true);
    window.addEventListener('keydown', key);
    this.off.push(
      () => window.removeEventListener('touchstart', tStart, true),
      () => window.removeEventListener('touchmove', tMove, true),
      () => window.removeEventListener('touchend', tEnd, true),
      () => window.removeEventListener('touchcancel', tEnd, true),
      () => window.removeEventListener('pointerdown', pDown, true),
      () => window.removeEventListener('pointermove', pMove, true),
      () => window.removeEventListener('pointerup', pUp, true),
      () => window.removeEventListener('pointercancel', pUp, true),
      () => window.removeEventListener('keydown', key),
    );
  }

  dispose(): void {
    for (const f of this.off) f();
  }
}
