import crypto from "crypto";
import { SALTO_BROADCASTER_ID } from "@/config";
import { evaluateAchievementEvent } from "@/utils/achievements";
import { getChatSubscriptionProgress, type TwitchChatSubscriptionNotification } from "@/utils/twitch-subscription-achievements";
import { ApiClient } from "@twurple/api";
import { StaticAuthProvider } from "@twurple/auth";
import { TWITCH_CLIENT_ID } from "astro:env/server";
import { decrypt, encrypt, getLinkedAccountByProviderId, updateLinkedAccount } from "@/lib/linked-accounts";
import { client as db } from "@/db/client";
import { eq } from "drizzle-orm";
import { TwitchProcessedEventsTable, UsersTable } from "@/db/schema";
import { handleTwitchRevoke, updateUserTier } from "@/utils/user";




export class TwitchEvents {
    private readonly secret: string;
    private readonly client: ApiClient;
    private readonly hostName: string;
    private readonly callbackPath: string;

    constructor(secret: string, client: ApiClient, hostName: string, callbackPath: string = '/twitch/eventsub') {
        this.secret = secret;
        this.client = client;
        this.hostName = hostName;
        this.callbackPath = callbackPath;
    }

    private log(message: string) {
        console.log(`[TwitchEvents] ${message}`);
    }

    private createSignature(messageId: string, timestamp: string, body: string): string {
        return `sha256=${crypto.createHmac("sha256", this.secret)
            .update(messageId + timestamp + body)
            .digest("hex")}`;
    }

    private async verifyTwitchSignature(req: Request, body: string): Promise<boolean> {
        const messageId = req.headers.get("twitch-eventsub-message-id");
        const timestamp = req.headers.get("twitch-eventsub-message-timestamp");
        const signature = req.headers.get("twitch-eventsub-message-signature");

        if (!messageId || !timestamp || !signature) {
            this.log("Missing required headers for signature verification");
            return false;
        }

        const computedSignature = this.createSignature(messageId, timestamp, body);
        return computedSignature === signature;
    }

    private async isEventProcessed(messageId: string): Promise<boolean> {
        const result = await db
            .select()
            .from(TwitchProcessedEventsTable)
            .where(eq(TwitchProcessedEventsTable.messageId, messageId))
            .limit(1);

        return result.length > 0;
    }

    private async storeProcessedEvent(messageId: string, eventType: string, userId?: string, eventData?: any): Promise<void> {
        try {
            await db.insert(TwitchProcessedEventsTable).values({
                messageId,
                eventType,
                processedAt: new Date(),
                userId: userId ? parseInt(userId, 10) || null : null,
                eventData: eventData ? JSON.stringify(eventData) : null,
            });
            this.log(`Stored event ${messageId} in database`);
        } catch (error) {
            this.log(`Error storing event in database: ${error}`);
        }
    }

    /**
     * Usuario al que se atribuye el evento guardado (para las stats por
     * usuario del Wrapped). Null cuando el evento es del canal o anónimo:
     * acreditar un cheer anónimo al broadcaster inflaba sus "bits enviados".
     * Nota: `channel.chat.message` NO se suscribe a propósito — EventSub
     * entrega un webhook por mensaje (invocación + escritura por línea);
     * los totales de chat ya los da StreamElements.
     */
    private extractEventUserId(eventType: string, event: any): string | null {
        switch (eventType) {
            case 'channel.chat.notification':
                return getChatSubscriptionProgress(event)?.twitchUserId ?? null;
            case 'channel.cheer':
                // Anónimo: user_id null a propósito.
                return event.user_id ?? null;
            case 'channel.raid':
                return event.from_broadcaster_user_id ?? null;
            case 'channel.channel_points_custom_reward_redemption.add':
                return event.user_id ?? null;
            case 'stream.online':
            case 'stream.offline':
            case 'channel.update':
            case 'channel.hype_train.begin':
            case 'channel.hype_train.end':
            case 'channel.poll.begin':
            case 'channel.poll.end':
            case 'channel.prediction.begin':
            case 'channel.prediction.end':
            case 'channel.goal.begin':
            case 'channel.goal.end':
                return event.broadcaster_user_id ?? null;
            default:
                return event.user_id ?? event.broadcaster_user_id ?? null;
        }
    }

