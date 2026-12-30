import { SALTO_BROADCASTER_ID } from "@/config";
import { appApiClient } from "@/lib/Twitch";
import { TWITCH_CLIENT_ID } from "astro:env/server";
import { getAppAccessToken } from "@/utils/twitch-app-token";
import cacheService from "@/services/cache";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_PAGES_PER_WINDOW = 3;
const LIVE_TTL_SECONDS = 60;
const UPCOMING_TTL_SECONDS = 60 * 60;
const FINISHED_TTL_SECONDS = 7 * 24 * 60 * 60;

const clipsCache = cacheService.create();

export type EventClip = {
  id: string;
  slug: string;
  title: string;
  thumbnailUrl: string;
  url: string;
  creatorName: string;
  viewCount: number;
  durationSeconds: number;
  createdAt: string;
};

// En desarrollo se usa el canal de prueba, igual que en LiveStream.astro.
const getBroadcasterId = () =>
  SALTO_BROADCASTER_ID;

async function fetchWindow(
  broadcasterId: string,
  from: Date,
  to: Date,
): Promise<EventClip[]> {
  const paginator = appApiClient.clips.getClipsForBroadcasterPaginated(
    broadcasterId,
    {
      startDate: from.toISOString(),
      endDate: to.toISOString(),
    },
  );

  const clips: EventClip[] = [];

  for (let page = 0; page < MAX_PAGES_PER_WINDOW; page++) {
    const batch = await paginator.getNext();

    clips.push(
      ...batch.map((clip) => ({
        id: clip.id,
        // El embed de Twitch necesita el slug (último segmento de la URL),
        // no el ID numérico de la API.
        slug: clip.url.split("/").pop()?.split("?")[0] ?? clip.id,
        title: clip.title,
        thumbnailUrl: clip.thumbnailUrl,
        url: clip.url,
        creatorName: clip.creatorDisplayName,
        viewCount: clip.views,
        durationSeconds: clip.duration,
        createdAt: clip.creationDate.toISOString(),
      })),
    );

    if (batch.length < 100) break;
  }

  return clips;
}

/**
 * Devuelve los clips del canal principal dentro de las 24 horas anteriores y
 * posteriores al inicio del evento. El resultado se guarda en Redis: mientras
 * la ventana sigue abierta se renueva rápido; una vez cerrada se congela.
 */
export async function getEventClips(
  eventId: number,
  startDate: Date,
): Promise<EventClip[]> {
  const broadcasterId = getBroadcasterId();
  const cacheKey = `twitch:event-clips:v2:${eventId}:${broadcasterId}`;

  const cached = await clipsCache.get<EventClip[]>(cacheKey);
  if (cached) return cached;

  const start = startDate.getTime();
  const windows = [
    { from: new Date(start - WINDOW_MS), to: startDate },
    { from: startDate, to: new Date(start + WINDOW_MS) },
  ];

  const results = await Promise.allSettled(
    windows.map((window) => fetchWindow(broadcasterId, window.from, window.to)),
  );

  const uniqueClips = new Map<string, EventClip>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const clip of result.value) uniqueClips.set(clip.id, clip);
  }

  const clips = [...uniqueClips.values()].sort(
    (a, b) => b.viewCount - a.viewCount,
  );

  // Si falló alguna ventana no persistimos un resultado incompleto.
  const allWindowsSucceeded = results.every(
    (result) => result.status === "fulfilled",
  );
  if (!allWindowsSucceeded) {
    console.warn(`[event-clips] Ventana incompleta para el evento ${eventId}`);
  }
  if (allWindowsSucceeded) {
    const now = Date.now();
    const ttl =
      now < start - WINDOW_MS
        ? UPCOMING_TTL_SECONDS
        : now <= start + WINDOW_MS
          ? LIVE_TTL_SECONDS
          : FINISHED_TTL_SECONDS;

    await clipsCache.set(cacheKey, clips, ttl);
  }

  return clips;
}

