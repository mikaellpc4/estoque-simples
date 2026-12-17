import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { categories } from "./categories";

export const products = sqliteTable("products", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  // The original D1 column still requires a distinct value on every insert.
  legacyCode: text("legacy_code").notNull().unique().$defaultFn(() => crypto.randomUUID()),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  unit: text("unit"),
  minimumStock: integer("minimum_stock").default(0).notNull(),
  location: text("location"),
  categoryId: text("category_id")
    .references(() => categories.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
}, (table) => [index("products_code_idx").on(table.code)]);

export type Product = Omit<InferSelectModel<typeof products>, "legacyCode">;
export type NewProduct = InferInsertModel<typeof products>;
