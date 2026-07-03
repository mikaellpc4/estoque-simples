import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { clearSessionCookie, deleteSession } from "../../lib/auth";

function getRedirectUrl(request: Request) {
  const referer = request.headers.get("referer");
  if (!referer) return "/pt/login";

  const url = new URL(referer);
  const [, lang] = url.pathname.split("/");
  return lang === "en" ? "/en/login" : "/pt/login";
}

export const POST: APIRoute = async ({ request }) => {
  await deleteSession(env.DB, request);
  return new Response(null, {
    status: 303,
    headers: {
      Location: getRedirectUrl(request),
      "Set-Cookie": clearSessionCookie(),
    },
  });
};
