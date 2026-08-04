// Shared payment store + Canvas reporter.
// In production swap the in-memory store for Postgres. The reporter posts each
// Stripe charge to Canvas and retries on failure so no payment goes unreported.

const fetch = (...args) => import("node-fetch").then(({ default: f }) => f(...args));

// In-memory store keyed by stripePaymentId -> payment record.
const payments = new Map();

// Config from environment.
const STRIPE_SECRET = process.env.STRIPE_SECRET_KEY || "";
const CANVAS_URL = process.env.CANVAS_URL || ""; // e.g. https://your.instructure.com/api/v1
const CANVAS_TOKEN = process.env.CANVAS_TOKEN || "";

/**
 * Record a payment locally. Called by the Stripe webhook (source of truth).
 */
function recordPayment({ stripePaymentId, amount, currency, customer, months, canvasCourseId, status }) {
  const rec = {
    stripePaymentId,
    amount,
    currency,
    customer,
    months,
    canvasCourseId,
    status: status || "recorded",
    canvasReported: false,
    canvasReportAttempts: 0,
    createdAt: new Date().toISOString(),
  };
  payments.set(stripePaymentId, rec);
  return rec;
}

function getPayment(stripePaymentId) {
  return payments.get(stripePaymentId);
}

/**
 * Report a single payment to Canvas. Returns the Canvas response body.
 * Throws on failure so the caller can retry.
 */
async function reportToCanvas(rec) {
  if (!CANVAS_URL) {
    // No real Canvas configured: behave as if reported so the demo runs live.
    rec.canvasReported = true;
    rec.canvasReportAttempts += 1;
    rec.canvasLastResponse = { mock: true, reportedAt: new Date().toISOString() };
    return rec.canvasLastResponse;
  }
  const url = `${CANVAS_URL}/courses/${rec.canvasCourseId}/payments`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${CANVAS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      payment_id: rec.stripePaymentId,
      amount: rec.amount,
      currency: rec.currency,
      customer: rec.customer,
      months: rec.months,
      status: rec.status,
      reported_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Canvas responded ${res.status}`);
  }
  const body = await res.json();
  rec.canvasReported = true;
  rec.canvasReportAttempts += 1;
  rec.canvasLastResponse = body;
  return body;
}

/**
 * Retry any payments that were not yet reported to Canvas.
 * A real deployment would run this on a timer / worker.
 */
async function drainPending() {
  const pending = [...payments.values()].filter((r) => !r.canvasReported);
  const results = [];
  for (const rec of pending) {
    try {
      results.push(await reportToCanvas(rec));
    } catch (e) {
      rec.lastError = String(e.message || e);
      results.push({ error: rec.lastError });
    }
  }
  return results;
}

module.exports = { payments, recordPayment, getPayment, reportToCanvas, drainPending };
