import { REST } from '@discordjs/rest';
import { GuildScheduledEventEntityType, GuildScheduledEventPrivacyLevel, Routes } from 'discord-api-types/v10';
import { DISCORD_LOGS_WEBHOOK_TOKEN } from "astro:env/server"
import { SALTO_DISCORD_GUILD_ID } from '@/config';
import type {
    APIGuildScheduledEvent,
    RESTGetAPIUserResult,
    RESTPatchAPIGuildScheduledEventJSONBody,
    RESTPostAPIGuildScheduledEventJSONBody,
    Snowflake,
} from 'discord-api-types/v10'

export const discord = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN ?? '');

export const MODERATOR_ROLE = "772061051004256277";

export const WEB_NOTIFICATIONS_CHANNEL = "1334693116254355581";

export const LOGS_CHANNEL_WEBHOOK_ID = "1339263469320671253";

export const DISCORD_ROLES = {
    EQUIPO_AZUL: "1329803075778515017",
    EQUIPO_ROJO: "1329803327596138528",
    EQUIPO_AMARILLO: "1333158112533680128",
    EQUIPO_MORADO: "1329803409519542302",
    EQUIPO_BLANCO: "1329803479992242237",

}

export const ROLE_GUERRA_STREAMERS = "1326980362127020072"

export const sendDiscordEmbed = async (channelId: Snowflake, data: any) => {
    return discord.post(Routes.channelMessages(channelId), { body: data });
}

export const sendWebhookMessage = async (webhookId: Snowflake, webhookToken: string, data: any) => {
    if (!import.meta.env.PROD) return;
    return discord.post(Routes.webhook(webhookId, webhookToken), { body: data });
}

export const sendErrorToAddRole = async (channelId: Snowflake, userId: Snowflake, roleId: Snowflake) => {
    return sendDiscordEmbed(channelId, {
        content: `<@&${MODERATOR_ROLE}>`,
        embeds: [
            {
                title: "Error al agregar rol",
                color: 2354035,
                description: `Ocurrió un error al agregar el rol <@&${roleId}> al usuario <@${userId}>`,
                fields: [
                    {
                        name: "Usuario",
                        value: `<@${userId}>`,
                        inline: true
                    },
                    {
                        name: "Rol",
                        value: `<@&${roleId}>`,
                        inline: true
                    }
                ],
                timestamp: new Date().toISOString(),

            }
        ]
    });
}

export const sendErrorToRemoveRole = async (channelId: Snowflake, userId: Snowflake, roleId: Snowflake) => {
    return sendDiscordEmbed(channelId, {
        content: `<@&${MODERATOR_ROLE}>`,
        embeds: [
            {
                title: "Error al remover rol",
                color: 2354035,
                description: `Ocurrió un error al remover el rol <@&${roleId}> al usuario <@${userId}>`,
                fields: [
                    {
                        name: "Usuario",
                        value: `<@${userId}>`,
                        inline: true
                    },
                    {
                        name: "Rol",
                        value: `<@&${roleId}>`,
                        inline: true
                    }
                ],
                timestamp: new Date().toISOString(),

            }
        ]
    });
}

export const getDiscordUser = async (userId: string) => {
    if (!userId) return null;
    return discord.get(Routes.user(userId)) as Promise<RESTGetAPIUserResult>;
}

export const getGuildMember = async (guildId: Snowflake, userId: Snowflake) => {
    return discord.get(Routes.guildMember(guildId, userId))
}

export const addRoleToUser = async (guildId: Snowflake, userId: Snowflake, roleId: Snowflake) => {
    try {
        try {
            await sendWebhookMessage(LOGS_CHANNEL_WEBHOOK_ID, DISCORD_LOGS_WEBHOOK_TOKEN, {
                "content": null,
                "embeds": [
                    {
                        "title": "El jugador se ha unido a un equipo",
                        "color": 5814783,
                        "fields": [
                            {
                                "name": "Jugador",
                                "value": `<@${userId}>`,
                                "inline": true
                            },
                            {
                                "name": "Equipo",
                                "value": `<@&${roleId}>`,
                                "inline": true
                            }
                        ]
                    }
                ],
                "attachments": []


            });
        } catch (error) {
            console.error("Error al enviar mensaje de logs", error);
        }
        return discord.put(Routes.guildMemberRole(guildId, userId, roleId))
    } catch (error) {

        await sendErrorToAddRole(WEB_NOTIFICATIONS_CHANNEL, userId, roleId);
    }
}

