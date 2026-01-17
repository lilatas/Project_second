const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const health = require("./routes/health");
const wms = require("./routes/wms");

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use("/health", health);
app.use("/wms", wms);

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
JS


  await ch.assertExchange(rabbit.exchange, "topic", { durable: true });

  return ch;
}

async function publish(routingKey, payload) {
  const channel = await getChannel();
  channel.publish(
    rabbit.exchange,
    routingKey,
    Buffer.from(JSON.stringify(payload)),
    { persistent: true }
  );
}

async function close() {
  try { if (ch) await ch.close(); } catch {}
  try { if (conn) await conn.close(); } catch {}
  ch = null;
  conn = null;
}

module.exports = { publish, close };
