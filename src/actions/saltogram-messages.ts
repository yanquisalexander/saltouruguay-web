import { defineAction, ActionError } from "astro:actions";
import { z } from "astro:schema";
import { getAuthenticatedUser } from "@/lib/auth";
import { client } from "@/db/client";
import { SaltogramMessagesTable, SaltogramStoriesTable, UsersTable } from "@/db/schema";
import { eq, and, or, desc, sql, inArray } from "drizzle-orm";
import { pusher } from "@/utils/pusher";
import { PUSHER_CHANNELS, PUSHER_EVENTS_DM } from "@/consts/pusher";

export const messages = {
    send: defineAction({
        input: z.object({
            receiverId: z.number().int().positive(),
            content: z.string().max(2000).optional(),
            storyId: z.number().int().positive().optional(),
            reaction: z.string().max(32).optional(),
        }),
        handler: async ({ receiverId, content, storyId, reaction }, { request }) => {
            const auth = await getAuthenticatedUser(request);
            if (!auth) {
                throw new ActionError({ code: "UNAUTHORIZED", message: "Debes iniciar sesión" });
            }

            const senderId = Number(auth.user.id);
            const trimmedContent = content?.trim() || undefined;
            const trimmedReaction = reaction?.trim() || undefined;

            if (receiverId === senderId) {
                throw new ActionError({ code: "BAD_REQUEST", message: "No puedes enviarte mensajes a ti mismo" });
            }

            if (!trimmedContent && !trimmedReaction) {
                throw new ActionError({ code: "BAD_REQUEST", message: "El mensaje debe tener contenido o reacción" });
            }

            const [inserted] = await client
                .insert(SaltogramMessagesTable)
                .values({
                    senderId,
                    receiverId,
                    content: trimmedContent ?? null,
                    storyId: storyId ?? null,
                    reaction: trimmedReaction ?? null,
                })
                .returning();

            const [story, users] = await Promise.all([
                storyId
                    ? client.query.SaltogramStoriesTable.findFirst({
                          where: eq(SaltogramStoriesTable.id, storyId),
                          columns: {
                              id: true,
                              mediaUrl: true,
                              mediaType: true,
                          },
                      })
                    : Promise.resolve(undefined),
                client
                    .select({
                        id: UsersTable.id,
                        username: UsersTable.username,
                        displayName: UsersTable.displayName,
                        avatar: UsersTable.avatar,
                    })
                    .from(UsersTable)
                    .where(inArray(UsersTable.id, [senderId, receiverId])),
            ]);

            const payload = {
                id: inserted.id,
                senderId: inserted.senderId,
                receiverId: inserted.receiverId,
                content: inserted.content,
                storyId: inserted.storyId,
                story: story ?? null,
                reaction: inserted.reaction,
                isRead: inserted.isRead,
                createdAt:
                    inserted.createdAt instanceof Date
                        ? inserted.createdAt.toISOString()
                        : String(inserted.createdAt),
            };

            const senderSummary = users.find((u) => u.id === senderId) ?? {
                id: senderId,
                username: auth.user.username,
                displayName: auth.user.displayName || auth.user.username,
                avatar: auth.user.avatar || null,
            };
            const receiverSummary = users.find((u) => u.id === receiverId) ?? null;

            const dmChannel = PUSHER_CHANNELS.DM(senderId, receiverId);
            const tasks: Promise<unknown>[] = [
                pusher.trigger(dmChannel, PUSHER_EVENTS_DM.NEW_MESSAGE, payload),
                pusher.trigger(PUSHER_CHANNELS.SALTOGRAM_INBOX(receiverId), PUSHER_EVENTS_DM.INBOX_UPDATE, {
                    direction: "incoming",
                    partner: senderSummary,
                    lastMessage: payload,
                }),
            ];

            if (receiverSummary) {
                tasks.push(
                    pusher.trigger(PUSHER_CHANNELS.SALTOGRAM_INBOX(senderId), PUSHER_EVENTS_DM.INBOX_UPDATE, {
                        direction: "outgoing",
                        partner: receiverSummary,
                        lastMessage: payload,
                    })
                );
            }

            const results = await Promise.allSettled(tasks);
            for (const result of results) {
                if (result.status === "rejected") {
                    console.error("[Pusher] Error triggering DM event:", result.reason);
                }
            }

            return { success: true, message: payload };
        },
    }),

    getConversation: defineAction({
        input: z.object({
            otherUserId: z.number().int().positive(),
        }),
        handler: async ({ otherUserId }, { request }) => {
            const auth = await getAuthenticatedUser(request);
            if (!auth) {
                throw new ActionError({ code: "UNAUTHORIZED", message: "Debes iniciar sesión" });
            }

            const userId = Number(auth.user.id);

            const [rows, partner] = await Promise.all([
                client.query.SaltogramMessagesTable.findMany({
                    where: or(
                        and(
                            eq(SaltogramMessagesTable.senderId, userId),
                            eq(SaltogramMessagesTable.receiverId, otherUserId)
                        ),
                        and(
                            eq(SaltogramMessagesTable.senderId, otherUserId),
                            eq(SaltogramMessagesTable.receiverId, userId)
                        )
                    ),
                    orderBy: [desc(SaltogramMessagesTable.createdAt)],
                    with: {
                        story: {
                            columns: {
                                id: true,
                                mediaUrl: true,
                                mediaType: true,
                            },
                        },
                    },
                    limit: 60,
                }),
                client.query.UsersTable.findFirst({
                    where: eq(UsersTable.id, otherUserId),
                    columns: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatar: true,
                    },
                }),
            ]);

            const normalized = rows.reverse().map((m) => ({
                ...m,
                createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt),
            }));

            return { messages: normalized, partner };
        },
    }),

    getUnreadSummary: defineAction({
        handler: async (_, { request }) => {
            const auth = await getAuthenticatedUser(request);
            if (!auth) {
                return { total: 0, byUser: {} as Record<number, number> };
            }

            const userId = Number(auth.user.id);
            const rows = await client.execute(sql`
                SELECT
                    sender_id AS "senderId",
                    COUNT(*)::int AS "unreadCount"
                FROM saltogram_messages
                WHERE receiver_id = ${userId} AND is_read = false
                GROUP BY sender_id
            `);

            const byUser: Record<number, number> = {};
            let total = 0;
            for (const row of rows.rows) {
                const senderId = Number(row.senderId);
                const count = Number(row.unreadCount);
                if (count > 0) {
                    byUser[senderId] = count;
                    total += count;
                }
            }

            return { total, byUser };
        },
    }),

    getConversations: defineAction({
        handler: async (_, { request }) => {
            const auth = await getAuthenticatedUser(request);
            if (!auth) {
                return { conversations: [] };
            }

            const userId = Number(auth.user.id);

            const latestMessages = await client.execute(sql`
                WITH ranked AS (
                    SELECT *,
                        ROW_NUMBER() OVER (
                            PARTITION BY CASE
                                WHEN sender_id = ${userId} THEN receiver_id
                                ELSE sender_id
                            END
                            ORDER BY created_at DESC, id DESC
                        ) as rn
                    FROM saltogram_messages
                    WHERE sender_id = ${userId} OR receiver_id = ${userId}
                )
                SELECT
                    r.id,
                    r.sender_id AS "senderId",
                    r.receiver_id AS "receiverId",
                    r.content,
                    r.story_id AS "storyId",
                    r.reaction,
                    r.is_read AS "isRead",
                    r.created_at AS "createdAt",
                    CASE WHEN r.sender_id = ${userId} THEN r.receiver_id ELSE r.sender_id END AS "partnerId"
                FROM ranked r
                WHERE r.rn = 1
                ORDER BY r.created_at DESC
                LIMIT 30
            `);

            if (latestMessages.rows.length === 0) {
                return { conversations: [] };
            }

            const unreadCounts = await client.execute(sql`
                SELECT
                    sender_id AS "partnerId",
                    COUNT(*)::int AS "unreadCount"
                FROM saltogram_messages
                WHERE receiver_id = ${userId} AND is_read = false
                GROUP BY sender_id
            `);

            const unreadMap = new Map<number, number>();
            for (const row of unreadCounts.rows) {
                unreadMap.set(Number(row.partnerId), Number(row.unreadCount));
            }

            const partnerIds = latestMessages.rows.map((r) => Number(r.partnerId));
            const partners =
                partnerIds.length > 0
                    ? await client
                          .select({
                              id: UsersTable.id,
                              username: UsersTable.username,
                              displayName: UsersTable.displayName,
                              avatar: UsersTable.avatar,
                          })
                          .from(UsersTable)
                          .where(inArray(UsersTable.id, partnerIds))
                    : [];

            const partnerMap = new Map(partners.map((p) => [p.id, p]));

            const conversations = latestMessages.rows
                .map((msg: any) => {
                    const partnerId = Number(msg.partnerId);
                    const user = partnerMap.get(partnerId);
                    if (!user) return null;
                    return {
                        user,
                        lastMessage: {
                            id: Number(msg.id),
                            senderId: Number(msg.senderId),
                            receiverId: Number(msg.receiverId),
                            content: msg.content ?? null,
                            storyId: msg.storyId ? Number(msg.storyId) : null,
                            reaction: msg.reaction ?? null,
                            isRead: Boolean(msg.isRead),
                            createdAt:
                                msg.createdAt instanceof Date
                                    ? msg.createdAt.toISOString()
                                    : String(msg.createdAt),
                        },
                        unreadCount: unreadMap.get(partnerId) || 0,
                    };
                })
                .filter((c): c is NonNullable<typeof c> => c !== null);

            return { conversations };
        },
    }),

    markAsRead: defineAction({
        input: z.object({
            otherUserId: z.number().int().positive(),
        }),
        handler: async ({ otherUserId }, { request }) => {
            const auth = await getAuthenticatedUser(request);
            if (!auth) {
                throw new ActionError({ code: "UNAUTHORIZED", message: "Debes iniciar sesión" });
            }

            const userId = Number(auth.user.id);

            const updated = await client
                .update(SaltogramMessagesTable)
                .set({ isRead: true })
                .where(
                    and(
                        eq(SaltogramMessagesTable.senderId, otherUserId),
                        eq(SaltogramMessagesTable.receiverId, userId),
                        eq(SaltogramMessagesTable.isRead, false)
                    )
                )
                .returning({ id: SaltogramMessagesTable.id });

            if (updated.length > 0) {
                const dmChannel = PUSHER_CHANNELS.DM(userId, otherUserId);
                const results = await Promise.allSettled([
                    pusher.trigger(dmChannel, PUSHER_EVENTS_DM.MESSAGE_READ, {
                        readerId: userId,
                        messageIds: updated.map((r) => r.id),
                        readAt: new Date().toISOString(),
                    }),
                    pusher.trigger(
                        PUSHER_CHANNELS.SALTOGRAM_INBOX(userId),
                        PUSHER_EVENTS_DM.INBOX_UPDATE,
                        {
                            direction: "read",
                            partnerId: otherUserId,
                        }
                    ),
                ]);

                for (const result of results) {
                    if (result.status === "rejected") {
                        console.error("[Pusher] Error triggering read receipt:", result.reason);
                    }
                }
            }

            return { success: true, readCount: updated.length };
        },
    }),
};
