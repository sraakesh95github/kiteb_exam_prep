import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, flashcardDecksTable, flashcardsTable, certificationsTable } from "@workspace/db";
import {
  CreateFlashcardDeckBody,
  CreateFlashcardBody,
  GetFlashcardDeckParams,
  DeleteFlashcardDeckParams,
  DeleteFlashcardParams,
  ListFlashcardDecksResponse,
  GetFlashcardDeckResponse,
  CreateFlashcardDeckResponse,
  CreateFlashcardResponse,
} from "@workspace/api-zod";
import { ser } from "../lib/serialize";

const router: IRouter = Router();

router.get("/flashcard-decks", async (req, res): Promise<void> => {
  const rows = await db
    .select({
      id: flashcardDecksTable.id,
      name: flashcardDecksTable.name,
      certificationId: flashcardDecksTable.certificationId,
      certificationName: certificationsTable.name,
      isPreset: flashcardDecksTable.isPreset,
      createdAt: flashcardDecksTable.createdAt,
      cardCount: sql<number>`cast(count(${flashcardsTable.id}) as int)`,
    })
    .from(flashcardDecksTable)
    .leftJoin(certificationsTable, eq(flashcardDecksTable.certificationId, certificationsTable.id))
    .leftJoin(flashcardsTable, eq(flashcardsTable.deckId, flashcardDecksTable.id))
    .groupBy(flashcardDecksTable.id, certificationsTable.name)
    .orderBy(flashcardDecksTable.isPreset, flashcardDecksTable.name);

  const mapped = rows.map((r) =>
    ser({
      ...r,
      certificationId: r.certificationId ?? null,
      certificationName: r.certificationName ?? null,
    })
  );

  res.json(ListFlashcardDecksResponse.parse(mapped));
});

router.post("/flashcard-decks", async (req, res): Promise<void> => {
  const parsed = CreateFlashcardDeckBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [deck] = await db
    .insert(flashcardDecksTable)
    .values({ name: parsed.data.name, certificationId: parsed.data.certificationId ?? null, isPreset: false })
    .returning();

  const result = ser({ ...deck, certificationId: deck.certificationId ?? null, certificationName: null, cardCount: 0 });
  res.status(201).json(CreateFlashcardDeckResponse.parse(result));
});

router.get("/flashcard-decks/:id", async (req, res): Promise<void> => {
  const params = GetFlashcardDeckParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deck] = await db
    .select({
      id: flashcardDecksTable.id,
      name: flashcardDecksTable.name,
      certificationId: flashcardDecksTable.certificationId,
      certificationName: certificationsTable.name,
      isPreset: flashcardDecksTable.isPreset,
      createdAt: flashcardDecksTable.createdAt,
    })
    .from(flashcardDecksTable)
    .leftJoin(certificationsTable, eq(flashcardDecksTable.certificationId, certificationsTable.id))
    .where(eq(flashcardDecksTable.id, params.data.id));

  if (!deck) {
    res.status(404).json({ error: "Flashcard deck not found" });
    return;
  }

  const cards = await db
    .select()
    .from(flashcardsTable)
    .where(eq(flashcardsTable.deckId, params.data.id))
    .orderBy(flashcardsTable.createdAt);

  res.json(
    GetFlashcardDeckResponse.parse(
      ser({
        ...deck,
        certificationId: deck.certificationId ?? null,
        certificationName: deck.certificationName ?? null,
        cards: cards.map(ser),
      })
    )
  );
});

router.delete("/flashcard-decks/:id", async (req, res): Promise<void> => {
  const params = DeleteFlashcardDeckParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deck] = await db.select().from(flashcardDecksTable).where(eq(flashcardDecksTable.id, params.data.id));
  if (!deck) {
    res.status(404).json({ error: "Flashcard deck not found" });
    return;
  }
  if (deck.isPreset) {
    res.status(403).json({ error: "Cannot delete a preset deck" });
    return;
  }

  await db.delete(flashcardDecksTable).where(eq(flashcardDecksTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/flashcard-decks/:id/cards", async (req, res): Promise<void> => {
  const params = GetFlashcardDeckParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateFlashcardBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [card] = await db
    .insert(flashcardsTable)
    .values({ deckId: params.data.id, front: parsed.data.front, back: parsed.data.back })
    .returning();

  res.status(201).json(CreateFlashcardResponse.parse(ser(card)));
});

router.delete("/flashcard-cards/:id", async (req, res): Promise<void> => {
  const params = DeleteFlashcardParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(flashcardsTable).where(eq(flashcardsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
