const { connect } = require("./rabbit");
const { pool } = require("./db");

async function ensureDefaultCenter(conn) {
  // center_id=1이 없으면 생성 (FK 때문에 필요)
  await conn.query(
    `INSERT INTO centers (center_id, center_name)
     VALUES (1, 'DEFAULT_CENTER')
     ON DUPLICATE KEY UPDATE center_name=center_name`
  );
}

async function handlePaid(event) {
  const eventId = event.eventId;
  const orderNumber = event.data?.orderNumber;
  const customerId = event.data?.customerId ?? null;

  if (!eventId || !orderNumber) {
    throw new Error("Invalid event payload: missing eventId/orderNumber");
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) inbox_events로 중복 방지
    const [inbox] = await conn.query(
      `SELECT event_id FROM inbox_events WHERE event_id=? FOR UPDATE`,
      [eventId]
    );
    if (inbox.length) {
      await conn.rollback(); // 이미 처리됨
      return { duplicated: true };
    }

    await conn.query(`INSERT INTO inbox_events (event_id) VALUES (?)`, [eventId]);

    // 2) centers 기본값 보장
    await ensureDefaultCenter(conn);

    // 3) orders 생성(이미 있으면 업데이트(멱등 보강))
    await conn.query(
      `INSERT INTO orders (order_number, center_id, ordered_at, order_status, customer_id, customer_address, unit, cost)
       VALUES (?, 1, NOW(), 'READY', ?, NULL, 0, NULL)
       ON DUPLICATE KEY UPDATE order_status = VALUES(order_status)`,
      [orderNumber, customerId]
    );

    await conn.commit();
    return { duplicated: false };
  } catch (e) {
    try { await conn.rollback(); } catch {}
    throw e;
  } finally {
    conn.release();
  }
}

async function main() {
  const { conn, ch } = await connect();
  console.log("[api-delivery] consumer connected. waiting messages...");

  ch.consume(
    process.env.RABBITMQ_QUEUE,
    async (msg) => {
      if (!msg) return;
      try {
        const raw = msg.content.toString("utf8");
        const event = JSON.parse(raw);

        if (event.type !== "payment.order.paid") {
          ch.ack(msg);
          return;
        }

        const result = await handlePaid(event);
        ch.ack(msg);

        if (result.duplicated) console.log("[delivery] duplicated event ignored:", event.eventId);
        else console.log("[delivery] order READY created:", event.data.orderNumber);
      } catch (e) {
        console.error("[delivery] failed:", e.message);
        // 재시도하게 하려면 nack(requeue=true)
        ch.nack(msg, false, true);
      }
    },
    { noAck: false }
  );

  process.on("SIGINT", async () => {
    try { await ch.close(); } catch {}
    try { await conn.close(); } catch {}
    process.exit(0);
  });
}

main().catch((e) => {
  console.error("consumer boot failed:", e);
  process.exit(1);
});
