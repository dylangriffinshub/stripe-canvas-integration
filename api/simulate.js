// api/simulate.js — dev-only endpoint that mimics a Stripe invoice.paid event
// and runs the SAME record + Canvas-report path the real webhook uses. Lets the
// live demo show the full flow without a real Stripe key.
const { recordPayment, reportToCanvas } = require("../lib");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });
  const { amount = 4000, months = 3, customer = "student@example.com", canvasCourseId = "123", currency = "usd" } = req.body || {};

  const rec = recordPayment({
    stripePaymentId: `pi_sim_${Date.now()}`,
    amount: Number(amount),
    currency,
    customer,
    months: String(months),
    canvasCourseId: String(canvasCourseId),
    status: "paid",
  });
  let canvas = null;
  try {
    canvas = await reportToCanvas(rec);
  } catch (e) {
    rec.lastError = String(e.message || e);
  }
  res.status(200).json({ payment: rec, canvas });
};
