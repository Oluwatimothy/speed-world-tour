export type ChatEvent =
  | 'start' | 'ball' | 'combo' | 'flip' | 'slide' | 'nearMiss' | 'stumble' | 'crash'
  | 'sewey' | 'city' | 'trophy' | 'idle' | 'caught' | 'smash' | 'record';

const NAMES_A = ['goat', 'speedy', 'w_', 'turbo', 'ronaldo', 'sewey', 'zoom', 'hype', 'lagos', 'tokyo', 'rio', 'brr', 'nitro', 'king', 'vibes', 'clip', 'bark', 'sprint'];
const NAMES_B = ['fan', 'watcher', 'merchant', 'enjoyer', 'gang', 'runner', 'army', 'clipper', 'demon', 'lord', 'kid', 'stan', 'tv', 'hq'];
const COLORS = ['#ff4f8b', '#4fd1ff', '#ffd400', '#9b7bff', '#3ddc84', '#ff8a3d', '#ffffff', '#7cf0c9'];

const LINES: Record<ChatEvent, string[]> = {
  start: ['WE LIVE 🔴', 'SPEED IS RUNNING AGAIN', 'world tour lets gooo', 'first!!', 'he locked in 🔒'],
  ball: ['W', 'W', 'ball knowledge 🧠', 'cooking 🍳', '⚽⚽⚽'],
  combo: ['THIS COMBO IS CRAZY', 'he cant miss 🔥', 'W W W W W', 'aura farming', 'COOKED THEM'],
  flip: ['BACKFLIP 🤸', 'he flipped LMAO', 'clean flip', 'not the backflip again 😭', '10/10 landing'],
  slide: ['limbo king', 'SLIDE 🛝', 'ducked that 😂', 'smooth'],
  nearMiss: ['HOLY 😳', 'THAT WAS CLOSE', 'NAHHH', 'inches 😭', 'clip that'],
  stumble: ['THE FANS ARE COMING 😭', 'RUN SPEED RUN', 'they gaining 💀', 'dont look back', 'GET UP'],
  crash: ['NOOOO', 'F', 'unlucky 😭', 'run it back', 'that bus came outta nowhere'],
  sewey: ['SEWEYYYY', 'SIUUUU 🐐', 'HE TURNED GOLD', 'MAX AURA', 'unstoppable rn'],
  city: ['NEW CITY 🌍', 'the tour continues', 'chat where we at', 'this city is insane'],
  trophy: ['🏆🏆🏆', 'TROPHY SPEED', 'GOAT BEHAVIOUR', 'ballon dor incoming'],
  idle: ['speed is fast fr', 'how is he this fast', 'who else watching from school 😂', 'goat', 'W stream', 'love from ghana 🇬🇭', 'love from india 🇮🇳', 'mexico watching 🇲🇽', 'speed run any%', 'my heart rate rn'],
  caught: ['THEY GOT HIM 😭', 'selfie time 📸', 'fans got the W', 'mob mentality 😂', 'GG'],
  smash: ['DEMOLISHED', 'BUS DESTROYED 💀', 'he went THROUGH it', 'no brakes'],
  record: ['NEW RECORD 🏆', 'PERSONAL BEST', 'history made', 'GOATED RUN'],
};

export interface ChatLine {
  name: string;
  color: string;
  text: string;
  badge?: 'mod' | 'sub' | 'gift';
}

export class ChatFeed {
  private lastIdle = 0;
  private cooldown: Partial<Record<ChatEvent, number>> = {};

  private name(): string {
    const a = NAMES_A[Math.floor(Math.random() * NAMES_A.length)];
    const b = NAMES_B[Math.floor(Math.random() * NAMES_B.length)];
    const n = Math.random() < 0.5 ? String(Math.floor(Math.random() * 999)) : '';
    return `${a}${b}${n}`;
  }

  make(event: ChatEvent): ChatLine {
    const pool = LINES[event];
    const r = Math.random();
    return {
      name: this.name(),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      text: pool[Math.floor(Math.random() * pool.length)],
      badge: r < 0.08 ? 'mod' : r < 0.3 ? 'sub' : undefined,
    };
  }

  gift(): ChatLine {
    const n = [5, 10, 20, 50][Math.floor(Math.random() * 4)];
    return { name: this.name(), color: '#ffd400', text: `gifted ${n} subs!`, badge: 'gift' };
  }

  /** rate-limit per event so chat reacts without flooding */
  allow(event: ChatEvent, now: number, gap: number): boolean {
    const next = this.cooldown[event] ?? 0;
    if (now < next) return false;
    this.cooldown[event] = now + gap;
    return true;
  }

  idleDue(now: number): boolean {
    if (now - this.lastIdle > 1.1 + Math.random() * 1.4) {
      this.lastIdle = now;
      return true;
    }
    return false;
  }
}
