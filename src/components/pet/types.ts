import type { BlobAppearance } from '@/utils/petBlobLottie';
import type { PetDailyMission } from '@/consts/petProgression';
import type { PetItemCatalogEntry } from '@/consts/petItemsCatalog';

export interface PetStats {
  hunger: number;
  energy: number;
  hygiene: number;
  happiness: number;
}

export interface PetData {
  id: number;
  name: string;
  appearance: Required<Pick<BlobAppearance, 'bodyColor' | 'footColor' | 'headphoneColor' | 'bandColor'>> & {
    hat: NonNullable<BlobAppearance['hat']>;
    glasses: NonNullable<BlobAppearance['glasses']>;
    aura: NonNullable<BlobAppearance['aura']>;
    bgTheme: string;
  };
  currentStats: PetStats;
  savedStats: PetStats;
  lastInteraction: string | Date;
  sleepingSince: string | Date | null;
  createdAt: string | Date;
  xp: number;
  level: number;
  xpInLevel: number;
  xpForNext: number;
  xpProgressPct: number;
  careStreak: number;
  hasDailyGift: boolean;
  isHospitalized: boolean;
  hospitalizedAt: string | Date | null;
  hospitalRecoveryEndsAt: string | Date | null;
  hospitalReason: string | null;
  hospitalReadyToDischarge: boolean;
  hospitalDischargeCost: number;
  isDead: boolean;
  diedAt: string | Date | null;
  deathReason: string | null;
  isStarving: boolean;
}

export interface InventoryEntry {
  id: number;
  itemId: number;
  quantity: number;
  item: PetItemCatalogEntry;
}

export interface PetHouseLayoutEntry {
  slot?: string;
  item_id: string;
  itemId?: number;
  position_x?: number;
  position_y?: number;
  rotation?: number;
}

export interface PetRoomData {
  id: string;
  themeId: string;
  layout: PetHouseLayoutEntry[];
}

export interface PetHouseData {
  id: number;
  backgroundId: string;
  layout: PetHouseLayoutEntry[];
  rooms: PetRoomData[];
  currentRoomId: string;
}

export interface PetDailyState {
  dateKey: string;
  missions: PetDailyMission[];
  chestClaimed: boolean;
  coinsEarnedGames: number;
  dailyCoinCap: number;
}

export interface PetPersonalBests {
  citrus: number;
  jump: number;
  ritmo: number;
  simon: number;
}

export interface FloatingPopup {
  id: number;
  text: string;
  color: string;
  x?: number;
  y?: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  name: string;
  avatar: string | null;
  petName: string;
  score: number;
}
