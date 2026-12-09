import {
    createDiscordScheduledEvent,
    deleteDiscordScheduledEvent,
    updateDiscordScheduledEvent,
    type DiscordScheduledEventData,
} from "@/services/discord";
import { resolveEventCoverForDiscord } from "@/services/event-storage";

type SyncEventParams = {
    syncDiscord: boolean;
    discordEventId: string | null;
    event: DiscordScheduledEventData;
};

type SyncEventResult = {
    discordEventId: string | null;
    warning?: string;
};

/**
 * Mantiene el evento programado de Discord alineado con el evento de la web.
 * Nunca impide guardar en la web: si Discord falla, devuelve un warning para
 * mostrarlo al usuario y conserva/limpia el id según corresponda para poder
 * reintentar en la próxima edición.
 */
export const syncEventWithDiscord = async ({ syncDiscord, discordEventId, event }: SyncEventParams): Promise<SyncEventResult> => {
    if (!syncDiscord) {
        if (!discordEventId) return { discordEventId: null };

        try {
            await deleteDiscordScheduledEvent(discordEventId);
            return { discordEventId: null };
        } catch (error) {
            console.error("Error al eliminar el evento programado de Discord:", error);
            // Conservamos el id para reintentar la eliminación en la próxima edición.
            return {
                discordEventId,
                warning: "El evento se guardó en la web, pero no se pudo eliminar de Discord.",
            };
        }
    }

    // Discord solo acepta imágenes como data URI; si la portada ya está en el CDN la descargamos.
    const discordEventData: DiscordScheduledEventData = {
        ...event,
        cover: await resolveEventCoverForDiscord(event.cover),
    };

    try {
        if (discordEventId) {
            await updateDiscordScheduledEvent(discordEventId, discordEventData);
            return { discordEventId };
        }

        const discordEvent = await createDiscordScheduledEvent(discordEventData);
        return { discordEventId: discordEvent.id };
    } catch (error) {
        console.error("Error al sincronizar el evento con Discord:", error);
        // Sin id, la próxima edición reintentará la creación.
        return {
            discordEventId,
            warning: "El evento se guardó en la web, pero no se pudo sincronizar con Discord.",
        };
    }
};

export const deleteDiscordEventIfSynced = async (discordEventId: string | null): Promise<string | undefined> => {
    if (!discordEventId) return undefined;

    try {
        await deleteDiscordScheduledEvent(discordEventId);
    } catch (error) {
        console.error("Error al eliminar el evento programado de Discord:", error);
        return "El evento se eliminó de la web, pero no se pudo eliminar de Discord.";
    }
};