    async handleEvent(req: Request): Promise<Response> {
        try {
            const body = await req.text();
            const bodyJson = JSON.parse(body);

            const messageId = req.headers.get("twitch-eventsub-message-id");
            const timestamp = req.headers.get("twitch-eventsub-message-timestamp");
            const messageType = req.headers.get("twitch-eventsub-message-type");

            if (!messageId || !timestamp || !messageType) {
                return new Response("Missing required headers", { status: 400 });
            }

            // Handle webhook verification challenge
            if (messageType === 'webhook_callback_verification') {
                this.log(`Received verification challenge: ${messageId}`);
                return new Response(bodyJson.challenge, { status: 200 });
            }

            // Verify Twitch signature
            if (!await this.verifyTwitchSignature(req, body)) {
                this.log(`Invalid signature for message: ${messageId}`);
                return new Response("Invalid signature", { status: 403 });
            }

            // Check if event was already processed
            if (await this.isEventProcessed(messageId)) {
                this.log(`Event ${messageId} already processed, skipping`);
                return new Response("Event already processed", { status: 200 });
            }

            const eventType = bodyJson.subscription.type;
            const userId = this.extractEventUserId(eventType, bodyJson.event);

            this.log(`Processing new event: ${eventType}, ID: ${messageId}`);

            // Process the event based on type
            await this.processEvent(eventType, bodyJson.event);

            // Store the event to prevent reprocessing
            await this.storeProcessedEvent(messageId, eventType, userId ?? undefined, bodyJson.event);

            return new Response("Event processed", { status: 200 });
        } catch (error) {
            this.log(`Error handling event: ${error}`);
            return new Response(`Error processing event: ${error}`, { status: 500 });
        }
    }

    private async processEvent(eventType: string, eventData: any): Promise<void> {
        switch (eventType) {
            case 'channel.follow':
                this.log(`New follower: ${eventData.user_name}`);
                // Implementar lógica para seguidores
                break;

            case 'channel.subscribe':
                this.log(`New subscriber: ${eventData.user_name}`);
                const parsedTier = eventData.tier ? (parseInt(eventData.tier.charAt(0)) as 1 | 2 | 3) : null;
                try {
                    await updateUserTier(eventData.user_id, parsedTier);
                } catch (error) {
                    console.error(`Error updating user tier: ${error}`);
                }
                await this.unlockSubscriptionAchievements(eventData, 1);
                break;

            case 'channel.subscription.message':
                await this.unlockSubscriptionAchievements(eventData, eventData.cumulative_months);
                break;

            case 'channel.chat.notification':
                await this.handleChatSubscriptionNotification(eventData);
                break;

            // ── Recolección para Wrapped: se guardan igual que el resto
            //    (storeProcessedEvent); estos casos solo loguean ──
            case 'channel.cheer':
                this.log(`Cheer de ${eventData.user_name ?? 'anónimo'}: ${eventData.bits} bits`);
                break;

            case 'channel.raid':
                this.log(`Raid de ${eventData.from_broadcaster_user_name}: ${eventData.viewers} viewers`);
                break;

            case 'stream.online':
                this.log('Stream en vivo');
                break;

            case 'stream.offline':
                this.log(`Stream finalizado (empezó: ${eventData.started_at})`);
                break;

            case 'channel.update':
                this.log(`Canal actualizado: "${eventData.title}" (${eventData.category_name ?? 'sin categoría'})`);
                break;

            case 'channel.hype_train.begin':
                this.log(`Hype train iniciado (nivel ${eventData.level})`);
                break;

            case 'channel.hype_train.end':
                this.log(`Hype train finalizado (nivel ${eventData.level}, total ${eventData.total})`);
                break;

            case 'channel.poll.begin':
                this.log(`Poll iniciada: ${eventData.title}`);
                break;

            case 'channel.poll.end':
                this.log(`Poll finalizada: ${eventData.title} (${eventData.status})`);
                break;

            case 'channel.prediction.begin':
                this.log(`Predicción iniciada: ${eventData.title}`);
                break;

            case 'channel.prediction.end':
                this.log(`Predicción finalizada: ${eventData.title} (${eventData.status})`);
                break;

            case 'channel.goal.begin':
                this.log(`Meta iniciada: ${eventData.description} (${eventData.current_amount}/${eventData.target_amount})`);
                break;

            case 'channel.goal.end':
                this.log(`Meta finalizada: ${eventData.description} (alcanzada: ${eventData.is_achieved})`);
                break;

            case 'channel.channel_points_custom_reward_redemption.add':
                this.log(`Canje de ${eventData.user_name}: ${eventData.reward?.title} (${eventData.reward?.cost} puntos)`);
                break;

            case 'channel.subscription.end':
                this.log(`Subscription ended: ${eventData.user_name}`);
                // Implementar lógica para fin de suscripciones
                break;
            case 'user.update':
                this.log(`User updated: ${eventData.user_id}`);
                this.log(`New display name: ${eventData.user_name}`);

                break;


            case 'user.authorization.revoke':
                this.log(`User revoked authorization: ${eventData.user_id}`);
                try {
                    await handleTwitchRevoke(eventData.user_id);
                } catch (error) {
                    this.log(`Error handling authorization revoke: ${error}`);
                    throw error; // Re-lanzar para manejo de errores consistente
                }
                break;

            default:
                this.log(`Unhandled event type: ${eventType}`);
                break;
        }
    }

