import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { getDb } from "../../db/db";
import { categories, products } from "../../db/schema";
import { eq, isNull, and } from "drizzle-orm";
import type { Product } from "../../db/schema";
import { requireUser } from "../../lib/auth";

function getDatabase() {
  if (!env.DB) throw new Error("Cloudflare D1 binding DB is not configured");
  return getDb(env.DB);
}

export async function getProducts(filters?: {
  code?: string;
  id?: string;
}, database?: D1Database): Promise<Product[]> {
  if (!database) throw new Error("Cloudflare D1 binding DB is not configured");
  const db = getDb(database);
  const conditions = [isNull(products.deletedAt)];

  if (filters?.code) conditions.push(eq(products.code, filters.code));
  if (filters?.id) conditions.push(eq(products.id, filters.id));

  return db
    .select({
      id: products.id,
      code: products.code,
      name: products.name,
      description: products.description,
      unit: products.unit,
      minimumStock: products.minimumStock,
      location: products.location,
      categoryId: products.categoryId,
      createdAt: products.createdAt,
      deletedAt: products.deletedAt,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(products.createdAt);
}

export const GET: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const code = url.searchParams.get("code") || undefined;
    const id = url.searchParams.get("id") || undefined;

    const rows = await getProducts({ code, id }, env.DB);
    return new Response(JSON.stringify(rows), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[GET /api/products]", e);
    return new Response(
      JSON.stringify({ error: "Failed to fetch products", detail: String(e) }),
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
    const {
      code,
      name,
      categoryId,
      description,
      unit,
      minimumStock,
      location,
    } = body;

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
      .from(products)
      .where(and(eq(products.code, code), isNull(products.deletedAt)))
      .limit(1);

    if (existing.length > 0) {
      return new Response(JSON.stringify({ error: "Code already exists" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }

    const [row] = await db
      .insert(products)
      .values({
        code,
        name,
        categoryId: categoryId || null,
        description: description || null,
        unit: unit || null,
        minimumStock: Number(minimumStock) || 0,
        location: location || null,
      })
      .returning();
    return new Response(JSON.stringify(row), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[POST /api/products]", e);
    return new Response(
      JSON.stringify({ error: "Failed to create product", detail: String(e) }),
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
    const {
      id,
      code,
      name,
      categoryId,
      description,
      unit,
      minimumStock,
      location,
    } = body;

    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (
      !code &&
      !name &&
      categoryId === undefined &&
      description === undefined &&
      unit === undefined &&
      minimumStock === undefined &&
      location === undefined
    ) {
      return new Response(
        JSON.stringify({ error: "At least one field is required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (code) {
      const existing = await db
        .select()
        .from(products)
        .where(and(eq(products.code, code), isNull(products.deletedAt)))
        .limit(1);

      if (existing.length > 0 && existing[0].id !== id) {
        return new Response(JSON.stringify({ error: "Code already exists" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    const data: Record<string, unknown> = {};
    if (code !== undefined) data.code = code;
    if (name !== undefined) data.name = name;
    if (categoryId !== undefined) data.categoryId = categoryId || null;
    if (description !== undefined) data.description = description || null;
    if (unit !== undefined) data.unit = unit || null;
    if (minimumStock !== undefined) data.minimumStock = Number(minimumStock) || 0;
    if (location !== undefined) data.location = location || null;

    const [row] = await db
      .update(products)
      .set(data)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();

    if (!row) {
      return new Response(JSON.stringify({ error: "Product not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(row), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[PUT /api/products]", e);
    return new Response(
      JSON.stringify({ error: "Failed to update product", detail: String(e) }),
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
      .update(products)
      .set({ deletedAt: new Date() })
      .where(eq(products.id, id));

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[DELETE /api/products]", e);
    return new Response(
      JSON.stringify({ error: "Failed to delete product", detail: String(e) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};
