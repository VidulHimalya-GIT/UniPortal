import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Roles from the team's requirements (FR2, UC-013). Expanded in the data-model step. */
export const roleEnum = pgEnum("role", [
  "student",
  "lecturer",
  "batch_rep",
  "content_manager",
  "admin_staff",
  "system_admin",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name"),
  image: text("image"),
  role: roleEnum("role").notNull().default("student"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
});

export type User = typeof users.$inferSelect;
