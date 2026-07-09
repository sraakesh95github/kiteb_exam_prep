import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import {
  db,
  certificationsTable,
  certificationTypesTable,
  questionsTable,
} from "@workspace/db";
import {
  CreateCertificationBody,
  CreateCertificationResponse,
  GetCertificationParams,
  GetCertificationResponse,
  GetCertificationStatsParams,
  GetCertificationStatsResponse,
  ListCertificationsQueryParams,
  ListCertificationsResponse,
  DeleteCertificationParams,
} from "@workspace/api-zod";
import { ser } from "../lib/serialize";

const router: IRouter = Router();

router.get("/certifications", async (req, res): Promise<void> => {
  const queryParams = ListCertificationsQueryParams.safeParse(req.query);
  const typeId = queryParams.success ? queryParams.data.typeId : undefined;

  const rows = await db
    .select({
      id: certificationsTable.id,
      name: certificationsTable.name,
      certificationTypeId: certificationsTable.certificationTypeId,
      createdAt: certificationsTable.createdAt,
      certificationTypeName: certificationTypesTable.name,
    })
    .from(certificationsTable)
    .leftJoin(
      certificationTypesTable,
      eq(certificationsTable.certificationTypeId, certificationTypesTable.id)
    )
    .where(typeId ? eq(certificationsTable.certificationTypeId, typeId) : undefined)
    .orderBy(certificationsTable.name);

  const mapped = rows.map((r) =>
    ser({ ...r, certificationTypeName: r.certificationTypeName ?? "" })
  );

  res.json(ListCertificationsResponse.parse(mapped));
});

router.post("/certifications", async (req, res): Promise<void> => {
  const parsed = CreateCertificationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [cert] = await db.insert(certificationsTable).values(parsed.data).returning();
  res.status(201).json(CreateCertificationResponse.parse(ser(cert)));
});

router.get("/certifications/:id", async (req, res): Promise<void> => {
  const params = GetCertificationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select({
      id: certificationsTable.id,
      name: certificationsTable.name,
      certificationTypeId: certificationsTable.certificationTypeId,
      createdAt: certificationsTable.createdAt,
      certificationTypeName: certificationTypesTable.name,
    })
    .from(certificationsTable)
    .leftJoin(
      certificationTypesTable,
      eq(certificationsTable.certificationTypeId, certificationTypesTable.id)
    )
    .where(eq(certificationsTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Certification not found" });
    return;
  }

  res.json(
    GetCertificationResponse.parse(
      ser({ ...row, certificationTypeName: row.certificationTypeName ?? "" })
    )
  );
});

router.delete("/certifications/:id", async (req, res): Promise<void> => {
  const params = DeleteCertificationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(certificationsTable).where(eq(certificationsTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/certifications/:id/stats", async (req, res): Promise<void> => {
  const params = GetCertificationStatsParams.safeParse(req.params);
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

  const questions = await db
    .select()
    .from(questionsTable)
    .where(eq(questionsTable.certificationId, params.data.id));

  const singleChoiceCount = questions.filter((q) => q.questionType === "single").length;
  const multiChoiceCount = questions.filter((q) => q.questionType === "multi").length;

  res.json(
    GetCertificationStatsResponse.parse({
      certificationId: params.data.id,
      totalQuestions: questions.length,
      singleChoiceCount,
      multiChoiceCount,
    })
  );
});

export default router;
