const amqp = require("amqplib");
const { rabbit } = require("./config");

async function connectRabbit() {
  const conn = await amqp.connect(rabbit.url);
  const ch = await conn.createChannel();

  // topic으로 통일 (Payment쪽이 direct여도 동일하게 declare하면 충돌날 수 있음)
  // => 여기서 "assertExchange" 타입은 Payment와 반드시 일치해야 함.
  // 일단 topic 가정. 만약 Payment가 direct면 여기 'topic'을 'direct'로 바꿔야 함.
  await ch.assertExchange(rabbit.exchange, "topic", { durable: true });

  await ch.assertQueue(rabbit.queue, { durable: true });
  await ch.bindQueue(rabbit.queue, rabbit.exchange, rabbit.routingKey);

  return { conn, ch };
}

module.exports = { connectRabbit };
JS



module.exports = { getOrder, updateStatus };