/** Clips recientes del canal (para Wrapped). Cache corta, mejor esfuerzo. */
export async function getRecentClips(windowHours = 72, limit = 8): Promise<EventClip[]> {
  const broadcasterId = getBroadcasterId();
  const cacheKey = `twitch:wrapped-clips:v1:${broadcasterId}:${windowHours}`;
  try {
    const cached = await clipsCache.get<EventClip[]>(cacheKey);
    if (cached) return cached;

    const now = Date.now();
    const clips = await fetchWindow(
      broadcasterId,
      new Date(now - windowHours * 60 * 60 * 1000),
      new Date(now),
    );
    const top = clips.sort((a, b) => b.viewCount - a.viewCount).slice(0, limit);
    await clipsCache.set(cacheKey, top, 5 * 60);
    return top;
  } catch {
    return [];
  }
}

/**
 * Clips de todo un año (Wrapped): ventanas mensuales del canal, cache 24 h.
 * La API de Twitch no expone un MP4; ver getClipVideoUrl para eso.
 */
export async function getWrappedClips(year: number, limit = 12): Promise<EventClip[]> {
  const broadcasterId = getBroadcasterId();
  const cacheKey = `twitch:wrapped-clips:year:${broadcasterId}:${year}`;
  try {
    const cached = await clipsCache.get<EventClip[]>(cacheKey);
    if (cached) return cached;

    const now = Date.now();
    const startOfYear = Date.UTC(year, 0, 1);
    const end = Math.min(now, Date.UTC(year, 11, 31, 23, 59, 59));
    if (end <= startOfYear) return [];

    const windows: { from: Date; to: Date }[] = [];
    for (let t = startOfYear; t < end; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
      windows.push({ from: new Date(t), to: new Date(Math.min(Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1) - 1, end)) });
    }

    const results = await Promise.allSettled(
      windows.map((w) => fetchWindow(broadcasterId, w.from, w.to)),
    );
    const byId = new Map<string, EventClip>();
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      for (const clip of r.value) byId.set(clip.id, clip);
    }
    const top = [...byId.values()].sort((a, b) => b.viewCount - a.viewCount).slice(0, limit);
    await clipsCache.set(cacheKey, top, 24 * 60 * 60);
    return top;
  } catch {
    return [];
  }
}

/**
 * URLs de descarga oficiales de Twitch (`GET /helix/clips/downloads`):
 * landscape + portrait, pensadas justo para autoplay en <video> propio.
 * Links temporarios (cache 6 h). Requiere que la cuenta del canal haya
 * autorizado a la app con `channel:manage:clips` (scope en
 * EXTENDED_TWITCH_SCOPES + re-autorizar en /auth/twitch/streamer-connect).
 * Devuelve slug → mejor URL (portrait > landscape). Nunca lanza.
 */
