const { app } = require("./app");
const { port } = require("./config");
const { pool } = require("./db");

async function start() {
  await pool.query("SELECT 1"); // 부팅 시 DB 연결 체크

  app.listen(port, () => {
    console.log(`[api-WMS] listening on :${port}`);
  });
}

start().catch((e) => {
  console.error("Failed to start:", e);
  process.exit(1);
});
