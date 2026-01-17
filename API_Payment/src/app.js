const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const health = require("./routes/health");
const payments = require("./routes/payments");
const orders = require("./routes/orders");

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use("/health", health);
app.use("/payments", payments);
app.use("/orders", orders);

// 404
app.use((req, res) => {
  res.status(404).json({ ok: false, error: "NOT_FOUND" });
});

// error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    ok: false,
    error: "INTERNAL_ERROR",
    message: err.message,
  });
});

module.exports = { app };
