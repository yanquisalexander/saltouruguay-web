import type { APIRoute } from "astro";
import redis from "@/lib/redis";
import { CACHE_KEYS, type AwardsPreviewStageState } from "@/consts/pusher";

// Estado actual de la pantalla de presentación. Público a propósito:
// la pantalla se carga como fuente de navegador en OBS, sin sesión.
export const GET: APIRoute = async () => {
    try {
        const raw = await redis.get(CACHE_KEYS.AWARDS_PREVIEW_2026_STATE);
        const state: AwardsPreviewStageState | null = raw ? JSON.parse(raw) : null;
        return new Response(JSON.stringify({ state }), {
            headers: { "Content-Type": "application/json" },
        });
    } catch (err) {
        console.error("Error reading awards preview state:", err);
        return new Response(JSON.stringify({ state: null }), {
            headers: { "Content-Type": "application/json" },
        });
    }
};
