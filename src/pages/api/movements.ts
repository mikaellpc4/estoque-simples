import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { getDb } from "../../db/db";
import { movements, products } from "../../db/schema";
import { eq, desc, isNull, and } from "drizzle-orm";
import type { Movement } from "../../db/schema";
import { requireUser } from "../../lib/auth";

function getDatabase() {
  if (!env.DB) throw new Error("Cloudflare D1 binding DB is not configured");
  return getDb(env.DB);
}

function parseMovementDate(value: unknown) {
  if (value === undefined || value === null || value === "") return new Date();
  if (typeof value !== "string") return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, year, month, day] = match;
  const date = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day), 12),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

async function getCurrentStock(
  database: D1Database,
  productId: string,
  ignoredMovementId?: string,
) {
  const db = getDb(database);
  const rows = await db
    .select({
      id: movements.id,
      quantity: movements.quantity,
      type: movements.type,
    })
    .from(movements)
    .where(
      and(eq(movements.productId, productId), isNull(movements.deletedAt)),
    );

  return rows.reduce((stock, movement) => {
    if (movement.id === ignoredMovementId) return stock;
    return (
      stock +
      (movement.type === "ENTRADA" ? movement.quantity : -movement.quantity)
    );
  }, 0);
}

export async function getMovements(
  filter?: {
    document?: string;
    id?: string;
  },
  database?: D1Database,
): Promise<Movement[]> {
  if (!database) throw new Error("Cloudflare D1 binding DB is not configured");
  const db = getDb(database);
  const conditions = [isNull(movements.deletedAt)];

  if (filter?.document)
    conditions.push(eq(movements.document, filter.document));
  if (filter?.id) conditions.push(eq(movements.id, filter.id));

  return db
    .select({
      id: movements.id,
      document: movements.document,
      productId: movements.productId,
      productName: products.name,
      customerName: movements.customerName,
      responsibleName: movements.responsibleName,
      movementDate: movements.movementDate,
      quantity: movements.quantity,
      type: movements.type,
      notes: movements.notes,
      createdAt: movements.createdAt,
      deletedAt: movements.deletedAt,
    })
    .from(movements)
    .innerJoin(products, eq(movements.productId, products.id))
    .where(and(...conditions))
    .orderBy(desc(movements.createdAt));
}

export const GET: APIRoute = async ({ request }) => {
  try {
    const auth = await requireUser(env.DB, request);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const document = url.searchParams.get("document") || undefined;
    const id = url.searchParams.get("id") || undefined;

    const rows = await getMovements({ document, id }, env.DB);
    return new Response(JSON.stringify(rows), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[GET /api/movements]", e);
    return new Response(
      JSON.stringify({ error: "Failed to fetch movements", detail: String(e) }),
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
      document,
      productId,
      customerName,
      movementDate,
      quantity,
      type,
      notes,
    } = body;

    if (!productId || !quantity || !type) {
      return new Response(
        JSON.stringify({ error: "All fields are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (typeof quantity !== "number" || quantity <= 0) {
      return new Response(
        JSON.stringify({ error: "Quantity must be positive" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (type !== "ENTRADA" && type !== "SAIDA") {
      return new Response(
        JSON.stringify({ error: "Type must be ENTRADA or SAIDA" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (type === "SAIDA") {
      const currentStock = await getCurrentStock(env.DB, productId);
      if (quantity > currentStock) {
        return new Response(
          JSON.stringify({
            error: "Insufficient stock",
            currentStock,
            requestedQuantity: quantity,
          }),
          {
            status: 422,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
    }

    let existing = [];

    if (document) {
      existing = await db
        .select()
        .from(movements)
        .where(
          and(eq(movements.document, document), isNull(movements.deletedAt)),
        )
        .limit(1);
    }

    const launchDate = parseMovementDate(movementDate);
    if (!launchDate) {
      return new Response(JSON.stringify({ error: "Invalid movement date" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (existing.length > 0) {
      return new Response(
        JSON.stringify({ error: "Document already exists" }),
        {
          status: 409,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    const [row] = await db
      .insert(movements)
      .values({
        document,
        productId,
        customerName: String(customerName ?? "").trim(),
        responsibleName: auth.user?.name ?? null,
        movementDate: launchDate,
        quantity,
        type,
        notes: notes || null,
      })
      .returning();
    return new Response(JSON.stringify(row), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[POST /api/movements]", e);
    return new Response(
      JSON.stringify({ error: "Failed to create movement", detail: String(e) }),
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
    const { id, document, customerName, movementDate, quantity, type, notes } =
      body;

    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (
      document === undefined &&
      customerName === undefined &&
      movementDate === undefined &&
      quantity === undefined &&
      !type &&
      notes === undefined
    ) {
      return new Response(
        JSON.stringify({ error: "At least one field is required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (
      quantity !== undefined &&
      (typeof quantity !== "number" || quantity <= 0)
    ) {
      return new Response(
        JSON.stringify({ error: "Quantity must be positive" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (type && type !== "ENTRADA" && type !== "SAIDA") {
      return new Response(
        JSON.stringify({ error: "Type must be ENTRADA or SAIDA" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (type === "SAIDA" && quantity !== undefined) {
      const [existingMovement] = await db
        .select({ productId: movements.productId })
        .from(movements)
        .where(and(eq(movements.id, id), isNull(movements.deletedAt)))
        .limit(1);
      const targetProductId = existingMovement?.productId;
      if (targetProductId) {
        const currentStock = await getCurrentStock(env.DB, targetProductId, id);
        if (quantity > currentStock) {
          return new Response(
            JSON.stringify({
              error: "Insufficient stock",
              currentStock,
              requestedQuantity: quantity,
            }),
            {
              status: 422,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }
    }

    if (document) {
      const existing = await db
        .select()
        .from(movements)
        .where(
          and(eq(movements.document, document), isNull(movements.deletedAt)),
        )
        .limit(1);

      if (existing.length > 0 && existing[0].id !== id) {
        return new Response(
          JSON.stringify({ error: "Document already exists" }),
          {
            status: 409,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
    }

    const data: Record<string, unknown> = {};
    if (document !== undefined) data.document = document;
    if (customerName !== undefined)
      data.customerName = String(customerName).trim();
    data.responsibleName = auth.user?.name ?? null;
    if (movementDate !== undefined) {
      const launchDate = parseMovementDate(movementDate);
      if (!launchDate) {
        return new Response(
          JSON.stringify({ error: "Invalid movement date" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      data.movementDate = launchDate;
    }
    if (quantity !== undefined) data.quantity = quantity;
    if (type !== undefined) data.type = type;
    if (notes !== undefined) data.notes = notes || null;

    const [row] = await db
      .update(movements)
      .set(data)
      .where(and(eq(movements.id, id), isNull(movements.deletedAt)))
      .returning();

    if (!row) {
      return new Response(JSON.stringify({ error: "Movement not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(row), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[PUT /api/movements]", e);
    return new Response(
      JSON.stringify({ error: "Failed to update movement", detail: String(e) }),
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
      .update(movements)
      .set({ deletedAt: new Date() })
      .where(eq(movements.id, id));

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[DELETE /api/movements]", e);
    return new Response(
      JSON.stringify({ error: "Failed to delete movement", detail: String(e) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
};
