import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { AWARDS_VOTES_PASSWORD } from "astro:env/server";

export const AWARDS_VOTES_COOKIE = "awards_votes_access";
export const AWARDS_VOTES_COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 días

const sha256 = (value: string) => createHash("sha256").update(value).digest();

const safeEqual = (a: string, b: string) =>
  timingSafeEqual(sha256(a), sha256(b));

export const isAwardsVotesConfigured = () => Boolean(AWARDS_VOTES_PASSWORD);

export const verifyAwardsVotesPassword = (input: string) => {
  if (!AWARDS_VOTES_PASSWORD || !input) return false;
  return safeEqual(input, AWARDS_VOTES_PASSWORD);
};

// Token derivado de la contraseña: la cookie nunca guarda la contraseña en sí.
export const getAwardsVotesToken = () => {
  if (!AWARDS_VOTES_PASSWORD) return null;
  return createHmac("sha256", AWARDS_VOTES_PASSWORD)
    .update("saltouruguay-awards-votes-v1")
    .digest("hex");
};

export const hasAwardsVotesAccess = (cookieValue: string | undefined) => {
  const token = getAwardsVotesToken();
  if (!token || !cookieValue) return false;
  return safeEqual(cookieValue, token);
};
