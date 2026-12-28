import { client as db } from "@/db/client";
import { TwitchProcessedEventsTable } from "@/db/schema";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getLinkedAccountByProviderId } from "@/lib/linked-accounts";
import { decrypt } from "@/lib/linked-accounts";
import { TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET } from "astro:env/server";
import { type WrappedStats } from "@/lib/wrapped";

export type WrappedUserStats = WrappedStats;

const EMPTY: WrappedUserStats = {
  eventsByType: {},
  chatMessages: null,
  totalChannelMessages: null,
  uniqueChatters: null,
  subMonths: null,
  bits: null,
};

const SUB_EVENT_TYPES = [
  "channel.subscribe",
  "channel.subscription",
  "channel.subscription.message",
  "channel.chat.notification",
];

function extractMonths(eventData: unknown): number {
  if (!eventData || typeof eventData !== "object") return 0;
  const e = eventData as Record<string, any>;
  if (typeof e.cumulative_months === "number") return e.cumulative_months;
  if (e.resub && typeof e.resub.cumulative_months === "number") return e.resub.cumulative_months;
  if (typeof e.months === "number") return e.months;
  if (e.notice_type === "sub" || e.notice_type === "sub_gift") return 1;
  if (e.sub_gift && typeof e.sub_gift.duration_months === "number") return e.sub_gift.duration_months;
  return 0;
}

async function getChannelAccessToken(): Promise<string | null> {
  try {
    const account = await getLinkedAccountByProviderId("twitch", "238809411");
    if (!account?.refreshToken) return null;
    const refreshToken = decrypt(account.refreshToken);
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: TWITCH_CLIENT_ID,
        client_secret: TWITCH_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string };
    return json.access_token ?? null;
  } catch {
    return null;
  }
}

async function getBitsForUser(username: string | null, year: number): Promise<number | null> {
  if (!username) return null;
  const token = await getChannelAccessToken();
  if (!token) return null;
  try {
    const startedAt = `${year}-01-01T00:00:00Z`;
    const res = await fetch(
      `https://api.twitch.tv/helix/bits/leaderboard?period=year&started_at=${encodeURIComponent(startedAt)}&first=100`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Client-Id": TWITCH_CLIENT_ID,
        },
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { user_login?: string; score?: number }[] };
    const found = json.data?.find(
      (e) => e.user_login?.toLowerCase() === username.toLowerCase(),
    );
    return typeof found?.score === "number" ? found.score : null;
  } catch {
    return null;
  }
}

export async function getWrappedUserStats(
  twitchId: string | null,
  username: string | null,
  year: number,
): Promise<WrappedUserStats> {
  const result: WrappedUserStats = { ...EMPTY, eventsByType: {} };

  // 1) Eventos propios procesados (follows, subs, cheers, raids, etc.)
  const numericTwitchId = twitchId ? Number(twitchId) : null;
  console.log("[wrapped-stats] twitchId:", twitchId, "-> numeric:", numericTwitchId, "username:", username, "year:", year);

  if (numericTwitchId && !Number.isNaN(numericTwitchId)) {
    try {
      const start = new Date(Date.UTC(year, 0, 1));
      const end = new Date(Date.UTC(year + 1, 0, 1));
      const rows = await db
        .select({
          eventType: TwitchProcessedEventsTable.eventType,
          count: sql<number>`count(*)::int`,
        })
        .from(TwitchProcessedEventsTable)
        .where(
          and(
            eq(TwitchProcessedEventsTable.userId, numericTwitchId),
            gte(TwitchProcessedEventsTable.processedAt, start),
            lt(TwitchProcessedEventsTable.processedAt, end),
          ),
        )
        .groupBy(TwitchProcessedEventsTable.eventType);

      console.log("[wrapped-stats] eventos encontrados:", rows.length, Object.fromEntries(rows.map((r) => [r.eventType, Number(r.count)])));

      for (const r of rows) {
        result.eventsByType[r.eventType] = Number(r.count);
      }

      // Meses suscritos: sumar cumulative_months de los eventos de suscripción.
      const subRows = await db
        .select({ eventData: TwitchProcessedEventsTable.eventData })
        .from(TwitchProcessedEventsTable)
        .where(
          and(
            eq(TwitchProcessedEventsTable.userId, numericTwitchId),
            inArray(TwitchProcessedEventsTable.eventType, SUB_EVENT_TYPES),
            gte(TwitchProcessedEventsTable.processedAt, start),
            lt(TwitchProcessedEventsTable.processedAt, end),
          ),
        );

      let totalMonths = 0;
      let found = false;
      for (const r of subRows) {
        let parsed: unknown = null;
        try {
          parsed = r.eventData ? JSON.parse(r.eventData) : null;
        } catch {
          parsed = null;
        }
        const m = extractMonths(parsed);
        if (m > 0) {
          totalMonths += m;
          found = true;
        }
      }
      if (found) result.subMonths = totalMonths;
    } catch {
      // sin datos: seguimos con el resto
    }
  }

  // 2) StreamElements chatstats (top 100 chatters + totales del canal)
  try {
    const res = await fetch(
      "https://api.streamelements.com/kappa/v2/chatstats/saltouruguayserver/stats?limit=100",
    );
    if (res.ok) {
      const json = (await res.json()) as {
        totalMessages?: number;
        uniqueChatters?: number;
        chatters?: { name: string; amount: number }[];
      };
      if (typeof json.totalMessages === "number") result.totalChannelMessages = json.totalMessages;
      if (typeof json.uniqueChatters === "number") result.uniqueChatters = json.uniqueChatters;
      if (username && Array.isArray(json.chatters)) {
        const found = json.chatters.find(
          (c) => c.name?.toLowerCase() === username.toLowerCase(),
        );
        if (found) result.chatMessages = found.amount;
      }
    }
  } catch {
    // SE caído: seguimos sin chatstats
  }

  // 3) Bits del año (Helix bits leaderboard, requiere token del canal)
  result.bits = await getBitsForUser(username, year);

  return result;
}
