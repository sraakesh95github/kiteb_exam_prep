import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const certificationTypesTable = pgTable("certification_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCertificationTypeSchema = createInsertSchema(certificationTypesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertCertificationType = z.infer<typeof insertCertificationTypeSchema>;
export type CertificationType = typeof certificationTypesTable.$inferSelect;
