import { pusher } from "@/utils/pusher";
import { PUSHER_CHANNELS_RULETA } from "@/consts/pusher";
import { client } from "@/db/client";
import { RuletaLocaGameSessionsTable, UsersTable } from "@/db/schema";
import { CongaGameRoomsTable } from "@/db/schema";
import { PetDuoMatchesTable } from "@/db/schema";
import { sql, eq, desc } from "drizzle-orm";
import type { Session } from "@auth/core/types";
import type { APIContext } from "astro";
import { getSession } from "auth-astro/server";
import { getActivityUserId } from "@/lib/discord-activity";

const RULETA_PREFIX = "presence-ruleta-";
const ALBUM_PREFIX = "private-album-";
const CONGA_PREFIX = "presence-conga-";
const DUO_PREFIX = "presence-duo-";
const SALTOGRAM_DM_REGEX = /^private-saltogram-dm-(\d+)-(\d+)$/;
const SALTOGRAM_INBOX_PREFIX = "private-saltogram-inbox-";

export const POST = async ({ params, request, cookies }: APIContext) => {
    const session = await getSession(request) as Session | null;

    // Sesión de Twitch o sesión puente de la Discord Activity (cookie firmada)
    const activityUserId = session?.user?.id ? null : await getActivityUserId(cookies);
    const userId = session?.user?.id ? parseInt(String(session.user.id)) : activityUserId;

    if (!userId) {
        return new Response("Unauthorized", {
            status: 401,
        });
    }

    const form = await request.formData();

    const socketId = form.get("socket_id") as string;
    const channelName = form.get("channel_name") as string;

    // Validate presence-ruleta-* channel membership
    if (channelName.startsWith(RULETA_PREFIX)) {
        const roomCode = channelName.slice(RULETA_PREFIX.length);

        const [existing] = await client
            .select({ id: RuletaLocaGameSessionsTable.id })
            .from(RuletaLocaGameSessionsTable)
            .where(
                sql`${RuletaLocaGameSessionsTable.roomCode} = ${roomCode} AND ${userId} = ANY(${RuletaLocaGameSessionsTable.playerIds}::int[])`
            )
            .execute();

        if (!existing) {
            return new Response("Forbidden: not a room member", {
                status: 403,
            });
        }
    }

    if (channelName.startsWith(CONGA_PREFIX)) {
        const roomCode = channelName.slice(CONGA_PREFIX.length);
        const [existing] = await client
            .select({ id: CongaGameRoomsTable.id })
            .from(CongaGameRoomsTable)
            .where(sql`${CongaGameRoomsTable.roomCode} = ${roomCode} AND ${userId} = ANY(${CongaGameRoomsTable.playerIds}::int[])`)
            .execute();

        if (!existing) {
            return new Response("Forbidden: not a room member", { status: 403 });
        }
    }

    // Validate presence-duo-* membership (player in a match for that Discord instance)
    if (channelName.startsWith(DUO_PREFIX)) {
        const instanceId = channelName.slice(DUO_PREFIX.length);
        const [existing] = await client
            .select({ id: PetDuoMatchesTable.id })
            .from(PetDuoMatchesTable)
            .where(
                sql`${PetDuoMatchesTable.instanceId} = ${instanceId} AND (${userId} = ${PetDuoMatchesTable.player1Id} OR ${userId} = ${PetDuoMatchesTable.player2Id})`
            )
            .orderBy(desc(PetDuoMatchesTable.id))
            .limit(1)
            .execute();

        if (!existing) {
            return new Response("Forbidden: not a duo match player", { status: 403 });
        }
    }

    // Validate private-album-* channel ownership (only the owner can subscribe)
    if (channelName.startsWith(ALBUM_PREFIX)) {
        const ownerId = channelName.slice(ALBUM_PREFIX.length);
        if (ownerId !== String(userId)) {
            return new Response("Forbidden: not your album channel", {
                status: 403,
            });
        }
    }

    // Validate private-saltogram-dm-{a}-{b} channel membership (participants only)
    const dmMatch = channelName.match(SALTOGRAM_DM_REGEX);
    if (dmMatch) {
        const currentId = String(userId);
        if (dmMatch[1] !== currentId && dmMatch[2] !== currentId) {
            return new Response("Forbidden: not a participant of this conversation", {
                status: 403,
            });
        }
    }

    // Validate private-saltogram-inbox-{userId} channel ownership
    if (channelName.startsWith(SALTOGRAM_INBOX_PREFIX)) {
        const ownerId = channelName.slice(SALTOGRAM_INBOX_PREFIX.length);
        if (ownerId !== String(userId)) {
            return new Response("Forbidden: not your inbox channel", {
                status: 403,
            });
        }
    }

    let userInfo: Record<string, unknown>;
    if (session?.user) {
        userInfo = {
            id: session.user.id,
            username: session.user.username,
            name: session.user.name || session.user.username,
            avatar: session.user.image,
            admin: session.user.isAdmin,
            playerNumber: session.user.streamerWarsPlayerNumber,
        };
    } else {
        const dbUser = await client.query.UsersTable.findFirst({
            where: eq(UsersTable.id, userId),
            columns: { username: true, displayName: true, avatar: true, admin: true },
        });
        userInfo = {
            id: userId,
            username: dbUser?.username,
            name: dbUser?.displayName || dbUser?.username,
            avatar: dbUser?.avatar ?? undefined,
            admin: dbUser?.admin ?? false,
        };
    }

    const auth = pusher.authorizeChannel(socketId, channelName, {
        user_id: String(userId),
        user_info: userInfo,
    });

    return new Response(JSON.stringify(auth), {
        headers: {
            "Content-Type": "application/json",
        },
    });
}
