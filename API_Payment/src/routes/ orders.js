const router = require("express").Router();
const asyncWrap = require("../utils/asyncWrap");
const ctrl = require("../controllers/orders.controller");

router.get("/:orderNumber", asyncWrap(ctrl.getByOrderNumber));

module.exports = router;
