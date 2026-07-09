import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, questionsTable, answerChoicesTable, certificationsTable } from "@workspace/db";
import {
  CreateQuestionBody,
  CreateQuestionParams,
  CreateQuestionResponse,
  GetQuestionParams,
  GetQuestionResponse,
  ListQuestionsParams,
  ListQuestionsResponse,
  DeleteQuestionParams,
} from "@workspace/api-zod";
import { ser } from "../lib/serialize";

const router: IRouter = Router();

router.get("/certifications/:id/questions", async (req, res): Promise<void> => {
  const params = ListQuestionsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const questions = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.certificationId, params.data.id))
    .orderBy(questionsTable.createdAt);

  const questionsWithChoices = await Promise.all(
    questions.map(async (q) => {
      const choices = await db
        .select()
        .from(answerChoicesTable)
        .where(eq(answerChoicesTable.questionId, q.id))
        .orderBy(answerChoicesTable.id);
      return { ...ser(q), choices: choices.map(ser) };
    })
  );

  res.json(ListQuestionsResponse.parse(questionsWithChoices));
});

router.post("/certifications/:id/questions", async (req, res): Promise<void> => {
  const params = CreateQuestionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [cert] = await db
    .select()
    .from(certificationsTable)
    .where(eq(certificationsTable.id, params.data.id));
  if (!cert) {
    res.status(404).json({ error: "Certification not found" });
    return;
  }

  const parsed = CreateQuestionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { choices, ...questionData } = parsed.data;

  const [question] = await db
    .insert(questionsTable)
    .values({ ...questionData, certificationId: params.data.id })
    .returning();

  if (choices && choices.length > 0) {
    await db.insert(answerChoicesTable).values(
      choices.map((c) => ({ ...c, questionId: question.id }))
    );
  }

  res.status(201).json(CreateQuestionResponse.parse(ser(question)));
});

router.get("/questions/:id", async (req, res): Promise<void> => {
  const params = GetQuestionParams.safeParse(req.params);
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

  const choices = await db
    .select()
    .from(answerChoicesTable)
    .where(eq(answerChoicesTable.questionId, params.data.id))
    .orderBy(answerChoicesTable.id);

  res.json(GetQuestionResponse.parse({ ...ser(question), choices: choices.map(ser) }));
});

router.delete("/questions/:id", async (req, res): Promise<void> => {
  const params = DeleteQuestionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(questionsTable).where(eq(questionsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
