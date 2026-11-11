// Tuning and theme data for the whole run. Everything gameplay-feel related lives here.

export const LANE_WIDTH = 2.3;
export const LANES = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const ROAD_HALF = LANE_WIDTH * 1.5 + 0.4;

export const TUNING = {
  startSpeed: 17,
  maxSpeed: 36,
  /** metres of distance for speed to ramp from start to max */
  rampDistance: 5200,
  laneSwitchTime: 0.11,
  jumpVelocity: 10.2,
  gravity: 30,
  slideTime: 0.62,
  /** seconds the crowd stays close after a stumble; a second stumble inside this = caught */
  stumbleWindow: 5.5,
  seweyDuration: 6,
  seweyBallsNeeded: 25,
  spawnAhead: 150,
  despawnBehind: 14,
  cityLength: 820,
} as const;

export type ObstacleKind = 'barrier' | 'banner' | 'vehicle' | 'bigVehicle';

export interface CityTheme {
  id: string;
  name: string;
  tagline: string;
  skyTop: number;
  skyBottom: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sun: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  road: number;
  sidewalk: number;
  buildingColors: number[];
  windowLit: string;
  windowDark: string;
  neon: number[];
  vehicle: { body: number; stripe: number; label: string };
  bigVehicle: { body: number; stripe: number; label: string };
  barrier: [number, number];
  prop: 'lantern' | 'palm' | 'keke' | 'phonebox';
  bannerText: string;
  chat: string[];
}

export const CITIES: CityTheme[] = [
  {
    id: 'tokyo',
    name: 'TOKYO',
    tagline: 'Stop 1 · Neon nights',
    skyTop: 0x120a2e,
    skyBottom: 0xff3d8b,
    fog: 0x3a1450,
    fogNear: 40,
    fogFar: 170,
    sun: 0xffc2e8,
    sunIntensity: 1.1,
    hemiSky: 0xb3a8ff,
    hemiGround: 0x4a2366,
    hemiIntensity: 2.1,
    road: 0x3a3358,
    sidewalk: 0x6a5c92,
    buildingColors: [0x3b2f66, 0x4a3a80, 0x2e2757, 0x553f8f],
    windowLit: '#ffe3f6',
    windowDark: '#2a2147',
    neon: [0xff2e9a, 0x2ef2ff, 0xfff04a, 0x9b5cff],
    vehicle: { body: 0x1d1d24, stripe: 0xffd400, label: 'TAXI' },
    bigVehicle: { body: 0xf4f4f8, stripe: 0x2ef2ff, label: 'TOUR' },
    barrier: [0xffd400, 0x1d1d24],
    prop: 'lantern',
    bannerText: 'TOKYO ♥ SPEED',
    chat: ['TOKYO WENT CRAZY', 'konnichiwa speed!!', 'neon arc goated', 'shibuya run 🔥'],
  },
  {
    id: 'rio',
    name: 'RIO',
    tagline: 'Stop 2 · Beach sunset',
    skyTop: 0x2f6fd6,
    skyBottom: 0xffb36b,
    fog: 0xffc590,
    fogNear: 45,
    fogFar: 180,
    sun: 0xfff0d0,
    sunIntensity: 1.7,
    hemiSky: 0xbfe3ff,
    hemiGround: 0xc9935a,
    hemiIntensity: 1.3,
    road: 0x5a5a66,
    sidewalk: 0xf2d39b,
    buildingColors: [0xffffff, 0xffd6a5, 0x9be7d8, 0xff9f9f, 0xfff1a8],
    windowLit: '#5aa9ff',
    windowDark: '#3d6fae',
    neon: [0x00c853, 0xffd400, 0x2979ff],
    vehicle: { body: 0x00a84f, stripe: 0xffd400, label: 'RIO' },
    bigVehicle: { body: 0xffd400, stripe: 0x00a84f, label: 'ÔNIBUS' },
    barrier: [0x00c853, 0xffffff],
    prop: 'palm',
    bannerText: 'RIO AMA O SPEED',
    chat: ['BRAZIL SHOWED UP 🇧🇷', 'olha o speed!!', 'copacabana speedrun', 'jogo bonito'],
  },
  {
    id: 'lagos',
    name: 'LAGOS',
    tagline: 'Stop 3 · Danfo rush hour',
    skyTop: 0x3fa9ff,
    skyBottom: 0xd8f1ff,
    fog: 0xd8ecf7,
    fogNear: 50,
    fogFar: 190,
    sun: 0xfffbe8,
    sunIntensity: 2.0,
    hemiSky: 0xd6efff,
    hemiGround: 0x8f7a55,
    hemiIntensity: 1.25,
    road: 0x4a4a52,
    sidewalk: 0xc9b48a,
    buildingColors: [0xf7f2e8, 0x8fd18a, 0xffc66b, 0xe86a5a, 0x6ab0e8],
    windowLit: '#1f3a52',
    windowDark: '#2d4a63',
    neon: [0x008751, 0xffffff, 0xffd400],
    vehicle: { body: 0xffc400, stripe: 0x111111, label: 'KEKE' },
    bigVehicle: { body: 0xffc400, stripe: 0x111111, label: 'DANFO' },
    barrier: [0x008751, 0xffffff],
    prop: 'keke',
    bannerText: 'LAGOS LOVES SPEED',
    chat: ['NAIJA NO DEY CARRY LAST 🇳🇬', 'speed in lagos is crazy', 'danfo dodge king', 'oya run!!'],
  },
  {
    id: 'london',
    name: 'LONDON',
    tagline: 'Stop 4 · Rainy rush',
    skyTop: 0x2b3a55,
    skyBottom: 0x9fb2c8,
    fog: 0x8d9db3,
    fogNear: 35,
    fogFar: 160,
    sun: 0xdfe8ff,
    sunIntensity: 1.2,
    hemiSky: 0xb9c8e0,
    hemiGround: 0x3d4250,
    hemiIntensity: 1.6,
    road: 0x33363f,
    sidewalk: 0x6b7180,
    buildingColors: [0x8a6f5a, 0xb8a88f, 0x6e5a4f, 0xd9d2c3],
    windowLit: '#ffe9a8',
    windowDark: '#3b3a44',
    neon: [0xe53935, 0xffffff, 0x1e88e5],
    vehicle: { body: 0x16161a, stripe: 0x2b2b33, label: 'CAB' },
    bigVehicle: { body: 0xd7261e, stripe: 0xffd400, label: 'BUS' },
    barrier: [0xe53935, 0xffffff],
    prop: 'phonebox',
    bannerText: 'LONDON x SPEED',
    chat: ['innit bruv 🇬🇧', 'speed in the rain lol', 'mind the gap!!', 'londonnnn'],
  },
];
