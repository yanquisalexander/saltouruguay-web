import { TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET } from "astro:env/server";
import cacheService from "@/services/cache";

const tokenCache = cacheService.create();

/**
 * App access token vía client_credentials (sin scopes de usuario).
 * Cache en Redis (no en memoria) para ser seguro en serverless.
 * Nunca lanza.
 */
export async function getAppAccessToken(): Promise<string | null> {
  const cached = await tokenCache.get<string>("twitch:app-token:v1");
  if (cached) return cached;

  try {
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: TWITCH_CLIENT_ID,
        client_secret: TWITCH_CLIENT_SECRET,
        grant_type: "client_credentials",
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;
    await tokenCache.set("twitch:app-token:v1", json.access_token, (json.expires_in ?? 3600) - 60);
    return json.access_token;
  } catch {
    return null;
  }
}
