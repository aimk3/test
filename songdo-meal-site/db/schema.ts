import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const suggestions = sqliteTable("suggestions", {
  id: text("id").primaryKey(),
  category: text("category").notNull(),
  grade: integer("grade"),
  classNumber: integer("class_number"),
  content: text("content").notNull(),
  status: text("status").notNull().default("received"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
