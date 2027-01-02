import type { APIRoute } from "astro";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { client as db } from "@/db/client";
import { LinkedAccountsTable } from "@/db/schema";
import { setActivitySessionCookie } from "@/lib/discord-activity";

const requestSchema = z.object({
  code: z.string().min(1).max(4096),
});

const discordTokenSchema = z.object({
  access_token: z.string().min(1),
});

const discordUserSchema = z.object({
  id: z.string().regex(/^\d+$/),
});

/**
 * Canjea el código OAuth del Embedded SDK (commands.authorize) por la cookie
 * de sesión de la activity:
 * code -> token de Discord -> usuario de Discord -> cuenta vinculada -> cookie firmada.
 * Solo usa DISCORD_CLIENT_ID/SECRET, las mismas credenciales del linking de cuentas.
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const discordClientId = import.meta.env.DISCORD_CLIENT_ID as string | undefined;
    const discordClientSecret = import.meta.env.DISCORD_CLIENT_SECRET as string | undefined;
    if (!discordClientId || !discordClientSecret) {
      return Response.json({ error: "activity_auth_not_configured" }, { status: 503 });
    }

    const { code } = requestSchema.parse(await request.json());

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
      return Response.json({ error: "invalid_discord_code" }, { status: 401 });
    }

    const discordToken = discordTokenSchema.parse(await tokenResponse.json());
    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${discordToken.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });

    if (!userResponse.ok) {
      return Response.json({ error: "invalid_discord_identity" }, { status: 401 });
    }

    const discordUser = discordUserSchema.parse(await userResponse.json());
    const [linkedAccount] = await db
      .select({ userId: LinkedAccountsTable.userId })
      .from(LinkedAccountsTable)
      .where(
        and(
          eq(LinkedAccountsTable.provider, "discord"),
          eq(LinkedAccountsTable.providerUserId, discordUser.id)
        )
      )
      .limit(1);

    if (!linkedAccount) {
      return Response.json({ error: "discord_account_not_linked" }, { status: 403 });
    }

    await setActivitySessionCookie(cookies, linkedAccount.userId);

    return Response.json({ success: true, user_id: linkedAccount.userId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }
    console.error("[DISCORD_ACTIVITY_SESSION]", error);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
};