    private async handleChatSubscriptionNotification(event: TwitchChatSubscriptionNotification): Promise<void> {
        if (event.broadcaster_user_id !== SALTO_BROADCASTER_ID) return;
        if (event.source_broadcaster_user_id && event.source_broadcaster_user_id !== SALTO_BROADCASTER_ID) return;
        const progress = getChatSubscriptionProgress(event);
        if (!progress) return;
        await this.unlockSubscriptionAchievements({
            user_id: progress.twitchUserId,
            broadcaster_user_id: event.broadcaster_user_id,
        }, progress.months);
    }

    private async unlockSubscriptionAchievements(eventData: { user_id: string; broadcaster_user_id: string }, months: number): Promise<void> {
        if (eventData.broadcaster_user_id !== SALTO_BROADCASTER_ID) return;
        if (!eventData.user_id || !Number.isSafeInteger(months) || months < 1) return;
        const user = await db.query.UsersTable.findFirst({ where: eq(UsersTable.twitchId, eventData.user_id) });
        if (user) await evaluateAchievementEvent(user.id, { type: 'twitch.subscription', months });
    }

    /**
     * Cliente autenticado como la cuenta del canal, refrescando su token
     * desde el refresh_token persistido (cifrado) en login. Lo requieren
     * las suscripciones que actúan como el broadcaster — en particular
     * `channel.chat.notification`, que con app token devuelve 401.
     * Devuelve null si todavía no hay token guardado: hay que reconectar
     * la cuenta en /auth/twitch/streamer-connect.
     */
    private async createBroadcasterUserClient(): Promise<ApiClient | null> {
        const account = await getLinkedAccountByProviderId("twitch", SALTO_BROADCASTER_ID);
        if (!account?.refreshToken) {
            this.log('Sin refresh token del canal persistido: reconectar en /auth/twitch/streamer-connect.');
            return null;
        }

        const res = await fetch("https://id.twitch.tv/oauth2/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: TWITCH_CLIENT_ID,
                client_secret: this.secret,
                grant_type: "refresh_token",
                refresh_token: decrypt(account.refreshToken),
            }),
        });

        if (!res.ok) {
            this.log(`Refresh del token del canal falló con status ${res.status}.`);
            return null;
        }

        const json = (await res.json()) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
        };
        if (!json.access_token) return null;

        // Persiste el par nuevo (Twitch puede rotar el refresh token).
        await updateLinkedAccount(account.id, {
            accessToken: encrypt(json.access_token),
            ...(json.refresh_token ? { refreshToken: encrypt(json.refresh_token) } : {}),
            ...(json.expires_in
                ? { tokenExpiresAt: new Date(Date.now() + json.expires_in * 1000) }
                : {}),
        }).catch((e) => this.log(`No se pudo persistir el token refrescado: ${e}`));

        return new ApiClient({
            authProvider: new StaticAuthProvider(TWITCH_CLIENT_ID, json.access_token),
        });
    }

    async registerEventSub(broadcasterId: string): Promise<void> {
        this.log('Registering EventSub subscriptions...');

        // Función auxiliar para manejar cada suscripción individualmente
        const handleSubscription = async (subscriptionFn: Promise<any>, name: string) => {
            try {
                await subscriptionFn;
                this.log(`Successfully registered ${name} subscription`);
                return true;
            } catch (error: any) {
                // Si es error 409 (conflicto/ya existe), lo ignoramos
                if (error.status === 409 || (error.body && error.body.status === 409)) {
                    this.log(`Subscription ${name} already exists, skipping`);
                    return true;
                }
                // Cualquier otro error lo registramos pero continuamos
                this.log(`Error registering ${name} subscription: ${error}`);
                return false;
            }
        };

        try {
            // Las suscripciones del canal van con el token del broadcaster
            // cuando está disponible (chat.notification lo exige); el resto
            // cae al app token como hasta ahora. revoke va siempre con app.
            const broadcasterClient = await this.createBroadcasterUserClient().catch((e) => {
                this.log(`No se pudo crear el cliente del canal: ${e}`);
                return null;
            });
            const channelClient = broadcasterClient ?? this.client;

            // Definir las suscripciones con nombres descriptivos
            const subscriptions = [
                {
                    name: "channel.chat.notification",
                    fn: broadcasterClient
                        ? broadcasterClient.eventSub.createSubscription('channel.chat.notification', '1', {
                        broadcaster_user_id: broadcasterId,
                        user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                        : Promise.reject(new Error('Sin token del canal: reconectar en /auth/twitch/streamer-connect')),
                },
                {
                    name: "channel.subscription.message",
                    fn: channelClient.eventSub.subscribeToChannelSubscriptionMessageEvents(broadcasterId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.subscription",
                    fn: channelClient.eventSub.subscribeToChannelSubscriptionEvents(broadcasterId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                {
                    name: "user.authorization.revoke",
                    fn: this.client.eventSub.subscribeToUserAuthorizationRevokeEvents(TWITCH_CLIENT_ID, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                {
                    name: "channel.follow",
                    fn: channelClient.eventSub.subscribeToChannelFollowEvents(broadcasterId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                {
                    // Cheers: alimenta el Wrapped (bits enviados / recibidos).
                    name: "channel.cheer",
                    fn: channelClient.eventSub.createSubscription('channel.cheer', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                {
                    // Raids recibidos (to_broadcaster = este canal): para el
                    // Wrapped del streamer.
                    name: "channel.raid",
                    fn: channelClient.eventSub.createSubscription('channel.raid', '1', {
                        to_broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                {
                    name: "channel.subscription.end",
                    fn: channelClient.eventSub.subscribeToChannelSubscriptionEndEvents(broadcasterId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                // ── Recolección enriquecida para el próximo Wrapped ──
                // Solo eventos de bajo volumen: NADA de chat.message (un
                // webhook por mensaje) ni *.progress (ruido por avance).
                {
                    // Para contar directos y horas en vivo (started_at en offline).
                    name: "stream.online",
                    fn: channelClient.eventSub.createSubscription('stream.online', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "stream.offline",
                    fn: channelClient.eventSub.createSubscription('stream.offline', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    // Cambios de título/categoría/idioma del directo.
                    name: "channel.update",
                    fn: channelClient.eventSub.createSubscription('channel.update', '2', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.hype_train.begin",
                    fn: channelClient.eventSub.createSubscription('channel.hype_train.begin', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    // El end trae nivel máximo y top contributors.
                    name: "channel.hype_train.end",
                    fn: channelClient.eventSub.createSubscription('channel.hype_train.end', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.poll.begin",
                    fn: channelClient.eventSub.createSubscription('channel.poll.begin', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.poll.end",
                    fn: channelClient.eventSub.createSubscription('channel.poll.end', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.prediction.begin",
                    fn: channelClient.eventSub.createSubscription('channel.prediction.begin', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.prediction.end",
                    fn: channelClient.eventSub.createSubscription('channel.prediction.end', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    name: "channel.goal.begin",
                    fn: channelClient.eventSub.createSubscription('channel.goal.begin', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    // El end trae is_achieved: metas cumplidas en el año.
                    name: "channel.goal.end",
                    fn: channelClient.eventSub.createSubscription('channel.goal.end', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
                {
                    // Canjes por usuario (reward.title/cost en el payload).
                    name: "channel.channel_points_custom_reward_redemption.add",
                    fn: channelClient.eventSub.createSubscription('channel.channel_points_custom_reward_redemption.add', '1', {
                        broadcaster_user_id: broadcasterId,
                    }, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook', secret: this.secret,
                    })
                },
            ];

            // Procesar todas las suscripciones en paralelo
            const results = await Promise.all(
                subscriptions.map(sub => handleSubscription(sub.fn, sub.name))
            );

            // Verificar si al menos una suscripción tuvo éxito
            const successCount = results.filter(Boolean).length;
            this.log(`Registered ${successCount}/${subscriptions.length} EventSub subscriptions`);

            if (!results[0]) {
                // No fatal: el resto ya quedó registrado. Solo se pierden
                // los avisos de subs por chat hasta reconectar la cuenta.
                console.error('No se pudo registrar channel.chat.notification. La cuenta del canal debe autorizar user:read:chat, user:bot y channel:bot en /auth/twitch/streamer-connect.');
            }

            if (successCount === 0) {
                this.log('Warning: No subscriptions were registered successfully');
            }
        } catch (error) {
            this.log(`Unexpected error during subscription registration: ${error}`);
            throw error;
        }
    }

    async registerUserEventSub(userId: string): Promise<void> {
        this.log(`Registering user-specific EventSub subscriptions for user ID: ${userId}`);

        // Función auxiliar para manejar cada suscripción individualmente
        const handleSubscription = async (subscriptionFn: Promise<any>, name: string) => {
            try {
                await subscriptionFn;
                this.log(`Successfully registered user ${name} subscription`);
                return true;
            } catch (error: any) {
                // Si es error 409 (conflicto/ya existe), lo ignoramos
                if (error.status === 409 || (error.body && error.body.status === 409)) {
                    this.log(`User subscription ${name} already exists, skipping`);
                    return true;
                }
                // Cualquier otro error lo registramos pero continuamos
                this.log(`Error registering user ${name} subscription: ${error}`);
                return false;
            }
        };

        try {
            // Definir las suscripciones específicas del usuario
            const subscriptions = [
                {
                    name: "user.update",
                    fn: this.client.eventSub.subscribeToUserUpdateEvents(userId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                },
                // Puedes añadir otros eventos específicos de usuario aquí
                {
                    name: "user.authorization.grant",
                    fn: this.client.eventSub.subscribeToUserAuthorizationGrantEvents(userId, {
                        callback: `https://${this.hostName}${this.callbackPath}`,
                        method: 'webhook',
                        secret: this.secret,
                    })
                }
            ];

            // Procesar todas las suscripciones en paralelo
            const results = await Promise.all(
                subscriptions.map(sub => handleSubscription(sub.fn, sub.name))
            );

            // Verificar si al menos una suscripción tuvo éxito
            const successCount = results.filter(Boolean).length;
            this.log(`Registered ${successCount}/${subscriptions.length} user-specific EventSub subscriptions`);

            if (successCount === 0) {
                this.log('Warning: No user-specific subscriptions were registered successfully');
            }
        } catch (error) {
            this.log(`Unexpected error during user subscription registration: ${error}`);
            // No relanzamos el error para evitar que falle todo el proceso
        }
    }


}
