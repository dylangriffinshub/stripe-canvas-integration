// api/webhook.js — Stripe webhook. The webhook (not the redirect) is the
// source of truth. Each invoice.paid / payment_intent.succeeded writes one
// payment record and triggers a Canvas report. Failures stay pending and are
// drained by a retry worker.
const Stripe = require("stripe");
const { recordPayment, reportToCanvas } = require("../lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder");
  const sig = req.headers["stripe-signature"];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET || "whsec_placeholder");
  } catch (e) {
    return res.status(400).json({ error: `webhook signature: ${e.message}` });
  }

  if (event.type === "invoice.paid" || event.type === "payment_intent.succeeded") {
    const obj = event.data.object;
    const amount = obj.amount_paid ?? obj.amount ?? 0;
    const currency = obj.currency ?? "usd";
    const customer = obj.customer_email ?? obj.customer ?? "unknown";
    const courseId = obj.metadata?.canvasCourseId ?? "";
    const months = obj.metadata?.months ?? "1";

    const rec = recordPayment({
      stripePaymentId: obj.id,
      amount,
      currency,
      customer,
      months,
      canvasCourseId: courseId,
      status: "paid",
    });
    try {
      await reportToCanvas(rec);
    } catch (e) {
      rec.lastError = String(e.message || e);
    }
  }

  res.json({ received: true });
};