export async function getClipsDownloadUrls(slugs: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const ids = [...new Set(slugs.filter(Boolean))].slice(0, 10);
  if (ids.length === 0) return result;
  const broadcasterId = getBroadcasterId();

  const missing: string[] = [];
  for (const slug of ids) {
    const cached = await clipsCache.get<string>(`twitch:clip-dl:v1:${slug}`);
    if (cached) result.set(slug, cached);
    else missing.push(slug);
  }
  if (missing.length === 0) return result;

  try {
    const token = await getAppAccessToken();
    const params = new URLSearchParams({
      editor_id: broadcasterId,
      broadcaster_id: broadcasterId,
    });
    for (const slug of missing) params.append("clip_id", slug);

    const res = await fetch(`https://api.twitch.tv/helix/clips/downloads?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Client-Id": TWITCH_CLIENT_ID,
      },
    });
    if (!res.ok) return result;

    const json = (await res.json()) as {
      data?: { clip_id: string; landscape_download_url: string | null; portrait_download_url: string | null }[];
    };
    for (const item of json.data ?? []) {
      const url = item.portrait_download_url ?? item.landscape_download_url;
      if (url) {
        result.set(item.clip_id, url);
        await clipsCache.set(`twitch:clip-dl:v1:${item.clip_id}`, url, 6 * 60 * 60);
      }
    }
    return result;
  } catch {
    return result;
  }
}

/**
 * MP4 vía GraphQL público de Twitch (la misma ruta que usa yt-dlp):
 * persisted query `ShareClipRenderStatus` → playbackAccessToken + assets
 * landscape/portrait con `videoQualities[].sourceURL`. Sin OAuth ni scopes:
 * funciona para cualquier clip público. El token caduca rápido (cache 1 h).
 * Nunca lanza. Verificado en vivo contra gql.twitch.tv.
 */
const TWITCH_WEB_CLIENT_ID = "ue6666qo983tsx6so1t0vnawi233wa";
const SHARE_CLIP_HASH = "2db6a3b20eabf510bd3cf465ae2408834b59eb6b8af89ca73ab1486cacecfb63";

export async function getClipsVideoUrlsGraphql(slugs: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const ids = [...new Set(slugs.filter((s) => s && /^[\w-]+$/.test(s)))].slice(0, 10);
  if (ids.length === 0) return result;

  const missing: string[] = [];
  for (const slug of ids) {
    const cached = await clipsCache.get<string>(`twitch:clip-gql:v1:${slug}`);
    if (cached) result.set(slug, cached);
    else missing.push(slug);
  }
  if (missing.length === 0) return result;

  try {
    const ops = missing.map((slug) => ({
      operationName: "ShareClipRenderStatus",
      variables: { slug },
      extensions: { persistedQuery: { version: 1, sha256Hash: SHARE_CLIP_HASH } },
    }));
    const res = await fetch("https://gql.twitch.tv/gql", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        "Client-Id": TWITCH_WEB_CLIENT_ID,
      },
      body: JSON.stringify(ops),
    });
    if (!res.ok) return result;

    const json = (await res.json()) as {
      data?: {
        clip?: {
          playbackAccessToken?: { value?: string; signature?: string };
          assets?: {
            aspectRatio?: number;
            videoQualities?: { quality?: string; sourceURL?: string }[];
          }[];
        };
      };
    }[];
    if (!Array.isArray(json)) return result;

    json.forEach(async (entry, idx) => {
      const clip = entry?.data?.clip;
      const token = clip?.playbackAccessToken;
      if (!clip || !token?.value || !token?.signature) return;

      // assets[0] = landscape, assets[1] = portrait (cuando existe)
      const asset = clip.assets?.[1]?.videoQualities?.length ? clip.assets[1] : clip.assets?.[0];
      const qualities = asset?.videoQualities ?? [];
      const best = [...qualities].sort(
        (a, b) => (parseInt(b.quality ?? "0", 10) || 0) - (parseInt(a.quality ?? "0", 10) || 0),
      )[0];
      if (!best?.sourceURL) return;

      const url = new URL(best.sourceURL);
      url.searchParams.set("sig", token.signature);
      url.searchParams.set("token", token.value);
      const finalUrl = url.toString();
      result.set(missing[idx], finalUrl);
      void clipsCache.set(`twitch:clip-gql:v1:${missing[idx]}`, finalUrl, 60 * 60);
    });
    // Las respuestas de cache se escriben en segundo plano; el resultado en
    // memoria ya quedó poblado de forma síncrona arriba vía forEach.
    return result;
  } catch {
    return result;
  }
}

export async function getClipVideoUrl(slug: string): Promise<string | null> {
  if (!slug || !/^[\w-]+$/.test(slug)) return null;
  const cacheKey = `twitch:clip-video:${slug}`;
  try {
    const cached = await clipsCache.get<string>(cacheKey);
    if (cached) return cached;

    const res = await fetch(`https://clips.twitch.tv/${encodeURIComponent(slug)}`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; SaltoWrapped/1.0)" },
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/property="og:video"[^>]*content="([^"]+\.mp4[^"]*)"/) ||
      html.match(/content="([^"]+\.mp4[^"]*)"[^>]*property="og:video"/) ||
      html.match(/"contentUrl"\s*:\s*"(https:[^"]+\.mp4)"/);
    const url = match?.[1]?.replace(/&amp;/g, "&") ?? null;
    if (url) await clipsCache.set(cacheKey, url, 7 * 24 * 60 * 60);
    return url;
  } catch {
    return null;
  }
}
