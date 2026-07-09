import { getUncachableStripeClient } from "./stripeClient";

async function createProducts() {
  const stripe = await getUncachableStripeClient();

  console.log("Checking for existing ExamPrep Pro subscription product...");
  const existing = await stripe.products.search({
    query: "name:'ExamPrep Pro' AND active:'true'",
  });

  if (existing.data.length > 0) {
    const product = existing.data[0];
    console.log(`Product already exists: ${product.id}`);
    const prices = await stripe.prices.list({ product: product.id, active: true });
    console.log("Existing prices:");
    for (const p of prices.data) {
      console.log(`  ${p.id}  $${(p.unit_amount ?? 0) / 100}/${(p.recurring as any)?.interval}`);
    }
    return;
  }

  console.log("Creating ExamPrep Pro subscription product...");
  const product = await stripe.products.create({
    name: "ExamPrep Pro",
    description: "Unlimited access to practice quizzes and question dumps for all certifications.",
    metadata: { app: "examprep", tier: "pro" },
  });
  console.log(`Created product: ${product.id}`);

  const monthly = await stripe.prices.create({
    product: product.id,
    unit_amount: 500,
    currency: "usd",
    recurring: { interval: "month" },
    nickname: "Monthly",
    metadata: { period: "monthly" },
  });
  console.log(`Monthly price: ${monthly.id}  $5.00/month`);

  const quarterly = await stripe.prices.create({
    product: product.id,
    unit_amount: 1500,
    currency: "usd",
    recurring: { interval: "month", interval_count: 3 },
    nickname: "Quarterly",
    metadata: { period: "quarterly" },
  });
  console.log(`Quarterly price: ${quarterly.id}  $15.00/quarter`);

  const annual = await stripe.prices.create({
    product: product.id,
    unit_amount: 4000,
    currency: "usd",
    recurring: { interval: "year" },
    nickname: "Annual",
    metadata: { period: "annual" },
  });
  console.log(`Annual price: ${annual.id}  $40.00/year`);

  console.log("\n✓ ExamPrep Pro subscription created successfully!");
  console.log("Webhooks will sync this data to your database automatically.");
}

createProducts().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
