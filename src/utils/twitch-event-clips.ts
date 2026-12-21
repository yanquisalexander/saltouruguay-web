import { SALTO_BROADCASTER_ID } from "@/config";
import { appApiClient } from "@/lib/Twitch";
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
  import.meta.env.DEV ? "277624494" : SALTO_BROADCASTER_ID;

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
