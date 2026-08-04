// api/checkout.js — creates a Stripe hosted session for a split payment
// over an arbitrary number of months. Card data never touches this server
// (SAQ A). The client only ever sees the Stripe-hosted URL.
const Stripe = require("stripe");
const { recordPayment } = require("../lib");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const { amount, months, customer, canvasCourseId, currency = "usd" } = req.body || {};
  if (!amount || !months) {
    return res.status(400).json({ error: "amount and months are required" });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder");

  // Split the total across N months as equal PaymentIntents scheduled via a
  // subscription with a custom interval. For arbitrary (non-uniform) schedules,
  // use a sequence of PaymentIntents; here we model it as a subscription so
  // each monthly charge emits invoice.paid that we report to Canvas.
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price_data: {
            currency,
            product_data: { name: `Course plan (${months} months)` },
            recurring: { interval: "month", interval_count: Number(months) },
            unit_amount: Math.round(Number(amount) / Number(months)),
          },
          quantity: 1,
        },
      ],
      customer_email: customer || undefined,
      metadata: { canvasCourseId: String(canvasCourseId || ""), months: String(months) },
      success_url: `${req.headers.origin || "https://example.com"}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.origin || "https://example.com"}/cancel`,
    });
    res.status(200).json({ url: session.url, sessionId: session.id });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
};
