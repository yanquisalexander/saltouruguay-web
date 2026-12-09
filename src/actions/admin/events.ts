import { createEvent, deleteEvent, getEventById, getPaginatedEvents, updateEvent } from "@/lib/events";
import { deleteDiscordEventIfSynced, syncEventWithDiscord } from "@/lib/events-discord";
import { isEventCoverDataUri, uploadEventCover } from "@/services/event-storage";
import { ActionError, defineAction } from "astro:actions";
import { z } from "astro:schema";
import { getSession } from "auth-astro/server";

const prepareCover = async (cover?: string) => {
    // Las portadas antiguas llegan como data URI; las comprimimos y subimos a R2.
    if (!cover || !isEventCoverDataUri(cover)) {
        return { cover, coverForDiscord: cover ?? null, warning: undefined as string | undefined };
    }

    try {
        const uploaded = await uploadEventCover(cover);
        return { cover: uploaded.url, coverForDiscord: uploaded.dataUri, warning: undefined as string | undefined };
    } catch (error) {
        console.error("Error al subir la portada del evento a R2:", error);
        // La portada sigue siendo válida como data URI, así que no perdemos el evento.
        return {
            cover,
            coverForDiscord: cover,
            warning: "La portada se guardó, pero no se pudo subir al CDN.",
        };
    }
};

const joinWarnings = (...warnings: (string | undefined)[]) => {
    const result = warnings.filter(Boolean);
    return result.length ? result.join(" ") : undefined;
};

export const events = {
    getEvents: defineAction({
        input: z.object({
            page: z.number().optional().default(1),
            limit: z.number().optional().default(10),
        }),
        handler: async ({ page, limit }, { request }) => {
            const session = await getSession(request);

            if (!session?.user.isAdmin) {
                throw new ActionError({
                    code: "UNAUTHORIZED",
                    message: "No tienes permisos para ver los eventos"
                });
            }

            const { events, hasMore } = await getPaginatedEvents(page, limit);

            return {
                events,
                hasMore,
            };
        },
    }),
    updateEvent: defineAction({
        input: z.object({
            id: z.number(),
            name: z.string(),
            description: z.string(),
            location: z.string().optional(),
            startDate: z.string(),
            endDate: z.string().optional(),
            cover: z.string().optional(),
            featured: z.boolean().optional(),
            syncDiscord: z.boolean().optional(),
        }),
        handler: async ({ id, name, description, startDate, endDate, location, cover, featured, syncDiscord }, { request }) => {
            const session = await getSession(request);

            if (!session?.user.isAdmin) {
                throw new ActionError({
                    code: "UNAUTHORIZED",
                    message: "No tienes permisos para editar eventos"
                });
            }

            const existingEvent = await getEventById(id);

            if (!existingEvent) {
                throw new ActionError({
                    code: "NOT_FOUND",
                    message: "Evento no encontrado"
                });
            }

            const preparedCover = await prepareCover(cover);
            const finalCover = preparedCover.cover ?? existingEvent.cover;
            const shouldSyncWithDiscord = syncDiscord ?? existingEvent.syncDiscord;

            const discordSync = await syncEventWithDiscord({
                syncDiscord: shouldSyncWithDiscord,
                discordEventId: existingEvent.discordEventId,
                event: {
                    name,
                    description,
                    startDate: new Date(startDate),
                    endDate: endDate ? new Date(endDate) : existingEvent.endDate,
                    location: location ?? existingEvent.location,
                    cover: finalCover,
                },
            });

            const event = await updateEvent(id, {
                name,
                description,
                location,
                startDate: new Date(startDate),
                endDate: endDate ? new Date(endDate) : existingEvent.endDate,
                cover: finalCover,
                featured,
                syncDiscord: shouldSyncWithDiscord,
                discordEventId: discordSync.discordEventId,
            });

            if (!event) {
                throw new ActionError({
                    code: "NOT_FOUND",
                    message: "Evento no encontrado"
                });
            }

            return {
                event,
                warning: joinWarnings(preparedCover.warning, discordSync.warning),
            };
        }
    }),
    createEvent: defineAction({
        input: z.object({
            name: z.string(),
            description: z.string(),
            startDate: z.string(),
            endDate: z.string().optional(),
            location: z.string().optional(),
            cover: z.string().optional(),
            featured: z.boolean().optional(),
            syncDiscord: z.boolean().optional().default(false),
        }),
        handler: async ({ name, description, startDate, endDate, location, cover, featured, syncDiscord }, { request }) => {
            const session = await getSession(request);

            if (!session?.user.isAdmin) {
                throw new ActionError({
                    code: "UNAUTHORIZED",
                    message: "No tienes permisos para crear eventos"
                });
            }

            const preparedCover = await prepareCover(cover);

            const discordSync = await syncEventWithDiscord({
                syncDiscord,
                discordEventId: null,
                event: {
                    name,
                    description,
                    startDate: new Date(startDate),
                    endDate: endDate ? new Date(endDate) : null,
                    location,
                    cover: preparedCover.coverForDiscord,
                },
            });

            const event = await createEvent({
                name,
                description,
                startDate: new Date(startDate),
                endDate: endDate ? new Date(endDate) : undefined,
                location,
                mainOrganizerId: session.user.id,
                cover: preparedCover.cover,
                featured: featured || false,
                syncDiscord,
                discordEventId: discordSync.discordEventId,
            });

            if (!event) {
                throw new ActionError({
                    code: "NOT_FOUND",
                    message: "Evento no encontrado"
                });
            }

            return {
                event,
                warning: joinWarnings(preparedCover.warning, discordSync.warning),
            };
        }
    }),
    deleteEvent: defineAction({
        input: z.object({
            id: z.number(),
        }),
        handler: async ({ id }, { request }) => {
            const session = await getSession(request);

            if (!session?.user.isAdmin) {
                throw new ActionError({
                    code: "UNAUTHORIZED",
                    message: "No tienes permisos para eliminar eventos"
                });
            }

            const existingEvent = await getEventById(id);

            const event = await deleteEvent(id);

            if (!event) {
                throw new ActionError({
                    code: "NOT_FOUND",
                    message: "Evento no encontrado"
                });
            }

            const warning = await deleteDiscordEventIfSynced(existingEvent?.discordEventId ?? null);

            return {
                event,
                warning,
            };
        }
    }),
}