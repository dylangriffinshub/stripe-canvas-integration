// api/canvas-proxy.js — mock Canvas endpoint that returns Canvas-shaped JSON.
// Stands in for a real Canvas instance so the integration is verifiable live
// without credentials. Swap CANVAS_URL/CANVAS_TOKEN for a real Canvas to go prod.
module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "POST") {
    let body = {};
    try { body = JSON.parse(req.body || "{}"); } catch (_) {}
    return res.status(201).json({
      id: `canvas_pmt_${Date.now()}`,
      ...body,
      reported_at: new Date().toISOString(),
      status: "recorded_in_canvas",
    });
  }
  res.status(200).json({ ok: true, note: "mock Canvas endpoint" });
};
