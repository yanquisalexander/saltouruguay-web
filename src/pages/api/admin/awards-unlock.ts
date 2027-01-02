import { checkAdmin } from "@/lib/checkAdmin";
import {
  AWARDS_VOTES_COOKIE,
  AWARDS_VOTES_COOKIE_MAX_AGE,
  getAwardsVotesToken,
  verifyAwardsVotesPassword,
} from "@/lib/awardsVotesGate";
import { getSession } from "auth-astro/server";
import type { APIRoute } from "astro";

const redirect = (path: string) =>
  new Response(null, { status: 302, headers: { Location: path } });

export const POST: APIRoute = async ({ request, cookies }) => {
  const session = await getSession(request);
  const checkResult = await checkAdmin(session);
  if (checkResult) return checkResult;

  const token = getAwardsVotesToken();
  if (!token) return redirect("/admin/awards?error=config");

  const formData = await request.formData();
  const password = String(formData.get("password") ?? "");

  if (!verifyAwardsVotesPassword(password)) {
    return redirect("/admin/awards?error=1");
  }

  cookies.set(AWARDS_VOTES_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: AWARDS_VOTES_COOKIE_MAX_AGE,
    secure: import.meta.env.PROD,
  });
  return redirect("/admin/awards");
};
