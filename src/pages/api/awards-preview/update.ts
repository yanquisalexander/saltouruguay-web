import type { APIRoute } from "astro";
import { getSession } from "auth-astro/server";
import redis from "@/lib/redis";
import { checkAdmin } from "@/lib/checkAdmin";
import { AWARDS_2026_DRAFT } from "@/data/awards-2026-draft";
import { triggerAwardsPreviewState } from "@/services/awards-preview-pusher";
import type { AwardsPreviewStageState } from "@/consts/pusher";
import { CACHE_KEYS } from "@/consts/pusher";

const MODES = ["hidden", "category", "nominees", "winner"] as const;

export const POST: APIRoute = async (context) => {
    const session = await getSession(context.request);
    const adminCheck = await checkAdmin(session);
    if (adminCheck) {
        return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
    }

    try {
        const body = await context.request.json().catch(() => ({}));
        const mode = MODES.includes(body?.mode) ? body.mode : "hidden";
        const category = AWARDS_2026_DRAFT.find((c) => c.categoryId === body?.categoryId) ?? null;

        if (mode !== "hidden" && !category) {
            return new Response(JSON.stringify({ error: "Categoría inválida" }), { status: 400 });
        }

        const allowedSlugs = new Set(category?.nominees.map((n) => n.slug) ?? []);
        const visibleSlugs = Array.isArray(body?.visibleSlugs)
            ? body.visibleSlugs.filter((s: unknown) => typeof s === "string" && allowedSlugs.has(s))
            : [];
        const winnerSlug =
            typeof body?.winnerSlug === "string" && allowedSlugs.has(body.winnerSlug)
                ? body.winnerSlug
                : null;

        if (mode === "winner" && !winnerSlug) {
            return new Response(JSON.stringify({ error: "Ganador inválido" }), { status: 400 });
        }

        const state: AwardsPreviewStageState = {
            mode,
            categoryId: category?.categoryId ?? null,
            visibleSlugs,
            winnerSlug,
            nonce: Date.now(),
        };

        await triggerAwardsPreviewState(state);
        try {
            await redis.set(CACHE_KEYS.AWARDS_PREVIEW_2026_STATE, JSON.stringify(state));
        } catch (redisErr) {
            console.error("Error storing awards preview state:", redisErr);
        }

        return new Response(JSON.stringify({ success: true, state }), {
            headers: { "Content-Type": "application/json" },
        });
    } catch (err) {
        console.error("Error updating awards preview stage:", err);
        return new Response(JSON.stringify({ error: "Internal Server Error" }), { status: 500 });
    }
};
