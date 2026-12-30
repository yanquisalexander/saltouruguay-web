import type { APIRoute } from "astro";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { client as db } from "@/db/client";
import { LinkedAccountsTable } from "@/db/schema";
import { getApprovedClient, generateTokens } from "@/lib/oauth";

const requestSchema = z.object({
    code: z.string().min(1).max(4096),
});

const discordTokenSchema = z.object({
    access_token: z.string().min(1),
});

const discordUserSchema = z.object({
    id: z.string().regex(/^\d+$/),
});

const activityClientId = import.meta.env.DISCORD_ACTIVITY_SUS_CLIENT_ID as string | undefined;
const discordClientId = import.meta.env.DISCORD_CLIENT_ID as string | undefined;
const discordClientSecret = import.meta.env.DISCORD_CLIENT_SECRET as string | undefined;
const activityScopes = ["openid", "profile"];

function response(data: Record<string, unknown>, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
}

export const POST: APIRoute = async ({ request }) => {
    try {
        if (!activityClientId || !discordClientId || !discordClientSecret) {
            return response({ error: "activity_auth_not_configured" }, 503);
        }

        const { code } = requestSchema.parse(await request.json());
        const oauthClient = await getApprovedClient(activityClientId);
        if (!oauthClient) {
            return response({ error: "activity_client_not_approved" }, 503);
        }

        const invalidScopes = activityScopes.filter((scope) => !oauthClient.allowedScopes.includes(scope));
        if (invalidScopes.length > 0) {
            return response({ error: "activity_client_scope_mismatch" }, 503);
        }

        const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: discordClientId,
                client_secret: discordClientSecret,
                grant_type: "authorization_code",
                code,
            }),
            signal: AbortSignal.timeout(10_000),
        });

        if (!tokenResponse.ok) {
            return response({ error: "invalid_discord_code" }, 401);
        }

        const discordToken = discordTokenSchema.parse(await tokenResponse.json());
        const userResponse = await fetch("https://discord.com/api/users/@me", {
            headers: { Authorization: `Bearer ${discordToken.access_token}` },
            signal: AbortSignal.timeout(10_000),
        });

        if (!userResponse.ok) {
            return response({ error: "invalid_discord_identity" }, 401);
        }

        const discordUser = discordUserSchema.parse(await userResponse.json());
        const [linkedAccount] = await db
            .select({ userId: LinkedAccountsTable.userId })
            .from(LinkedAccountsTable)
            .where(and(
                eq(LinkedAccountsTable.provider, "discord"),
                eq(LinkedAccountsTable.providerUserId, discordUser.id),
            ))
            .limit(1);

        if (!linkedAccount) {
            return response({ error: "discord_account_not_linked" }, 403);
        }

        const tokens = await generateTokens({
            clientId: activityClientId,
            userId: linkedAccount.userId,
            scopes: activityScopes,
        });

        return response({
            access_token: tokens.accessToken,
            refresh_token: tokens.refreshToken,
            token_type: "Bearer",
            expires_in: tokens.expiresIn,
            scope: activityScopes.join(" "),
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return response({ error: "invalid_request" }, 400);
        }

        console.error("[DISCORD_ACTIVITY_AUTH]", error);
        return response({ error: "server_error" }, 500);
    }
};
