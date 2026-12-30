import { client as db } from "@/db/client";
import { TwitchProcessedEventsTable } from "@/db/schema";
import { SALTO_BROADCASTER_ID } from "@/config";
import { and, eq, gte, inArray, lt, ne, notLike, sql } from "drizzle-orm";
import { getLinkedAccountByProviderId } from "@/lib/linked-accounts";
import { decrypt } from "@/lib/linked-accounts";
import { TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET } from "astro:env/server";
import { type WrappedChannelStats, type WrappedStats } from "@/lib/wrapped";

export type WrappedUserStats = WrappedStats;

const EMPTY: WrappedUserStats = {
  eventsByType: {},
  chatMessages: null,
  totalChannelMessages: null,
  uniqueChatters: null,
  subMonths: null,
  bits: null,
  channel: null,
};

const SUB_EVENT_TYPES = [
  "channel.subscribe",
  "channel.subscription",
  "channel.subscription.message",
  "channel.chat.notification",
];

function yearWindow(year: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

function parseEventData(raw: string | null): Record<string, any> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, any>) : null;
  } catch {
    return null;
  }
}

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
    const account = await getLinkedAccountByProviderId("twitch", SALTO_BROADCASTER_ID);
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

/** Bits del año enviados por un usuario (leaderboard de Helix, token del canal). */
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

/** Seguidores totales del canal (Helix /channels/followers). Requiere token. */
async function getTotalFollowers(): Promise<number | null> {
  const token = await getChannelAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(
      `https://api.twitch.tv/helix/channels/followers?broadcaster_id=${encodeURIComponent(SALTO_BROADCASTER_ID)}&first=1`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Client-Id": TWITCH_CLIENT_ID,
        },
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { total?: number };
    return typeof json.total === "number" ? json.total : null;
  } catch {
    return null;
  }
}

/* ── Agregados del canal (corte del streamer) ── */

/** Conteo por tipo de evento del canal en la ventana, sin ruido de user/*. */
async function getChannelEventCounts(start: Date, end: Date): Promise<Record<string, number>> {
  const rows = await db
    .select({
      eventType: TwitchProcessedEventsTable.eventType,
      count: sql<number>`count(*)::int`,
    })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
        notLike(TwitchProcessedEventsTable.eventType, "user.%"),
        ne(TwitchProcessedEventsTable.eventType, "channel.subscription.end"),
      ),
    )
    .groupBy(TwitchProcessedEventsTable.eventType);
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.eventType] = Number(r.count);
  return counts;
}

/** Bits sumados de los eventos channel.cheer en la ventana (todo el canal). */
async function getChannelBitsReceived(start: Date, end: Date): Promise<number | null> {
  const rows = await db
    .select({ eventData: TwitchProcessedEventsTable.eventData })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        eq(TwitchProcessedEventsTable.eventType, "channel.cheer"),
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
      ),
    );
  let total = 0;
  let found = false;
  for (const r of rows) {
    const e = parseEventData(r.eventData);
    const bits = e && Number(e.bits);
    if (Number.isFinite(bits) && bits > 0) {
      total += bits;
      found = true;
    }
  }
  return found ? total : null;
}

/** Bits de un usuario sumados de sus propios eventos channel.cheer. */
async function getUserBitsFromEvents(
  numericTwitchId: number,
  start: Date,
  end: Date,
): Promise<number | null> {
  const rows = await db
    .select({ eventData: TwitchProcessedEventsTable.eventData })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        eq(TwitchProcessedEventsTable.eventType, "channel.cheer"),
        eq(TwitchProcessedEventsTable.userId, numericTwitchId),
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
      ),
    );
  let total = 0;
  let found = false;
  for (const r of rows) {
    const e = parseEventData(r.eventData);
    const bits = e && Number(e.bits);
    if (Number.isFinite(bits) && bits > 0) {
      total += bits;
      found = true;
    }
  }
  return found ? total : null;
}

/** Suma un campo numérico del payload de un tipo de evento en la ventana. */
async function getSumEventField(
  eventType: string,
  start: Date,
  end: Date,
  field: string,
): Promise<number | null> {
  const rows = await db
    .select({ eventData: TwitchProcessedEventsTable.eventData })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        eq(TwitchProcessedEventsTable.eventType, eventType),
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
      ),
    );

  let total = 0;
  let found = false;
  for (const r of rows) {
    const e = parseEventData(r.eventData);
    const v = e && Number(e[field]);
    if (Number.isFinite(v) && v > 0) {
      total += v;
      found = true;
    }
  }
  return found ? total : null;
}

