const { pool } = require("../db");

async function getByOrderNumber(req, res) {
  const orderNumber = String(req.params.orderNumber || "").trim();

  const [orders] = await pool.query(
    `SELECT order_id, order_number, customer_id, order_status, total_amount, created_at
     FROM orders
     WHERE order_number = ?`,
    [orderNumber]
  );

  if (!orders.length) {
    return res.status(404).json({ ok: false, error: "ORDER_NOT_FOUND" });
  }

  const order = orders[0];

  const [items] = await pool.query(
    `SELECT skuid, item_name, price_at_purchase, qty
     FROM order_items
     WHERE order_id = ?
     ORDER BY order_item_id ASC`,
    [order.order_id]
  );

  res.json({ ok: true, order, items });
}

module.exports = { getByOrderNumber };
