import { client as db } from '@/db/client';
import {
  PetsTable,
  PetUserInventoryTable,
  PetHousesTable,
  PetMinigameScoresTable,
  PetDailyProgressTable,
  PetDuoMatchesTable,
  LinkedAccountsTable,
  UsersTable,
} from '@/db/schema';
import { eq, and, desc, inArray, isNull, sql } from 'drizzle-orm';
import { pusher } from '@/utils/pusher';
import { PUSHER_CHANNELS_DUO, PUSHER_EVENTS_DUO } from '@/consts/pusher';
import { BancoSaltanoService } from './banco-saltano';
import {
  PET_ITEMS_CATALOG,
  type PetItemCategory,
  type PetItemCatalogEntry,
} from '@/consts/petItemsCatalog';
import {
  DAILY_CHEST_REWARD,
  DAILY_MINIGAME_COIN_CAP,
  HOSPITAL_INSTANT_DISCHARGE_COST,
  HOSPITAL_RECOVERY_HOURS,
  PET_INTERACTION_COOLDOWN_MS,
  computeLevelFromTotalXp,
  diffDateKeysDays,
  generateDailyMissions,
  getLevelUpCoinReward,
  getUyDateKey,
  PET_ROOMS,
  isPetRoomId,
  type PetDailyMission,
  type PetMissionType,
} from '@/consts/petProgression';
import {
  DEFAULT_BLOB_APPEARANCE,
  resolveBlobAppearance,
  type BlobAppearance,
} from '@/utils/petBlobLottie';

// Decay rates per hour (serverless lazy evaluation)
const DECAY_RATES = {
  hunger: 5.5,    // ~18h from full to 0 (less punishing than before)
  energy: 7,      // ~14h to sleepy
  hygiene: 5,     // ~20h to dirty
  happiness: 6.5, // ~15h to sad
};

const SLEEP_RECOVERY_RATE = 32; // +32 energy per hour while sleeping
const SLEEP_DECAY_MULTIPLIER = 0.45; // Stats decay 55% slower while sleeping

const MAX_STAT = 100;
const MIN_STAT = 0;

export type PetGameName = 'citrus' | 'jump' | 'ritmo' | 'simon';

export interface PetStats {
  hunger: number;
  energy: number;
  hygiene: number;
  happiness: number;
}

export interface PetHouseRoom {
  id: string;
  themeId: string;
  layout: any[];
}

export interface XpGainResult {
  xpAdded: number;
  totalXp: number;
  level: number;
  leveledUp: boolean;
  previousLevel: number;
  levelUpCoins: number;
  xpInLevel: number;
  xpForNext: number;
  progressPct: number;
}

