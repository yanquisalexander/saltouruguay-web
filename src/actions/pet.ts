import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro:schema';
import { PetService } from '@/services/pet';
import { getSession } from 'auth-astro/server';
import type { AstroCookies } from 'astro';
import { getActivityUserId } from '@/lib/discord-activity';

async function requireUserId(context: { request: Request; cookies: AstroCookies }): Promise<number> {
  const session = await getSession(context.request);
  if (session?.user?.id) return session.user.id;

  // Discord Activity: sesión puente (cookies SUS emitidas por /services/discord/activity-session)
  const activityUserId = await getActivityUserId(context.cookies);
  if (activityUserId) return activityUserId;

  throw new ActionError({
    code: 'UNAUTHORIZED',
    message: 'Debes iniciar sesión para acceder a tu mascota',
  });
}

export const pet = {
  /**
   * Estado completo (mascota, inventario, saldo, misiones, récords, casa).
   */
  getOverview: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.getPetOverview(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al cargar Mascota Saltana',
        });
      }
    },
  }),

  createPet: defineAction({
    input: z.object({
      name: z.string().min(1).max(50),
      bodyColor: z.string().optional(),
      footColor: z.string().optional(),
      headphoneColor: z.string().optional(),
      color: z.string().optional(),
      skinId: z.string().optional(),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        const created = await PetService.createPet(userId, input.name, {
          bodyColor: input.bodyColor,
          footColor: input.footColor,
          headphoneColor: input.headphoneColor,
          color: input.color,
          skinId: input.skinId,
        });
        return { success: true, pet: created };
      } catch (error: any) {
        if (error.message === 'User already has a pet') {
          throw new ActionError({ code: 'BAD_REQUEST', message: 'Ya tienes una mascota' });
        }
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al crear la mascota',
        });
      }
    },
  }),

  getPet: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.getPet(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al obtener la mascota',
        });
      }
    },
  }),

  petInteraction: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.petInteraction(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo interactuar con tu mascota',
        });
      }
    },
  }),

  claimDailyGift: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.claimDailyGift(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo reclamar el regalo diario',
        });
      }
    },
  }),

  dischargeFromHospital: defineAction({
    input: z.object({
      mode: z.enum(['free', 'instant']),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.dischargeFromHospital(userId, input.mode);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo dar el alta',
        });
      }
    },
  }),

  feedPet: defineAction({
    input: z.object({ itemId: z.number() }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.feedPet(userId, input.itemId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al alimentar la mascota',
        });
      }
    },
  }),

  cleanPet: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.cleanPet(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al limpiar la mascota',
        });
      }
    },
  }),

  playWithPet: defineAction({
    input: z.object({ itemId: z.number().optional() }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.playWithPet(userId, input.itemId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al jugar con la mascota',
        });
      }
    },
  }),

  submitMinigameScore: defineAction({
    input: z.object({
      gameName: z.enum(['citrus', 'jump', 'ritmo', 'simon']),
      score: z.number().min(0).max(50000),
      durationMs: z.number().min(0).optional(),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.submitMinigameScore(userId, input);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al guardar el puntaje',
        });
      }
    },
  }),

  getMinigameLeaderboard: defineAction({
    input: z.object({
      gameName: z.enum(['citrus', 'jump', 'ritmo', 'simon']),
    }),
    handler: async (input, context) => {
      await requireUserId(context);
      try {
        return await PetService.getMinigameLeaderboard(input.gameName);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al cargar el ranking',
        });
      }
    },
  }),

  claimMission: defineAction({
    input: z.object({ missionId: z.string().min(1) }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.claimMission(userId, input.missionId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo reclamar la misión',
        });
      }
    },
  }),

  claimDailyChest: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.claimDailyChest(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo abrir el cofre diario',
        });
      }
    },
  }),

  putPetToSleep: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.putPetToSleep(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al dormir la mascota',
        });
      }
    },
  }),

  wakePet: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.wakePet(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al despertar la mascota',
        });
      }
    },
  }),

  purchaseItem: defineAction({
    input: z.object({
      itemId: z.number(),
      quantity: z.number().min(1).max(20).default(1),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.purchaseItem(userId, input.itemId, input.quantity);
      } catch (error: any) {
        if (error.message === 'Insufficient balance') {
          throw new ActionError({ code: 'BAD_REQUEST', message: 'Saldo insuficiente de SaltoCoins' });
        }
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al comprar el ítem',
        });
      }
    },
  }),

  getUserInventory: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.getUserInventory(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al obtener el inventario',
        });
      }
    },
  }),

  getStoreItems: defineAction({
    input: z.object({ category: z.string().optional() }),
    handler: async (input, context) => {
      await requireUserId(context);
      try {
        return await PetService.getStoreItems(input.category as any);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al obtener los ítems',
        });
      }
    },
  }),

  getPetHouse: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.getPetHouse(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al obtener la casa',
        });
      }
    },
  }),

  updateHouseLayout: defineAction({
    input: z.object({
      layout: z.array(
        z.object({
          item_id: z.string(),
          position_x: z.number(),
          position_y: z.number(),
          rotation: z.number(),
        })
      ),
      backgroundId: z.string().optional(),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.updateHouseLayout(userId, input.layout, input.backgroundId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al actualizar la casa',
        });
      }
    },
  }),

  equipItem: defineAction({
    input: z.object({ itemId: z.number(), roomId: z.string().optional() }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.equipItem(userId, input.itemId, input.roomId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al equipar el ítem',
        });
      }
    },
  }),

  unequipSlot: defineAction({
    input: z.object({
      slot: z.enum(['bodyColor', 'headphoneColor', 'hat', 'glasses', 'aura', 'bgTheme']),
      roomId: z.string().optional(),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.unequipSlot(userId, input.slot, input.roomId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'Error al desequipar',
        });
      }
    },
  }),

  joinDuo: defineAction({
    input: z.object({
      instanceId: z.string().min(1).max(64),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.joinDuoMatch(userId, input.instanceId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo entrar al duelo',
        });
      }
    },
  }),

  submitDuoChoice: defineAction({
    input: z.object({
      instanceId: z.string().min(1).max(64),
      choice: z.enum(['rock', 'paper', 'scissors']),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.submitDuoChoice(userId, input.instanceId, input.choice);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo registrar tu elección',
        });
      }
    },
  }),

  getDuoState: defineAction({
    input: z.object({
      instanceId: z.string().min(1).max(64),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.getDuoState(userId, input.instanceId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo cargar el duelo',
        });
      }
    },
  }),

  setCurrentRoom: defineAction({
    input: z.object({
      roomId: z.string().min(1).max(32),
    }),
    handler: async (input, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.setCurrentRoom(userId, input.roomId);
      } catch (error: any) {
        throw new ActionError({
          code: 'BAD_REQUEST',
          message: error.message || 'No se pudo cambiar de habitación',
        });
      }
    },
  }),

  buryPet: defineAction({
    handler: async (_, context) => {
      const userId = await requireUserId(context);
      try {
        return await PetService.deletePet(userId);
      } catch (error: any) {
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message || 'Error al despedirse de la mascota',
        });
      }
    },
  }),
};
