import { SALTO_BROADCASTER_ID } from "@/config";
import { getAppAccessToken } from "@/utils/twitch-app-token";
import { TWITCH_CLIENT_ID } from "astro:env/server";
import cacheService from "@/services/cache";

const emotesCache = cacheService.create();

export interface ChannelEmote {
  id: string;
  name: string;
  url: string;
}

/**
 * Emotes del canal vía Helix (`GET /helix/chat/emotes?broadcaster_id=...`).
 * Usa app token (no requiere scopes del canal). Cache 12 h en Redis.
 * Nunca lanza: si Twitch falla, devuelve [] y la experiencia sigue sin emotes.
 */
export async function getChannelEmotes(limit = 36): Promise<ChannelEmote[]> {
  const broadcasterId = SALTO_BROADCASTER_ID;
  const cacheKey = `twitch:channel-emotes:v1:${broadcasterId}:${limit}`;
  try {
    const cached = await emotesCache.get<ChannelEmote[]>(cacheKey);
    if (cached && cached.length > 0) return cached;

    const token = await getAppAccessToken();
    console.log("[twitch-emotes] broadcaster", broadcasterId, "token", Boolean(token));
    const res = await fetch(
      `https://api.twitch.tv/helix/chat/emotes?broadcaster_id=${encodeURIComponent(broadcasterId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Client-Id": TWITCH_CLIENT_ID,
        },
      },
    );
    if (!res.ok) {
      console.warn("[twitch-emotes] Helix status", res.status, await res.text().catch(() => ""));
      return [];
    }

    const json = (await res.json()) as {
      data?: {
        id: string;
        name: string;
        images?: { url_1x?: string; url_2x?: string; url_4x?: string };
      }[];
    };
    console.log("[twitch-emotes] data length", json.data?.length ?? 0, "error", (json as any).message);

    const emotes = (json.data ?? [])
      .map((e) => ({
        id: e.id,
        name: e.name,
        url: e.images?.url_2x || e.images?.url_1x || "",
      }))
      .filter((e) => e.url && e.name)
      .slice(0, limit);

    if (emotes.length > 0) {
      await emotesCache.set(cacheKey, emotes, 12 * 60 * 60);
    }
    return emotes;
  } catch (e) {
    console.error("[twitch-emotes] exception:", e);
    return [];
  }
}
