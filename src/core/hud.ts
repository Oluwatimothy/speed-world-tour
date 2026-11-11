import type { ChatLine } from './chat.js';
import type { CityTheme } from './config.js';
import type { TutorialStep } from './track.js';

const CSS = `
.swt{position:absolute;inset:0;pointer-events:none;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;overflow:hidden;-webkit-tap-highlight-color:transparent;z-index:10}
.swt *{box-sizing:border-box}
.swt .disp{font-family:"Archivo Black",Impact,"Arial Black",sans-serif;letter-spacing:.01em}
.swt button{pointer-events:auto;font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.swt-top{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;transition:opacity .3s}
.swt-live{display:flex;flex-direction:column;gap:6px}
.swt-row{display:flex;gap:6px;align-items:center}
.swt-pill{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:6px;font-weight:800;font-size:13px;background:rgba(10,8,20,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.swt-pill.red{background:#e91e3a}
.swt-dot{width:8px;height:8px;border-radius:50%;background:#fff;animation:swtBlink 1.2s infinite}
@keyframes swtBlink{50%{opacity:.25}}
.swt-city{font-size:12px;font-weight:700;opacity:.9;letter-spacing:.06em}
.swt-score{text-align:right}
.swt-score .n{font-size:34px;line-height:1;text-shadow:0 3px 0 rgba(0,0,0,.35)}
.swt-score .d{font-size:13px;font-weight:700;opacity:.85;margin-top:3px}
.swt-mult{display:inline-block;margin-top:6px;padding:2px 8px;border-radius:6px;background:#ffd400;color:#1a1200;font-weight:900;font-size:14px;transform-origin:right center;transition:transform .15s}
.swt-mult.bump{transform:scale(1.35)}
.swt-icons{display:flex;gap:6px;margin-top:8px;justify-content:flex-end}
.swt-icon{width:36px;height:36px;border-radius:10px;background:rgba(10,8,20,.5);display:grid;place-items:center;font-size:16px}
.swt-chat{position:absolute;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);width:min(62vw,300px);display:flex;flex-direction:column;justify-content:flex-end;gap:3px;max-height:28vh;overflow:hidden;-webkit-mask-image:linear-gradient(to top,#000 70%,transparent);mask-image:linear-gradient(to top,#000 70%,transparent);transition:opacity .3s}
.swt-msg{font-size:13px;line-height:1.3;padding:4px 8px;border-radius:8px;background:rgba(10,8,20,.42);animation:swtIn .22s ease-out;width:fit-content;max-width:100%;overflow-wrap:anywhere}
.swt-msg b{font-weight:800;margin-right:5px}
.swt-msg .bd{display:inline-block;font-size:10px;font-weight:900;padding:0 4px;border-radius:3px;margin-right:4px;vertical-align:1px}
.swt-msg.gift{background:linear-gradient(90deg,rgba(255,212,0,.35),rgba(255,61,110,.3))}
@keyframes swtIn{from{transform:translateX(-14px);opacity:0}}
.swt-power{position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);width:86px;height:86px;border-radius:50%;padding:0;background:conic-gradient(#ffd400 var(--p,0%),rgba(255,255,255,.18) 0);display:grid;place-items:center;transition:transform .15s,opacity .3s;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.swt-power span{width:72px;height:72px;border-radius:50%;background:#16121f;display:grid;place-items:center;font-size:13px;font-weight:900;letter-spacing:.04em;text-align:center;line-height:1.05}
.swt-power span i{display:block;font-style:normal;font-size:22px}
.swt-power.ready{animation:swtReady .7s ease-in-out infinite alternate}
.swt-power.ready span{background:#ffd400;color:#1a1200}
.swt-power:active{transform:scale(.92)}
@keyframes swtReady{to{transform:scale(1.08);box-shadow:0 0 28px #ffd400}}
.swt-danger{position:absolute;inset:0;box-shadow:inset 0 0 0 rgba(233,30,58,0);transition:box-shadow .25s}
.swt-fans{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:#e91e3a;font-weight:900;font-size:13px;letter-spacing:.04em;opacity:0;transition:opacity .2s;white-space:nowrap}
.swt-fans.on{opacity:1;animation:swtShake .35s infinite}
@keyframes swtShake{25%{transform:translateX(-52%)}75%{transform:translateX(-48%)}}
.swt-pops{position:absolute;left:0;right:0;top:30%;display:flex;flex-direction:column;align-items:center;gap:4px}
.swt-pop{font-size:clamp(28px,8vw,56px);line-height:1;text-shadow:0 4px 0 rgba(0,0,0,.35);animation:swtPop 1s cubic-bezier(.2,1.4,.4,1) forwards;white-space:nowrap}
.swt-pop.small{font-size:clamp(18px,5vw,28px)}
.swt-pop.gold{color:#ffd400}
.swt-pop.pink{color:#ff4f8b}
.swt-pop.huge{font-size:clamp(48px,15vw,110px);color:#ffd400;-webkit-text-stroke:2px #1a1200}
@keyframes swtPop{0%{transform:scale(.3) rotate(-6deg);opacity:0}18%{transform:scale(1.1) rotate(2deg);opacity:1}30%{transform:scale(1)}80%{opacity:1}100%{transform:translateY(-30px);opacity:0}}
.swt-card{position:absolute;left:50%;top:18%;transform:translateX(-50%);text-align:center;animation:swtCard 3s ease forwards;white-space:nowrap}
.swt-card .k{font-size:12px;font-weight:800;letter-spacing:.3em;opacity:.9}
.swt-card .t{font-size:clamp(40px,12vw,84px);line-height:.95;text-shadow:0 5px 0 rgba(0,0,0,.3)}
.swt-card .s{font-size:14px;font-weight:700;margin-top:6px;opacity:.9}
@keyframes swtCard{0%{opacity:0;transform:translate(-50%,20px) scale(.9)}12%{opacity:1;transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px)}}
.swt-hint{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:8px;opacity:0;transition:opacity .2s;pointer-events:none}
.swt-hint.on{opacity:1}
.swt-hint .arrow{width:84px;height:84px;border-radius:50%;background:rgba(255,255,255,.16);border:3px solid #fff;display:grid;place-items:center;font-size:40px;animation:swtNudge .6s ease-in-out infinite alternate}
.swt-hint .lbl{font-size:22px;text-shadow:0 3px 0 rgba(0,0,0,.4)}
@keyframes swtNudge{to{transform:translate(var(--nx,0),var(--ny,0))}}
.swt-screen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 20px calc(env(safe-area-inset-bottom,0px) + 24px);text-align:center;pointer-events:auto;transition:opacity .35s}
.swt-screen.hide{opacity:0;pointer-events:none;visibility:hidden;transition:opacity .35s,visibility 0s .35s}
.swt-screen.hide *{pointer-events:none!important}
.swt-menu{background:linear-gradient(180deg,rgba(12,6,30,.15) 0%,rgba(12,6,30,.15) 40%,rgba(12,6,30,.85) 100%)}
.swt-logo{position:relative;margin-top:-6vh}
.swt-logo .tag{display:inline-block;padding:4px 10px;border-radius:6px;background:#e91e3a;font-weight:900;font-size:12px;letter-spacing:.2em;margin-bottom:10px}
.swt-logo h1{margin:0;font-size:clamp(64px,22vw,150px);line-height:.82;font-style:italic;transform:skewX(-8deg);color:#fff;text-shadow:6px 6px 0 #e91e3a,12px 12px 0 rgba(0,0,0,.25)}
.swt-logo h2{margin:10px 0 0;font-size:clamp(18px,5.4vw,30px);letter-spacing:.14em;color:#ffd400;text-shadow:0 3px 0 rgba(0,0,0,.35)}
.swt-cta{margin-top:auto;display:flex;flex-direction:column;align-items:center;gap:14px;width:100%}
.swt-btn{min-width:230px;height:62px;padding:0 28px;border-radius:16px;background:#ffd400;color:#1a1200!important;font-family:"Archivo Black",Impact,sans-serif;font-size:22px;letter-spacing:.04em;box-shadow:0 6px 0 #b38f00,0 12px 26px rgba(0,0,0,.35);transition:transform .1s,box-shadow .1s}
.swt-btn:active{transform:translateY(4px);box-shadow:0 2px 0 #b38f00}
.swt-btn.ghost{background:rgba(255,255,255,.14);color:#fff!important;box-shadow:none;height:50px;font-size:16px;min-width:180px}
.swt-btn.pulse{animation:swtPulse 1.1s ease-in-out infinite}
@keyframes swtPulse{50%{transform:scale(1.05)}}
.swt-controls{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:12px;font-weight:700;opacity:.85}
.swt-controls span{display:flex;align-items:center;gap:5px}
.swt-controls kbd{font-family:inherit;display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:6px;background:rgba(255,255,255,.18);font-size:13px}
.swt-best{font-size:13px;font-weight:800;opacity:.85;letter-spacing:.06em}
.swt-fine{font-size:10.5px;opacity:.6;max-width:340px;line-height:1.4}
.swt-over{background:rgba(10,6,24,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.swt-over .k{font-size:12px;font-weight:900;letter-spacing:.3em;color:#ff4f8b}
.swt-over .t{font-size:clamp(34px,10vw,60px);line-height:.95;margin:8px 0 18px}
.swt-stats{display:grid;grid-template-columns:repeat(2,minmax(120px,1fr));gap:8px;width:min(92vw,380px);margin-bottom:20px}
.swt-stat{background:rgba(255,255,255,.08);border-radius:12px;padding:10px 8px}
.swt-stat .v{font-size:24px}
.swt-stat .l{font-size:11px;font-weight:800;letter-spacing:.12em;opacity:.7;margin-top:2px}
.swt-stat.wide{grid-column:span 2;background:rgba(255,212,0,.15)}
.swt-newbest{display:inline-block;padding:4px 12px;border-radius:999px;background:#ffd400;color:#1a1200;font-weight:900;font-size:13px;margin-bottom:12px;animation:swtPulse 1s infinite}
.swt-actions{display:flex;flex-direction:column;gap:10px;align-items:center}
.swt-toast{position:absolute;left:50%;bottom:120px;transform:translateX(-50%);background:#16121f;padding:10px 16px;border-radius:12px;font-weight:800;font-size:14px;opacity:0;transition:opacity .25s;pointer-events:none;white-space:nowrap}
.swt-toast.on{opacity:1}
.swt-pause{background:rgba(10,6,24,.6)}
.swt-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.swt-flash.go{animation:swtFlash .45s ease-out}
@keyframes swtFlash{0%{opacity:.75}100%{opacity:0}}
.swt.playing .swt-top,.swt.playing .swt-chat,.swt.playing .swt-power{opacity:1}
.swt:not(.playing) .swt-top,.swt:not(.playing) .swt-power{opacity:0;pointer-events:none}
.swt:not(.playing) .swt-power{pointer-events:none}
.swt.playing .swt-icons .swt-icon{pointer-events:auto}
.swt:not(.playing) .swt-icons .swt-icon{pointer-events:none}
@media (min-width:900px) and (min-height:600px){.swt-chat{width:320px;max-height:40vh}.swt-msg{font-size:14px}}
@media (max-height:520px){.swt-logo h1{font-size:72px}.swt-logo{margin-top:0}.swt-btn{height:52px}.swt-chat{max-height:42vh}}
`;

