import { pusher } from "@/utils/pusher";
import { PUSHER_CHANNELS_RULETA } from "@/consts/pusher";
import { client } from "@/db/client";
import { RuletaLocaGameSessionsTable } from "@/db/schema";
import { CongaGameRoomsTable } from "@/db/schema";
import { sql, eq } from "drizzle-orm";
import type { Session } from "@auth/core/types";
import type { APIContext } from "astro";
import { getSession } from "auth-astro/server";

const RULETA_PREFIX = "presence-ruleta-";
const ALBUM_PREFIX = "private-album-";
const CONGA_PREFIX = "presence-conga-";
const SALTOGRAM_DM_REGEX = /^private-saltogram-dm-(\d+)-(\d+)$/;
const SALTOGRAM_INBOX_PREFIX = "private-saltogram-inbox-";

export const POST = async ({ params, request }: APIContext) => {
    const session = await getSession(request) as Session;

    if (!session || !session.user) {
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
        const userId = parseInt(session.user.id);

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
        const userId = parseInt(session.user.id);
        const [existing] = await client
            .select({ id: CongaGameRoomsTable.id })
            .from(CongaGameRoomsTable)
            .where(sql`${CongaGameRoomsTable.roomCode} = ${roomCode} AND ${userId} = ANY(${CongaGameRoomsTable.playerIds}::int[])`)
            .execute();

        if (!existing) {
            return new Response("Forbidden: not a room member", { status: 403 });
        }
    }

    // Validate private-album-* channel ownership (only the owner can subscribe)
    if (channelName.startsWith(ALBUM_PREFIX)) {
        const ownerId = channelName.slice(ALBUM_PREFIX.length);
        if (ownerId !== String(session.user.id)) {
            return new Response("Forbidden: not your album channel", {
                status: 403,
            });
        }
    }

    // Validate private-saltogram-dm-{a}-{b} channel membership (participants only)
    const dmMatch = channelName.match(SALTOGRAM_DM_REGEX);
    if (dmMatch) {
        const currentId = String(session.user.id);
        if (dmMatch[1] !== currentId && dmMatch[2] !== currentId) {
            return new Response("Forbidden: not a participant of this conversation", {
                status: 403,
            });
        }
    }

    // Validate private-saltogram-inbox-{userId} channel ownership
    if (channelName.startsWith(SALTOGRAM_INBOX_PREFIX)) {
        const ownerId = channelName.slice(SALTOGRAM_INBOX_PREFIX.length);
        if (ownerId !== String(session.user.id)) {
            return new Response("Forbidden: not your inbox channel", {
                status: 403,
            });
        }
    }

    const auth = pusher.authorizeChannel(socketId, channelName, {
        user_id: String(session.user.id),
        user_info: {
            id: session.user.id,
            username: session.user.username,
            name: session.user.name || session.user.username,
            avatar: session.user.image,
            admin: session.user.isAdmin,
            playerNumber: session.user.streamerWarsPlayerNumber,
        },
    });

    return new Response(JSON.stringify(auth), {
        headers: {
            "Content-Type": "application/json",
        },
    });
}
