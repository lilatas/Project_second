const amqp = require("amqplib");
const { rabbit } = require("./config");

async function connect() {
  const conn = await amqp.connect(rabbit.url);
  const ch = await conn.createChannel();

  await ch.assertExchange(rabbit.exchange, "topic", { durable: true });
  await ch.assertQueue(rabbit.queue, { durable: true });
  await ch.bindQueue(rabbit.queue, rabbit.exchange, rabbit.routingKey);

  // 동시에 너무 많이 처리하지 않게(데모에서도 안정적)
  ch.prefetch(10);

  return { conn, ch };
}

module.exports = { connect };


let ch = null;

async function getChannel() {
  if (ch) return ch;

  conn = await amqp.connect(rabbit.url);
  ch = await conn.createChannel();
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
