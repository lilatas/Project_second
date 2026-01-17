const router = require("express").Router();
const asyncWrap = require("../utils/asyncWrap");
const ctrl = require("../controllers/payments.controller");

// DB 연결 확인
router.get("/ping-db", asyncWrap(ctrl.pingDb));

// RabbitMQ publish 테스트
router.post("/test-publish", asyncWrap(ctrl.testPublish));

// 결제 승인(트랜잭션 insert + commit 후 publish)
router.post("/approve", asyncWrap(ctrl.approve));

module.exports = router;


    res.status(201).json({
      ok: true,
      customer: { customer_id: customerId, customer_email: email, customer_name: name },
    });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}));

// POST /auth/login
router.post("/login", asyncWrap(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email || !password) {
    return res.status(400).json({ ok: false, error: "INVALID_INPUT" });
  }

  const [rows] = await pool.query(
    `SELECT c.customer_id, c.customer_email, c.customer_name, a.password_hash
     FROM customers c
     JOIN customer_auth a ON a.customer_id = c.customer_id
     WHERE c.customer_email = ?
     LIMIT 1`,
    [email]
  );

  if (!rows.length) {
    return res.status(401).json({ ok: false, error: "INVALID_CREDENTIALS" });
  }

  const u = rows[0];
  const ok = await bcrypt.compare(password, u.password_hash);
  if (!ok) {
    return res.status(401).json({ ok: false, error: "INVALID_CREDENTIALS" });
  }

  const token = jwt.sign(
    { customer_id: u.customer_id, email: u.customer_email },
    jwtCfg.secret,
    { expiresIn: jwtCfg.expiresIn }
  );

  res.json({
    ok: true,
    token,
    customer: {
      customer_id: u.customer_id,
      customer_email: u.customer_email,
      customer_name: u.customer_name,
    },
  });
}));

// POST /auth/logout
router.post("/logout", (req, res) => {
  res.json({ ok: true, message: "client_should_delete_token" });
});

module.exports = router;
