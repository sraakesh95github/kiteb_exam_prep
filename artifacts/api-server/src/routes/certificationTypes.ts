import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, certificationTypesTable } from "@workspace/db";
import {
  CreateCertificationTypeBody,
  CreateCertificationTypeResponse,
  GetCertificationTypeParams,
  GetCertificationTypeResponse,
  ListCertificationTypesResponse,
  DeleteCertificationTypeParams,
} from "@workspace/api-zod";
import { ser } from "../lib/serialize";

const router: IRouter = Router();

router.get("/certification-types", async (_req, res): Promise<void> => {
  const types = await db.select().from(certificationTypesTable).orderBy(certificationTypesTable.name);
  res.json(ListCertificationTypesResponse.parse(types.map(ser)));
});

router.post("/certification-types", async (req, res): Promise<void> => {
  const parsed = CreateCertificationTypeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [type] = await db.insert(certificationTypesTable).values(parsed.data).returning();
  res.status(201).json(CreateCertificationTypeResponse.parse(ser(type)));
});

router.get("/certification-types/:id", async (req, res): Promise<void> => {
  const params = GetCertificationTypeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [type] = await db
    .select()
    .from(certificationTypesTable)
    .where(eq(certificationTypesTable.id, params.data.id));
  if (!type) {
    res.status(404).json({ error: "Certification type not found" });
    return;
  }
  res.json(GetCertificationTypeResponse.parse(ser(type)));
});

router.delete("/certification-types/:id", async (req, res): Promise<void> => {
  const params = DeleteCertificationTypeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(certificationTypesTable).where(eq(certificationTypesTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
