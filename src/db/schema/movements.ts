import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { products } from "./products";

export type MovementType = "ENTRADA" | "SAIDA";

export const movements = sqliteTable("movements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  document: text("document").unique(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  customerName: text("customer_name").notNull(),
  responsibleName: text("responsible_name"),
  movementDate: integer("movement_date", { mode: "timestamp_ms" }),
  quantity: integer("quantity").notNull(),
  type: text("type", { enum: ["ENTRADA", "SAIDA"] })
    .$type<MovementType>()
    .notNull(),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
});

export type Movement = InferSelectModel<typeof movements>;
export type NewMovement = InferInsertModel<typeof movements>;