export class PetService {
  /**
   * Calcula stats actuales por evaluación perezosa (serverless).
   */
  static calculateCurrentStats(
    savedStats: PetStats,
    lastInteraction: Date,
    sleepingSince: Date | null = null
  ): PetStats {
    const now = Date.now();

    if (sleepingSince) {
      const sleepStart = new Date(sleepingSince).getTime();
      const safeHours = Math.max(0, (now - sleepStart) / (1000 * 60 * 60));

      return {
        hunger: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.hunger - DECAY_RATES.hunger * SLEEP_DECAY_MULTIPLIER * safeHours))),
        energy: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.energy + safeHours * SLEEP_RECOVERY_RATE))),
        hygiene: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.hygiene - DECAY_RATES.hygiene * SLEEP_DECAY_MULTIPLIER * safeHours))),
        happiness: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.happiness - DECAY_RATES.happiness * SLEEP_DECAY_MULTIPLIER * safeHours))),
      };
    }

    const hoursElapsed = Math.max(0, (now - new Date(lastInteraction).getTime()) / (1000 * 60 * 60));

    return {
      hunger: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.hunger - DECAY_RATES.hunger * hoursElapsed))),
      energy: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.energy - DECAY_RATES.energy * hoursElapsed))),
      hygiene: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.hygiene - DECAY_RATES.hygiene * hoursElapsed))),
      happiness: Math.round(Math.max(MIN_STAT, Math.min(MAX_STAT, savedStats.happiness - DECAY_RATES.happiness * hoursElapsed))),
    };
  }

  /**
   * Evalúa si el pet debe ingresar al Hospital Saltano por descuido severo.
   */
  private static shouldAdmitToHospital(stats: PetStats): string | null {
    if (stats.hunger <= 0) return 'Desnutrición severa';
    if (stats.hygiene <= 0 && stats.happiness <= 0) return 'Falta de higiene y ánimo';
    if (stats.energy <= 0 && stats.hunger <= 10) return 'Agotamiento extremo';
    return null;
  }

  /**
   * Asegura que exista la fila de progreso diario para hoy (America/Montevideo).
   */
  static async ensureDailyProgress(userId: number, dateKey: string = getUyDateKey()) {
    const existing = await db.query.PetDailyProgressTable.findFirst({
      where: and(
        eq(PetDailyProgressTable.userId, userId),
        eq(PetDailyProgressTable.dateKey, dateKey)
      ),
    });

    if (existing) {
      return {
        ...existing,
        missions: (existing.missions as PetDailyMission[]) || generateDailyMissions(userId, dateKey),
      };
    }

    const missions = generateDailyMissions(userId, dateKey);
    const [created] = await db
      .insert(PetDailyProgressTable)
      .values({
        userId,
        dateKey,
        missions,
        chestClaimed: false,
        coinsEarnedGames: 0,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return { ...created, missions };
    }

    const refetched = await db.query.PetDailyProgressTable.findFirst({
      where: and(
        eq(PetDailyProgressTable.userId, userId),
        eq(PetDailyProgressTable.dateKey, dateKey)
      ),
    });

    return {
      ...refetched!,
      missions: (refetched?.missions as PetDailyMission[]) || missions,
    };
  }

  /**
   * Incrementa misiones diarias compatibles con `types`.
   */
  private static async advanceDailyMissions(
    userId: number,
    types: PetMissionType[],
    amount = 1
  ): Promise<PetDailyMission[]> {
    const dateKey = getUyDateKey();
    const daily = await this.ensureDailyProgress(userId, dateKey);
    let changed = false;

    const updatedMissions = daily.missions.map((m) => {
      if (types.includes(m.type) && m.progress < m.target) {
        changed = true;
        return { ...m, progress: Math.min(m.target, m.progress + amount) };
      }
      return m;
    });

    if (changed) {
      await db
        .update(PetDailyProgressTable)
        .set({
          missions: updatedMissions,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetDailyProgressTable.id, daily.id));
    }

    return updatedMissions;
  }

  /**
   * Acredita SaltoCoins de forma segura al Banco Saltano.
   */
  private static async awardCoins(
    userId: number,
    amount: number,
    description: string,
    type: 'game_reward' | 'daily_bonus' = 'game_reward',
    metadata?: Record<string, any>
  ) {
    if (amount <= 0) return null;
    await BancoSaltanoService.getOrCreateAccount(userId);
    return BancoSaltanoService.createTransaction({
      userId,
      type,
      amount,
      description,
      metadata: { source: 'mascota_saltana', ...metadata },
    });
  }

  /**
   * Suma XP, calcula level-up, actualiza racha diaria y recompensa monedas si subió de nivel.
   */
  private static async applyProgress(
    userId: number,
    xpDelta: number,
    options?: { countsAsCare?: boolean; incrementInteractions?: boolean }
  ): Promise<{ xpResult: XpGainResult; careStreak: number; streakIncreased: boolean }> {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) {
      throw new Error('Pet not found');
    }

    const todayKey = getUyDateKey();
    const prevTotalXp = pet.xp ?? 0;
    const prevLevelInfo = computeLevelFromTotalXp(prevTotalXp);
    const newTotalXp = prevTotalXp + Math.max(0, xpDelta);
    const newLevelInfo = computeLevelFromTotalXp(newTotalXp);
    const leveledUp = newLevelInfo.level > prevLevelInfo.level;

    let levelUpCoins = 0;
    if (leveledUp) {
      for (let lvl = prevLevelInfo.level + 1; lvl <= newLevelInfo.level; lvl++) {
        levelUpCoins += getLevelUpCoinReward(lvl);
      }
      await this.awardCoins(
        userId,
        levelUpCoins,
        `Subida de nivel Mascota Saltana (Nv. ${newLevelInfo.level})`,
        'daily_bonus',
        { level: newLevelInfo.level }
      );
    }

    let careStreak = pet.careStreak ?? 0;
    let lastCareDate = pet.lastCareDate ?? null;
    let streakIncreased = false;

    if (options?.countsAsCare) {
      if (!lastCareDate) {
        careStreak = 1;
        lastCareDate = todayKey;
        streakIncreased = true;
      } else if (lastCareDate !== todayKey) {
        const diff = diffDateKeysDays(lastCareDate, todayKey);
        if (diff === 1) {
          careStreak = careStreak + 1;
        } else if (diff > 1) {
          careStreak = 1;
        }
        lastCareDate = todayKey;
        streakIncreased = true;
      }
    }

    await db
      .update(PetsTable)
      .set({
        xp: newTotalXp,
        level: newLevelInfo.level,
        careStreak,
        lastCareDate,
        totalInteractions: options?.incrementInteractions
          ? (pet.totalInteractions ?? 0) + 1
          : pet.totalInteractions ?? 0,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, userId));

    return {
      xpResult: {
        xpAdded: Math.max(0, xpDelta),
        totalXp: newTotalXp,
        level: newLevelInfo.level,
        leveledUp,
        previousLevel: prevLevelInfo.level,
        levelUpCoins,
        xpInLevel: newLevelInfo.xpInLevel,
        xpForNext: newLevelInfo.xpForNext,
        progressPct: newLevelInfo.progressPct,
      },
      careStreak,
      streakIncreased,
    };
  }

  /**
   * Crea una nueva Mascota Saltana (Blob) y entrega un kit inicial de bienvenida.
   */
  static async createPet(
    userId: number,
    petName: string,
    appearance?: Partial<BlobAppearance> & { color?: string; skinId?: string }
  ) {
    const existingPet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (existingPet) {
      throw new Error('User already has a pet');
    }

    const cleanName = petName?.trim() || '';
    if (!cleanName) throw new Error('El nombre es obligatorio');
    if (cleanName.length > 50) throw new Error('El nombre es demasiado largo');

    const normalizedAppearance = resolveBlobAppearance({
      ...DEFAULT_BLOB_APPEARANCE,
      ...appearance,
    });

    const todayKey = getUyDateKey();

    const [pet] = await db
      .insert(PetsTable)
      .values({
        ownerId: userId,
        name: cleanName,
        appearance: normalizedAppearance,
        hunger: 100,
        energy: 100,
        hygiene: 100,
        happiness: 100,
        xp: 0,
        level: 1,
        careStreak: 1,
        lastCareDate: todayKey,
      })
      .returning();

    await db
      .insert(PetHousesTable)
      .values({
        ownerId: userId,
        backgroundId: normalizedAppearance.bgTheme || 'studio',
        layout: [],
      })
      .onConflictDoNothing();

    // Kit de bienvenida: 2 Manzanas y 1 Mate con Bizcochos
    for (const starter of [
      { itemId: 1, quantity: 2 },
      { itemId: 27, quantity: 1 },
    ]) {
      await db
        .insert(PetUserInventoryTable)
        .values({
          userId,
          itemId: starter.itemId,
          quantity: starter.quantity,
        })
        .onConflictDoNothing();
    }

    return pet;
  }

  /**
   * Obtiene la mascota con stats recalculados, estado de Hospital, nivel/XP y apariencia normalizada.
   */
  static async getPet(userId: number) {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) return null;

    let hospitalizedAt = pet.hospitalizedAt;
    let hospitalRecoveryEndsAt = pet.hospitalRecoveryEndsAt;
    let hospitalReason = pet.hospitalReason;
    let currentStats = this.calculateCurrentStats(
      {
        hunger: pet.hunger,
        energy: pet.energy,
        hygiene: pet.hygiene,
        happiness: pet.happiness,
      },
      pet.lastInteraction,
      pet.sleepingSince
    );

    // Si NO está hospitalizado todavía, verificar si corresponde internarlo (paso intermedio recuperable)
    // Una mascota fallecida nunca se interna: su fila queda como memorial.
    if (!hospitalizedAt && !pet.diedAt) {
      const admitReason = this.shouldAdmitToHospital(currentStats);
      if (admitReason) {
        const now = new Date();
        const endsAt = new Date(now.getTime() + HOSPITAL_RECOVERY_HOURS * 60 * 60 * 1000);
        hospitalizedAt = now;
        hospitalRecoveryEndsAt = endsAt;
        hospitalReason = admitReason;

        await db
          .update(PetsTable)
          .set({
            hunger: currentStats.hunger,
            energy: currentStats.energy,
            hygiene: currentStats.hygiene,
            happiness: currentStats.happiness,
            sleepingSince: null,
            hospitalizedAt: now,
            hospitalRecoveryEndsAt: endsAt,
            hospitalReason: admitReason,
            careStreak: 0, // Se pausa/resetea la racha, pero NO se borra el nivel ni los cosméticos
            lastInteraction: sql`current_timestamp`,
            updatedAt: sql`current_timestamp`,
          })
          // Guard atómico: si murió o ya se internó mientras calculábamos, no pisar ese estado.
          .where(
            and(
              eq(PetsTable.ownerId, userId),
              isNull(PetsTable.diedAt),
              isNull(PetsTable.hospitalizedAt)
            )
          );
      }
    }

    const levelInfo = computeLevelFromTotalXp(pet.xp ?? 0);
    const todayKey = getUyDateKey();

    // Verificar si la racha actual sigue vigente (último cuidado hoy o ayer)
    let activeStreak = pet.careStreak ?? 0;
    if (pet.lastCareDate && diffDateKeysDays(pet.lastCareDate, todayKey) > 1) {
      activeStreak = 0;
    }

    // Muerta manda sobre internada: una fila con died_at nunca se devuelve como hospitalizada
    // (puede quedar mezclada si un getPet viejo la internó justo tras el fallecimiento).
    const isHospitalized = !!hospitalizedAt && !pet.diedAt;
    const hospitalReadyToDischarge =
      isHospitalized &&
      !!hospitalRecoveryEndsAt &&
      Date.now() >= new Date(hospitalRecoveryEndsAt).getTime();

    return {
      ...pet,
      appearance: resolveBlobAppearance(pet.appearance),
      currentStats,
      savedStats: {
        hunger: pet.hunger,
        energy: pet.energy,
        hygiene: pet.hygiene,
        happiness: pet.happiness,
      },
      xp: pet.xp ?? 0,
      level: levelInfo.level,
      xpInLevel: levelInfo.xpInLevel,
      xpForNext: levelInfo.xpForNext,
      xpProgressPct: levelInfo.progressPct,
      careStreak: activeStreak,
      hasDailyGift: !isHospitalized && !pet.diedAt && pet.lastDailyGiftDate !== todayKey,
      isDead: !!pet.diedAt,
      diedAt: pet.diedAt,
      deathReason: pet.deathReason,
      isHospitalized,
      hospitalizedAt: pet.diedAt ? null : hospitalizedAt,
      hospitalRecoveryEndsAt: pet.diedAt ? null : hospitalRecoveryEndsAt,
      hospitalReason: pet.diedAt ? null : hospitalReason,
      hospitalReadyToDischarge,
      hospitalDischargeCost: HOSPITAL_INSTANT_DISCHARGE_COST,
      isStarving: currentStats.hunger <= 15,
    };
  }

  /**
   * Estado completo del juego en una sola llamada para arranque rápido.
   */
  static async getPetOverview(userId: number) {
    const pet = await this.getPet(userId);
    const account = await BancoSaltanoService.getOrCreateAccount(userId);

    if (!pet) {
      return {
        pet: null,
        coins: account.balance,
        inventory: [],
        house: null,
        daily: null,
        personalBests: { citrus: 0, jump: 0, ritmo: 0, simon: 0 },
      };
    }

    const [inventory, house, daily, scores] = await Promise.all([
      this.getUserInventory(userId),
      this.getPetHouse(userId),
      this.ensureDailyProgress(userId),
      db
        .select({
          gameName: PetMinigameScoresTable.gameName,
          maxScore: sql<number>`max(${PetMinigameScoresTable.score})`,
        })
        .from(PetMinigameScoresTable)
        .where(eq(PetMinigameScoresTable.userId, userId))
        .groupBy(PetMinigameScoresTable.gameName),
    ]);

    const personalBests: Record<PetGameName, number> = { citrus: 0, jump: 0, ritmo: 0, simon: 0 };
    for (const row of scores) {
      if (row.gameName === 'citrus' || row.gameName === 'jump' || row.gameName === 'ritmo' || row.gameName === 'simon') {
        personalBests[row.gameName] = Number(row.maxScore) || 0;
      }
    }

    return {
      pet,
      coins: account.balance,
      inventory,
      house,
      daily: {
        dateKey: daily.dateKey,
        missions: daily.missions,
        chestClaimed: daily.chestClaimed,
        coinsEarnedGames: daily.coinsEarnedGames,
        dailyCoinCap: DAILY_MINIGAME_COIN_CAP,
      },
      personalBests,
    };
  }

  /**
   * Alta del Hospital Saltano (gratis cuando terminó el tiempo de reposo, o exprés con SaltoCoins).
   */
  static async dischargeFromHospital(userId: number, mode: 'free' | 'instant') {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) throw new Error('Mascota no encontrada');
    if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
    if (!pet.hospitalizedAt) throw new Error('Tu mascota no está internada.');

    const isReady =
      !!pet.hospitalRecoveryEndsAt &&
      Date.now() >= new Date(pet.hospitalRecoveryEndsAt).getTime();

    if (mode === 'free' && !isReady) {
      throw new Error('Todavía necesita descansar un poco más en el hospital.');
    }

    if (mode === 'instant' && !isReady) {
      const account = await BancoSaltanoService.getOrCreateAccount(userId);
      if (account.balance < HOSPITAL_INSTANT_DISCHARGE_COST) {
        throw new Error('Saldo insuficiente para el alta exprés.');
      }
      await BancoSaltanoService.createTransaction({
        userId,
        type: 'purchase',
        amount: HOSPITAL_INSTANT_DISCHARGE_COST,
        description: `Alta exprés Hospital Saltano (${pet.name})`,
        metadata: { source: 'pet_hospital' },
      });
    }

    const restoredStats = {
      hunger: mode === 'instant' ? 75 : 60,
      energy: mode === 'instant' ? 80 : 70,
      hygiene: mode === 'instant' ? 80 : 65,
      happiness: mode === 'instant' ? 75 : 60,
    };

    await db
      .update(PetsTable)
      .set({
        ...restoredStats,
        hospitalizedAt: null,
        hospitalRecoveryEndsAt: null,
        hospitalReason: null,
        sleepingSince: null,
        lastInteraction: sql`current_timestamp`,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, userId));

    const { xpResult, careStreak } = await this.applyProgress(userId, 15, {
      countsAsCare: true,
    });

    return {
      success: true,
      newStats: restoredStats,
      xpResult,
      careStreak,
    };
  }

  /**
   * Acariciar / interactuar con el Blob directamente en el escenario.
   */
  static async petInteraction(userId: number) {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) throw new Error('Mascota no encontrada');
    if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
    if (pet.hospitalizedAt) throw new Error('Tu mascota está en el hospital. Dale el alta primero.');
    if (pet.sleepingSince) throw new Error('Shhh… tu mascota está durmiendo.');

    const now = Date.now();
    if (pet.lastPettedAt && now - new Date(pet.lastPettedAt).getTime() < PET_INTERACTION_COOLDOWN_MS) {
      return {
        success: true,
        onCooldown: true,
        rewarded: false,
      };
    }

    const currentStats = this.calculateCurrentStats(
      { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
      pet.lastInteraction,
      pet.sleepingSince
    );

    const newHappiness = Math.min(MAX_STAT, currentStats.happiness + 8);

    await db
      .update(PetsTable)
      .set({
        hunger: currentStats.hunger,
        energy: currentStats.energy,
        hygiene: currentStats.hygiene,
        happiness: newHappiness,
        lastPettedAt: new Date(now),
        lastInteraction: sql`current_timestamp`,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, userId));

    const [{ xpResult, careStreak }, missions] = await Promise.all([
      this.applyProgress(userId, 8, { countsAsCare: true, incrementInteractions: true }),
      this.advanceDailyMissions(userId, ['pet'], 1),
    ]);

    return {
      success: true,
      onCooldown: false,
      rewarded: true,
      newStats: { ...currentStats, happiness: newHappiness },
      xpResult,
      careStreak,
      missions,
    };
  }

  /**
   * Reclamar regalo sorpresa diario que encontró el Blob.
   */
  static async claimDailyGift(userId: number) {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) throw new Error('Mascota no encontrada');
    if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
    if (pet.hospitalizedAt) throw new Error('Tu mascota está recuperándose en el hospital.');

    const todayKey = getUyDateKey();
    if (pet.lastDailyGiftDate === todayKey) {
      throw new Error('Ya reclamaste el regalito de hoy.');
    }

    const streakBonus = Math.min(50, (pet.careStreak ?? 0) * 5);
    const coins = 20 + streakBonus;
    const bonusFoodId = [1, 2, 27, 28][Math.floor(Math.random() * 4)];
    const bonusFood = PET_ITEMS_CATALOG.find((i) => i.id === bonusFoodId)!;

    await db
      .update(PetsTable)
      .set({
        lastDailyGiftDate: todayKey,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, userId));

    // Dar comida sorpresa
    const existingInv = await db.query.PetUserInventoryTable.findFirst({
      where: and(
        eq(PetUserInventoryTable.userId, userId),
        eq(PetUserInventoryTable.itemId, bonusFood.id)
      ),
    });

    if (existingInv) {
      await db
        .update(PetUserInventoryTable)
        .set({ quantity: existingInv.quantity + 1 })
        .where(eq(PetUserInventoryTable.id, existingInv.id));
    } else {
      await db.insert(PetUserInventoryTable).values({
        userId,
        itemId: bonusFood.id,
        quantity: 1,
      });
    }

    await this.awardCoins(userId, coins, `Regalo diario de ${pet.name}`, 'daily_bonus', {
      streak: pet.careStreak ?? 0,
      bonusFoodId: bonusFood.id,
    });

    const { xpResult } = await this.applyProgress(userId, 20, { countsAsCare: true });

    return {
      success: true,
      coins,
      foodItem: { id: bonusFood.id, name: bonusFood.name, icon: bonusFood.icon },
      xpResult,
    };
  }

  /**
   * Alimentar a la mascota con un ítem de comida del inventario.
   */
  static async feedPet(userId: number, itemId: number) {
    const item = PET_ITEMS_CATALOG.find((i) => i.id === itemId);
    if (!item || item.category !== 'food') {
      throw new Error('Ítem de comida inválido');
    }

    const result = await db.transaction(async (tx) => {
      const pet = await tx.query.PetsTable.findFirst({
        where: eq(PetsTable.ownerId, userId),
      });
      if (!pet) throw new Error('Mascota no encontrada');
      if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
      if (pet.hospitalizedAt) throw new Error('Tu mascota está en el hospital.');
      if (pet.sleepingSince) throw new Error('Tu mascota está durmiendo. Despiértala para alimentarla.');

      const inventoryItem = await tx.query.PetUserInventoryTable.findFirst({
        where: and(
          eq(PetUserInventoryTable.userId, userId),
          eq(PetUserInventoryTable.itemId, itemId)
        ),
      });

      if (!inventoryItem || inventoryItem.quantity < 1) {
        throw new Error('No tenés esta comida en tu inventario');
      }

      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );

      if (currentStats.hunger >= MAX_STAT) {
        throw new Error('Tu mascota está llena, no tiene hambre.');
      }

      const newHunger = Math.min(MAX_STAT, currentStats.hunger + item.effectValue);
      const newEnergy = Math.min(MAX_STAT, currentStats.energy + (item.energyBonus || 0));
      const newHappiness = Math.min(MAX_STAT, currentStats.happiness + (item.happinessBonus || 6));

      await tx
        .update(PetsTable)
        .set({
          hunger: newHunger,
          energy: newEnergy,
          hygiene: currentStats.hygiene,
          happiness: newHappiness,
          lastInteraction: sql`current_timestamp`,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));

      if (item.isConsumable) {
        if (inventoryItem.quantity > 1) {
          await tx
            .update(PetUserInventoryTable)
            .set({ quantity: inventoryItem.quantity - 1 })
            .where(eq(PetUserInventoryTable.id, inventoryItem.id));
        } else {
          await tx
            .delete(PetUserInventoryTable)
            .where(eq(PetUserInventoryTable.id, inventoryItem.id));
        }
      }

      return {
        newStats: {
          hunger: newHunger,
          energy: newEnergy,
          hygiene: currentStats.hygiene,
          happiness: newHappiness,
        },
        itemName: item.name,
      };
    });

    const [{ xpResult, careStreak }, missions] = await Promise.all([
      this.applyProgress(userId, 15, { countsAsCare: true, incrementInteractions: true }),
      this.advanceDailyMissions(userId, ['feed'], 1),
    ]);

    return {
      success: true,
      ...result,
      xpResult,
      careStreak,
      missions,
    };
  }

  /**
   * Limpiar (bañar) a la mascota.
   */
  static async cleanPet(userId: number) {
    const result = await db.transaction(async (tx) => {
      const pet = await tx.query.PetsTable.findFirst({
        where: eq(PetsTable.ownerId, userId),
      });
      if (!pet) throw new Error('Mascota no encontrada');
      if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
      if (pet.hospitalizedAt) throw new Error('Tu mascota está en el hospital.');
      if (pet.sleepingSince) throw new Error('Tu mascota está durmiendo. Despiértala para bañarla.');

      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );

      if (currentStats.hygiene >= MAX_STAT) {
        throw new Error('Tu mascota ya está limpia y reluciente.');
      }

      const newHygiene = Math.min(MAX_STAT, currentStats.hygiene + 40);
      const newHappiness = Math.min(MAX_STAT, currentStats.happiness + 12);

      await tx
        .update(PetsTable)
        .set({
          hunger: currentStats.hunger,
          energy: currentStats.energy,
          hygiene: newHygiene,
          happiness: newHappiness,
          lastInteraction: sql`current_timestamp`,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));

      return {
        newStats: {
          hunger: currentStats.hunger,
          energy: currentStats.energy,
          hygiene: newHygiene,
          happiness: newHappiness,
        },
      };
    });

    const [{ xpResult, careStreak }, missions] = await Promise.all([
      this.applyProgress(userId, 18, { countsAsCare: true, incrementInteractions: true }),
      this.advanceDailyMissions(userId, ['clean'], 1),
    ]);

    return {
      success: true,
      ...result,
      xpResult,
      careStreak,
      missions,
    };
  }

  /**
   * Jugar (acción clásica opcional con juguete).
   */
  static async playWithPet(userId: number, itemId?: number) {
    const result = await db.transaction(async (tx) => {
      const pet = await tx.query.PetsTable.findFirst({
        where: eq(PetsTable.ownerId, userId),
      });
      if (!pet) throw new Error('Mascota no encontrada');
      if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
      if (pet.hospitalizedAt) throw new Error('Tu mascota está en el hospital.');
      if (pet.sleepingSince) throw new Error('Tu mascota está durmiendo. Despiértala para jugar.');

      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );

      let happinessBonus = 15;
      const energyCost = 8;

      if (itemId) {
        const item = PET_ITEMS_CATALOG.find((i) => i.id === itemId);
        if (item && item.category === 'toy') {
          const inv = await tx.query.PetUserInventoryTable.findFirst({
            where: and(
              eq(PetUserInventoryTable.userId, userId),
              eq(PetUserInventoryTable.itemId, itemId)
            ),
          });
          if (!inv || inv.quantity < 1) throw new Error('No tenés este juguete');
          happinessBonus += item.effectValue;
        }
      }

      if (currentStats.energy < energyCost) {
        throw new Error('Tu mascota está muy cansada para jugar.');
      }

      const newHappiness = Math.min(MAX_STAT, currentStats.happiness + happinessBonus);
      const newEnergy = Math.max(MIN_STAT, currentStats.energy - energyCost);

      await tx
        .update(PetsTable)
        .set({
          hunger: currentStats.hunger,
          energy: newEnergy,
          hygiene: currentStats.hygiene,
          happiness: newHappiness,
          lastInteraction: sql`current_timestamp`,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));

      return {
        newStats: {
          hunger: currentStats.hunger,
          energy: newEnergy,
          hygiene: currentStats.hygiene,
          happiness: newHappiness,
        },
      };
    });

    const { xpResult, careStreak } = await this.applyProgress(userId, 12, {
      countsAsCare: true,
      incrementInteractions: true,
    });

    return { success: true, ...result, xpResult, careStreak };
  }

  /**
   * Guardar resultado de un minijuego, actualizar récord personal, acreditar SaltoCoins con tope diario
   * y avanzar misiones diarias.
   */
  static async submitMinigameScore(
    userId: number,
    params: { gameName: PetGameName; score: number; durationMs?: number }
  ) {
    const { gameName } = params;
    const rawScore = Math.max(0, Math.floor(params.score));
    const safeDurationMs = Math.max(2000, params.durationMs ?? 15000);

    // Validación anti-cheat básica según tipo de juego
    const maxAllowedByGame: Record<PetGameName, number> = {
      citrus: 5000,
      jump: 12000,
      ritmo: 500,
      simon: 6000,
    };
    const score = Math.min(rawScore, maxAllowedByGame[gameName]);

    // Récord personal previo
    const prevBestRows = await db
      .select({ maxScore: sql<number>`max(${PetMinigameScoresTable.score})` })
      .from(PetMinigameScoresTable)
      .where(
        and(
          eq(PetMinigameScoresTable.userId, userId),
          eq(PetMinigameScoresTable.gameName, gameName)
        )
      );
    const previousBest = Number(prevBestRows[0]?.maxScore) || 0;
    const isNewRecord = score > previousBest && score > 0;

    // Fórmula justa de SaltoCoins según minijuego
    let estimatedCoins = 0;
    if (gameName === 'citrus') {
      estimatedCoins = Math.floor(score / 8);
    } else if (gameName === 'jump') {
      estimatedCoins = Math.floor(score / 18);
    } else if (gameName === 'ritmo') {
      estimatedCoins = score * 7;
    } else if (gameName === 'simon') {
      estimatedCoins = Math.floor(score / 80);
    }

    // Penalización si la duración reportada es sospechosamente baja
    if (safeDurationMs < 4000) {
      estimatedCoins = Math.min(estimatedCoins, 5);
    }
    estimatedCoins = Math.min(estimatedCoins, 60); // máx por partida

    // Tope diario de SaltoCoins en minijuegos
    const dateKey = getUyDateKey();
    const daily = await this.ensureDailyProgress(userId, dateKey);
    const remainingCap = Math.max(0, DAILY_MINIGAME_COIN_CAP - (daily.coinsEarnedGames ?? 0));
    const coinsEarned = Math.min(estimatedCoins, remainingCap);

    // Guardar score en DB
    await db.insert(PetMinigameScoresTable).values({
      userId,
      gameName,
      score,
      coinsEarned,
    });

    // Actualizar contador diario de monedas de minijuegos
    if (coinsEarned > 0) {
      await db
        .update(PetDailyProgressTable)
        .set({
          coinsEarnedGames: (daily.coinsEarnedGames ?? 0) + coinsEarned,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetDailyProgressTable.id, daily.id));

      await this.awardCoins(
        userId,
        coinsEarned,
        `Minijuego Mascota (${gameName}): ${score} pts`,
        'game_reward',
        { gameName, score, isNewRecord }
      );
    }

    // Actualizar stats de la mascota (felicidad ↑, leve energía ↓)
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    let newStats: PetStats | undefined;
    if (pet && !pet.hospitalizedAt && !pet.sleepingSince) {
      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );
      newStats = {
        hunger: Math.max(MIN_STAT, currentStats.hunger - 2),
        energy: Math.max(MIN_STAT, currentStats.energy - 8),
        hygiene: Math.max(MIN_STAT, currentStats.hygiene - 2),
        happiness: Math.min(MAX_STAT, currentStats.happiness + (score > 0 ? 18 : 8)),
      };

      await db
        .update(PetsTable)
        .set({
          ...newStats,
          lastInteraction: sql`current_timestamp`,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));
    }

    const missionTypes: PetMissionType[] = ['any_game'];
    if (gameName === 'citrus') missionTypes.push('game_citrus');
    if (gameName === 'jump') missionTypes.push('game_jump');
    if (gameName === 'ritmo') missionTypes.push('game_ritmo');
    if (gameName === 'simon') missionTypes.push('game_simon');

    const xpEarned = Math.min(50, 12 + Math.floor(coinsEarned / 2) + (isNewRecord ? 10 : 0));

    const [{ xpResult, careStreak }, missions] = await Promise.all([
      this.applyProgress(userId, xpEarned, { countsAsCare: true, incrementInteractions: true }),
      this.advanceDailyMissions(userId, missionTypes, 1),
    ]);

    return {
      success: true,
      gameName,
      score,
      previousBest,
      isNewRecord,
      coinsEarned,
      dailyCoinsEarned: (daily.coinsEarnedGames ?? 0) + coinsEarned,
      dailyCoinCap: DAILY_MINIGAME_COIN_CAP,
      capReached: remainingCap === 0,
      newStats,
      xpResult,
      careStreak,
      missions,
    };
  }

  /**
   * Top 10 comunitario por minijuego.
   */
  static async getMinigameLeaderboard(gameName: PetGameName) {
    const rows = await db
      .select({
        userId: PetMinigameScoresTable.userId,
        bestScore: sql<number>`max(${PetMinigameScoresTable.score})`,
        displayName: UsersTable.displayName,
        username: UsersTable.username,
        avatar: UsersTable.avatar,
        petName: PetsTable.name,
      })
      .from(PetMinigameScoresTable)
      .innerJoin(UsersTable, eq(PetMinigameScoresTable.userId, UsersTable.id))
      .leftJoin(PetsTable, eq(PetMinigameScoresTable.userId, PetsTable.ownerId))
      .where(eq(PetMinigameScoresTable.gameName, gameName))
      .groupBy(
        PetMinigameScoresTable.userId,
        UsersTable.displayName,
        UsersTable.username,
        UsersTable.avatar,
        PetsTable.name
      )
      .orderBy(desc(sql`max(${PetMinigameScoresTable.score})`))
      .limit(10);

    return rows.map((r, idx) => ({
      rank: idx + 1,
      userId: r.userId,
      name: r.displayName || r.username || 'Saltano',
      avatar: r.avatar,
      petName: r.petName || 'Blob',
      score: Number(r.bestScore) || 0,
    }));
  }

  /**
   * Reclamar recompensa de una misión diaria completada.
   */
  static async claimMission(userId: number, missionId: string) {
    const daily = await this.ensureDailyProgress(userId);
    const mission = daily.missions.find((m) => m.id === missionId);

    if (!mission) throw new Error('Misión no encontrada');
    if (mission.claimed) throw new Error('Esta misión ya fue reclamada');
    if (mission.progress < mission.target) throw new Error('Todavía no completaste esta misión');

    const updatedMissions = daily.missions.map((m) =>
      m.id === missionId ? { ...m, claimed: true } : m
    );

    await db
      .update(PetDailyProgressTable)
      .set({
        missions: updatedMissions,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetDailyProgressTable.id, daily.id));

    await this.awardCoins(
      userId,
      mission.rewardCoins,
      `Misión diaria Mascota: ${mission.label}`,
      'daily_bonus',
      { missionId }
    );

    const { xpResult } = await this.applyProgress(userId, mission.rewardXp);

    return {
      success: true,
      coins: mission.rewardCoins,
      xpResult,
      missions: updatedMissions,
    };
  }

  /**
   * Reclamar el Cofre Diario (requiere las 3 misiones completadas).
   */
  static async claimDailyChest(userId: number) {
    const daily = await this.ensureDailyProgress(userId);
    if (daily.chestClaimed) throw new Error('Ya reclamaste el cofre de hoy');

    const allCompleted = daily.missions.length > 0 && daily.missions.every((m) => m.progress >= m.target);
    if (!allCompleted) {
      throw new Error('Completá las 3 misiones diarias para abrir el cofre');
    }

    await db
      .update(PetDailyProgressTable)
      .set({
        chestClaimed: true,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetDailyProgressTable.id, daily.id));

    const bonusFoodId =
      DAILY_CHEST_REWARD.bonusFoodItemIds[
        Math.floor(Math.random() * DAILY_CHEST_REWARD.bonusFoodItemIds.length)
      ];
    const bonusFood = PET_ITEMS_CATALOG.find((i) => i.id === bonusFoodId)!;

    const existingInv = await db.query.PetUserInventoryTable.findFirst({
      where: and(
        eq(PetUserInventoryTable.userId, userId),
        eq(PetUserInventoryTable.itemId, bonusFood.id)
      ),
    });

    if (existingInv) {
      await db
        .update(PetUserInventoryTable)
        .set({ quantity: existingInv.quantity + 1 })
        .where(eq(PetUserInventoryTable.id, existingInv.id));
    } else {
      await db.insert(PetUserInventoryTable).values({
        userId,
        itemId: bonusFood.id,
        quantity: 1,
      });
    }

    await this.awardCoins(
      userId,
      DAILY_CHEST_REWARD.coins,
      'Cofre Diario Mascota Saltana',
      'daily_bonus',
      { bonusFoodId: bonusFood.id }
    );

    const { xpResult } = await this.applyProgress(userId, DAILY_CHEST_REWARD.xp);

    return {
      success: true,
      coins: DAILY_CHEST_REWARD.coins,
      foodItem: { id: bonusFood.id, name: bonusFood.name, icon: bonusFood.icon },
      xpResult,
    };
  }

  /**
   * Poner a dormir a la mascota.
   */
  static async putPetToSleep(userId: number) {
    return db.transaction(async (tx) => {
      const pet = await tx.query.PetsTable.findFirst({
        where: eq(PetsTable.ownerId, userId),
      });
      if (!pet) throw new Error('Mascota no encontrada');
      if (pet.diedAt) throw new Error('Tu mascota pasó a mejor vida.');
      if (pet.hospitalizedAt) throw new Error('Tu mascota está en el hospital.');
      if (pet.sleepingSince) throw new Error('Tu mascota ya está durmiendo.');

      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );

      if (currentStats.energy >= MAX_STAT) {
        throw new Error('Tu mascota no tiene sueño, ¡quiere jugar!');
      }

      await tx
        .update(PetsTable)
        .set({
          ...currentStats,
          lastInteraction: sql`current_timestamp`,
          sleepingSince: sql`current_timestamp`,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));

      return {
        success: true,
        newStats: currentStats,
        isSleeping: true,
      };
    });
  }

  /**
   * Despertar a la mascota.
   */
  static async wakePet(userId: number) {
    return db.transaction(async (tx) => {
      const pet = await tx.query.PetsTable.findFirst({
        where: eq(PetsTable.ownerId, userId),
      });
      if (!pet) throw new Error('Mascota no encontrada');
      if (!pet.sleepingSince) throw new Error('Tu mascota ya está despierta.');

      const currentStats = this.calculateCurrentStats(
        { hunger: pet.hunger, energy: pet.energy, hygiene: pet.hygiene, happiness: pet.happiness },
        pet.lastInteraction,
        pet.sleepingSince
      );

      await tx
        .update(PetsTable)
        .set({
          ...currentStats,
          lastInteraction: sql`current_timestamp`,
          sleepingSince: null,
          updatedAt: sql`current_timestamp`,
        })
        .where(eq(PetsTable.ownerId, userId));

      return {
        success: true,
        newStats: currentStats,
        isSleeping: false,
      };
    });
  }

  /**
   * Comprar ítem de la tienda con SaltoCoins.
   */
  static async purchaseItem(userId: number, itemId: number, quantity = 1) {
    const item = PET_ITEMS_CATALOG.find((i) => i.id === itemId);
    if (!item) throw new Error('Ítem no encontrado');
    if (!item.isAvailable) throw new Error('Este ítem no está disponible');

    if (!item.isConsumable) {
      const existingItem = await db.query.PetUserInventoryTable.findFirst({
        where: and(
          eq(PetUserInventoryTable.userId, userId),
          eq(PetUserInventoryTable.itemId, itemId)
        ),
      });
      if (existingItem && existingItem.quantity > 0) {
        throw new Error('Ya tenés este artículo.');
      }
    }

    const totalCost = item.price * quantity;
    const account = await BancoSaltanoService.getOrCreateAccount(userId);
    if (account.balance < totalCost) {
      throw new Error('Insufficient balance');
    }

    await BancoSaltanoService.createTransaction({
      userId,
      type: 'purchase',
      amount: totalCost,
      description: `Compra Tienda Mascotas: ${item.name} x${quantity}`,
      metadata: { itemId: item.id, itemName: item.name, quantity, source: 'pet_store' },
    });

    const existingInventory = await db.query.PetUserInventoryTable.findFirst({
      where: and(
        eq(PetUserInventoryTable.userId, userId),
        eq(PetUserInventoryTable.itemId, itemId)
      ),
    });

    if (existingInventory) {
      await db
        .update(PetUserInventoryTable)
        .set({ quantity: existingInventory.quantity + quantity })
        .where(eq(PetUserInventoryTable.id, existingInventory.id));
    } else {
      await db.insert(PetUserInventoryTable).values({
        userId,
        itemId,
        quantity,
      });
    }

    const updatedAccount = await BancoSaltanoService.getOrCreateAccount(userId);

    return {
      success: true,
      item,
      quantity,
      totalCost,
      newBalance: updatedAccount.balance,
    };
  }

  /**
   * Equipar / alternar un cosmético o fondo temático sobre el Blob o su cuarto.
   */
  static async equipItem(userId: number, itemId: number, roomId?: string) {
    const item = PET_ITEMS_CATALOG.find((i) => i.id === itemId);
    if (!item) throw new Error('Ítem no encontrado en el catálogo');

    const inventoryItem = await db.query.PetUserInventoryTable.findFirst({
      where: and(
        eq(PetUserInventoryTable.userId, userId),
        eq(PetUserInventoryTable.itemId, itemId)
      ),
    });

    if (!inventoryItem || inventoryItem.quantity < 1) {
      throw new Error('No tenés este ítem en tu inventario');
    }

    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });
    if (!pet) throw new Error('Mascota no encontrada');

    if (item.equipSlot === 'furniture' && item.furnitureSlot && item.visualKey) {
      const house = await this.getPetHouse(userId);
      const rooms = house
        ? house.rooms.map((r) => ({ ...r, layout: [...r.layout] }))
        : PET_ROOMS.map((def) => ({ id: def.id, themeId: def.defaultThemeId, layout: [] as any[] }));
      const targetRoomId = isPetRoomId(roomId) ? roomId : (house?.currentRoomId ?? 'living');
      const room = rooms.find((r) => r.id === targetRoomId) || rooms[0];
      const currentLayout = room.layout;
      const existingIdx = currentLayout.findIndex((entry) => entry.slot === item.furnitureSlot);
      const isSame = existingIdx >= 0 && currentLayout[existingIdx].item_id === item.visualKey;

      if (isSame) {
        currentLayout.splice(existingIdx, 1);
      } else if (existingIdx >= 0) {
        currentLayout[existingIdx] = {
          slot: item.furnitureSlot,
          item_id: item.visualKey,
          itemId: item.id,
          position_x: 0,
          position_y: 0,
          rotation: 0,
        };
      } else {
        currentLayout.push({
          slot: item.furnitureSlot,
          item_id: item.visualKey,
          itemId: item.id,
          position_x: 0,
          position_y: 0,
          rotation: 0,
        });
      }

      if (house) {
        await this.persistHouseRooms(userId, rooms, house.currentRoomId);
      } else {
        await db.insert(PetHousesTable).values({
          ownerId: userId,
          backgroundId: room.themeId,
          layout: rooms[0].layout,
          rooms,
          currentRoomId: targetRoomId,
        });
      }

      return { success: true, layout: currentLayout, rooms };
    }

    const current = resolveBlobAppearance(pet.appearance);
    const next = { ...current };

    switch (item.equipSlot) {
      case 'bodyColor':
        if (item.visualKey) next.bodyColor = item.visualKey;
        break;
      case 'headphoneColor':
        if (item.visualKey) next.headphoneColor = item.visualKey;
        break;
      case 'hat':
        if (item.visualKey) next.hat = next.hat === item.visualKey ? 'none' : (item.visualKey as any);
        break;
      case 'glasses':
        if (item.visualKey) next.glasses = next.glasses === item.visualKey ? 'none' : (item.visualKey as any);
        break;
      case 'aura':
        if (item.visualKey) next.aura = next.aura === item.visualKey ? 'none' : (item.visualKey as any);
        break;
      case 'bgTheme':
        if (item.visualKey) {
          const house = await this.getPetHouse(userId);
          const rooms = house
            ? house.rooms.map((r) => ({ ...r, layout: [...r.layout] }))
            : PET_ROOMS.map((def) => ({ id: def.id, themeId: def.defaultThemeId, layout: [] as any[] }));
          const currentRoomId = house?.currentRoomId ?? 'living';
          const targetRoom = rooms.find((r) => r.id === (isPetRoomId(roomId) ? roomId : currentRoomId)) || rooms[0];
          targetRoom.themeId = item.visualKey;
          // La apariencia sigue al tema de la habitación actual (compat con lecturas legacy)
          next.bgTheme = (rooms.find((r) => r.id === currentRoomId) || targetRoom).themeId;
          if (house) {
            await this.persistHouseRooms(userId, rooms, currentRoomId);
          } else {
            await db.insert(PetHousesTable).values({
              ownerId: userId,
              backgroundId: next.bgTheme,
              layout: rooms[0].layout,
              rooms,
              currentRoomId,
            });
          }
        }
        break;
      default:
        throw new Error('Este ítem no se puede equipar');
    }

    await db
      .update(PetsTable)
      .set({
        appearance: next,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetsTable.ownerId, userId));

    return { success: true, appearance: resolveBlobAppearance(next) };
  }

  /**
   * Desequipar un slot o volver a valores por defecto (ej: tema 'studio' o violeta clásico).
   */
  static async unequipSlot(
    userId: number,
    slot: 'bodyColor' | 'headphoneColor' | 'hat' | 'glasses' | 'aura' | 'bgTheme',
    roomId?: string
  ) {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });
    if (!pet) throw new Error('Mascota no encontrada');

    const current = resolveBlobAppearance(pet.appearance);
    const next = { ...current };

    if (slot === 'bodyColor') {
      next.bodyColor = DEFAULT_BLOB_APPEARANCE.bodyColor;
      next.footColor = DEFAULT_BLOB_APPEARANCE.footColor;
    } else if (slot === 'headphoneColor') {
      next.headphoneColor = DEFAULT_BLOB_APPEARANCE.headphoneColor;
    } else if (slot === 'hat') {
      next.hat = 'none';
    } else if (slot === 'glasses') {
      next.glasses = 'none';
    } else if (slot === 'aura') {
      next.aura = 'none';
    } else if (slot === 'bgTheme') {
      const house = await this.getPetHouse(userId);
      const rooms = house
        ? house.rooms.map((r) => ({ ...r, layout: [...r.layout] }))
        : PET_ROOMS.map((def) => ({ id: def.id, themeId: def.defaultThemeId, layout: [] as any[] }));
      const currentRoomId = house?.currentRoomId ?? 'living';
      const targetRoom = rooms.find((r) => r.id === (isPetRoomId(roomId) ? roomId : currentRoomId)) || rooms[0];
      targetRoom.themeId =
        PET_ROOMS.find((def) => def.id === targetRoom.id)?.defaultThemeId ?? 'studio';
      next.bgTheme = (rooms.find((r) => r.id === currentRoomId) || targetRoom).themeId;
      if (house) {
        await this.persistHouseRooms(userId, rooms, currentRoomId);
      } else {
        await db.insert(PetHousesTable).values({
          ownerId: userId,
          backgroundId: next.bgTheme,
          layout: rooms[0].layout,
          rooms,
          currentRoomId,
        });
      }
    }

    await db
      .update(PetsTable)
      .set({ appearance: next, updatedAt: sql`current_timestamp` })
      .where(eq(PetsTable.ownerId, userId));

    return { success: true, appearance: resolveBlobAppearance(next) };
  }

  /**
   * Obtener inventario del usuario unido al catálogo.
   */
  static async getUserInventory(userId: number) {
    const inventory = await db.query.PetUserInventoryTable.findMany({
      where: eq(PetUserInventoryTable.userId, userId),
    });

    return inventory
      .map((invItem) => {
        const itemDetails = PET_ITEMS_CATALOG.find((catItem) => catItem.id === invItem.itemId);
        return itemDetails ? { ...invItem, item: itemDetails } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  /**
   * Obtener ítems de la tienda.
   */
  static async getStoreItems(category?: PetItemCategory): Promise<PetItemCatalogEntry[]> {
    let items = PET_ITEMS_CATALOG.filter((item) => item.isAvailable);
    if (category) {
      items = items.filter((item) => item.category === category);
    }
    return items.sort((a, b) => a.price - b.price);
  }

  /**
   * Obtener casa / escenario.
   */
  static async getPetHouse(userId: number) {
    const house = await db.query.PetHousesTable.findFirst({
      where: eq(PetHousesTable.ownerId, userId),
    });
    if (!house) return null;
    return {
      ...house,
      rooms: this.normalizeRooms(house),
      currentRoomId: isPetRoomId(house.currentRoomId) ? house.currentRoomId : 'living',
    };
  }

  /**
   * Normaliza las habitaciones: usa las persistidas si existen; si no, construye
   * las default migrando el fondo/layout legacy a la habitación principal.
   */
  private static normalizeRooms(house: {
    rooms?: unknown;
    backgroundId?: string | null;
    layout?: unknown;
  }): PetHouseRoom[] {
    const stored = Array.isArray(house.rooms) ? (house.rooms as any[]) : [];
    const byId = new Map<string, any>();
    for (const entry of stored) {
      if (entry && typeof entry === 'object' && typeof entry.id === 'string') {
        byId.set(entry.id, entry);
      }
    }

    return PET_ROOMS.map((def) => {
      const saved = byId.get(def.id);
      if (saved) {
        return {
          id: def.id,
          themeId: typeof saved.themeId === 'string' && saved.themeId ? saved.themeId : def.defaultThemeId,
          layout: Array.isArray(saved.layout) ? saved.layout : [],
        };
      }
      if (def.id === 'living') {
        return {
          id: def.id,
          themeId:
            house.backgroundId && house.backgroundId !== 'default'
              ? house.backgroundId
              : def.defaultThemeId,
          layout: Array.isArray(house.layout) ? house.layout : [],
        };
      }
      return { id: def.id, themeId: def.defaultThemeId, layout: [] };
    });
  }

  /** Persiste habitaciones + habitación actual, espejando fondo/layout legacy a la actual. */
  private static async persistHouseRooms(userId: number, rooms: PetHouseRoom[], currentRoomId: string) {
    const current = rooms.find((r) => r.id === currentRoomId) || rooms[0];
    await db
      .update(PetHousesTable)
      .set({
        rooms,
        currentRoomId: current.id,
        backgroundId: current.themeId,
        layout: current.layout,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetHousesTable.ownerId, userId));
  }

  /**
   * Cambiar la habitación actual del Blob (navegación tipo Pou).
   */
  static async setCurrentRoom(userId: number, roomId: string) {
    if (!isPetRoomId(roomId)) throw new Error('Habitación no encontrada');

    const house = await this.getPetHouse(userId);
    const rooms = house
      ? house.rooms
      : PET_ROOMS.map((def) => ({ id: def.id, themeId: def.defaultThemeId, layout: [] as any[] }));

    if (house) {
      await this.persistHouseRooms(userId, rooms, roomId);
    } else {
      const room = rooms.find((r) => r.id === roomId) || rooms[0];
      await db.insert(PetHousesTable).values({
        ownerId: userId,
        backgroundId: room.themeId,
        layout: room.layout,
        rooms,
        currentRoomId: roomId,
      });
    }

    // La apariencia sigue al tema de la habitación actual (compat con lecturas legacy)
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });
    if (pet) {
      const room = rooms.find((r) => r.id === roomId) || rooms[0];
      const next = resolveBlobAppearance(pet.appearance);
      next.bgTheme = room.themeId;
      await db
        .update(PetsTable)
        .set({ appearance: next, updatedAt: sql`current_timestamp` })
        .where(eq(PetsTable.ownerId, userId));
    }

    return { success: true, currentRoomId: roomId };
  }

  /**
   * Actualizar layout de la casa (compatibilidad).
   */
  static async updateHouseLayout(
    userId: number,
    layout: Array<{ item_id: string; position_x: number; position_y: number; rotation: number }>,
    backgroundId?: string,
    roomId?: string
  ) {
    const house = await this.getPetHouse(userId);
    if (!house) throw new Error('Pet house not found');

    const rooms = house.rooms.map((r) => ({ ...r, layout: [...r.layout] }));
    const targetId = isPetRoomId(roomId) ? roomId : house.currentRoomId;
    const room = rooms.find((r) => r.id === targetId) || rooms[0];
    room.layout = layout as any[];
    if (backgroundId) room.themeId = backgroundId;

    await this.persistHouseRooms(userId, rooms, house.currentRoomId);
    return { success: true, rooms };
  }

  // ── Duelo de a dos (Piedra, Papel o Tijera) — exclusivo Discord Activity ──
  // Sala = instance_id de Discord. Estado autoritativo en DB; Pusher solo notifica
  // cambios y cada cliente refetchea su estado (con elecciones enmascaradas).

  private static validateDuoInstanceId(instanceId: string): string {
    const clean = (instanceId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(clean)) throw new Error('Sala de duelo inválida');
    return clean;
  }

  private static async findActiveDuoMatch(instanceId: string) {
    const rows = await db
      .select()
      .from(PetDuoMatchesTable)
      .where(
        and(
          eq(PetDuoMatchesTable.instanceId, instanceId),
          inArray(PetDuoMatchesTable.status, ['waiting', 'playing'])
        )
      )
      .orderBy(desc(PetDuoMatchesTable.id))
      .limit(1);
    return rows[0] || null;
  }

  private static async buildDuoState(match: typeof PetDuoMatchesTable.$inferSelect, currentUserId: number) {
    const bothPicked = !!match.player1Choice && !!match.player2Choice;
    const ids = [match.player1Id, match.player2Id].filter((id): id is number => !!id);
    const users = ids.length
      ? await db.select().from(UsersTable).where(inArray(UsersTable.id, ids))
      : [];
    const userById = new Map(users.map((u) => [u.id, u]));

    // Blob de cada jugador (apariencia/nombre/nivel) + avatar de Discord vinculado si existe
    const pets = ids.length
      ? await db.select().from(PetsTable).where(inArray(PetsTable.ownerId, ids))
      : [];
    const petByOwner = new Map(pets.map((p) => [p.ownerId, p]));
    const discordAccounts = ids.length
      ? await db
          .select()
          .from(LinkedAccountsTable)
          .where(and(inArray(LinkedAccountsTable.userId, ids), eq(LinkedAccountsTable.provider, 'discord')))
      : [];
    const discordAvatarByUser = new Map(
      discordAccounts.filter((a) => a.avatar).map((a) => [a.userId, a.avatar as string])
    );

    const playerView = (userId: number | null, score: number, choice: string | null) => {
      if (!userId) return null;
      const u = userById.get(userId);
      const pet = petByOwner.get(userId);
      return {
        userId,
        name: u?.displayName || u?.username || 'Jugador',
        avatar: discordAvatarByUser.get(userId) || u?.avatar || null,
        petName: pet?.name ?? null,
        petAppearance: pet ? resolveBlobAppearance(pet.appearance) : null,
        petLevel: pet ? computeLevelFromTotalXp(pet.xp ?? 0).level : null,
        score,
        picked: !!choice,
        choice: bothPicked ? choice : null,
      };
    };

    return {
      id: match.id,
      instanceId: match.instanceId,
      status: match.status,
      round: match.round,
      player1: playerView(match.player1Id, match.player1Score, match.player1Choice),
      player2: playerView(match.player2Id, match.player2Score, match.player2Choice),
      winnerId: match.winnerId,
      youAre: match.player1Id === currentUserId ? 1 : match.player2Id === currentUserId ? 2 : 0,
    };
  }

  private static async triggerDuoUpdate(instanceId: string, matchId: number) {
    try {
      await pusher.trigger(PUSHER_CHANNELS_DUO.MATCH(instanceId), PUSHER_EVENTS_DUO.MATCH_UPDATED, { matchId });
    } catch (error) {
      console.error('[PetDuo] Error disparando evento Pusher', error);
    }
  }

  static async joinDuoMatch(userId: number, instanceIdRaw: string) {
    const instanceId = this.validateDuoInstanceId(instanceIdRaw);
    const active = await this.findActiveDuoMatch(instanceId);

    if (active) {
      if (active.player1Id === userId || active.player2Id === userId) {
        return { success: true, state: await this.buildDuoState(active, userId) };
      }
      if (!active.player2Id && active.player1Id !== userId) {
        const [updated] = await db
          .update(PetDuoMatchesTable)
          .set({ player2Id: userId, status: 'playing', updatedAt: sql`current_timestamp` })
          .where(eq(PetDuoMatchesTable.id, active.id))
          .returning();
        await this.triggerDuoUpdate(instanceId, updated.id);
        return { success: true, state: await this.buildDuoState(updated, userId) };
      }
      throw new Error('Esta sala ya tiene dos jugadores');
    }

    const [created] = await db
      .insert(PetDuoMatchesTable)
      .values({ instanceId, player1Id: userId, status: 'waiting' })
      .returning();
    await this.triggerDuoUpdate(instanceId, created.id);
    return { success: true, state: await this.buildDuoState(created, userId) };
  }

  static async getDuoState(userId: number, instanceIdRaw: string) {
    const instanceId = this.validateDuoInstanceId(instanceIdRaw);
    const rows = await db
      .select()
      .from(PetDuoMatchesTable)
      .where(eq(PetDuoMatchesTable.instanceId, instanceId))
      .orderBy(desc(PetDuoMatchesTable.id))
      .limit(1);
    const match = rows[0];
    if (!match) return { success: true, state: null };
    if (match.player1Id !== userId && match.player2Id !== userId) {
      return { success: true, state: null };
    }
    return { success: true, state: await this.buildDuoState(match, userId) };
  }

  static async submitDuoChoice(userId: number, instanceIdRaw: string, choice: string) {
    const instanceId = this.validateDuoInstanceId(instanceIdRaw);
    if (!['rock', 'paper', 'scissors'].includes(choice)) throw new Error('Elección inválida');

    const match = await this.findActiveDuoMatch(instanceId);
    if (!match) throw new Error('No hay partida activa en esta sala');
    const slot = match.player1Id === userId ? 1 : match.player2Id === userId ? 2 : 0;
    if (!slot) throw new Error('No sos parte de esta partida');
    if (match.status !== 'playing') throw new Error('Esperando a que se una tu rival');

    let p1Choice = match.player1Choice;
    let p2Choice = match.player2Choice;
    let round = match.round;

    // Ronda anterior ya resuelta: al volver a elegir se abre la siguiente
    if (p1Choice && p2Choice) {
      p1Choice = null;
      p2Choice = null;
      round = match.round + 1;
    }

    if (slot === 1 && p1Choice) throw new Error('Ya elegiste en esta ronda');
    if (slot === 2 && p2Choice) throw new Error('Ya elegiste en esta ronda');
    if (slot === 1) p1Choice = choice;
    else p2Choice = choice;

    let p1Score = match.player1Score;
    let p2Score = match.player2Score;
    let status = match.status;
    let winnerId: number | null = match.winnerId;

    if (p1Choice && p2Choice) {
      const beats: Record<string, string> = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
      if (beats[p1Choice] === p2Choice) p1Score += 1;
      else if (beats[p2Choice] === p1Choice) p2Score += 1;

      if (p1Score >= 3 || p2Score >= 3) {
        status = 'finished';
        winnerId = p1Score > p2Score ? match.player1Id : match.player2Id;
      }
    }

    const [updated] = await db
      .update(PetDuoMatchesTable)
      .set({
        player1Choice: p1Choice,
        player2Choice: p2Choice,
        player1Score: p1Score,
        player2Score: p2Score,
        round,
        status,
        winnerId,
        updatedAt: sql`current_timestamp`,
      })
      .where(eq(PetDuoMatchesTable.id, match.id))
      .returning();

    await this.triggerDuoUpdate(instanceId, updated.id);
    return { success: true, state: await this.buildDuoState(updated, userId) };
  }

  /**
   * Marcar la mascota como fallecida ("pasó a mejor vida").
   * La fila queda como memorial (con su nivel/XP) hasta que buryPet/deletePet
   * la borra al adoptar una nueva. Hoy solo lo dispara el CLI `pet:kill`.
   */
  static async markPetAsDead(userId: number, deathReason = 'Pasó a mejor vida') {
    const pet = await db.query.PetsTable.findFirst({
      where: eq(PetsTable.ownerId, userId),
    });

    if (!pet) throw new Error('Mascota no encontrada');
    if (pet.diedAt) throw new Error('Tu mascota ya pasó a mejor vida.');

    await db
      .update(PetsTable)
      .set({
        hunger: 0,
        energy: 0,
        hygiene: 0,
        happiness: 0,
        sleepingSince: null,
        hospitalizedAt: null,
        hospitalRecoveryEndsAt: null,
        hospitalReason: null,
        diedAt: sql`current_timestamp`,
        deathReason: deathReason.trim().slice(0, 64) || 'Pasó a mejor vida',
        lastInteraction: sql`current_timestamp`,
        updatedAt: sql`current_timestamp`,
      })
      .where(and(eq(PetsTable.ownerId, userId), isNull(PetsTable.diedAt)));

    return { success: true };
  }

  /**
   * Eliminar mascota (despedida voluntaria / enterrar el memorial).
   */
  static async deletePet(userId: number) {
    await db.delete(PetsTable).where(eq(PetsTable.ownerId, userId));
    await db.delete(PetHousesTable).where(eq(PetHousesTable.ownerId, userId));
    return { success: true };
  }
}
