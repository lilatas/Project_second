const { connectRabbit } = require("./rabbit");
const { pool } = require("./db");
const { rabbit, wms } = require("./config");

function safeJson(buf) {
  try { return JSON.parse(buf.toString("utf8")); } catch { return null; }
}

async function alreadyProcessed(eventId) {
  const [rows] = await pool.query(
    `SELECT event_id FROM inbox_events WHERE event_id = :event_id LIMIT 1`,
    { event_id: eventId }
  );
  return rows.length > 0;
}

async function markProcessed(eventId) {
  await pool.query(
    `INSERT INTO inbox_events(event_id) VALUES(:event_id)`,
    { event_id: eventId }
  );
}

// skuid -> itemID
async function getItemIdBySkuid(skuid) {
  const [rows] = await pool.query(
    `SELECT itemID FROM item_name WHERE SKUID = :skuid`,
    { skuid }
  );
  if (!rows.length) throw new Error(`SKUID_NOT_FOUND: ${skuid}`);
  return rows[0].itemID;
}

async function deductOneItem({ orderNumber, skuid, qty, placeId }) {
  const itemID = await getItemIdBySkuid(skuid);

  // reservation upsert(UNIQUE: order_number, skuid)
  await pool.query(
    `INSERT INTO stock_reservations(order_number, skuid, qty, placeID, status)
     VALUES(:order_number, :skuid, :qty, :placeID, 'RESERVED')
     ON DUPLICATE KEY UPDATE
       qty = VALUES(qty)`,
    { order_number: orderNumber, skuid, qty, placeID: placeId }
  );

  // inventory 차감 (placeID 고정)
  const [result] = await pool.query(
    `UPDATE inventory
     SET unit = unit - :qty
     WHERE itemID = :itemID AND placeID = :placeID AND unit >= :qty`,
    { qty, itemID, placeID: placeId }
  );

  if (result.affectedRows !== 1) {
    throw new Error(`INSUFFICIENT_STOCK or ROW_NOT_FOUND (skuid=${skuid}, placeID=${placeId}, qty=${qty})`);
  }

  // status -> DEDUCTED
  await pool.query(
    `UPDATE stock_reservations
     SET status='DEDUCTED'
     WHERE order_number=:order_number AND skuid=:skuid`,
    { order_number: orderNumber, skuid }
  );
}

async function handlePaidEvent(evt) {
  // 최소 payload 가정:
  // { eventId, type, data: { orderNumber, items:[{skuid,qty}] } }
  if (!evt || evt.type !== "payment.order.paid") {
    throw new Error("INVALID_EVENT_TYPE");
  }

  const eventId = String(evt.eventId || "");
  if (!eventId) throw new Error("MISSING_eventId");

  const orderNumber = String(evt.data?.orderNumber || "");
  const items = Array.isArray(evt.data?.items) ? evt.data.items : [];
  if (!orderNumber || items.length === 0) throw new Error("MISSING_ORDER_OR_ITEMS");

  // 멱등 처리
  if (await alreadyProcessed(eventId)) return;

  // 하나의 트랜잭션으로 처리
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // inbox_events 기록(먼저)
    await conn.query(
      `INSERT INTO inbox_events(event_id) VALUES(:event_id)`,
      { event_id: eventId }
    );

    for (const it of items) {
      const skuid = String(it.skuid || "");
      const qty = Number(it.qty || 0);
      if (!skuid || qty <= 0) throw new Error("INVALID_ITEM");

      // itemID 조회는 같은 커넥션 사용
      const [r] = await conn.query(
        `SELECT itemID FROM item_name WHERE SKUID = :skuid`,
        { skuid }
      );
      if (!r.length) throw new Error(`SKUID_NOT_FOUND: ${skuid}`);
      const itemID = r[0].itemID;

      await conn.query(
        `INSERT INTO stock_reservations(order_number, skuid, qty, placeID, status)
         VALUES(:order_number, :skuid, :qty, :placeID, 'RESERVED')
         ON DUPLICATE KEY UPDATE qty = VALUES(qty)`,
        { order_number: orderNumber, skuid, qty, placeID: wms.deductPlaceId }
      );

      const [u] = await conn.query(
        `UPDATE inventory
         SET unit = unit - :qty
         WHERE itemID = :itemID AND placeID = :placeID AND unit >= :qty`,
        { qty, itemID, placeID: wms.deductPlaceId }
      );
      if (u.affectedRows !== 1) {
        throw new Error(`INSUFFICIENT_STOCK or ROW_NOT_FOUND (skuid=${skuid}, placeID=${wms.deductPlaceId}, qty=${qty})`);
      }

      await conn.query(
        `UPDATE stock_reservations
         SET status='DEDUCTED'
         WHERE order_number=:order_number AND skuid=:skuid`,
        { order_number: orderNumber, skuid }
      );
    }

    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

async function start() {
  const { conn, ch } = await connectRabbit();

  ch.prefetch(10);

  console.log(`[api-WMS] consuming queue=${rabbit.queue}`);
  ch.consume(rabbit.queue, async (msg) => {
    if (!msg) return;

    const evt = safeJson(msg.content);

    try {
      await handlePaidEvent(evt);
      ch.ack(msg);
    } catch (e) {
      console.error("[api-WMS] consume error:", e.message);

      // nack 재시도 유지 (무한 재시도 위험 있음: 데모라면 OK)
      ch.nack(msg, false, true);
    }
  }, { noAck: false });

  // 종료 처리
  process.on("SIGINT", async () => {
    try { await ch.close(); } catch {}
    try { await conn.close(); } catch {}
    process.exit(0);
  });
}

start().catch((e) => {
  console.error("Failed to start consumer:", e);
  process.exit(1);
});
