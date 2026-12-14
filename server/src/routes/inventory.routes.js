const express = require("express");
const router = express.Router();
const { AsyncHandler } = require("../auth/checkAuth");
const { authAdmin } = require("../middleware/authUser");
const inventoryController = require("../controllers/inventory.controller");

router.get("/summary", authAdmin, AsyncHandler(inventoryController.summary));
router.get("/list",    authAdmin, AsyncHandler(inventoryController.list));
router.get("/history", authAdmin, AsyncHandler(inventoryController.history));
router.post("/move",   authAdmin, AsyncHandler(inventoryController.move));

module.exports = router;