/** Horas en vivo: por cada stream.offline, processedAt menos el started_at del stream. */
async function getStreamHours(start: Date, end: Date): Promise<number | null> {
  const rows = await db
    .select({
      eventData: TwitchProcessedEventsTable.eventData,
      processedAt: TwitchProcessedEventsTable.processedAt,
    })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        eq(TwitchProcessedEventsTable.eventType, "stream.offline"),
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
      ),
    );

  let totalMs = 0;
  let found = false;
  for (const r of rows) {
    const e = parseEventData(r.eventData);
    const startedAt = e?.started_at ? new Date(e.started_at).getTime() : NaN;
    const endedAt = new Date(r.processedAt).getTime();
    if (Number.isFinite(startedAt) && Number.isFinite(endedAt) && endedAt > startedAt) {
      totalMs += endedAt - startedAt;
      found = true;
    }
  }
  return found ? Math.round(totalMs / 3_600_000) : null;
}

/** Nivel máximo de hype train y metas alcanzadas, desde los payloads de cierre. */
async function getHypeAndGoals(
  start: Date,
  end: Date,
): Promise<{ maxHypeLevel: number | null; goalsAchieved: number | null }> {
  const [hypeRows, goalRows] = await Promise.all([
    db
      .select({ eventData: TwitchProcessedEventsTable.eventData })
      .from(TwitchProcessedEventsTable)
      .where(
        and(
          eq(TwitchProcessedEventsTable.eventType, "channel.hype_train.end"),
          gte(TwitchProcessedEventsTable.processedAt, start),
          lt(TwitchProcessedEventsTable.processedAt, end),
        ),
      ),
    db
      .select({ eventData: TwitchProcessedEventsTable.eventData })
      .from(TwitchProcessedEventsTable)
      .where(
        and(
          eq(TwitchProcessedEventsTable.eventType, "channel.goal.end"),
          gte(TwitchProcessedEventsTable.processedAt, start),
          lt(TwitchProcessedEventsTable.processedAt, end),
        ),
      ),
  ]);

  let maxLevel = 0;
  for (const r of hypeRows) {
    const level = Number(parseEventData(r.eventData)?.level);
    if (Number.isFinite(level) && level > maxLevel) maxLevel = level;
  }

  let achieved = 0;
  let goalsFound = false;
  for (const r of goalRows) {
    goalsFound = true;
    if (parseEventData(r.eventData)?.is_achieved === true) achieved++;
  }

  return {
    maxHypeLevel: maxLevel > 0 ? maxLevel : null,
    goalsAchieved: goalsFound ? achieved : null,
  };
}

/** Subs regaladas en el año (chat notification: sub_gift / community_sub_gift). */
async function getGiftedSubs(start: Date, end: Date): Promise<number | null> {
  const rows = await db
    .select({ eventData: TwitchProcessedEventsTable.eventData })
    .from(TwitchProcessedEventsTable)
    .where(
      and(
        eq(TwitchProcessedEventsTable.eventType, "channel.chat.notification"),
        gte(TwitchProcessedEventsTable.processedAt, start),
        lt(TwitchProcessedEventsTable.processedAt, end),
      ),
    );
  let gifted = 0;
  let found = false;
  for (const r of rows) {
    const e = parseEventData(r.eventData);
    const notice = e?.notice_type ?? e?.message?.notice_type;
    if (notice === "sub_gift") {
      const months = Number(e?.duration_months);
      gifted += Number.isFinite(months) && months > 0 ? months : 1;
      found = true;
    } else if (notice === "community_sub_gift") {
      const count = Number(e?.mass_gift_count);
      gifted += Number.isFinite(count) && count > 0 ? count : 1;
      found = true;
    }
  }
  return found ? gifted : null;
}

/**
 * Stats del Wrapped: métricas personales del usuario y, cuando es el corte
 * del streamer (`includeChannel`), los agregados del canal del año.
 */
