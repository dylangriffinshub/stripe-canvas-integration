// Single Node server used both for local dev and Vercel (@vercel/node runs
// `npm start`). Serves the demo homepage and mounts the Stripe + Canvas routes.
const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");

const app = express();
app.use(bodyParser.json({ limit: "2mb" }));

// Homepage.
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});

// Mount api routes.
app.use("/api/checkout", require("./api/checkout"));
app.use("/api/webhook", require("./api/webhook"));
app.use("/api/canvas-proxy", require("./api/canvas-proxy"));
app.use("/api/simulate", require("./api/simulate"));
app.use("/api/payments", require("./api/payments"));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`stripe-canvas-integration on http://localhost:${PORT}`));
}
module.exports = app;
