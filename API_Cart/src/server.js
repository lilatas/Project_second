const { app } = require("./app");
const { port } = require("./config");
const { pool } = require("./db");

async function start() {
  // 부팅 시 DB 연결 체크
  await pool.query("SELECT 1");

  // Kong/LB 접근 가능하도록 0.0.0.0 바인딩
  app.listen(port, "0.0.0.0", () => {
    console.log(`[api-cart] listening on :${port}`);
  });
}

start().catch((e) => {
  console.error("Failed to start:", e);
  process.exit(1);
});
