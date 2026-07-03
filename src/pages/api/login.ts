import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "../../db/db";
import { users } from "../../db/schema";
import {
  createSession,
  createSessionCookie,
  getCurrentUser,
  verifyPassword,
} from "../../lib/auth";

export const GET: APIRoute = async ({ request }) => {
  const user = await getCurrentUser(env.DB, request);
  return new Response(JSON.stringify({ user }), {
    headers: { "Content-Type": "application/json" },
  });
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Email and password are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const db = getDb(env.DB);
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    if (
      !user ||
      !(await verifyPassword(password, user.passwordHash, user.passwordSalt))
    ) {
      return new Response(JSON.stringify({ error: "Invalid credentials" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const session = await createSession(env.DB, user.id);

    return new Response(
      JSON.stringify({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": createSessionCookie(session.token, session.expiresAt),
        },
      },
    );
  } catch (error) {
    console.error("[POST /api/login]", error);
    return new Response(JSON.stringify({ error: "Failed to login" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
