const { app } = require("./app");
const { port } = require("./config");
const { pool } = require("./db");

async function start() {
  // when booting checking DB connection
  await pool.query("SELECT 1");

  // listen have a default value binding 0.0.0.0 (Kong can access)
  app.listen(port, () => {
    console.log(`[api-product] listening on :${port}`);
  });
}

start().catch((e) => {
  console.error("Failed to start:", e);
  process.exit(1);
});
