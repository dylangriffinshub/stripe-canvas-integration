// api/payments.js — list recorded payments (shows what was reported to Canvas).
const { payments } = require("../lib");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const list = [...payments.values()].sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
  res.status(200).json({ count: list.length, payments: list });
};