export const addRoleToUserWithoutLogging = async (guildId: Snowflake, discordUserId: Snowflake, roleId: Snowflake) => {
    return discord.put(Routes.guildMemberRole(guildId, discordUserId, roleId))
}

export const removeRoleFromUser = async (guildId: Snowflake, userId: Snowflake, roleId: Snowflake) => {
    try {
        try {
            await sendWebhookMessage(LOGS_CHANNEL_WEBHOOK_ID, DISCORD_LOGS_WEBHOOK_TOKEN, {
                "content": null,
                "embeds": [
                    {
                        "title": "El jugador ha sido removido de un equipo",
                        "color": 5814783,
                        "fields": [
                            {
                                "name": "Jugador",
                                "value": `<@${userId}>`,
                                "inline": true
                            },
                            {
                                "name": "Equipo",
                                "value": `<@&${roleId}>`,
                                "inline": true
                            }
                        ]
                    }
                ],
                "attachments": []
            });
        } catch (error) {
            console.error("Error al enviar mensaje de logs", error);
        }
        return discord.delete(Routes.guildMemberRole(guildId, userId, roleId))
    } catch (error) {
        await sendErrorToRemoveRole(WEB_NOTIFICATIONS_CHANNEL, userId, roleId);
    }
}

/* Eventos programados de Discord */

export type DiscordScheduledEventData = {
    name: string;
    description?: string | null;
    startDate: Date;
    endDate?: Date | null;
    location?: string | null;
    cover?: string | null;
};

const ONE_HOUR_MS = 60 * 60 * 1000;

const buildScheduledEventBody = (event: DiscordScheduledEventData): RESTPostAPIGuildScheduledEventJSONBody => {
    // Discord limita estos campos: nombre 100, descripción 1000 y ubicación 100 caracteres.
    const description = event.description?.trim();
    const location = event.location?.trim() || "Salto Uruguay";

    return {
        name: event.name.trim().slice(0, 100) || "Evento",
        privacy_level: GuildScheduledEventPrivacyLevel.GuildOnly,
        entity_type: GuildScheduledEventEntityType.External,
        entity_metadata: { location: location.slice(0, 100) },
        scheduled_start_time: event.startDate.toISOString(),
        scheduled_end_time: (event.endDate ?? new Date(event.startDate.getTime() + ONE_HOUR_MS)).toISOString(),
        ...(description ? { description: description.slice(0, 1000) } : {}),
        // Discord solo acepta imágenes como data URI, no URLs remotas.
        ...(event.cover?.startsWith("data:image/") ? { image: event.cover } : {}),
    };
};

export const createDiscordScheduledEvent = async (event: DiscordScheduledEventData) => {
    return discord.post(Routes.guildScheduledEvents(SALTO_DISCORD_GUILD_ID), {
        body: buildScheduledEventBody(event),
    }) as Promise<APIGuildScheduledEvent>;
};

export const updateDiscordScheduledEvent = async (discordEventId: Snowflake, event: DiscordScheduledEventData) => {
    const body: RESTPatchAPIGuildScheduledEventJSONBody = buildScheduledEventBody(event);
    return discord.patch(Routes.guildScheduledEvent(SALTO_DISCORD_GUILD_ID, discordEventId), { body }) as Promise<APIGuildScheduledEvent>;
};

export const deleteDiscordScheduledEvent = async (discordEventId: Snowflake) => {
    return discord.delete(Routes.guildScheduledEvent(SALTO_DISCORD_GUILD_ID, discordEventId));
};