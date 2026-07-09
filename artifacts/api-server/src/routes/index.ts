import { Router, type IRouter } from "express";
import healthRouter from "./health";
import certificationTypesRouter from "./certificationTypes";
import certificationsRouter from "./certifications";
import questionsRouter from "./questions";
import choicesRouter from "./choices";
import flashcardsRouter from "./flashcards";
import stripeRouter from "./stripe";

const router: IRouter = Router();

router.use(healthRouter);
router.use(certificationTypesRouter);
router.use(certificationsRouter);
router.use(questionsRouter);
router.use(choicesRouter);
router.use(flashcardsRouter);
router.use(stripeRouter);

export default router;
