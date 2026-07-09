import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, answerChoicesTable, questionsTable } from "@workspace/db";
import {
  CreateChoiceBody,
  CreateChoiceParams,
  CreateChoiceResponse,
  DeleteChoiceParams,
} from "@workspace/api-zod";
import { ser } from "../lib/serialize";

const router: IRouter = Router();

router.post("/questions/:id/choices", async (req, res): Promise<void> => {
  const params = CreateChoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [question] = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.id, params.data.id));
  if (!question) {
    res.status(404).json({ error: "Question not found" });
    return;
  }

  const parsed = CreateChoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [choice] = await db
    .insert(answerChoicesTable)
    .values({ ...parsed.data, questionId: params.data.id })
    .returning();

  res.status(201).json(CreateChoiceResponse.parse(ser(choice)));
});

router.delete("/choices/:id", async (req, res): Promise<void> => {
  const params = DeleteChoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(answerChoicesTable).where(eq(answerChoicesTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