/** Fires once per tap. pointerup works even when the host engine suppresses synthetic clicks on touch. */
function onTap(target: HTMLElement, fn: () => void): void {
  let last = 0;
  const fire = (e: Event) => {
    e.stopPropagation();
    const now = performance.now();
    if (now - last < 400) return;
    last = now;
    fn();
  };
  target.addEventListener('pointerup', fire);
  target.addEventListener('click', fire);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

export interface RunStats {
  score: number;
  distance: number;
  balls: number;
  flips: number;
  peakViewers: number;
  cities: number;
  best: number;
  newBest: boolean;
  reason: 'caught' | 'crash';
  cityName: string;
}

export class Hud {
  readonly root: HTMLDivElement;
  private readonly viewers: HTMLSpanElement;
  private readonly city: HTMLDivElement;
  private readonly score: HTMLDivElement;
  private readonly dist: HTMLDivElement;
  private readonly mult: HTMLSpanElement;
  private readonly chat: HTMLDivElement;
  private readonly power: HTMLButtonElement;
  private readonly danger: HTMLDivElement;
  private readonly fans: HTMLDivElement;
  private readonly pops: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly hintArrow: HTMLDivElement;
  private readonly hintLbl: HTMLDivElement;
  private readonly menu: HTMLDivElement;
  private readonly menuBest: HTMLDivElement;
  private readonly over: HTMLDivElement;
  private readonly pause: HTMLDivElement;
  private readonly toast: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private toastTimer = 0;
  private lastMult = 1;

  onStart: (() => void) | null = null;
  onPower: (() => void) | null = null;
  onRestart: (() => void) | null = null;
  onShare: (() => void) | null = null;
  onPause: (() => void) | null = null;
  onResume: (() => void) | null = null;
  onMute: (() => void) | null = null;
  onMenu: (() => void) | null = null;

  constructor(container: HTMLElement) {
    if (!document.getElementById('swt-style')) {
      const style = document.createElement('style');
      style.id = 'swt-style';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    this.root = el('div', 'swt');
    container.appendChild(this.root);

    this.danger = el('div', 'swt-danger', this.root);
    this.flashEl = el('div', 'swt-flash', this.root);

    const top = el('div', 'swt-top', this.root);
    const live = el('div', 'swt-live', top);
    const row = el('div', 'swt-row', live);
    const pill = el('span', 'swt-pill red', row);
    el('span', 'swt-dot', pill);
    el('span', '', pill, 'LIVE');
    const vp = el('span', 'swt-pill', row);
    el('span', '', vp, '👁');
    this.viewers = el('span', '', vp, '0');
    this.city = el('div', 'swt-city swt-pill', live, 'STOP 1 · TOKYO');

    const sc = el('div', 'swt-score', top);
    this.score = el('div', 'n disp', sc, '0');
    this.dist = el('div', 'd', sc, '0 m');
    this.mult = el('span', 'swt-mult', sc, 'x1');
    const icons = el('div', 'swt-icons', sc);
    this.muteBtn = el('button', 'swt-icon', icons, '🔊');
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    onTap(this.muteBtn, () => this.onMute?.());
    const pauseBtn = el('button', 'swt-icon', icons, '❚❚');
    pauseBtn.setAttribute('aria-label', 'Pause');
    onTap(pauseBtn, () => this.onPause?.());

    this.fans = el('div', 'swt-fans disp', this.root, '👥 FANS CLOSING IN');
    this.chat = el('div', 'swt-chat', this.root);
    this.pops = el('div', 'swt-pops disp', this.root);

    this.power = el('button', 'swt-power', this.root);
    this.power.setAttribute('aria-label', 'Activate SEWEY mode');
    const ps = el('span', 'disp', this.power);
    el('i', '', ps, '⚽');
    ps.appendChild(document.createTextNode('SEWEY'));
    const firePower = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.onPower?.(); };
    this.power.addEventListener('pointerdown', firePower);

    this.hintEl = el('div', 'swt-hint disp', this.root);
    this.hintArrow = el('div', 'arrow', this.hintEl, '↑');
    this.hintLbl = el('div', 'lbl', this.hintEl, 'SWIPE UP');

    // menu
    this.menu = el('div', 'swt-screen swt-menu', this.root);
    const logo = el('div', 'swt-logo', this.menu);
    el('div', 'tag', logo, '● LIVE WORLD TOUR');
    el('h1', 'disp', logo, 'SPEED');
    el('h2', 'disp', logo, 'WORLD TOUR RUN');
    const cta = el('div', 'swt-cta', this.menu);
    this.menuBest = el('div', 'swt-best', cta, '');
    const start = el('button', 'swt-btn pulse', cta, 'TAP TO RUN');
    onTap(start, () => this.onStart?.());
    const ctl = el('div', 'swt-controls', cta);
    for (const [k, l] of [['⇆', 'swipe to dodge'], ['↑', 'backflip'], ['↓', 'slide'], ['⚽', 'SEWEY mode']] as const) {
      const s = el('span', '', ctl);
      el('kbd', '', s, k);
      s.appendChild(document.createTextNode(l));
    }
    el('div', 'swt-fine', cta, 'Fan-made tribute to IShowSpeed. Not affiliated with or endorsed by IShowSpeed. Built with The Sandbox Studio.');

    // game over
    this.over = el('div', 'swt-screen swt-over hide', this.root);

    // pause
    this.pause = el('div', 'swt-screen swt-pause hide', this.root);
    el('div', 'disp', this.pause, 'PAUSED').style.fontSize = '44px';
    const resume = el('button', 'swt-btn', this.pause, 'RESUME');
    resume.style.marginTop = '20px';
    onTap(resume, () => this.onResume?.());
    const quit = el('button', 'swt-btn ghost', this.pause, 'MAIN MENU');
    quit.style.marginTop = '12px';
    onTap(quit, () => this.onMenu?.());

    this.toast = el('div', 'swt-toast', this.root);
  }

  setPlaying(on: boolean): void {
    this.root.classList.toggle('playing', on);
  }

  setMuted(m: boolean): void {
    this.muteBtn.textContent = m ? '🔇' : '🔊';
  }

  setScore(score: number, distance: number, mult: number): void {
    this.score.textContent = Math.floor(score).toLocaleString('en-US');
    this.dist.textContent = `${Math.floor(distance).toLocaleString('en-US')} m`;
    if (mult !== this.lastMult) {
      this.mult.textContent = `x${mult}`;
      this.mult.classList.add('bump');
      setTimeout(() => this.mult.classList.remove('bump'), 160);
      this.lastMult = mult;
    }
  }

  setViewers(v: number): void {
    this.viewers.textContent = v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.floor(v));
  }

  setCity(stop: number, city: CityTheme): void {
    this.city.textContent = `STOP ${stop} · ${city.name}`;
  }

  setMeter(frac: number, ready: boolean, active: boolean): void {
    this.power.style.setProperty('--p', `${Math.round((active ? 1 - frac : frac) * 100)}%`);
    this.power.classList.toggle('ready', ready && !active);
  }

  setDanger(k: number): void {
    const a = Math.min(1, Math.max(0, k));
    this.danger.style.boxShadow = `inset 0 0 ${60 + a * 80}px rgba(233,30,58,${a * 0.75})`;
    this.fans.classList.toggle('on', a > 0.35);
  }

  pushChat(line: ChatLine): void {
    const m = el('div', `swt-msg${line.badge === 'gift' ? ' gift' : ''}`, this.chat);
    if (line.badge === 'mod' || line.badge === 'sub') {
      const bd = el('span', 'bd', m, line.badge === 'mod' ? 'MOD' : 'SUB');
      bd.style.background = line.badge === 'mod' ? '#3ddc84' : '#9b7bff';
      bd.style.color = '#0b0b0b';
    }
    if (line.badge === 'gift') el('span', '', m, '🎁 ');
    const n = el('b', '', m, line.name);
    n.style.color = line.color;
    m.appendChild(document.createTextNode(line.text));
    while (this.chat.children.length > (window.innerWidth < 600 ? 5 : 8)) this.chat.firstElementChild?.remove();
  }

  clearChat(): void {
    this.chat.replaceChildren();
  }

  pop(text: string, cls = ''): void {
    const p = el('div', `swt-pop ${cls}`, this.pops, text);
    setTimeout(() => p.remove(), 1000);
    while (this.pops.children.length > 3) this.pops.firstElementChild?.remove();
  }

  cityCard(stop: number, city: CityTheme): void {
    const c = el('div', 'swt-card', this.root);
    el('div', 'k', c, `WORLD TOUR · STOP ${stop}`);
    el('div', 't disp', c, city.name);
    el('div', 's', c, city.tagline);
    setTimeout(() => c.remove(), 3000);
  }

  flash(): void {
    this.flashEl.classList.remove('go');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('go');
  }

  hint(step: TutorialStep | null): void {
    if (!step) {
      this.hintEl.classList.remove('on');
      return;
    }
    const map: Record<TutorialStep, [string, string, string, string]> = {
      jump: ['↑', 'SWIPE UP TO BACKFLIP', '0', '-14px'],
      slide: ['↓', 'SWIPE DOWN TO SLIDE', '0', '14px'],
      dodge: ['⇆', 'SWIPE TO SWITCH LANES', '14px', '0'],
    };
    const [a, l, nx, ny] = map[step];
    this.hintArrow.textContent = a;
    this.hintLbl.textContent = l;
    this.hintArrow.style.setProperty('--nx', nx);
    this.hintArrow.style.setProperty('--ny', ny);
    this.hintEl.classList.add('on');
  }

  showMenu(best: number): void {
    this.menuBest.textContent = best > 0 ? `BEST · ${best.toLocaleString('en-US')}` : '';
    this.menu.classList.remove('hide');
    this.over.classList.add('hide');
    this.pause.classList.add('hide');
  }

  hideMenu(): void {
    this.menu.classList.add('hide');
  }

  showPause(on: boolean): void {
    this.pause.classList.toggle('hide', !on);
  }

  showGameOver(s: RunStats): void {
    this.over.replaceChildren();
    el('div', 'k', this.over, s.reason === 'caught' ? 'SELFIE TIME 📸' : `CRASHED IN ${s.cityName}`);
    el('div', 't disp', this.over, s.reason === 'caught' ? 'THE FANS GOT YOU!' : 'RUN IT BACK?');
    if (s.newBest) el('div', 'swt-newbest', this.over, '🏆 NEW PERSONAL BEST');
    const grid = el('div', 'swt-stats', this.over);
    const stat = (v: string, l: string, wide = false) => {
      const b = el('div', `swt-stat${wide ? ' wide' : ''}`, grid);
      el('div', 'v disp', b, v);
      el('div', 'l', b, l);
    };
    const f = (n: number) => Math.floor(n).toLocaleString('en-US');
    stat(f(s.score), 'SCORE', true);
    stat(`${f(s.distance)} m`, 'DISTANCE');
    stat(f(s.balls), 'FOOTBALLS');
    stat(f(s.flips), 'BACKFLIPS');
    stat(String(s.cities), 'CITIES');
    stat(s.peakViewers >= 1e6 ? `${(s.peakViewers / 1e6).toFixed(2)}M` : `${(s.peakViewers / 1e3).toFixed(1)}K`, 'PEAK VIEWERS', true);
    const act = el('div', 'swt-actions', this.over);
    const again = el('button', 'swt-btn', act, 'RUN IT BACK');
    onTap(again, () => this.onRestart?.());
    const share = el('button', 'swt-btn ghost', act, 'SHARE SCORE');
    onTap(share, () => this.onShare?.());
    el('div', 'swt-best', act, `BEST · ${f(s.best)}`).style.marginTop = '6px';
    this.over.classList.remove('hide');
  }

  hideGameOver(): void {
    this.over.classList.add('hide');
  }

  showToast(text: string): void {
    this.toast.textContent = text;
    this.toast.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('on'), 1800);
  }

  dispose(): void {
    this.root.remove();
  }
}
