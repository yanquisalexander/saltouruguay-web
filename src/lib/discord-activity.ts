import type { AstroCookies } from "astro";
import { signHs256Jwt, verifyHs256Jwt } from "@/lib/jwt";

/**
 * Sesión puente para la Discord Activity de Mascota Saltana.
 *
 * El iframe de Discord no trae la sesión de Twitch (auth-astro), así que el
 * bootstrap de la activity cambia el código OAuth de Discord por esta cookie
 * firmada (JWT HS256 con AUTH_SECRET, 30 días) y las Astro Actions de mascota
 * la aceptan como fallback de sesión. Sin variables de entorno nuevas: usa el
 * mismo secreto que el resto de la sesión.
 */

export const ACTIVITY_SESSION_COOKIE = "sus_activity_session";

const ACTIVITY_SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

function getSigningSecret(): string {
  return import.meta.env.AUTH_SECRET as string;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    path: "/",
    maxAge,
    // Cross-site dentro del iframe de Discord: None+Secure en prod, y Partitioned
    // (CHIPS) para que Chrome la acepte en contextos third-party particionados.
    sameSite: import.meta.env.PROD ? ("none" as const) : ("lax" as const),
    secure: import.meta.env.PROD,
    partitioned: import.meta.env.PROD,
  };
}

/** Emite la cookie de sesión de la activity para un usuario ya validado contra Discord. */
export async function setActivitySessionCookie(cookies: AstroCookies, userId: number) {
  const token = await signHs256Jwt(
    { sub: String(userId), type: "activity" },
    getSigningSecret(),
    ACTIVITY_SESSION_MAX_AGE
  );
  cookies.set(ACTIVITY_SESSION_COOKIE, token, cookieOptions(ACTIVITY_SESSION_MAX_AGE));
  return token;
}

/**
 * Resuelve el userId desde la cookie de la activity, o null si no hay una
 * sesión válida. Sin cookie presente no toca firma ni DB.
 */
export async function getActivityUserId(cookies: AstroCookies): Promise<number | null> {
  const token = cookies.get(ACTIVITY_SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const payload = await verifyHs256Jwt<{ sub: string; type: string }>(token, getSigningSecret());
    if (payload.type !== "activity") return null;
    const userId = parseInt(payload.sub, 10);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}
