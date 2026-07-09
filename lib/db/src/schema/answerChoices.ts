import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { questionsTable } from "./questions";

export const answerChoicesTable = pgTable("answer_choices", {
  id: serial("id").primaryKey(),
  questionId: integer("question_id")
    .notNull()
    .references(() => questionsTable.id, { onDelete: "cascade" }),
  choiceText: text("choice_text").notNull(),
  isCorrect: boolean("is_correct").notNull().default(false),
  reasoning: text("reasoning").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAnswerChoiceSchema = createInsertSchema(answerChoicesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAnswerChoice = z.infer<typeof insertAnswerChoiceSchema>;
export type AnswerChoice = typeof answerChoicesTable.$inferSelect;
