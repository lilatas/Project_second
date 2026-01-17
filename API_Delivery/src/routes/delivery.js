const router = require("express").Router();
const asyncWrap = require("../utils/asyncWrap");
const ctrl = require("../controllers/delivery.controller");

// 주문 조회(배송 DB 기준)
router.get("/orders/:orderNumber", asyncWrap(ctrl.getOrder));

// 상태 변경
router.patch("/orders/:orderNumber/status", asyncWrap(ctrl.updateStatus));

module.exports = router;
