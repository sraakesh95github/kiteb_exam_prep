import { logger } from "./logger";
import { getStripeSync, getStripeCredentials } from "./stripeClient";
import { runMigrations } from "stripe-replit-sync";

export async function initStripe(): Promise<void> {
  try {
    const { databaseUrl } = await getStripeCredentials();
    await runMigrations({ databaseUrl });
    logger.info("Stripe DB migrations complete");

    const sync = await getStripeSync();
    const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
    const webhookUrl = domain
      ? `https://${domain}/api/stripe/webhook`
      : `http://localhost:${process.env.PORT ?? 8080}/api/stripe/webhook`;

    await sync.findOrCreateManagedWebhook(webhookUrl);
    logger.info("Stripe webhook registered");
    await sync.syncBackfill();
    logger.info("Stripe data backfill complete");
  } catch (err) {
    logger.error({ err }, "Stripe initialization failed — subscription features may be unavailable");
  }
}
