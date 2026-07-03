import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../db/db";
import { sessions, users, type User } from "../db/schema";

const SESSION_COOKIE = "estoque_session";
const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000;
const HASH_BYTES = 32;

export type PublicUser = Pick<User, "id" | "name" | "email" | "createdAt">;

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function timingSafeEqual(a: string, b: string) {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) return false;

  let diff = 0;
  for (let index = 0; index < aBytes.length; index += 1) {
    diff |= aBytes[index] ^ bBytes[index];
  }
  return diff === 0;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return bytesToBase64(new Uint8Array(digest));
}

export async function hashPassword(password: string, salt?: string) {
  const passwordSalt =
    salt ?? bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64ToBytes(passwordSalt),
      iterations: PBKDF2_ITERATIONS,
    },
    key,
    HASH_BYTES * 8,
  );

  return {
    hash: bytesToBase64(new Uint8Array(bits)),
    salt: passwordSalt,
  };
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
  passwordSalt: string,
) {
  const { hash } = await hashPassword(password, passwordSalt);
  return timingSafeEqual(hash, passwordHash);
}

export function getSessionCookie(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));

  return match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : null;
}

export function createSessionCookie(token: string, expiresAt: Date) {
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Expires=${expiresAt.toUTCString()}`,
  ].join("; ");
}

export function clearSessionCookie() {
  return [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=0",
  ].join("; ");
}

export async function createSession(database: D1Database, userId: string) {
  const db = getDb(database);
  const token = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: tokenHash,
    userId,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function deleteSession(database: D1Database, request: Request) {
  const token = getSessionCookie(request);
  if (!token) return;

  const db = getDb(database);
  await db.delete(sessions).where(eq(sessions.id, await sha256(token)));
}

export async function getCurrentUser(database: D1Database, request: Request) {
  const token = getSessionCookie(request);
  if (!token) return null;

  const db = getDb(database);
  const now = new Date();
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.id, await sha256(token)),
        gt(sessions.expiresAt, now),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  return row ?? null;
}

export async function requireUser(database: D1Database, request: Request) {
  const user = await getCurrentUser(database, request);
  if (!user) {
    return {
      user: null,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }

  return { user, response: null };
}