export async function getWrappedUserStats(
  twitchId: string | null,
  username: string | null,
  year: number,
  opts?: { includeChannel?: boolean },
): Promise<WrappedUserStats> {
  const result: WrappedUserStats = { ...EMPTY, eventsByType: {}, channel: null };
  const { start, end } = yearWindow(year);

  // 1) Eventos propios procesados (follows, subs, cheers, raids, etc.)
  const numericTwitchId = twitchId ? Number(twitchId) : null;

  if (numericTwitchId && !Number.isNaN(numericTwitchId)) {
    try {
      const rows = await db
        .select({
          eventType: TwitchProcessedEventsTable.eventType,
          count: sql<number>`count(*)::int`,
        })
        .from(TwitchProcessedEventsTable)
        .where(
          and(
            eq(TwitchProcessedEventsTable.userId, numericTwitchId),
            // Las revocaciones de autorización no son un logro del usuario: fuera.
            ne(TwitchProcessedEventsTable.eventType, "user.authorization.revoke"),
            gte(TwitchProcessedEventsTable.processedAt, start),
            lt(TwitchProcessedEventsTable.processedAt, end),
          ),
        )
        .groupBy(TwitchProcessedEventsTable.eventType);

      for (const r of rows) {
        result.eventsByType[r.eventType] = Number(r.count);
      }

      // Meses suscritos: el máximo de cumulative_months visto en el año
      // (Twitch reporta los meses totales acumulados en cada evento de
      // suscripción; sumarlos inflaría el número).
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

      let maxMonths = 0;
      let foundMonths = false;
      for (const r of subRows) {
        const m = extractMonths(parseEventData(r.eventData));
        if (m > 0) {
          if (m > maxMonths) maxMonths = m;
          foundMonths = true;
        }
      }
      if (foundMonths) result.subMonths = maxMonths;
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

  // 3) Bits del año: leaderboard de Helix si el usuario no es el anfitrión
  //    (el leaderboard es de quien envía bits, no de quien los recibe);
  //    fallback a la suma de sus propios eventos channel.cheer.
  if (opts?.includeChannel) {
    result.bits = numericTwitchId
      ? await getUserBitsFromEvents(numericTwitchId, start, end)
      : null;
  } else {
    const leaderboardBits = await getBitsForUser(username, year);
    if (leaderboardBits !== null) {
      result.bits = leaderboardBits;
    } else if (numericTwitchId) {
      result.bits = await getUserBitsFromEvents(numericTwitchId, start, end);
    }
  }

  // 4) Corte del streamer: agregados del canal del año (todos los usuarios).
  if (opts?.includeChannel) {
    const channel: WrappedChannelStats = {
      newFollowers: null,
      totalFollowers: null,
      newSubs: null,
      resubs: null,
      giftedSubs: null,
      cheers: null,
      bitsReceived: null,
      raids: null,
      raidViewers: null,
      streams: null,
      streamHours: null,
      hypeTrains: null,
      hypeTrainMaxLevel: null,
      polls: null,
      predictions: null,
      goalsAchieved: null,
      pointRedemptions: null,
      totalChannelMessages: result.totalChannelMessages,
      uniqueChatters: result.uniqueChatters,
    };

    try {
      const counts = await getChannelEventCounts(start, end);
      const follows = counts["channel.follow"] ?? 0;
      const subs =
        (counts["channel.subscribe"] ?? 0) + (counts["channel.subscription"] ?? 0);
      const resubs = counts["channel.subscription.message"] ?? 0;
      const cheers = counts["channel.cheer"] ?? 0;
      const raids = counts["channel.raid"] ?? 0;
      if (follows > 0) channel.newFollowers = follows;
      if (subs > 0) channel.newSubs = subs;
      if (resubs > 0) channel.resubs = resubs;
      if (cheers > 0) channel.cheers = cheers;
      if (raids > 0) channel.raids = raids;

      const streams = counts["stream.online"] ?? 0;
      const hypeTrains = counts["channel.hype_train.begin"] ?? 0;
      const polls = counts["channel.poll.begin"] ?? 0;
      const predictions = counts["channel.prediction.begin"] ?? 0;
      const redemptions = counts["channel.channel_points_custom_reward_redemption.add"] ?? 0;
      if (streams > 0) channel.streams = streams;
      if (hypeTrains > 0) channel.hypeTrains = hypeTrains;
      if (polls > 0) channel.polls = polls;
      if (predictions > 0) channel.predictions = predictions;
      if (redemptions > 0) channel.pointRedemptions = redemptions;

      const [gifted, bitsReceived, raidViewers, streamHours, hypeGoals] = await Promise.all([
        getGiftedSubs(start, end),
        getChannelBitsReceived(start, end),
        getSumEventField("channel.raid", start, end, "viewers"),
        getStreamHours(start, end),
        getHypeAndGoals(start, end),
      ]);
      if (gifted !== null) channel.giftedSubs = gifted;
      if (bitsReceived !== null) channel.bitsReceived = bitsReceived;
      if (raidViewers !== null) channel.raidViewers = raidViewers;
      if (streamHours !== null) channel.streamHours = streamHours;
      if (hypeGoals.maxHypeLevel !== null) channel.hypeTrainMaxLevel = hypeGoals.maxHypeLevel;
      if (hypeGoals.goalsAchieved !== null) channel.goalsAchieved = hypeGoals.goalsAchieved;
    } catch {
      // sin agregados: mostramos lo que sí tengamos (Helix / StreamElements)
    }

    const totalFollowers = await getTotalFollowers();
    if (totalFollowers !== null) channel.totalFollowers = totalFollowers;

    result.channel = channel;
  }

  return result;
}
