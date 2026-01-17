const router = require("express").Router();
const asyncWrap = require("../utils/asyncWrap");
const { getStockBySkuid } = require("../controllers/wms.controller");

// GET /wms/stock/:skuid
router.get("/stock/:skuid", asyncWrap(getStockBySkuid));

module.exports = router;
JS

    res.json({ ok: true, orderNumber, status: nextStatus });
    catch (e) {
    try { await conn.rollback(); } catch {}
    throw e;
  } finally {
    conn.release();
  }


module.exports = { getOrder, updateStatus };
