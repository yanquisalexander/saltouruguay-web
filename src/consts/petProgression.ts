/**
 * Progresión, niveles, misiones diarias, escenarios temáticos y frases saltanas
 * para Mascota Saltana 2.0.
 */

export const DAILY_MINIGAME_COIN_CAP = 200;
export const HOSPITAL_RECOVERY_HOURS = 2;
export const HOSPITAL_INSTANT_DISCHARGE_COST = 40;
export const PET_INTERACTION_COOLDOWN_MS = 10_000;

export const TIMEZONE_UY = 'America/Montevideo';

/**
 * Devuelve fecha YYYY-MM-DD en horario de Uruguay.
 */
export function getUyDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE_UY,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Devuelve la hora local (0-23) en Uruguay.
 */
export function getUyHour(date: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE_UY,
    hour: '2-digit',
    hour12: false,
  }).format(date);
  return parseInt(hourStr, 10) % 24;
}

/**
 * Diferencia en días calendario entre dos YYYY-MM-DD.
 */
export function diffDateKeysDays(earlierKey: string, laterKey: string): number {
  const a = new Date(`${earlierKey}T12:00:00Z`).getTime();
  const b = new Date(`${laterKey}T12:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * XP necesaria para pasar desde `level` a `level + 1`.
 */
export function getXpForNextLevel(level: number): number {
  return Math.round(60 + (level - 1) * 35 + Math.pow(Math.max(0, level - 1), 1.35) * 10);
}

/**
 * Recompensa de SaltoCoins al subir al nivel `level`.
 */
export function getLevelUpCoinReward(level: number): number {
  if (level % 10 === 0) return 250;
  if (level % 5 === 0) return 120;
  return 35 + level * 5;
}

/**
 * Calcula nivel y XP restante dentro del nivel actual dado un XP acumulado.
 */
export function computeLevelFromTotalXp(totalXp: number): {
  level: number;
  xpInLevel: number;
  xpForNext: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= getXpForNextLevel(level) && level < 99) {
    remaining -= getXpForNextLevel(level);
    level += 1;
  }
  const xpForNext = getXpForNextLevel(level);
  const progressPct = Math.min(100, Math.round((remaining / xpForNext) * 100));
  return { level, xpInLevel: remaining, xpForNext, progressPct };
}

export type PetMissionType =
  | 'feed'
  | 'clean'
  | 'pet'
  | 'game_citrus'
  | 'game_simon'
  | 'game_jump'
  | 'game_ritmo'
  | 'any_game';

export interface PetDailyMission {
  id: string;
  type: PetMissionType;
  label: string;
  icon: string;
  target: number;
  progress: number;
  claimed: boolean;
  rewardCoins: number;
  rewardXp: number;
}

const MISSION_POOL: Array<Omit<PetDailyMission, 'progress' | 'claimed'>> = [
  { id: 'feed_2', type: 'feed', label: 'Alimentá a tu Blob 2 veces', icon: '🍔', target: 2, rewardCoins: 25, rewardXp: 30 },
  { id: 'clean_1', type: 'clean', label: 'Dale un baño espumoso', icon: '🧼', target: 1, rewardCoins: 20, rewardXp: 25 },
  { id: 'pet_2', type: 'pet', label: 'Hacé 2 mimos a tu Blob', icon: '💜', target: 2, rewardCoins: 15, rewardXp: 20 },
  { id: 'citrus_1', type: 'game_citrus', label: 'Jugá una partida de Lluvia Cítrica', icon: '🍊', target: 1, rewardCoins: 25, rewardXp: 35 },
  { id: 'simon_1', type: 'game_simon', label: 'Jugá una partida de Simón Saltano', icon: '🧠', target: 1, rewardCoins: 25, rewardXp: 35 },
  { id: 'jump_1', type: 'game_jump', label: 'Jugá una partida de Salto Jump', icon: '🏃', target: 1, rewardCoins: 25, rewardXp: 35 },
  { id: 'ritmo_1', type: 'game_ritmo', label: 'Completá una partida de Ritmo Saltano', icon: '🎧', target: 1, rewardCoins: 30, rewardXp: 40 },
  { id: 'any_game_2', type: 'any_game', label: 'Jugá 2 minijuegos hoy', icon: '🎮', target: 2, rewardCoins: 35, rewardXp: 45 },
];

export const DAILY_CHEST_REWARD = {
  coins: 60,
  xp: 75,
  bonusFoodItemIds: [3, 4, 5], // Pizza, Asado o Chivito
};

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Genera 3 misiones diarias determinísticas para un usuario y fecha.
 * Siempre incluye 1 de cuidado básico, 1 de interacción/limpieza y 1 de arcade.
 */
export function generateDailyMissions(userId: number, dateKey: string): PetDailyMission[] {
  const seed = simpleHash(`${userId}:${dateKey}`);
  const carePool = MISSION_POOL.filter((m) => ['feed', 'clean', 'pet'].includes(m.type));
  const gamePool = MISSION_POOL.filter((m) => ['game_citrus', 'game_jump', 'game_ritmo', 'game_simon', 'any_game'].includes(m.type));

  const firstCare = carePool[seed % carePool.length];
  const remainingCare = carePool.filter((m) => m.id !== firstCare.id);
  const secondCare = remainingCare[(seed >> 3) % remainingCare.length];
  const gameMission = gamePool[(seed >> 5) % gamePool.length];

  return [firstCare, secondCare, gameMission].map((m) => ({
    ...m,
    progress: 0,
    claimed: false,
  }));
}

export interface RoomTheme {
  id: string;
  name: string;
  description: string;
  price: number;
  skyTop: string;
  skyBottom: string;
  accent: string;
  floorTop: string;
  floorBottom: string;
  glow: string;
  emoji: string;
}

export const ROOM_THEMES: RoomTheme[] = [
  {
    id: 'studio',
    name: 'Estudio Violeta',
    description: 'El clásico estudio con luces violeta y lima.',
    price: 0,
    skyTop: '#140826',
    skyBottom: '#080312',
    accent: '#9146ff',
    floorTop: '#1e1638',
    floorBottom: '#0d0919',
    glow: 'rgba(145, 70, 255, 0.34)',
    emoji: '🎧',
  },
  {
    id: 'costanera',
    name: 'Costanera de Salto',
    description: 'Atardecer naranja sobre el río Uruguay.',
    price: 180,
    skyTop: '#2e1640',
    skyBottom: '#132842',
    accent: '#fb923c',
    floorTop: '#1c2f45',
    floorBottom: '#0a1626',
    glow: 'rgba(251, 146, 60, 0.32)',
    emoji: '🌅',
  },
  {
    id: 'termas',
    name: 'Termas Nocturnas',
    description: 'Vapor cálido bajo las estrellas y cielo celeste.',
    price: 260,
    skyTop: '#082032',
    skyBottom: '#0a1224',
    accent: '#7dd3fc',
    floorTop: '#10314a',
    floorBottom: '#071826',
    glow: 'rgba(125, 211, 252, 0.3)',
    emoji: '♨️',
  },
  {
    id: 'cancha',
    name: 'Cancha de Barrio',
    description: 'Reflectores prendidos y pasto listo para jugar.',
    price: 220,
    skyTop: '#0e241b',
    skyBottom: '#06110e',
    accent: '#b4cd02',
    floorTop: '#143b24',
    floorBottom: '#091f13',
    glow: 'rgba(180, 205, 2, 0.28)',
    emoji: '⚽',
  },
  {
    id: 'stream',
    name: 'Sala de Stream',
    description: 'Setup gamer con LEDs neón y vibra de directo.',
    price: 350,
    skyTop: '#1f0d33',
    skyBottom: '#0c0714',
    accent: '#ff4f8b',
    floorTop: '#1b142c',
    floorBottom: '#0a0712',
    glow: 'rgba(255, 79, 139, 0.3)',
    emoji: '📺',
  },
];

export interface PetRoomDefinition {
  id: string;
  name: string;
  icon: string;
  defaultThemeId: string;
}

/** Habitaciones de la casa (estilo Pou). Cada una tiene su tema y su layout propios. */
export const PET_ROOMS: PetRoomDefinition[] = [
  { id: 'living', name: 'Living', icon: '🛋️', defaultThemeId: 'studio' },
  { id: 'bedroom', name: 'Dormitorio', icon: '🛏️', defaultThemeId: 'stream' },
  { id: 'bathroom', name: 'Baño', icon: '🛁', defaultThemeId: 'termas' },
];

export function isPetRoomId(id: string | null | undefined): id is string {
  return !!id && PET_ROOMS.some((r) => r.id === id);
}

export const BLOB_BODY_PRESETS = [
  { id: 'violet', name: 'Violeta', color: '#9146ff', foot: '#6d28d9' },
  { id: 'lime', name: 'Lima', color: '#84cc16', foot: '#4d7c0f' },
  { id: 'sky', name: 'Celeste', color: '#38bdf8', foot: '#0369a1' },
  { id: 'coral', name: 'Coral', color: '#ff4f8b', foot: '#be123c' },
  { id: 'amber', name: 'Dorado', color: '#e5be6a', foot: '#a16207' },
  { id: 'mint', name: 'Menta', color: '#2dd4bf', foot: '#0f766e' },
];

export const BLOB_HEADPHONE_PRESETS = [
  { id: 'lime', name: 'Lima', color: '#b4cd02' },
  { id: 'pink', name: 'Rosa', color: '#ff4f8b' },
  { id: 'sky', name: 'Cielo', color: '#7dd3fc' },
  { id: 'gold', name: 'Oro', color: '#facc15' },
  { id: 'white', name: 'Blanco', color: '#f4efff' },
];

export const RANDOM_PET_NAMES = [
  'Saltito', 'Cítrico', 'Naranjo', 'Matecito', 'Termita',
  'Gurí', 'Costero', 'Violín', 'Limita', 'Bicho', 'Pixel', 'Chivito',
];

export function getContextualBubble(params: {
  name: string;
  isSleeping: boolean;
  isHospitalized: boolean;
  hunger: number;
  energy: number;
  hygiene: number;
  happiness: number;
  streak: number;
  hasDailyGift: boolean;
  hourUy?: number;
}): string {
  const { isSleeping, isHospitalized, hunger, energy, hygiene, happiness, streak, hasDailyGift } = params;
  const hour = params.hourUy ?? getUyHour();

  if (isHospitalized) return 'Me siento medio flojo… ¿me ayudás a recuperarme?';
  if (isSleeping) return 'Zzz… soñando con naranjas de Salto…';
  if (hasDailyGift) return '¡Encontré un regalito para vos! Tocame 🎁';
  if (hunger < 25) return 'Me suena la panza mal, ¡un chivito o manzana!';
  if (hygiene < 25) return 'Che, ¿un bañito? Tengo olor a cancha.';
  if (energy < 25) return 'Ya no doy más… una siestita re pinta.';
  if (happiness < 30) return '¿Jugamos un minijuego para levantar el ánimo?';
  if (streak >= 7) return `¡${streak} días juntos! Somos imparables 🔥`;
  if (hour >= 0 && hour < 6) return '¿Seguís despierto a esta hora? Todo tranqui.';
  if (hour >= 6 && hour < 12) return '¡Buen día! ¿Unos mates antes de jugar?';
  if (hour >= 12 && hour < 19) return 'Linda tarde para romper tu récord.';
  return '¡Qué buena noche para sumar SaltoCoins!';
}
