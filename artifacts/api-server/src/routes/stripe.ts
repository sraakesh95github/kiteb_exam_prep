import { Router, type IRouter } from "express";
import type { Request } from "express";
import { getUncachableStripeClient } from "../lib/stripeClient";
import { stripeStorage } from "../lib/stripeStorage";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function getClerkUserId(req: Request): string | null {
  const auth = (req as any).auth;
  return auth?.userId ?? null;
}

function requireUser(req: Request, res: any): string | null {
  const userId = getClerkUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return userId;
}

router.get("/subscription/plans", async (_req, res): Promise<void> => {
  try {
    const stripe = await getUncachableStripeClient();
    const products = await stripe.products.search({
      query: "name:'ExamPrep Pro' AND active:'true'",
    });
    if (products.data.length === 0) {
      res.json({ plans: [] });
      return;
    }
    const product = products.data[0];
    const prices = await stripe.prices.list({
      product: product.id,
      active: true,
    });
    const sorted = prices.data.sort((a, b) => (a.unit_amount ?? 0) - (b.unit_amount ?? 0));
    const plans = sorted.map((p) => ({
      priceId: p.id,
      nickname: p.nickname ?? (p.metadata as Record<string, string>)?.period ?? "Plan",
      unitAmount: p.unit_amount,
      currency: p.currency,
      interval: p.recurring?.interval ?? null,
      intervalCount: p.recurring?.interval_count ?? null,
    }));
    res.json({ plans });
  } catch (err) {
    logger.error({ err }, "Failed to list plans");
    res.status(500).json({ error: "Failed to load plans" });
  }
});

router.get("/subscription/status", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;

  try {
    const user = await stripeStorage.getUser(userId);
    if (!user?.stripeSubscriptionId) {
      res.json({ active: false, subscriptionId: null, currentPeriodEnd: null });
      return;
    }
    const sub = await stripeStorage.getSubscription(user.stripeSubscriptionId);
    const isActive = (sub as any)?.status === "active";
    const currentPeriodEnd = (sub as any)?.current_period_end
      ? new Date((sub as any).current_period_end * 1000).toISOString()
      : null;
    res.json({ active: isActive, subscriptionId: user.stripeSubscriptionId, currentPeriodEnd });
  } catch (err) {
    logger.error({ err }, "Failed to get subscription status");
    res.status(500).json({ error: "Failed to get subscription status" });
  }
});

router.post("/subscription/checkout", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const { priceId, email } = req.body as { priceId?: string; email?: string };
  if (!priceId) {
    res.status(400).json({ error: "priceId is required" });
    return;
  }

  try {
    const stripe = await getUncachableStripeClient();

    let user = await stripeStorage.getUser(userId);
    if (!user) {
      user = await stripeStorage.upsertUser(userId, email ?? "");
    }

    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: email ?? user.email ?? undefined,
        metadata: { clerkUserId: userId },
      });
      user = await stripeStorage.updateUserStripeInfo(userId, { stripeCustomerId: customer.id });
      customerId = customer.id;
    }

    const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
    const baseUrl = domain ? `https://${domain}` : "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: `${baseUrl}/?subscribed=true`,
      cancel_url: `${baseUrl}/`,
    });

    res.json({ url: session.url });
  } catch (err) {
    logger.error({ err }, "Failed to create checkout session");
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

router.post("/subscription/portal", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;

  try {
    const user = await stripeStorage.getUser(userId);
    if (!user?.stripeCustomerId) {
      res.status(400).json({ error: "No Stripe customer found" });
      return;
    }

    const stripe = await getUncachableStripeClient();
    const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
    const baseUrl = domain ? `https://${domain}` : "http://localhost:3000";

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${baseUrl}/`,
    });

    res.json({ url: session.url });
  } catch (err) {
    logger.error({ err }, "Failed to create portal session");
    res.status(500).json({ error: "Failed to create portal session" });
  }
});

export default router;
