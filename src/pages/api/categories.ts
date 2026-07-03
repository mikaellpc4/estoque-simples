import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { categories } from "../../db/schema";
import { eq, isNull, and } from "drizzle-orm";
import { getDb } from "../../db/db";
import type { Category } from "../../db/schema";
import { requireUser } from "../../lib/auth";

function getDatabase() {
  if (!env.DB) throw new Error("Cloudflare D1 binding DB is not configured");
  return getDb(env.DB);
}

export async function getCategories(filters?: {
  code?: string;
  id?: string;
}, database?: D1Database): Promise<Category[]> {
  if (!database) throw new Error("Cloudflare D1 binding DB is not configured");
  const db = getDb(database);
  const conditions = [isNull(categories.deletedAt)];

  if (filters?.code) conditions.push(eq(categories.code, filters.code));
  if (filters?.id) conditions.push(eq(categories.id, filters.id));

  return db
    .select()
    .from(categories)
    .where(and(...conditions))
    .orderBy(categories.createdAt);
}

export const GET: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const code = url.searchParams.get("code") || undefined;
    const id = url.searchParams.get("id") || undefined;

    const rows = await getCategories({ code, id }, env.DB);
    return new Response(JSON.stringify(rows), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[GET /api/categories]", e);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch categories",
        detail: String(e),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const db = getDatabase();
    const body = await request.json();
    const { code, name, description } = body;

    if (!code || !name) {
      return new Response(
        JSON.stringify({ error: "Code and name are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const existing = await db
      .select()
      .from(categories)
      .where(and(eq(categories.code, code), isNull(categories.deletedAt)))
      .limit(1);

    if (existing.length > 0) {
      return new Response(JSON.stringify({ error: "Code already exists" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }

    const [row] = await db
      .insert(categories)
      .values({ code, name, description: description || null })
      .returning();
    return new Response(JSON.stringify(row), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[POST /api/categories]", e);
    return new Response(
      JSON.stringify({ error: "Failed to create category", detail: String(e) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

export const PUT: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const db = getDatabase();
    const body = await request.json();
    const { id, code, name, description } = body;

    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!code && !name && description === undefined) {
      return new Response(
        JSON.stringify({ error: "Code or name is required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (code) {
      const existing = await db
        .select()
        .from(categories)
        .where(and(eq(categories.code, code), isNull(categories.deletedAt)))
        .limit(1);

      if (existing.length > 0 && existing[0].id !== id) {
        return new Response(JSON.stringify({ error: "Code already exists" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    const [row] = await db
      .update(categories)
      .set({ code, name, description })
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
      .returning();

    if (!row) {
      return new Response(JSON.stringify({ error: "Category not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(row), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[PUT /api/categories]", e);
    return new Response(
      JSON.stringify({ error: "Failed to update category", detail: String(e) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const db = getDatabase();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    await db
      .update(categories)
      .set({ deletedAt: new Date() })
      .where(eq(categories.id, id));

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[DELETE /api/categories]", e);
    return new Response(
      JSON.stringify({ error: "Failed to delete category", detail: String(e) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};
