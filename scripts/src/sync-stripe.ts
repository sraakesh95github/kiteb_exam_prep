import { StripeSync, runMigrations } from "stripe-replit-sync";
import { getUncachableStripeClient } from "./stripeClient.js";

async function syncStripeData() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");

  console.log("Running Stripe DB migrations...");
  await runMigrations({ databaseUrl });
  console.log("Migrations complete.");

  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? "repl " + process.env.REPL_IDENTITY
    : null;

  if (!hostname || !xReplitToken) throw new Error("Missing Replit env vars");

  const resp = await fetch(
    `https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`,
    {
      headers: { Accept: "application/json", X_REPLIT_TOKEN: xReplitToken },
      signal: AbortSignal.timeout(10_000),
    },
  );
  const data = (await resp.json()) as { items?: Array<{ settings?: { secret?: string; secret_key?: string } }> };
  const settings = data.items?.[0]?.settings;
  const secretKey = settings?.secret ?? settings?.secret_key;
  if (!secretKey) throw new Error("No Stripe secret key found");

  console.log("Initializing StripeSync...");
  const sync = new StripeSync({
    stripeSecretKey: secretKey,
    poolConfig: { connectionString: databaseUrl },
  });

  console.log("Backfilling products and prices from Stripe...");
  await sync.syncBackfill({ entities: ["products", "prices", "subscriptions", "customers"] });
  console.log("✓ Backfill complete!");
}

syncStripeData().catch((err) => {
  console.error("Sync error:", err.message);
  process.exit(1);
});
